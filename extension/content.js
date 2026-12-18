// Desk Watch blocker: hides Reels / Shorts parts of this page while a study session says so (hide-rules.json, turned
// into CSS by background.js). It adds or removes one <style> tag. The only thing it reads is the text of YouTube's filter buttons
// (All, Shorts, Videos…), to mark the "Shorts" one, which has no link or label CSS could use. It sends nothing.
const ID = 'desk-watch-hide';
const MARK = 'data-desk-watch-shorts';

const mark = () => {
  for (const c of document.querySelectorAll('yt-chip-cloud-chip-renderer')) c.toggleAttribute(MARK, c.textContent.trim() === 'Shorts');
};
let watcher = null, timer = 0;
// YouTube adds and reuses these buttons while you browse, so look again after the page changes (at most 5 times a second).
function watchChips(on) {
  if (on === !!watcher) return;
  if (!on) { watcher.disconnect(); watcher = null; clearTimeout(timer); timer = 0; return; }
  watcher = new MutationObserver(() => { timer ||= setTimeout(() => { timer = 0; mark(); }, 200); });
  watcher.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  mark();
}

function apply(byHost) {
  const host = location.hostname.replace(/^www\./, '');
  const css = Object.entries(byHost || {})
    .filter(([h]) => host === h || host.endsWith('.' + h))
    .map(([, c]) => c).join('\n');
  watchChips(css.includes(MARK));
  let el = document.getElementById(ID);
  if (!css) return el && el.remove();
  if (!el) {
    el = document.createElement('style');
    el.id = ID;
    document.documentElement.append(el);
  }
  el.textContent = css;
}

chrome.storage.session.get('hideCss').then(({ hideCss }) => apply(hideCss));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'session' && changes.hideCss) apply(changes.hideCss.newValue);
});
