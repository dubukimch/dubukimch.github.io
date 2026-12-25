// Capture the published pages that the job-application PDF shows, guide text included.
//   node scripts/career-pdf/capture.mjs            (all)
//   node scripts/career-pdf/capture.mjs oee farm   (only names that start with these)
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {launch} from '../headless.mjs';

const SITE = process.env.PORTFOLIO_SITE || 'https://dubukimch.github.io/';
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'captures');
const WIDTH = 1040, HEIGHT = 650, SCALE = 1.6;

// name: [path, shot]. shot {} is the first screen, {y} a scroll offset,
// {clip, to} the page area from one element to the bottom of another.
const demo = {clip: '#instrument'};
const PAGES = {
  '': {home: {}},
  'Industry/': {industry: {}},
  'Industry/industrial-ai-assistant/': {assistant: {}, 'assistant-demo': demo},
  'Industry/OEEAnalyzer/': {oee: {}, 'oee-demo': demo},
  'Industry/IIoT.Gateway.Solution/': {gateway: {}, 'gateway-demo': demo},
  'Industry/TwinForge/': {twin: {}, 'twin-demo': demo},
  'Industry/DataNexus-Analytics/': {data: {}, 'data-demo': demo},
  'Industry/PLC_Simulation/': {plc: {}, 'plc-demo': demo},
  'Industry/Industrial.AssetHub/': {asset: {}, 'asset-demo': demo},
  'TeamProject/SORIBIT/': {soribit: {y: 1200}, 'soribit-field': {clip: '#field h2', to: '#field .sb-stats', pad: 28}},
  'TeamProject/smart-farm/': {farm: {y: 1200}, 'farm-3d': {y: 3300}},
  'Game/': {game: {}},
  'Vedio/': {vedio: {}},
};

const only = process.argv.slice(2);
const wanted = name => !only.length || only.some(prefix => name.startsWith(prefix));
const browser = await launch();
const size = height => browser.send('Emulation.setDeviceMetricsOverride',
  {width: WIDTH, height, deviceScaleFactor: SCALE, mobile: false});
try {
  mkdirSync(OUT, {recursive: true});
  for (const [path, shots] of Object.entries(PAGES)) {
    if (!Object.keys(shots).some(wanted)) continue;
    await browser.open(SITE + path, {width: WIDTH, height: HEIGHT, scale: SCALE, settle: 2500});
    for (const [name, shot] of Object.entries(shots)) {
      if (!wanted(name)) continue;
      const params = {format: 'webp', quality: 88};
      if (shot.clip) {
        // A taller window brings the whole area on screen so that its entrance motion has run.
        await size(1100);
        const box = await browser.eval(`(() => {
          const from = document.querySelector(${JSON.stringify(shot.clip)});
          const to = document.querySelector(${JSON.stringify(shot.to || shot.clip)});
          if (!from || !to) return null;
          const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
          return {top: a.top + scrollY, bottom: b.bottom + scrollY};
        })()`);
        if (!box) throw new Error(`${name}: ${shot.clip} was not found on ${path}`);
        const pad = shot.pad || 0;
        await browser.scroll(Math.max(0, box.top - 120), 1500);
        params.clip = {x: 0, y: box.top - pad, width: WIDTH, height: box.bottom - box.top + pad * 2, scale: 1};
        params.captureBeyondViewport = true;
      } else {
        await size(HEIGHT);
        await browser.scroll(shot.y || 0, 1500);
      }
      const reply = await browser.send('Page.captureScreenshot', params);
      if (!reply.result?.data) throw new Error(`${name}: ${JSON.stringify(reply.error)}`);
      writeFileSync(join(OUT, name + '.webp'), Buffer.from(reply.result.data, 'base64'));
      console.log(name);
    }
    const issues = browser.problems();
    if (issues.length) console.warn(path, issues);
  }
} finally {
  await browser.close();
}
