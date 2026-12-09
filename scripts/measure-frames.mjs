// node scripts/measure-frames.mjs <full url...> [--mobile]
// Frame pacing and main-thread load, idle and while wheel-scrolling, at 1x and 4x CPU throttle.
// Pass full URLs (http://127.0.0.1:5201/Game/): Git Bash rewrites bare "/path" arguments.
import { launch } from './headless.mjs';

const args = process.argv.slice(2);
const mobile = args.includes('--mobile');
const urls = args.filter(arg => arg.startsWith('http'));
const page = await launch();
await page.send('Performance.enable');
const metrics = async () => Object.fromEntries((await page.send('Performance.getMetrics')).result.metrics.map(m => [m.name, m.value]));
const measure = ms => page.eval(`new Promise(done => { const gaps = []; let last = performance.now(); const end = last + ${ms};
  (function tick(now) { gaps.push(now - last); last = now; now < end ? requestAnimationFrame(tick) : done((() => { gaps.shift(); gaps.sort((a, b) => a - b);
    return { fps: +(gaps.length * 1000 / ${ms}).toFixed(0), p95: +gaps[Math.floor(gaps.length * .95)].toFixed(0), max: +gaps.at(-1).toFixed(0), over33: gaps.filter(g => g > 34).length }; })()); })(last); })`);
async function busy(run) {
  const before = await metrics(), began = Date.now();
  const result = await run();
  const after = await metrics(), wall = (Date.now() - began) / 1000;
  const share = name => Math.round((after[name] - before[name]) / wall * 100);
  return { ...result, task: share('TaskDuration') + '%', script: share('ScriptDuration') + '%', style: share('RecalcStyleDuration') + '%', layout: share('LayoutDuration') + '%' };
}
for (const url of urls) {
  for (const rate of [1, 4]) {
    await page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await page.open(url, mobile ? { width: 390, height: 844, mobile: true, settle: 1500 } : { width: 1440, height: 900, settle: 1500 });
    await page.send('Emulation.setCPUThrottlingRate', { rate });
    const idle = await busy(() => measure(2000));
    const height = await page.eval('document.documentElement.scrollHeight - innerHeight');
    let scrolling = null;
    if (height > 200) {
      scrolling = await busy(async () => {
        const run = measure(4000);
        await page.wheel(Math.min(height, 12000), { step: 100, pause: 30, x: 200, y: 450 });
        return run;
      });
    }
    console.log(new URL(url).pathname, 'cpu×' + rate, '\n   idle  ', JSON.stringify(idle), '\n   scroll', JSON.stringify(scrolling), 'height', height, page.problems().slice(0, 2).join(' | '));
  }
}
await page.close();
