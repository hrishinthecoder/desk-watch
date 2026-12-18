// The browser extension's website-notification block (owner, 2026-10-23): background.js runs here with a fake
// Chrome API and a fake Desk Watch, and the test reads which site settings it set or cleared.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

function load(answer: () => Promise<{ status: number; body?: object }>) {
  const store: Record<string, unknown> = { key: 'k' };
  const session: Record<string, unknown> = {};
  const calls: string[] = [];
  const handlers: Record<string, (...a: unknown[]) => unknown> = {};
  const on = (name: string) => ({ addListener: (f: (...a: unknown[]) => unknown) => { handlers[name] = f; } });
  const chrome = {
    storage: { session: {
      setAccessLevel: () => {},
      get: async (keys: string | string[]) => Object.fromEntries([keys].flat().map((k) => [k, session[k]])),
      set: async (o: object) => { Object.assign(session, o); },
    }, local: {
      get: async (keys: string | string[]) => Object.fromEntries([keys].flat().map((k) => [k, store[k]])),
      set: async (o: object) => { Object.assign(store, o); },
    } },
    contentSettings: { notifications: {
      set: async (o: { primaryPattern: string; setting: string }) => { calls.push(`set ${o.primaryPattern} ${o.setting}`); },
      clear: async () => { calls.push('clear'); },
    } },
    runtime: { onInstalled: on('installed'), onStartup: on('startup'), onMessage: on('message'), getURL: (p: string) => p, openOptionsPage: () => {} },
    tabs: { onActivated: on('activated'), onUpdated: on('updated'), query: async () => [], get: async () => null, update: async () => {} },
    windows: { onFocusChanged: on('focus'), WINDOW_ID_NONE: -1 },
    alarms: { create: () => {}, onAlarm: on('alarm') },
    action: { onClicked: on('clicked') },
  };
  const fetch = async (url: string) => {
    if (url === 'hide-rules.json') return { json: async () => JSON.parse(readFileSync('extension/hide-rules.json', 'utf8')) };
    const a = await answer();
    return { status: a.status, ok: a.status === 200, json: async () => a.body };
  };
  const ctx: Record<string, unknown> = { chrome, fetch, navigator: { userAgent: 'Chrome' }, URL, encodeURIComponent };
  runInNewContext(readFileSync('extension/background.js', 'utf8'), ctx);
  const tab = { id: 1, active: true, url: 'https://en.wikipedia.org/wiki/Physics' };
  return { calls, store, session, handlers, report: () => (ctx.report as (t: object) => Promise<void>)(tab) };
}

describe('extension: website notifications', () => {
  it('blocks every site while Desk Watch says quiet, once, and clears when the session is over', async () => {
    let quiet = true;
    const x = load(async () => ({ status: 200, body: { block: false, active: false, quiet } }));
    await x.report(); await x.report();
    expect(x.calls).toEqual(['set <all_urls> block']);
    quiet = false;
    await x.report();
    expect(x.calls).toEqual(['set <all_urls> block', 'clear']);
  });
  it('an older Desk Watch (no "quiet" in the answer) never blocks', async () => {
    const x = load(async () => ({ status: 200, body: { block: false, active: true } }));
    await x.report();
    expect(x.calls).toEqual([]);
  });
  it('Desk Watch closed or not reachable: notifications come back', async () => {
    let up = true;
    const x = load(async () => { if (!up) throw new Error('refused'); return { status: 200, body: { quiet: true } }; });
    await x.report();
    up = false;
    await x.report();
    expect(x.calls).toEqual(['set <all_urls> block', 'clear']);
  });
  it('disconnected in Desk Watch (403): notifications come back', async () => {
    let status = 200;
    const x = load(async () => ({ status, body: { quiet: true } }));
    await x.report();
    status = 403;
    await x.report();
    expect(x.calls).toEqual(['set <all_urls> block', 'clear']);
  });
  it('a fresh install or update starts by clearing its own block', async () => {
    const x = load(async () => ({ status: 200, body: { quiet: false } }));
    await x.handlers.installed();
    expect(x.calls[0]).toBe('clear');
    expect(x.store.quiet).toBe(false);
  });
});

describe('extension: Reels / Shorts hidden inside pages (Stage I1)', () => {
  type Css = Record<string, string>;
  it('builds CSS per site from hide-rules.json, one rule per selector', async () => {
    const x = load(async () => ({ status: 200, body: { hide: ['instagram-reels', 'youtube-shorts'] } }));
    await x.report();
    const css = x.session.hideCss as Css;
    expect(Object.keys(css).sort()).toEqual(['instagram.com', 'youtube.com']);
    expect(css['instagram.com']).toContain("a[href*='/reel/'] { display: none !important; }");
    expect(css['youtube.com']).toContain('ytd-reel-shelf-renderer { display: none !important; }');
    expect(css['instagram.com'].split('\n').every((l) => l.endsWith('{ display: none !important; }'))).toBe(true);
  });
  it('shows everything again when the session ends, Desk Watch is closed, disconnected, or reinstalled', async () => {
    for (const end of [
      async () => ({ status: 200, body: { hide: [] } }),
      async () => { throw new Error('refused'); },
      async () => ({ status: 403 }),
      async () => ({ status: 500 }),
    ]) {
      let a: () => Promise<{ status: number; body?: object }> = async () => ({ status: 200, body: { hide: ['facebook-reels'] } });
      const x = load(() => a());
      await x.report();
      expect(Object.keys(x.session.hideCss as Css)).toEqual(['facebook.com']);
      a = end;
      await x.report();
      expect(x.session.hideCss).toEqual({});
    }
    const y = load(async () => ({ status: 200, body: { hide: ['facebook-reels'] } }));
    await y.report();
    await y.handlers.installed();
    expect(y.session.hideCss).toEqual({});
  });
  it('an older Desk Watch (no "hide") or unknown names hide nothing', async () => {
    const x = load(async () => ({ status: 200, body: { quiet: false, hide: ['tiktok-everything', 3] } }));
    await x.report();
    expect(x.session.hideCss).toEqual({});
    const y = load(async () => ({ status: 200, body: { block: false } }));
    await y.report();
    expect(y.session.hideCss).toBeUndefined();
  });

  // content.js with a fake page: adds one <style> on a matching site, swaps it, removes it.
  function page(hostname: string, initial: Css | undefined, chips: { textContent: string; toggleAttribute: (n: string, on: boolean) => void }[] = []) {
    const watching: string[] = [];
    class MutationObserver { observe() { watching.push('on'); } disconnect() { watching.push('off'); } }
    const nodes: { id: string; textContent: string; remove: () => void }[] = [];
    let changed: (c: object, area: string) => void = () => {};
    const document = {
      getElementById: (id: string) => nodes.find((n) => n.id === id) ?? null,
      createElement: () => { const n = { id: '', textContent: '', remove: () => nodes.splice(nodes.indexOf(n), 1) }; return n; },
      documentElement: { append: (n: (typeof nodes)[0]) => nodes.push(n) },
      querySelectorAll: () => chips,
    };
    const chrome = { storage: {
      session: { get: async () => ({ hideCss: initial }) },
      onChanged: { addListener: (f: typeof changed) => { changed = f; } },
    } };
    runInNewContext(readFileSync('extension/content.js', 'utf8'), { chrome, document, location: { hostname }, MutationObserver, setTimeout, clearTimeout });
    return { nodes, watching, change: (v: Css) => changed({ hideCss: { newValue: v } }, 'session') };
  }
  const tick = () => new Promise((r) => setTimeout(r, 0));
  it('content.js: only its own site, swapped in place, removed when empty', async () => {
    const p = page('www.instagram.com', { 'instagram.com': 'a {}', 'youtube.com': 'b {}' });
    await tick();
    expect(p.nodes.map((n) => n.textContent)).toEqual(['a {}']);
    p.change({ 'instagram.com': 'c {}' });
    expect(p.nodes.map((n) => n.textContent)).toEqual(['c {}']);
    p.change({});
    expect(p.nodes).toEqual([]);
    const m = page('m.youtube.com', { 'youtube.com': 'b {}' });
    await tick();
    expect(m.nodes.length).toBe(1);
    const other = page('notinstagram.com', { 'instagram.com': 'a {}' });
    await tick();
    expect(other.nodes).toEqual([]);
  });
  it('content.js: marks only the "Shorts" filter button, and watches the page only while that rule is on', async () => {
    const marked: Record<string, boolean> = {};
    const chip = (textContent: string) => ({ textContent, toggleAttribute: (n: string, on: boolean) => { marked[textContent.trim() + ' ' + n] = on; } });
    const p = page('www.youtube.com', { 'youtube.com': 'yt-chip-cloud-chip-renderer[data-desk-watch-shorts] {}' }, [chip(' Shorts '), chip('Videos'), chip('Shorts ideas')]);
    await tick();
    expect(marked).toEqual({ 'Shorts data-desk-watch-shorts': true, 'Videos data-desk-watch-shorts': false, 'Shorts ideas data-desk-watch-shorts': false });
    p.change({});
    expect(p.watching).toEqual(['on', 'off']);
    const insta = page('www.instagram.com', { 'instagram.com': 'a {}' });
    await tick();
    expect(insta.watching).toEqual([]);
  });
});
