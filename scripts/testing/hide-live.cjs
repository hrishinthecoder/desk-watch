// Stage I2: tries extension/hide-rules.json on the LIVE public pages, signed out, in a throwaway hidden window
// (its own empty profile, deleted afterwards; no account, nothing clicked, nothing saved). Not part of run-all: it needs
// the internet, and sites change or show a login wall. It is the check to run when someone reports "a Short still shows".
//   npx electron scripts/testing/hide-live.cjs [url ...]
// Per page: every link to a short video that is still visible with the rules on, and how many normal links stay.
const { app, BrowserWindow } = require('electron');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const profile = mkdtempSync(join(tmpdir(), 'dw-live-'));
app.setPath('userData', profile);
const content = readFileSync(join(__dirname, '../../extension/content.js'), 'utf8');
const rules = JSON.parse(readFileSync(join(__dirname, '../../extension/hide-rules.json'), 'utf8'));
const PAGES = [
  ['https://www.youtube.com/@MrBeast', 1280],
  ['https://www.youtube.com/@MrBeast', 1000], // narrow: the small icon menu
  ['https://www.youtube.com/results?search_query=physics', 1280],
  ['https://www.youtube.com/watch?v=aircAruvnKk', 1280],
  ['https://www.instagram.com/natgeo/', 1280],
  ['https://www.facebook.com/nasa', 1280],
];
const urls = process.argv.slice(2).filter((a) => a.startsWith('https://'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs in the page. Visible = takes up space and nothing above it is display: none.
// The rules are applied by the real content.js, given a stand-in for the extension's storage.
const look = (css) => `(async () => {
  const seen = (e) => e.getClientRects().length > 0;
  const short = [...document.querySelectorAll('a[href*="/shorts"], a[href*="/reel"], [aria-label="Shorts"], [title="Shorts"], [tab-title="Shorts"], yt-chip-cloud-chip-renderer, yt-tab-shape, chip-shape, ytd-mini-guide-entry-renderer, a:has(svg[aria-label="Reels"])')]
    .filter((e) => e.matches('a[href*="/shorts"], a[href*="/reel"], a:has(svg[aria-label="Reels"])') || /^shorts$/i.test((e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent).trim()));
  const normal = [...document.querySelectorAll('a[href*="/watch?v="], a[href*="/p/"], a[href*="/posts/"], a[href*="/videos"]')];
  const path = (e) => { const p = []; for (let x = e; x && p.length < 5; x = x.parentElement) p.push(x.tagName.toLowerCase() + ['id', 'role', 'aria-label', 'title'].map((a) => x.getAttribute(a) ? '[' + a + '=' + x.getAttribute(a).slice(0, 30) + ']' : '').join('')); return p.join(' < '); };
  const before = [short.filter(seen).length, normal.filter(seen).length];
  { const chrome = { storage: { session: { get: async () => ({ hideCss: { [location.hostname.replace('www.', '')]: ${JSON.stringify(css)} } }) }, onChanged: { addListener() {} } } };
    ${content} }
  await new Promise((r) => setTimeout(r, 600));
  const left = short.filter(seen);
  const kinds = {};
  for (const e of left) { const k = path(e) + '  href=' + (e.getAttribute('href') || '').replace(/[A-Za-z0-9_-]{9,}/g, 'ID'); kinds[k] = (kinds[k] || 0) + 1; }
  return { title: document.title, shortBefore: before[0], shortLeft: left.length, normalBefore: before[1], normalLeft: normal.filter(seen).length, kinds: Object.entries(kinds).slice(0, 12) };
})()`;

app.whenReady().then(async () => {
  // One at a time: three at once was faster, but pages were judged before their Shorts had loaded.
  for (const [url, width] of urls.length ? urls.map((u) => [u, 1280]) : PAGES) {
    const w = new BrowserWindow({ show: false, width, height: 900, webPreferences: { backgroundThrottling: false, sandbox: true } });
    w.webContents.setAudioMuted(true);
    try {
      await Promise.race([w.loadURL(url, { userAgent: w.webContents.userAgent.replace(/ (Electron|desk-watch)\/\S+/gi, '') }).catch(() => {}), wait(20000)]);
      await wait(5000);
      const host = new URL(url).hostname;
      const css = Object.entries(rules).filter(([k, v]) => k !== '_about' && v.hosts.some((h) => host === h || host.endsWith('.' + h)))
        .flatMap(([, v]) => v.selectors).map((s) => `${s} { display: none !important; }`).join('\n');
      const r = await w.webContents.executeJavaScript(look(css));
      console.log(`\n${url} (${width} px) "${r.title}" -> ${w.webContents.getURL().slice(0, 90)}`);
      console.log(`  short-video parts visible: ${r.shortBefore} -> ${r.shortLeft} · normal links visible: ${r.normalBefore} -> ${r.normalLeft}${r.shortBefore ? '' : ' (no short videos on this page: proves nothing)'}`);
      for (const [k, n] of r.kinds) console.log(`  still there x${n}: ${k}`);
    } catch (e) { console.log(`\n${url}: could not check (${String(e).slice(0, 120)})`); }
    w.destroy();
  }
  app.exit(0);
});
app.on('window-all-closed', () => {});
app.on('quit', () => { try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows still holds a file: a temp folder, harmless */ } });
