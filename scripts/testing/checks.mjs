// Runs the test-copy checks from PowerShell (or any shell): finds Git Bash and starts run-all.sh in a temp folder.
//   npm run checks                 every check (about 35 minutes)
//   npm run checks -- hide focus   only these
// The temp folder is deleted when everything passed, and kept (with its screenshots and logs) when something failed.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// Not plain "bash": on Windows that can be WSL's (C:\Windows\System32\bash.exe), which cannot run these scripts.
const gits = (() => { try { return execFileSync('where.exe', ['git'], { encoding: 'utf8' }).trim().split(/\r?\n/); } catch { return []; } })();
const bash = [...gits.map((g) => join(dirname(dirname(g)), 'bin', 'bash.exe')), 'C:\\Program Files\\Git\\bin\\bash.exe'].find(existsSync);
if (!bash) { console.error('Git Bash was not found. Install Git for Windows (git-scm.com), then try again.'); process.exit(1); }

const dir = mkdtempSync(join(tmpdir(), 'desk-watch-checks-'));
const r = spawnSync(bash, ['scripts/testing/run-all.sh', dir.replaceAll('\\', '/'), ...process.argv.slice(2)], { stdio: 'inherit' });
if (r.status === 0) {
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch { console.log(`Could not delete ${dir}`); }
} else console.log(`Screenshots and logs are in ${dir}`);
process.exit(r.status ?? 1);
