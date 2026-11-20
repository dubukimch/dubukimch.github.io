// Capture full-page screenshots of every portfolio page at desktop and mobile widths and
// report console errors, failed requests and horizontal overflow. No npm packages: it drives
// a locally installed Chrome/Edge through the DevTools protocol (Node 22+ global WebSocket).
// Usage: node scripts/capture-portfolio.mjs [baseUrl] [outDir]
//   (start `python scripts/serve-local.py --port 5190` first)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const base = process.argv[2] || 'http://127.0.0.1:5190';
const out = process.argv[3] || '.local-preview/2026-11-20';
mkdirSync(out, { recursive: true });
const browsers = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const exe = browsers.find(existsSync);
const pages = ['/', '/Game/', '/Game/dokebi-punch-fight/', '/Game/dokebi-punch-aos/', '/Game/Rythm2D_Game/', '/Industry/', '/Industry/PLC_Simulation/', '/Industry/IIoT.Gateway.Solution/', '/Industry/TwinForge/', '/Industry/OEEAnalyzer/', '/Industry/DataNexus-Analytics/', '/Industry/industrial-ai-assistant/', '/Industry/Industrial.AssetHub/', '/side-project/', '/side-project/SORIBIT/', '/side-project/smart-farm/', '/no-such-page/', '/game/', '/plc-simulation.html'];
const viewports = [{ name: 'desktop', width: 1440, height: 900, mobile: false, scale: 0.6 }, { name: 'mobile', width: 390, height: 844, mobile: true, scale: 1 }];

const port = 9333;
const proc = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(tmpdir(), 'portfolio-capture-profile')}`, '--force-prefers-reduced-motion', '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 50; i += 1) {
    try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const t = list.find((x) => x.type === 'page'); if (t) return t.webSocketDebuggerUrl; } catch { /* starting */ }
    await sleep(200);
  }
  throw new Error('browser did not start');
}

const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0; const waiting = new Map(); const events = [];
ws.addEventListener('message', (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); } else if (msg.method) events.push(msg);
});
const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable');

const report = [];
for (const vp of viewports) {
  await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile });
  for (const path of pages) {
    events.length = 0;
    await send('Page.navigate', { url: base + path });
    for (let i = 0; i < 100 && !events.some((e) => e.method === 'Page.loadEventFired'); i += 1) await sleep(100);
    const probe = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
      document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; });
      await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 8000); })));
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
      scrollTo(0, 0);
      await Promise.all([...document.images].map((i) => i.decode().catch(() => 0)));
      await new Promise((r) => setTimeout(r, 600));
      return { title: document.title, h1: document.querySelectorAll('h1').length, broken: [...document.images].filter((i) => i.naturalWidth === 0).map((i) => i.getAttribute('src')),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, height: document.documentElement.scrollHeight, final: location.pathname };
    })()` });
    const v = probe.result.result.value;
    const errors = events.filter((e) => (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') || e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'))
      .map((e) => e.params.entry?.text || e.params.exceptionDetails?.text || JSON.stringify(e.params.args?.map((a) => a.value)));
    const failed = events.filter((e) => e.method === 'Network.responseReceived' && e.params.response.status >= 400 && !e.params.response.url.endsWith('/no-such-page/')).map((e) => `${e.params.response.status} ${e.params.response.url}`);
    const h = Math.min(v.height, 16000);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 72, captureBeyondViewport: true, clip: { x: 0, y: 0, width: vp.width, height: h, scale: vp.scale } });
    const file = `${vp.name}-${(path.replace(/\//g, '_').replace(/^_|_$/g, '') || 'home')}.jpg`;
    writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'));
    report.push({ viewport: vp.name, path, final: v.final, title: v.title, h1: v.h1, broken: v.broken, overflow: v.overflow, errors, failed, file });
  }
}
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 1));
const bad = report.filter((r) => r.broken.length || r.overflow > 0 || r.errors.length || r.failed.length || r.h1 !== 1);
console.log(`${report.length} captures → ${out}; problems: ${bad.length}`);
for (const r of bad) console.log(JSON.stringify(r));
ws.close(); proc.kill();
