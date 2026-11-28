// Browser tests: drive the real game in headless Chrome.
//   npm run test:browser          (set CHROME=/path/to/chrome if it isn't found)
// Uses only Node's built-ins and the Chrome DevTools protocol.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CANDIDATES = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
const CHROME = CANDIDATES.find(p => existsSync(p));
const URL = pathToFileURL(resolve(import.meta.dirname, '..', 'index.html')).href;
const sleep = ms => new Promise(r => setTimeout(r, ms));

let proc, profile, ws, send, ev;
async function open() {
  const port = 9400 + Math.floor(Math.random() * 400);
  profile = mkdtempSync(join(tmpdir(), 'scoundrels-chrome-'));
  proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=' + port, '--user-data-dir=' + profile, ...(process.platform === 'linux' ? ['--no-sandbox'] : []), 'about:blank'], { stdio: 'ignore' });
  let list;
  for (let i = 0; i < 60; i++) { try { list = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); if (list.find(t => t.type === 'page')) break; } catch {} await sleep(250); }
  const page = list.find(t => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r));
  let id = 0; const pend = {};
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; } };
  send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) throw new Error(expr + ' → ' + r.result.exceptionDetails.exception.description); return r.result && r.result.result && r.result.result.value; };
}
function close() { try { ws.close(); } catch {} try { proc.kill(); } catch {} try { rmSync(profile, { recursive: true, force: true }); } catch {} }

async function load(size, { tutorial = false } = {}) {
  await send('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: size[0] < 600 });
  await send('Page.navigate', { url: URL }); await sleep(800);
  await ev("localStorage.clear();" + (tutorial ? '' : "localStorage.setItem('scoundrels.tutorial','done');") + "location.reload()"); await sleep(1200);
  await ev("window.__errs=[]; addEventListener('error', e => __errs.push(e.message)); addEventListener('unhandledrejection', e => __errs.push(String(e.reason)))");
}
const click = sel => ev("(()=>{const e=document.querySelector(" + JSON.stringify(sel) + "); if(!e) throw new Error('no element ' + " + JSON.stringify(sel) + "); e.click(); return true})()");
const exists = sel => ev('!!document.querySelector(' + JSON.stringify(sel) + ')');
const text = sel => ev('(document.querySelector(' + JSON.stringify(sel) + ')||{}).textContent');
async function waitFor(sel, ms = 15000) { for (let t = 0; t < ms; t += 150) { if (await exists(sel)) return; await sleep(150); } throw new Error('timed out waiting for ' + sel); }
const errors = () => ev('window.__errs');
// is the tutorial box on top of an open modal?
const coachCoversModal = () => ev(`(()=>{ const c=document.getElementById('coach'), m=document.getElementById('modal');
  if (!c || c.classList.contains('hidden') || m.classList.contains('hidden')) return false;
  const a=c.getBoundingClientRect(), b=document.getElementById('modalBox').getBoundingClientRect();
  return !(a.right<=b.left || a.left>=b.right || a.bottom<=b.top || a.top>=b.bottom); })()`);
const coachStep = () => ev("(()=>{const c=document.querySelector('#coach:not(.hidden) .small'); return c ? c.textContent : null})()");

// play the rest of a heist: answer any prompt with its first option
async function finishHeist() {
  if (await exists('#skip')) await click('#skip');
  for (let i = 0; i < 200; i++) { if (await exists('#back')) break; await ev("(()=>{const b=document.querySelector('#prompt [data-k]'); if(b) b.click();})()"); await sleep(100); }
  await click('#back'); await sleep(200);
  await ev("(()=>{const b=document.querySelector('[data-ch]:not([disabled])'); if(b) b.click();})()"); await sleep(200);
  if (await exists('#close')) await click('#close'); await sleep(200);
}
async function fillDowntime() {
  await ev("document.querySelectorAll('[data-dt]').forEach(s=>{ const o=[...s.options].find(o=>o.value && !o.disabled); if(o){ s.value=o.value; s.dispatchEvent(new Event('change',{bubbles:true})); } })"); await sleep(200);
}
// watch the city's turn to the end (or press Done)
async function finishCityTurn() { await waitFor('[data-cc]'); await click('[data-cc=done]'); await waitFor('#next'); }

test('browser', { skip: !CHROME && 'Chrome not found (set CHROME=...)' }, async t => {
  await open();
  t.after(close);

  for (const [label, size] of [['desktop', [1440, 900]], ['small laptop', [1024, 700]], ['phone', [390, 844]]]) {
    await t.test('the tutorial walks through a whole cycle on ' + label + ' without covering the modal', async () => {
      await load(size, { tutorial: true });
      const covered = [];
      const check = async where => { if (await coachCoversModal()) covered.push(where); };
      assert.match(await coachStep(), /^1 \/ /);
      await click('#coachNext'); await sleep(150);
      await click('#coachNext'); await sleep(150);
      assert.match(await coachStep(), /^3 \/ /, 'factions step');
      assert.ok(await exists('#coachNext'), 'the factions step has a Next button');
      await click('[data-tab=factions]'); await sleep(150);
      assert.match(await coachStep(), /^4 \/ /);
      await click('[data-tab=jobs]'); await sleep(150);
      await click('#side [data-offer]'); await sleep(500);
      assert.match(await coachStep(), /^5 \/ /, 'planning step');
      await check('planning');
      await click('#go'); await sleep(500);
      await check('heist');
      if (await exists('#coachNext')) await click('#coachNext');
      await finishHeist();
      await check('after the heist');
      assert.match(await coachStep(), /^7 \/ /, 'downtime step');
      await fillDowntime();
      await click('#endDT'); await sleep(300);
      await check('downtime results');
      await click('#watch');
      await finishCityTurn();
      await check('the city moves');
      if (await exists('#coachNext')) await click('#coachNext');
      await click('#next'); await sleep(300);
      assert.match(await text('#phase b'), /Cycle 2/);
      assert.deepEqual(covered, [], 'the tutorial covered the modal at: ' + covered.join(', '));
      assert.deepEqual(await errors(), []);
    });
  }

  await t.test('a full cycle without the tutorial reaches cycle 2', async () => {
    await load([1440, 900]);
    assert.equal(await ev("document.querySelectorAll('#side [data-offer]').length"), 3);
    await click('#side [data-offer]'); await sleep(300);
    assert.ok(await ev("document.querySelectorAll('[data-role]').length === 3"), 'three roles to fill');
    await click('#go'); await sleep(300);
    await finishHeist();
    assert.match(await text('#phase b'), /downtime/);
    await fillDowntime();
    await click('#endDT'); await sleep(300);
    await click('#watch');
    await finishCityTurn();
    await click('#next'); await sleep(300);
    assert.match(await text('#phase b'), /Cycle 2/);
    assert.deepEqual(await errors(), []);
  });

  await t.test('the city\'s turn can be replayed with its moves highlighted', async () => {
    await load([1440, 900]);
    await click('#skipJob'); await sleep(300);
    await ev("(()=>{const b=document.querySelector('[data-ch]:not([disabled])'); if(b) b.click();})()"); await sleep(200);
    if (await exists('#close')) await click('#close');
    await click('#endDT'); await sleep(300);
    await click('#watch'); await sleep(600);
    assert.ok(await ev("document.querySelector('#mapsvg').classList.contains('replaying')"), 'the map fades back');
    assert.ok(await exists('#mapsvg .hlring'), 'the target is highlighted');
    await click('[data-cc=next]'); await sleep(200);
    assert.match(await text('#caption .ctr'), /^2 \//);
    await click('[data-cc=done]'); await waitFor('#next');
    await click('#replay'); await sleep(500);
    assert.ok(await exists('#mapsvg .hlring'), 'replay from the report');
    await click('[data-cc=done]'); await waitFor('#next');
    await click('#next'); await sleep(300);
    await click('#replayTurn'); await sleep(500);
    assert.match(await text('#caption .ctr'), /^1 \//, 'replay from the next cycle');
    await click('[data-cc=done]'); await waitFor('#replay');
    assert.ok(!(await exists('#next')), 'a replay doesn\'t start another cycle');
    await click('#close');
    assert.match(await text('#phase b'), /Cycle 2/);
    assert.deepEqual(await errors(), []);
  });

  await t.test('the map pans, zooms and opens a place', async () => {
    await load([1440, 900]);
    const before = await ev("document.querySelector('#mapsvg').getAttribute('viewBox')");
    const [x, y] = await ev("(()=>{const c=document.querySelector('#mapsvg .pin[data-loc=\"saltquay.1\"] .pdot').getBoundingClientRect(); return [c.x+c.width/2, c.y+c.height/2]})()");
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); await sleep(300);
    assert.match(await text('#tabs .on, #tabs button.on') || await text('#side'), /Saltquay|SALTQUAY/i);
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 720, y: 450, deltaX: 0, deltaY: -400 }); await sleep(200);
    assert.notEqual(await ev("document.querySelector('#mapsvg').getAttribute('viewBox')"), before, 'zoomed');
    assert.deepEqual(await errors(), []);
  });

  await t.test('feedback builds a GitHub issue with the run summary', async () => {
    await load([1440, 900]);
    await click('#btnFeedback'); await sleep(200);
    await ev("(()=>{const t=document.querySelector('[data-q=\"0\"]'); t.value='Clear enough'; t.dispatchEvent(new Event('input'));})()");
    const href = await ev("document.querySelector('#ghFb').href");
    assert.match(href, /^https:\/\/github\.com\/fluke\/scoundrels\/issues\/new/);
    assert.match(decodeURIComponent(href), /Clear enough/);
    assert.match(decodeURIComponent(href), /Scoundrels \d/);
  });

  await t.test('phone: the tab bar switches between map, crew, jobs and log', async () => {
    await load([390, 844]);
    for (const [m, sel] of [['crew', '.panel.left'], ['side', '.panel.right'], ['log', '.panel.bottom']]) {
      await click('#mtabs [data-m=' + m + ']'); await sleep(150);
      assert.ok(await ev("getComputedStyle(document.querySelector('" + sel + "')).display !== 'none'"), m + ' sheet shows');
    }
    assert.deepEqual(await errors(), []);
  });
});
