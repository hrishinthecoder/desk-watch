// Stage I1 checks (Reels / Shorts hidden inside pages) on a TEST COPY with made-up data:
//  1. every selector in extension/hide-rules.json is valid CSS in Chromium, and on small made-up pages the rules hide
//     the short-video parts and leave messages, posts, search and normal videos visible. (Whether they match the REAL
//     Instagram / Facebook / YouTube pages can only be checked in the owner's browser: TESTING.md.)
//  2. the app's answer to the extension (acting as the extension on port 47616) names the parts only while blocking is on.
//   bash scripts/testing/test-copy.sh start <scratch folder>; node scripts/testing/seed.mjs
//   node scripts/testing/hide-check.mjs
import { readFileSync } from 'node:fs';
import { page, sleep } from './cdp.mjs';

const p = await page();
let fails = 0;
const ok = (name, pass, got) => { if (!pass) fails++; console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : JSON.stringify(got)); };
const content = readFileSync('extension/content.js', 'utf8');
const rules = JSON.parse(readFileSync('extension/hide-rules.json', 'utf8'));

// ---- 1. the CSS in a real Chromium page ----
const bad = await p.ev(`const r = ${JSON.stringify(rules)}; const bad = [];
  for (const [k, v] of Object.entries(r)) if (k !== '_about') for (const s of v.selectors) { try { document.querySelector(s); } catch { bad.push(s); } }
  return bad`);
ok('every selector is valid CSS', bad.length === 0, bad);

// Shaped like the live pages (looked at signed out, 2026-12-18; names and ids are made up). Per part: [html, ids that must be hidden, ids that must stay visible]
const pages = {
  'instagram-reels': [`<nav><a id="nav-reels" href="/reels/">Reels</a><a id="nav-dm" href="/direct/inbox/">Messages</a><a id="nav-search" href="/explore/search/">Search</a></nav>
    <article id="feed-reel"><a href="/reel/Cabc123/">1 d</a></article><article id="feed-post"><a href="/p/Cxyz789/">1 d</a></article>
    <a id="profile-reels" href="/someone/reels/">Reels</a><a id="profile-posts" href="/someone/">Posts</a>
    <div role="tablist"><a id="tab-posts" role="link" href="/someone/"><div><svg aria-label="Posts"></svg></div></a><a id="tab-reels" role="link" href="#"><div><svg aria-label="Reels"></svg></div></a><a id="tab-tagged" role="link" href="#"><div><svg aria-label="Tagged"></svg></div></a></div>
    <main><div><a id="grid-reel" role="link" href="/someone/reel/Cabc123/">r</a></div><div><a id="grid-post" role="link" href="/someone/p/Cxyz789/">p</a></div></main>`,
    ['nav-reels', 'feed-reel', 'profile-reels', 'tab-reels', 'grid-reel'], ['nav-dm', 'nav-search', 'feed-post', 'profile-posts', 'tab-posts', 'tab-tagged', 'grid-post']],
  'facebook-reels': [`<a id="nav-reels" aria-label="Reels" href="/reel/">Reels</a><a id="nav-msg" href="/messages/">Chats</a>
    <div id="carousel" aria-label="Reels and short videos"><a href="/reel/1">r</a></div>
    <a id="page-tab-reels" role="tab" href="https://www.facebook.com/someone/reels/">Reels</a><a id="page-tab-photos" role="tab" href="https://www.facebook.com/someone/photos">Photos</a>
    <div role="article" aria-posinset="1" id="post-reel"><a href="https://www.facebook.com/reel/123">Reel</a>
      <div role="article" aria-label="Comment by A"><a href="https://www.facebook.com/reel/123?comment_id=1">1 h</a></div></div>
    <div role="article" aria-posinset="2" id="post"><a href="https://www.facebook.com/someone/posts/456">Post</a></div>
    <div role="article" aria-posinset="3" id="post-with-reel-link"><a href="https://www.facebook.com/someone/posts/457">1 d</a><a id="link-in-post" href="https://www.facebook.com/reel/9">look</a></div>
    <div role="article" aria-posinset="4" id="post-reel-in-comment"><span id="text">Homework help</span>
      <div role="article" aria-label="Comment by B" id="comment-with-reel-link"><a href="https://www.facebook.com/reel/9">see this</a></div></div>
    <!-- Signed-in home feed (tester, 2026-12-18): the cards have aria-posinset but no role="article". -->
    <div aria-posinset="5" id="card-carousel"><div id="card-carousel-top">Reels</div><div aria-label="Reels"><a href="/reel/1">r</a></div><div role="button" aria-label="Next items" id="card-next">›</div></div>
    <div aria-posinset="6" id="card-reel"><a href="/reel/123/?s=feed">Reel</a><div role="article"><a href="/reel/123/?comment_id=1">1 h</a></div></div>
    <div aria-posinset="7" id="card-post"><a href="https://www.facebook.com/someone/posts/456">1 d</a></div>
    <div aria-posinset="8" id="card-post-with-reel-link"><a href="https://www.facebook.com/someone/posts/457">1 d</a><a href="https://www.facebook.com/reel/9">look</a></div>
    <div aria-posinset="9" id="card-reel-in-comment"><span>Homework help</span><div role="article"><a href="https://www.facebook.com/reel/9">see this</a></div></div>
    <div aria-posinset="10" id="card-reel-in-text"><a href="#">1 d</a><div data-ad-rendering-role="story_message"><a href="https://www.facebook.com/reel/9">look</a></div></div>
    <div role="listitem" aria-posinset="11" id="notification"><a href="https://www.facebook.com/reel/9">B liked your reel</a></div>`,
    ['nav-reels', 'carousel', 'page-tab-reels', 'post-reel', 'card-carousel', 'card-reel'],
    ['nav-msg', 'page-tab-photos', 'post', 'post-with-reel-link', 'link-in-post', 'post-reel-in-comment', 'comment-with-reel-link',
      'card-post', 'card-post-with-reel-link', 'card-reel-in-comment', 'card-reel-in-text', 'notification']],
  'youtube-shorts': [`<ytd-guide-entry-renderer id="g-shorts"><a title="Shorts" href="/shorts/">Shorts</a></ytd-guide-entry-renderer>
    <ytd-guide-entry-renderer id="g-home"><a title="Home" href="/">Home</a></ytd-guide-entry-renderer>
    <ytd-mini-guide-entry-renderer id="mg-shorts" aria-label="Shorts"></ytd-mini-guide-entry-renderer>
    <ytd-mini-guide-entry-renderer id="mg-shorts-live"><a id="endpoint" aria-label="Shorts" title="Shorts" href="/shorts/">Shorts</a></ytd-mini-guide-entry-renderer>
    <ytd-mini-guide-entry-renderer id="mg-home"><a title="Home" href="/">Home</a></ytd-mini-guide-entry-renderer>
    <yt-chip-cloud-chip-renderer id="chip-shorts"><chip-shape><button role="tab"><div>Shorts</div></button></chip-shape></yt-chip-cloud-chip-renderer>
    <yt-chip-cloud-chip-renderer id="chip-videos"><chip-shape><button role="tab"><div>Videos</div></button></chip-shape></yt-chip-cloud-chip-renderer>
    <yt-chip-cloud-chip-renderer id="chip-reused"><div>Shorts</div></yt-chip-cloud-chip-renderer>
    <ytd-rich-section-renderer id="shelf"><ytd-rich-shelf-renderer is-shorts></ytd-rich-shelf-renderer></ytd-rich-section-renderer>
    <ytd-reel-shelf-renderer id="reel-shelf"></ytd-reel-shelf-renderer>
    <ytd-rich-item-renderer id="item-short"><a href="/shorts/abc">s</a></ytd-rich-item-renderer>
    <ytd-rich-item-renderer id="item-video"><a href="/watch?v=abc">v</a></ytd-rich-item-renderer>
    <ytd-video-renderer id="result-short"><a href="/shorts/def">s</a></ytd-video-renderer>
    <ytd-video-renderer id="result-video"><a href="/watch?v=def">v</a></ytd-video-renderer>`,
    ['g-shorts', 'mg-shorts', 'mg-shorts-live', 'chip-shorts', 'shelf', 'reel-shelf', 'item-short', 'result-short'],
    ['g-home', 'mg-home', 'chip-videos', 'chip-reused', 'item-video', 'result-video']],
  'snapchat-spotlight': [`<a id="spot" href="/spotlight">Spotlight</a><a id="chat" href="/web">Chat</a>`, ['spot'], ['chat']],
};
for (const [key, [html, hide, keep]] of Object.entries(pages)) {
  // The same CSS background.js builds: one rule per selector.
  const css = rules[key].selectors.map((s) => `${s} { display: none !important; }`).join('\n');
  const r = await p.ev(`const box = document.createElement('div'); box.id = 'hide-fixture'; box.innerHTML = ${JSON.stringify(html)};
    document.body.append(box);
    const shown = () => Object.fromEntries([...box.querySelectorAll('[id]')].map((e) => [e.id, getComputedStyle(e).display !== 'none']));
    const before = shown();
    // The real content.js, with a stand-in for the extension's storage.
    let change;
    const chrome = { storage: { session: { get: async () => ({ hideCss: { [location.hostname]: ${JSON.stringify(css)} } }) }, onChanged: { addListener: (f) => { change = f; } } } };
    { ${content} }
    await new Promise((r) => setTimeout(r, 300));
    const reused = box.querySelector('#chip-reused'); // YouTube reuses its buttons: this one becomes another filter
    if (reused) reused.firstChild.firstChild.data = 'Live';
    await new Promise((r) => setTimeout(r, 400));
    const after = shown();
    change({ hideCss: { newValue: {} } }, 'session');
    const ended = shown(); box.remove();
    return { before, after, ended }`);
  const wrongHide = hide.filter((id) => r.after[id] !== false);
  const wrongKeep = keep.filter((id) => r.after[id] !== true);
  ok(`${key}: everything visible without the rules`, Object.values(r.before).every(Boolean), r.before);
  ok(`${key}: hides ${hide.join(', ')}`, wrongHide.length === 0, wrongHide);
  ok(`${key}: keeps ${keep.join(', ')}`, wrongKeep.length === 0, wrongKeep);
  ok(`${key}: everything is back when the session ends`, Object.values(r.ended).every(Boolean), r.ended);
}

// ---- 2. the app's answer ----
const PORT = 47616, EXT = 'chrome-extension://abcdefghijklmnop';
const secret = await p.ev('return (await window.deskwatch.screenInfo()).code');
const hideNow = async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/v1/tab`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: EXT, 'X-Desk-Watch-Code': secret }, body: JSON.stringify({ url: 'https://en.wikipedia.org/wiki/Physics' }) });
  return (await r.json()).hide;
};
await p.settings({ theme: 'dark', language: 'en', alarmVolume: 0, lastCamera: false, lastScreen: true });
await p.ev('window.confirm = () => true; return 1');
const old = await p.ev('return await window.deskwatch.getBlocklist()');
const reels = ['instagram.com/reels', 'instagram.com/reel', 'youtube.com/shorts'].map((pattern) => ({ list: 'blocked', kind: 'site', pattern }));
await p.ev(`return await window.deskwatch.setBlocklist(${JSON.stringify(reels)})`);
await p.click('Study');
await p.ev(`if (document.querySelector('.study.done')) [...document.querySelectorAll('button')].find((b) => b.textContent === 'Start a new session').click(); return 1`);
await sleep(400);
const modes = (blocker) => p.ev(`const cards = [...document.querySelectorAll('button.mode')];
  const set = (name, on) => { const c = cards.find((b) => b.textContent.includes(name)); if ((c.getAttribute('aria-pressed') === 'true') !== on) c.click(); };
  set('Camera mode', false); set('Blocker mode', ${blocker}); return 1`).then(() => sleep(300));
ok('no session: nothing hidden', JSON.stringify(await hideNow()) === '[]', await hideNow());
await modes(true);
await p.click('Start', 'button.primary'); await sleep(1500);
ok('session with Blocker mode: Instagram Reels and YouTube Shorts hidden', JSON.stringify(await hideNow()) === '["instagram-reels","youtube-shorts"]', await hideNow());
await p.click('Pause', '.dock button'); await sleep(800);
ok('paused: nothing hidden', JSON.stringify(await hideNow()) === '[]', await hideNow());
await p.click('Resume', '.dock button'); await sleep(800);
ok('resumed: hidden again', (await hideNow()).length === 2, await hideNow());
await p.click('End session', '.dock button'); await sleep(1500);
ok('session ended: nothing hidden', JSON.stringify(await hideNow()) === '[]', await hideNow());
await p.ev(`if (document.querySelector('.study.done')) [...document.querySelectorAll('button')].find((b) => b.textContent === 'Start a new session').click(); return 1`);
await sleep(400);
await modes(false);
await p.click('Start', 'button.primary'); await sleep(1500);
ok('Blocker mode off: nothing hidden', JSON.stringify(await hideNow()) === '[]', await hideNow());
await p.click('End session', '.dock button'); await sleep(1500);
await p.ev(`return await window.deskwatch.setBlocklist(${JSON.stringify(old)})`);

console.log(fails ? `${fails} FAILED` : 'all pass');
process.exit(fails ? 1 : 0);
