// Headless test suite: serves app/, then checks the tape model against its specs and exercises the main flows.
// Run: npm test   (set CHROME_PATH to use an installed Chrome instead of Playwright's Chromium)
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('app');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const URL_ = `http://localhost:${server.address().port}/`;

let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); if (!ok) failed++; };

// Version must match between the app and the service worker, or updates never reach people.
const html = fs.readFileSync('app/index.html', 'utf8'), sw = fs.readFileSync('app/sw.js', 'utf8');
const vApp = html.match(/version:'([^']+)'/)?.[1], vSw = sw.match(/VERSION = '([^']+)'/)?.[1];
check('APP.version matches sw.js VERSION', vApp && vApp === vSw, `${vApp} / ${vSw}`);
const man = JSON.parse(fs.readFileSync('app/manifest.webmanifest', 'utf8'));
check('manifest icons exist', man.icons.every(i => fs.existsSync(path.join(ROOT, i.src))));

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(URL_);
await page.waitForFunction(() => window.__p);
await page.waitForTimeout(300);
check('first launch shows the intro', await page.evaluate(() => window.__p.dlgKind === 'intro'));

const r = await page.evaluate(async () => {
  const P = window.__p; await P.boot();
  const SR = P.SR, VU0 = P.VU0, out = {};
  const sine = (f, amp, sec) => { const n = Math.round(sec * SR), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = amp * Math.sin(2 * Math.PI * f * i / SR); return a; };
  const rms = (a, s, e) => { let m = 0; for (let i = s; i < e; i++) m += a[i] * a[i]; return Math.sqrt(m / (e - s)); };
  const clear = t => { P.tapes()[t].fill(0); P.lens()[t] = 0; };
  const solo = async (len) => (await P.render({ tracks: [0], mono: true, fx: false, unity: true, len })).getChannelData(0);
  const resp = async (dbx, speed) => {
    P.S.dbx = dbx; P.S.speed = speed; P.S.wear = 1; const res = {};
    for (const f of [40, 70, 1000, 10000, 16000]) {
      clear(0); P.set(0, sine(f, VU0 * 0.1, 1)); const d = await solo(SR);
      res[f] = 20 * Math.log10(rms(d, SR * .3 | 0, SR * .9 | 0) / (VU0 * 0.1 / Math.SQRT2));
    }
    const ref = res[1000]; for (const k in res) res[k] = +(res[k] - ref).toFixed(2); return res;
  };
  out.high = await resp(false, 'high');
  out.normal = await resp(false, 'normal');
  out.highDbx = await resp(true, 'high');
  const gz = (a, f, s, e) => { let re = 0, im = 0; for (let i = s; i < e; i++) { re += a[i] * Math.cos(2 * Math.PI * f * i / SR); im += a[i] * Math.sin(2 * Math.PI * f * i / SR); } return Math.hypot(re, im); };
  P.S.dbx = true; P.S.speed = 'high'; clear(0); P.set(0, sine(1000, VU0, 1));
  { const d = await solo(SR), s = SR * .2 | 0, e = s + SR * .5; let h = 0; for (let k = 2; k <= 7; k++) h += gz(d, 1000 * k, s, e) ** 2; out.thd = 100 * Math.sqrt(h) / gz(d, 1000, s, e); }
  const hiss = async dbx => { P.S.dbx = dbx; clear(0); P.set(0, new Float32Array(SR * 2)); const d = await solo(SR * 2); return 20 * Math.log10(rms(d, SR * .5 | 0, SR * 1.9 | 0) / (VU0 / Math.SQRT2)); };
  out.hissOff = await hiss(false); out.hissOn = await hiss(true);
  [0, 1, 2, 3].forEach(clear); P.set(0, sine(220, VU0 * .5, 1.5)); P.set(1, sine(330, VU0 * .5, 1));
  await P.bounce([0, 1], 3, true, true); out.bounce = [...P.lens()].map(n => +(n / SR).toFixed(2));
  out.wav = P.wav(await P.render({ tracks: [0, 1, 2, 3], mono: false, fx: true, len: P.lens()[3], tail: 1 })).size;
  await P.armT(2); await P.play(true); await new Promise(r => setTimeout(r, 2000)); P.stop(); await new Promise(r => setTimeout(r, 1200));
  out.recSec = P.lens()[2] / SR; out.recRms = rms(P.tapes()[2], 0, Math.max(1, P.lens()[2]));
  return out;
});

const within = (v, lo, hi) => v >= lo && v <= hi;
check('3¾ ips: 40 Hz within ±3 dB', within(r.high[40], -3, 3), r.high[40] + ' dB');
check('3¾ ips: 16 kHz within ±3 dB', within(r.high[16000], -3, 3), r.high[16000] + ' dB');
check('3¾ ips: head bump present but modest', within(r.high[70], 0.5, 3), r.high[70] + ' dB @ 70 Hz');
check('1⅞ ips: 10 kHz within ±3 dB', within(r.normal[10000], -3, 3), r.normal[10000] + ' dB');
check('dbx doubles the head bump', r.highDbx[70] > r.high[70] + 1, `${r.highDbx[70]} vs ${r.high[70]} dB`);
check('THD under 1% at 0 VU', r.thd < 1 && r.thd > 0.2, r.thd.toFixed(2) + '%');
check('hiss without dbx about −55 dB re 0 VU', within(r.hissOff, -60, -52), r.hissOff.toFixed(1) + ' dB');
check('hiss with dbx about −90 dB re 0 VU', within(r.hissOn, -96, -86), r.hissOn.toFixed(1) + ' dB');
check('bounce lands on track 4 and erases sources', r.bounce[3] > 1.4 && r.bounce[0] === 0 && r.bounce[1] === 0, JSON.stringify(r.bounce));
check('WAV export produces a file', r.wav > 44, r.wav + ' bytes');
check('recording from the mic prints a take', r.recSec > 1 && r.recRms > 0.0005, `${r.recSec.toFixed(2)} s, rms ${r.recRms.toFixed(4)}`);

// Interruption mid-take (call / Siri): the context is suspended; the take must be kept and the tape stopped
const intr = await page.evaluate(async () => {
  const P = window.__p, SR = P.SR; P.tapes()[0].fill(0); P.lens()[0] = 0;
  await P.armT(0); await P.play(true); await new Promise(r => setTimeout(r, 1500));
  await P.ctx.suspend(); await new Promise(r => setTimeout(r, 1500));
  const res = { rec: !!P.recState, playing: P.playing, sec: P.lens()[0] / SR };
  await P.ctx.resume(); return res;
});
check('interruption stops the tape and keeps the take', !intr.rec && !intr.playing && intr.sec > 0.8, JSON.stringify(intr));

const bt = await page.evaluate(() => [window.__p.btLabel('AirPods Pro'), window.__p.btLabel('Powerbeats Pro'), window.__p.btLabel('iPhone Microphone'), window.__p.btLabel('Volt 2')]);
check('Bluetooth names detected, wired/built-in not', bt.join() === 'true,true,false,false', bt.join());

// Recording over a track: the new take replaces the old one; STOP in "replace" mode erases the old tail, REC punch-out keeps it
const ow = await page.evaluate(async () => {
  const P = window.__p, SR = P.SR, wait = ms => new Promise(r => setTimeout(r, ms));
  const fill = () => { const n = 6 * SR, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = .3 * Math.sin(2 * Math.PI * 300 * i / SR); P.tapes()[3].fill(0); P.lens()[3] = 0; P.set(3, a); };
  const proj = (s, e) => { const d = P.tapes()[3]; let c = 0, q = 0; for (let i = s * SR | 0; i < e * SR; i++) { const v = Math.sin(2 * Math.PI * 300 * i / SR); c += d[i] * v; q += v * v; } return +(c / q).toFixed(3); };
  const take = async (viaRec) => { await P.armT(3); P.stop(); P.seek(0); await P.play(true); await wait(2000); if (viaRec) { document.getElementById('k_rec').click(); await wait(300); P.stop(); } else P.stop(); await wait(1500); };
  await wait(150); const out = { gain: +P.S.inGain, pad: P.S.tr[3].pad, mg: +(P.micGain || 0).toFixed(2) };
  P.S.retake = 'replace'; fill(); await take(false);
  out.rep = { over: proj(.3, 1.5), tail: proj(4, 5), len: +(P.lens()[3] / SR).toFixed(2) };
  P.undo(); out.undo = { tail: proj(4, 5), len: +(P.lens()[3] / SR).toFixed(2) };
  P.S.retake = 'replace'; fill(); await take(true); out.recOut = { over: proj(.3, 1.5), tail: proj(4, 5) };
  P.S.retake = 'punch'; fill(); await take(false); out.punch = { over: proj(.3, 1.5), tail: proj(4, 5) };
  P.S.retake = 'replace'; P.tapes()[3].fill(0); P.lens()[3] = 0; return out;
});
check('mic pad defaults to +12 dB, trim 0', ow.pad === 12 && ow.gain === 0 && Math.abs(ow.mg - 3.98) < .02, `pad ${ow.pad}, trim ${ow.gain}, x${ow.mg}`);
const pad = await page.evaluate(async () => {
  const P = window.__p, wait = ms => new Promise(r => setTimeout(r, ms)), g = () => +(P.micGain).toFixed(3);
  P.stop(); P.openCh(1); const btns = [...document.querySelectorAll('#pd button')].map(b => b.textContent);
  document.querySelector('#pd button[data-v="-12"]').click(); await P.armT(1); await wait(150); const t1 = g();
  P.S.tr[2].pad = 0; await P.armT(2); await wait(150); const t2 = g();
  await P.armT(0); await wait(150); const t0 = g();
  document.querySelector('dialog')?.close(); P.S.tr[1].pad = 12; P.S.tr[2].pad = 12; return { btns, t1, t2, t0, saved: P.S.tr[1].pad };
});
check('each track has a +12 / 0 / −12 pad in its settings', pad.btns.join('|') === '+12 dB|0 dB|−12 dB', pad.btns.join('|'));
check('arming a track uses that track’s pad', Math.abs(pad.t1 - .251) < .005 && Math.abs(pad.t2 - 1) < .005 && Math.abs(pad.t0 - 3.981) < .01, JSON.stringify(pad));
check('recording over a track replaces it', Math.abs(ow.rep.over) < .01 && Math.abs(ow.punch.over) < .01, `replace ${ow.rep.over}, punch ${ow.punch.over} (was 0.3)`);
check('replace mode: STOP erases the old tail', ow.rep.tail === 0 && ow.rep.len < 3, JSON.stringify(ow.rep));
check('undo brings the old tail back', ow.undo.tail === 0.3 && ow.undo.len === 6, JSON.stringify(ow.undo));
check('REC punch-out keeps the tail, even in replace mode', ow.recOut.tail === 0.3 && Math.abs(ow.recOut.over) < .01, JSON.stringify(ow.recOut));
check('punch mode keeps the tail', ow.punch.tail === 0.3, JSON.stringify(ow.punch));

// Backup banner: never nags about takes that were erased
const bak = await page.evaluate(() => {
  const P = window.__p; for (let t = 0; t < 4; t++) { P.tapes()[t].fill(0); P.lens()[t] = 0; }
  P.S.unsaved = 5; P.showBak(); const empty = P.bakShown, cnt = P.S.unsaved;
  P.set(0, new Float32Array(4800).fill(.1)); P.S.unsaved = 5; P.showBak(); const full = P.bakShown;
  P.tapes()[0].fill(0); P.lens()[0] = 0; P.set(0, new Float32Array(0)); const after = P.bakShown;
  document.getElementById('bak').hidden = true; P.S.unsaved = 0; return { empty, cnt, full, after };
});
check('backup banner hides and resets when no takes are left', !bak.empty && bak.cnt === 0 && bak.full && !bak.after, JSON.stringify(bak));

// Crash mid-take: reload without stopping; the unfinished take must come back on the next open
await page.evaluate(async () => { const P = window.__p; P.tapes()[1].fill(0); P.lens()[1] = 0; await P.armT(1); await P.play(true); await new Promise(r => setTimeout(r, 3000)); });
await page.reload(); await page.waitForFunction(() => window.__p);
await page.waitForFunction(() => window.__p.lens()[1] > 0, null, { timeout: 5000 }).catch(() => {});
const rec = await page.evaluate(() => ({ sec: window.__p.lens()[1] / window.__p.SR, msg: document.getElementById('msg').textContent }));
check('unfinished take recovered after a crash', rec.sec > 1.5, `${rec.sec.toFixed(2)} s · "${rec.msg}"`);
check('intro shows only once', await page.evaluate(() => window.__p.dlgKind !== 'intro'));

// UI: finishes switch, legacy saved values migrate, faders respond
const ui = await page.evaluate(() => {
  const P = window.__p; P.setModel('144'); const legacy = document.documentElement.dataset.model;
  P.setModel('blue'); const blue = document.documentElement.dataset.model;
  return { legacy, blue, title: document.title, keys: document.querySelectorAll('.key').length, strips: document.querySelectorAll('.ch').length };
});
check('legacy finish value migrates (144 → black)', ui.legacy === 'black', ui.legacy);
check('finish switches', ui.blue === 'blue');
check('six transport keys, four strips', ui.keys === 6 && ui.strips === 4, `${ui.keys} keys, ${ui.strips} strips`);
const swOk = await page.evaluate(async () => { try { const r = await navigator.serviceWorker.ready; return !!r.active; } catch { return false; } });
check('service worker installs', swOk);
check('no page errors', errors.length === 0, errors.join(' | '));

// Accessibility: controls announce their state and values
const ax = await page.evaluate(async () => {
  const P = window.__p, q = s => document.querySelector(s); document.querySelector('dialog')?.close();
  const mute = q('.ch[data-t="1"] .mute'); mute.click(); const muted = mute.getAttribute('aria-pressed'); mute.click();
  await P.armT(2); const armed = q('.ch[data-t="2"] .sel').getAttribute('aria-pressed');
  return { muted, armed, pan: q('.ch[data-t="0"] .kn[data-k="pan"]').getAttribute('aria-valuetext'), lvl: q('.ch[data-t="0"] .fd').getAttribute('aria-valuetext'),
    msg: q('#msg').getAttribute('role'), ctr: q('#ctr').getAttribute('aria-label'), vuHidden: q('.vu svg').getAttribute('aria-hidden'), leds: q('#leds').getAttribute('aria-label') };
});
check('accessibility: mute and arm report pressed state', ax.muted === 'true' && ax.armed === 'true', `${ax.muted} / ${ax.armed}`);
check('accessibility: knobs and faders read as words', ax.pan === 'center' && /%$/.test(ax.lvl), `${ax.pan}, ${ax.lvl}`);
check('accessibility: messages announced, counter and status labeled', ax.msg === 'status' && /^Tape counter \d/.test(ax.ctr) && ax.vuHidden === 'true' && /^Deck: .*Open deck settings$/.test(ax.leds), `${ax.ctr} · ${ax.leds}`);

// Performance: the draw loop sleeps when nothing moves and wakes on any action; undo memory is capped
const perf = await page.evaluate(async () => {
  const P = window.__p, wait = ms => new Promise(r => setTimeout(r, ms)); P.stop(); document.querySelector('.ch[data-t="2"] .sel').click(); await wait(200);
  let frames = 0; const raf = requestAnimationFrame; window.requestAnimationFrame = f => { frames++; return raf(f); };
  await wait(1500); const idle = frames; frames = 0; await P.play(false); await wait(1000); const busy = frames; P.stop(); window.requestAnimationFrame = raf;
  return { idle, busy };
});
check('idle deck stops redrawing; playback redraws every frame', perf.idle <= 6 && perf.busy >= 20, `${perf.idle} frames idle in 1.5 s, ${perf.busy} playing in 1 s`);
check('undo memory is capped', /UNDO_MAX=10\*60\*48000/.test(html) && /pushUndo/.test(html) && !/undoStack\.push\(/.test(html.replace('function pushUndo(op){undoStack.push(op)', '')));
check('Firefox sample-rate mismatch is caught with a message', /can’t record from this input/.test(html));

// Next track returns to zero; count-in length; tap tempo
const flow = await page.evaluate(async () => {
  const P = window.__p, wait = ms => new Promise(r => setTimeout(r, ms)), sel = t => document.querySelector(`.ch[data-t="${t}"] .sel`), out = {};
  document.querySelector('dialog')?.close(); P.stop(); for (let t = 0; t < 4; t++) if (document.querySelector(`.ch[data-t="${t}"] .sel`).classList.contains('on')) sel(t).click();
  await wait(100); P.S.click = false; P.S.rtzArm = true; P.seek(0);
  sel(0).click(); await wait(200); await P.play(true); await wait(1200); P.stop(); await wait(1500);
  out.posAfterTake = +document.getElementById('ctr').getAttribute('aria-label').match(/[\d:.]+$/)[0].split(':')[1];
  sel(1).click(); await wait(200); out.posAfterArm = document.getElementById('ctr').getAttribute('aria-label');
  sel(1).click(); P.S.rtzArm = false; sel(0).click(); await wait(200); await P.play(true); await wait(800); P.stop(); await wait(1500);
  sel(2).click(); await wait(200); out.keptPos = document.getElementById('ctr').getAttribute('aria-label'); sel(2).click(); P.S.rtzArm = true;
  P.seek(0); P.S.click = true; P.S.countBars = 2; P.S.bpm = 120; await P.armT(3); const c0 = P.ctx.currentTime; await P.play(true); out.lead = +(P.T.t0 - c0).toFixed(2); P.stop(); await wait(1500);
  P.S.click = false; P.S.countBars = 1;
  P.openDeck(); await wait(100); const tap = document.getElementById('tap');
  for (let i = 0; i < 4; i++) { tap.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await wait(500); }
  out.bpm = P.S.bpm; out.tapLabel = tap.textContent; out.cin = [...document.querySelectorAll('#cin button')].map(b => b.textContent).join('|');
  document.querySelector('dialog').close(); P.S.bpm = 90; return out;
});
check('arming the next track after a take returns to zero', flow.posAfterTake > 0.5 && /0:00\.0$/.test(flow.posAfterArm), `${flow.posAfterTake} s → ${flow.posAfterArm}`);
check('return to zero can be turned off', !/0:00\.0$/.test(flow.keptPos), flow.keptPos);
check('2-bar count-in at 120 BPM waits 4 s', Math.abs(flow.lead - 4.06) < .1, `${flow.lead} s`);
check('count-in offers off, 1, 2 or 4 bars', flow.cin === 'Off|1 bar|2 bars|4 bars', flow.cin);
check('tap tempo: four taps 500 ms apart set 120 BPM', Math.abs(flow.bpm - 120) <= 2, `${flow.bpm} · "${flow.tapLabel}"`);

// Global controls: the gear opens Deck, and Help sits at the top of Deck
const gear = await page.evaluate(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), d = document.querySelector('dialog'); d.close();
  document.getElementById('gearb').click(); await wait(100); const title = document.getElementById('dt').textContent, first = document.querySelector('#dbody .sec')?.textContent;
  document.getElementById('d_help').click(); await wait(100); const help = document.getElementById('dt').textContent; d.close();
  return { title, first, help, label: document.getElementById('gearb').getAttribute('aria-label') };
});
check('gear button opens Deck, with Help at the top', gear.title === 'Deck' && gear.first === 'HELP' && gear.help === 'How it works', JSON.stringify(gear));

// iPhone Safari: install bar with the button icons, full steps, and it stays hidden once dismissed
const ios = await browser.newPage({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' });
await ios.goto(URL_); await ios.waitForFunction(() => window.__p); await ios.waitForTimeout(400);
const io = await ios.evaluate(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), d = document.querySelector('dialog'), q = s => document.querySelector(s);
  const intro = { icons: d.querySelectorAll('#dbody .ico').length, how: !!d.querySelector('#i_how') }; d.close();
  const bar = { shown: !q('#inb').hidden, icons: q('#inbgo').querySelectorAll('.ico').length };
  q('#inbgo').click(); await wait(100); const sheet = { title: q('#dt').textContent, steps: d.querySelectorAll('#dbody ol.steps li').length, text: q('#dbody').textContent }; d.close();
  q('#inbx').click(); return { intro, bar, sheet, gone: q('#inb').hidden, saved: window.__p.S.inbX };
});
check('iPhone: welcome screen shows the install path with button icons', io.intro.icons === 3 && io.intro.how, JSON.stringify(io.intro));
check('iPhone: install bar shows the ⋯ › Share › Add icons and opens the steps', io.bar.shown && io.bar.icons === 3 && io.sheet.title === 'Add to Home Screen' && io.sheet.steps === 4 && /Open as Web App/.test(io.sheet.text), JSON.stringify(io.bar));
check('iPhone: hiding the install bar is remembered', io.gone && io.saved === 1);
await ios.close();

// Android: install steps, latency warning and the install button
const and = await browser.newPage({ viewport: { width: 412, height: 900 }, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
await and.goto(URL_); await and.waitForFunction(() => window.__p); await and.waitForTimeout(300);
const an = await and.evaluate(async () => {
  const intro = document.getElementById('dbody').textContent; const ev = new Event('beforeinstallprompt'); let prompted = false;
  ev.prompt = () => { prompted = true; }; ev.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(ev);
  const btn = document.getElementById('i_in'); const shown = !btn.hidden; btn.click(); await new Promise(r => setTimeout(r, 50));
  return { chrome: /Chrome, tap ⋮ › Install app/.test(intro), lat: /Android phones add more delay/.test(intro), shown, prompted };
});
check('Android: intro gives Chrome install steps and the latency warning', an.chrome && an.lat, JSON.stringify(an));
check('Android: Install button appears and opens the install prompt', an.shown && an.prompted);
await and.close();

// Landing page: loads clean, links to the app without moving it, assets and share tags in place
const lp = await browser.newPage({ viewport: { width: 375, height: 812 } });
const lpErr = [];
lp.on('pageerror', e => lpErr.push(e.message)); lp.on('requestfailed', q => lpErr.push('failed ' + q.url()));
await lp.goto(URL_ + 'get/');
const lpr = await lp.evaluate(() => ({
  open: [...document.querySelectorAll('a.btn.def')].map(a => a.getAttribute('href')),
  og: document.querySelector('meta[property="og:image"]')?.content || '',
  panels: [...document.querySelectorAll('[data-panel]')].filter(x => !x.hidden).length,
  overflow: document.documentElement.scrollWidth - innerWidth,
  imgs: [...document.images].every(i => i.complete && i.naturalWidth > 0),
  latest: document.querySelector('#new .ver')?.dataset.ver, releases: document.querySelectorAll('#new .ver').length,
  iosIcons: document.querySelectorAll('[data-panel="phone"] .ico').length,
  callouts: document.querySelectorAll('#controls .co').length, legend: document.querySelectorAll('#controls .legend li').length,
}));
check('landing page: Open buttons go to the app at ../', lpr.open.filter(h => h === '../').length >= 2, lpr.open.join(' '));
check('landing page: share image is an absolute URL to an existing file', /^https:\/\/.+\/get\/og\.png$/.test(lpr.og) && fs.existsSync('app/get/og.png'), lpr.og);
check('landing page: one install panel shown', lpr.panels === 1);
check('landing page: images load, nothing wider than a phone', lpr.imgs && lpr.overflow <= 0, `overflow ${lpr.overflow}px`);
check('landing page: What’s New lists the current version first', lpr.latest === vApp, `${lpr.latest} / ${vApp}`);
check('landing page: every control callout has a matching entry', lpr.callouts === 12 && lpr.legend === 12, `${lpr.callouts} / ${lpr.legend}`);
check('landing page: iPhone steps show the ⋯, Share and Add icons', lpr.iosIcons >= 4, String(lpr.iosIcons));
check('landing page: What’s New shows only the two latest releases', lpr.releases === 2, String(lpr.releases));
check('landing page: no errors', lpErr.length === 0, lpErr.join(' | '));
check('service worker leaves /get/ to the network', /pathname\.includes\('\/get\/'\)/.test(sw));

await browser.close(); server.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
