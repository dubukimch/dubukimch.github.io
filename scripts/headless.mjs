// A small driver for a locally installed Chrome or Edge over the DevTools protocol.
// No npm packages (Node 22+ global WebSocket). Animation frames run in headless mode,
// so scroll-linked motion and canvas scenes can be checked without a visible window.
//
//   import { launch } from '../scripts/headless.mjs';
//   const page = await launch();                       // {reduceMotion: true} to test the still edition
//   await page.open('http://127.0.0.1:5190/Game/', {width: 1440, height: 900});
//   await page.scroll(1200);                           // scrolls and waits for two frames
//   const p = await page.eval(`getComputedStyle(document.querySelector('[data-scene]')).getPropertyValue('--p')`);
//   await page.shot('.local-preview/check/game-1200.png');
//   console.log(page.problems());                      // console errors, exceptions, failed requests
//   await page.close();
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const BROWSERS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function launch({ reduceMotion = false, executable = BROWSERS.find(existsSync) } = {}) {
  if (!executable) throw new Error('Chrome or Edge was not found');
  const profile = mkdtempSync(join(tmpdir(), 'portfolio-headless-'));
  const flags = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars', '--no-first-run',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'];
  if (reduceMotion) flags.splice(-1, 0, '--force-prefers-reduced-motion');
  const browser = spawn(executable, flags, { stdio: 'ignore', windowsHide: true });

  let address;
  for (let i = 0; i < 75 && !address; i += 1) {
    try {
      const port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split(/\s+/)[0];
      const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      address = targets.find(target => target.type === 'page')?.webSocketDebuggerUrl;
    } catch { /* still starting */ }
    if (!address) await sleep(200);
  }
  if (!address) { browser.kill(); throw new Error('The browser did not start'); }

  const socket = new WebSocket(address);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  let serial = 0;
  const pending = new Map(), events = [];
  socket.addEventListener('message', message => {
    const data = JSON.parse(message.data);
    if (data.id && pending.has(data.id)) { pending.get(data.id)(data); pending.delete(data.id); }
    else if (data.method) events.push(data);
  });
  const send = (method, params = {}) => new Promise(resolve => {
    serial += 1;
    pending.set(serial, resolve);
    socket.send(JSON.stringify({ id: serial, method, params }));
  });
  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await send(domain + '.enable');

  async function evaluate(expression) {
    const reply = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (reply.result?.exceptionDetails) {
      const details = reply.result.exceptionDetails;
      throw new Error(details.exception?.description || details.text);
    }
    return reply.result?.result?.value;
  }
  const frames = (count = 2) => evaluate(`new Promise(done => { let left = ${count}; (function next() { left-- > 0 ? requestAnimationFrame(next) : done(true); })(); })`);

  return {
    send, sleep, frames, eval: evaluate,
    /** Load a page at a viewport size and wait for the load event and web fonts. */
    async open(url, { width = 1440, height = 900, mobile = false, scale = 1, settle = 400 } = {}) {
      events.length = 0;
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
      await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
      await send('Page.navigate', { url });
      for (let i = 0; i < 150 && !events.some(event => event.method === 'Page.loadEventFired'); i += 1) await sleep(100);
      await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true');
      await sleep(settle);
    },
    /** Jump to a scroll offset (pixels, or a 0–1 fraction of the page) and let frames run. */
    async scroll(y, settle = 250) {
      await evaluate(`(() => { const max = document.documentElement.scrollHeight - innerHeight; const y = ${y}; scrollTo({top: y > 0 && y <= 1 ? y * max : y, behavior: 'instant'}); })()`);
      await frames(3);
      await sleep(settle);
    },
    /** Wheel-scroll like a visitor, in steps, so scroll listeners see intermediate positions. */
    async wheel(total, { step = 120, x = 400, y = 400, pause = 16 } = {}) {
      for (let moved = 0; Math.abs(moved) < Math.abs(total); moved += Math.sign(total) * step) {
        await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: Math.sign(total) * step });
        await sleep(pause);
      }
      await frames(3);
    },
    async mouse(type, x, y, extra = {}) {
      await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
    },
    async key(key, type = 'keyDown', extra = {}) {
      await send('Input.dispatchKeyEvent', { type, key, code: extra.code || key, ...extra });
    },
    /** Save a PNG (or JPEG by extension) of the viewport, or of the whole page. */
    async shot(file, { fullPage = false, quality = 80 } = {}) {
      const jpeg = /\.jpe?g$/i.test(file);
      const reply = await send('Page.captureScreenshot', { format: jpeg ? 'jpeg' : 'png', quality: jpeg ? quality : undefined, captureBeyondViewport: fullPage });
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(reply.result.data, 'base64'));
      return file;
    },
    /** Console errors, uncaught exceptions and failed or 4xx/5xx requests since open(). */
    problems() {
      const found = [];
      for (const event of events) {
        const p = event.params;
        if (event.method === 'Runtime.exceptionThrown') found.push('exception: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text));
        else if (event.method === 'Runtime.consoleAPICalled' && p.type === 'error') found.push('console: ' + p.args.map(arg => arg.value ?? arg.description).join(' '));
        else if (event.method === 'Log.entryAdded' && p.entry.level === 'error') found.push('log: ' + p.entry.text + ' ' + (p.entry.url || ''));
        else if (event.method === 'Network.loadingFailed' && !p.canceled) found.push('failed: ' + p.errorText + ' ' + p.requestId);
        else if (event.method === 'Network.responseReceived' && p.response.status >= 400) found.push(p.response.status + ': ' + p.response.url);
      }
      return found;
    },
    async close() {
      try { await send('Browser.close'); } catch { /* already gone */ }
      socket.close();
      browser.kill();
      await sleep(300);
      try { rmSync(profile, { recursive: true, force: true }); } catch { /* the profile is in the temp folder */ }
    },
  };
}
