// A pretend camera for TEST COPIES (owner, 2026-12-18: "act with your own judgement"). It lets a check say "phone in
// hand" or "asleep" and see whether the right alarm comes, in Focus mode, after ×, and so on.
// It tests the ALARM CHAIN ONLY (rules → alarm → window → saved events). It says NOTHING about whether the real camera
// sees a phone: never report it as detection accuracy. That needs `npm run replay` on real clips, or the owner.
// Nothing of this is in the app: over DevTools (test copies only) the page's vision workers are swapped for a small
// stand-in that answers with made-up model results. Everything after the models is the app's own code.
//   const cam = await pretendCamera(p); await cam('phone'); ... await cam('working');
// p.settings() connects again and loses it, so change settings first.
import { sleep } from './cdp.mjs';

const STAND_IN = `(() => {
  const Real = window.Worker;
  const face = { left: { x: 0.42, y: 0.4 }, right: { x: 0.58, y: 0.4 }, top: 0.25, chin: 0.55, width: 0.16 };
  const KEYS = ['eyeLookDownLeft', 'eyeLookDownRight', 'eyeLookUpLeft', 'eyeLookUpRight', 'eyeLookInLeft', 'eyeLookInRight', 'eyeLookOutLeft',
    'eyeLookOutRight', 'eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight', 'jawOpen', 'mouthClose', 'mouthFunnel', 'mouthPucker', 'mouthSmileLeft', 'mouthSmileRight'];
  const shapes = (o = {}) => Object.fromEntries(KEYS.map((k) => [k, o[k] ?? 0.05]));
  const reading = { eyeLookDownLeft: 0.3, eyeLookDownRight: 0.3 };
  const hand = (x, y, what) => ({ pts: Array.from({ length: 21 }, (_, i) => ({ x: x + (i % 5) * 0.01, y: y + Math.floor(i / 5) * 0.02 })), top: [[what, 0.9]] });
  const box = (x, y) => ({ x, y, w: 0.05, h: 0.14, score: 0.9 });
  const S = { // what each pretend state looks like to the models (places as shares of the picture)
    working: { person: 1, face: 1, eyes: reading, hands: [hand(0.4, 0.8, 'pen')] },
    phone: { person: 1, face: 1, eyes: reading, hands: [hand(0.35, 0.6, 'phone')], box: box(0.35, 0.56) },
    call: { person: 1, face: 1, eyes: {}, hands: [hand(0.61, 0.38, 'phone')], box: box(0.61, 0.34) },
    handAtEar: { person: 1, face: 1, eyes: {}, hands: [hand(0.61, 0.38, 'none')] },
    asleep: { person: 1, face: 1, eyes: { eyeBlinkLeft: 0.95, eyeBlinkRight: 0.95 }, hands: [] },
    lookingAway: { person: 1, face: 1, yaw: 50, eyes: {}, hands: [] },
    away: { person: 0, face: 0, hands: [] },
  };
  window.__pretend = 'working';
  window.Worker = class {
    constructor(url, o) { if (!String(url).includes('vision.worker')) return new Real(url, o); }
    postMessage(m) {
      const say = (data, ms) => setTimeout(() => this.onmessage?.({ data }), ms);
      if (m.base) { this.task = m.task; say({ type: 'ready', delegate: 'CPU', loadMs: 1 }, 20); return; }
      const s = S[window.__pretend], W = m.bitmap.width, H = m.bitmap.height;
      m.bitmap.close();
      const px = s.box && { x: s.box.x * W, y: s.box.y * H, w: s.box.w * W, h: s.box.h * H, score: s.box.score };
      const result = this.task === 'detector' ? { boxes: [...(s.person ? [{ label: 'person', score: 0.9, x: W * 0.3, y: H * 0.2, w: W * 0.4, h: H * 0.8 }] : []), ...(px ? [{ label: 'cell phone', ...px }] : [])] }
        : this.task === 'face' ? { face: !!s.face, pitch: s.face ? 5 : null, yaw: s.face ? s.yaw ?? 0 : null, geo: s.face ? face : null, shapes: s.face ? shapes(s.eyes) : null }
        : { hands: s.hands, crops: px ? [px] : [] };
      say({ type: 'result', result, ms: 5 }, 30);
    }
    terminate() { this.onmessage = null; }
  };
})()`;

export async function pretendCamera(p) {
  await p.send('Page.enable');
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: STAND_IN });
  await p.ev('location.reload(); return 1');
  await sleep(5000);
  for (let i = 0; i < 20 && !(await p.ev(`return !!window.__pretend && !!document.querySelector('nav.tabs')`)); i++) await sleep(1000); // a busy computer reloads slowly
  if ((await p.ev('return window.__pretend ?? null')) !== 'working') throw new Error('the pretend camera did not load');
  return (state) => p.ev(`window.__pretend = ${JSON.stringify(state)}; return 1`);
}
// Records the main window's window calls instead of doing them, so nothing covers the owner's screen.
export const RECORD = `(() => {
  const { BrowserWindow, Tray } = require('electron');
  const w = BrowserWindow.getAllWindows().find((x) => !x.webContents.getURL().includes('?mini'));
  globalThis.__calls = []; globalThis.__bar = null; globalThis.__tip = null;
  for (const m of ['setFullScreen', 'restore', 'show', 'focus', 'minimize', 'setTitleBarOverlay', 'setAlwaysOnTop', 'flashFrame', 'hide'])
    w[m] = (...a) => { globalThis.__calls.push(m + '(' + a.map((x) => typeof x === 'object' ? 'obj' : String(x)).join(',') + ')'); };
  const bar = w.setProgressBar.bind(w); w.setProgressBar = (f, o) => { globalThis.__bar = { f, mode: o?.mode }; bar(f, o); };
  const tip = Tray.prototype.setToolTip; Tray.prototype.setToolTip = function (t) { globalThis.__tip = t; return tip.call(this, t); };
  return 1; })()`;
