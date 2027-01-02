#!/usr/bin/env node
/* PULSE smoke test — drives the real page in headless Chrome/Edge over CDP.
   No dependencies. Run with: node tests/smoke.mjs
   Override the browser binary with PULSE_BROWSER=/path/to/chrome. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(path.join(ROOT, 'index.html')).href;

function findBrowser() {
  const candidates = [
    process.env.PULSE_BROWSER,
    process.platform === 'win32' && 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    process.platform === 'win32' && 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    process.platform === 'win32' && 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const p of candidates) if (fs.existsSync(p)) return p;
  throw new Error('No Chromium-based browser found. Set PULSE_BROWSER=/path/to/chrome.');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = findBrowser();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pulse-smoke-'));
const port = 9400 + Math.floor(Math.random() * 400);

const proc = spawn(browser, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--window-size=1280,820', PAGE,
], { stdio: 'ignore' });

let ws;
let id = 0;
const pending = new Map();
const pageErrors = [];

async function connect() {
  let target = null;
  for (let i = 0; i < 80 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      target = list.find((t) => t.type === 'page' && t.url.startsWith('file:'));
    } catch (e) { /* not ready yet */ }
    if (!target) await sleep(200);
  }
  if (!target) throw new Error('Could not reach the browser page');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown') pageErrors.push(m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      pageErrors.push(m.params.args.map((a) => a.value).join(' '));
    }
  };
}

const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id;
  pending.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method, params }));
});

const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + JSON.stringify(r.exceptionDetails.exception?.description));
  return r.result.value;
};

const key = (k, extra = {}) =>
  ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, ...${JSON.stringify(extra)} }))`);

let failed = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
  if (!cond) failed++;
};

try {
  await connect();
  await send('Runtime.enable');
  await send('Page.enable');

  for (let i = 0; i < 80; i++) {
    if (await ev(`document.querySelectorAll('.preset-chip').length`)) break;
    await sleep(150);
  }

  check('welcome card shown on first run', await ev(`!document.getElementById('welcome').hidden`));
  await ev(`document.getElementById('welcome-start').click()`);
  await sleep(200);
  check('welcome card dismisses', await ev(`document.getElementById('welcome').hidden`));

  check('14 built-in presets', (await ev(`document.querySelectorAll('.preset-chip').length`)) === 14);
  check('12 base palettes', (await ev(`document.querySelectorAll('.swatch:not(.add-swatch)').length`)) === 12);

  await ev(`[...document.querySelectorAll('.preset-chip')].find(b => b.textContent === 'Nova').click()`);
  await sleep(500);
  check('preset applies field + palette', (await ev(`[...document.querySelectorAll('#field-mode button')].findIndex(b => b.classList.contains('active'))`)) === 5);
  check('preset applies palette swatch', (await ev(`[...document.querySelectorAll('.swatch')].findIndex(s => s.classList.contains('active'))`)) === 8);

  await ev(`document.getElementById('btn-undo').click()`);
  await sleep(500);
  check('undo restores previous state', (await ev(`[...document.querySelectorAll('#field-mode button')].findIndex(b => b.classList.contains('active'))`)) === 0);

  const seedBefore = await ev(`document.getElementById('inp-seed').value`);
  await ev(`document.getElementById('btn-seed-next').click()`);
  await sleep(200);
  check('seed stepper increments', Number(await ev(`document.getElementById('inp-seed').value`)) === Number(seedBefore) + 1);

  await key('x');
  await sleep(300);
  check('shuffle toast', (await ev(`document.getElementById('toast').textContent`)).startsWith('Shuffled'));

  await key('?');
  await sleep(200);
  check('help overlay opens with ?', await ev(`!document.getElementById('help').hidden`));
  check('help includes backup controls', await ev(`!!document.getElementById('btn-backup') && !!document.getElementById('btn-restore')`));
  await key('Escape');
  await sleep(200);
  check('help closes with Escape', await ev(`document.getElementById('help').hidden`));

  await ev(`document.getElementById('btn-export').click()`);
  await sleep(200);
  check('export menu has 10 actions', (await ev(`document.querySelectorAll('#export-menu button').length`)) === 10);
  await ev(`document.querySelector('#export-menu button[data-action="signature"]').click()`);
  check('signature toggles on', (await ev(`document.getElementById('sig-state').textContent`)) === 'On');
  await ev(`document.querySelector('#export-menu button[data-action="signature"]').click()`);
  check('signature toggles off', (await ev(`document.getElementById('sig-state').textContent`)) === 'Off');
  await ev(`document.body.click()`);

  await ev(`document.querySelector('#panel-tabs button[data-tab="look"]').click()`);
  await sleep(150);
  check('tab navigation switches page', await ev(`document.querySelector('.tab-page[data-page="look"]').hidden === false`));
  check('12 labelled sliders', (await ev(`document.querySelectorAll('input[type=range][aria-label]').length`)) === 12);

  const symBefore = await ev(`[...document.querySelectorAll('#symmetry-mode button')].findIndex(b => b.classList.contains('active'))`);
  await key('m');
  await sleep(150);
  const symAfter = await ev(`[...document.querySelectorAll('#symmetry-mode button')].findIndex(b => b.classList.contains('active'))`);
  check('M cycles symmetry', symAfter === (symBefore + 1) % 4);

  await ev(`document.querySelector('.preset-chip').dispatchEvent(new PointerEvent('pointerenter'))`);
  await sleep(600);
  check('preset hover preview appears', await ev(`!document.getElementById('preset-preview').hidden`));
  await ev(`document.querySelector('.preset-chip').dispatchEvent(new PointerEvent('pointerleave'))`);

  const seedBeforeStar = await ev(`document.getElementById('inp-seed').value`);
  await ev(`document.getElementById('btn-seed-star').click()`);
  await sleep(150);
  check('star adds a seed favourite', (await ev(`document.querySelectorAll('.seed-fav').length`)) === 1);
  await ev(`document.querySelector('.seed-fav').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`);
  await sleep(150);
  check('right-click removes the favourite', (await ev(`document.querySelectorAll('.seed-fav').length`)) === 0, 'seed ' + seedBeforeStar);

  await ev(`document.querySelector('.swatch.add-swatch').click()`);
  await sleep(150);
  check('palette builder opens', await ev(`!document.getElementById('palette-builder').hidden`));
  await ev(`document.getElementById('pb-add').click()`);
  await sleep(250);
  check('custom palette added', (await ev(`document.querySelectorAll('.swatch:not(.add-swatch)').length`)) === 13);
  await ev(`(() => { const s = document.querySelectorAll('.swatch'); s[s.length - 2].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); })()`);
  await sleep(250);
  check('custom palette removed', (await ev(`document.querySelectorAll('.swatch:not(.add-swatch)').length`)) === 12);

  await ev(`document.getElementById('btn-play').click()`);
  await sleep(150);
  check('pause toggles status text', (await ev(`document.getElementById('fps').textContent`)) === 'paused');
  await ev(`document.getElementById('btn-play').click()`);

  check('no console errors', pageErrors.length === 0, pageErrors.join(' | ').slice(0, 200));
} catch (e) {
  failed++;
  console.error('FAIL  smoke test crashed:', e.message);
} finally {
  try { ws && ws.close(); } catch (e) { /* ignore */ }
  try { proc.kill(); } catch (e) { /* ignore */ }
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* ignore */ }
}

console.log(failed ? `\n${failed} check(s) failed` : '\nAll smoke checks passed');
process.exit(failed ? 1 : 0);
