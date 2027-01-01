// Print the editorial layout with the same Pretendard face used by the portfolio.
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {launch} from '../headless.mjs';

const [input, output, map] = process.argv.slice(2);
const browser = await launch();
try {
  await browser.send('Emulation.setEmulatedMedia', {media:'print'});
  await browser.send('Network.disable');
  await browser.open(pathToFileURL(input).href, {width:1122,height:794,settle:0});
  console.log("Checking print layout");
  const details = await browser.eval(`(async () => {
    await document.fonts.ready;
    const errors = [], links = [];
    if (![...document.fonts].some(f => f.status === 'loaded')) errors.push('Pretendard');
    // Encode the embedded photographs as JPEG to keep the complete PDF email-friendly.
    const resolutions = new Map();
    for (const img of document.images) {
      const {width, height} = img.getBoundingClientRect();
      const scale = Math.max(width/img.naturalWidth, height/img.naturalHeight)*1.9;
      resolutions.set(img.dataset.asset,Math.min(1,Math.max(scale,resolutions.get(img.dataset.asset)||0)));
    }
    const photos = new Map();
    for (const img of document.images) {
      await img.decode();
      if (img.dataset.asset === 'assembly-floor') continue;
      if (!photos.has(img.dataset.asset)) {
        const c = document.createElement('canvas');
        const factor = resolutions.get(img.dataset.asset);
        c.width = Math.round(img.naturalWidth*factor); c.height = Math.round(img.naturalHeight*factor);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0,0,c.width,c.height);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img,0,0,c.width,c.height);
        photos.set(img.dataset.asset,c.toDataURL('image/jpeg',.84));
      }
      img.src = photos.get(img.dataset.asset);
    }
    await Promise.all([...document.images].map(i=>i.decode()));
    for (const h of document.querySelectorAll('[data-fit]')) {
      const start = parseFloat(getComputedStyle(h).fontSize);
      for (let s=start; h.scrollWidth>h.clientWidth+1 && s>start*.75; s-=.5)
        h.style.fontSize=(s-.5)+'px';
    }
    for (const page of document.querySelectorAll('section')) {
      const box = page.getBoundingClientRect();
      for (const a of page.querySelectorAll('[data-go]')) {
        const r = a.getBoundingClientRect();
        links.push({page:page.id, target:a.dataset.go, rect:[
          (r.x-box.x)/box.width,1-(r.bottom-box.y)/box.height,
          (r.right-box.x)/box.width,1-(r.y-box.y)/box.height]});
      }
      for (const el of page.querySelectorAll('main, article, .art, [data-fit], figure, .feature, .playlist, .result, .note, .parts, .part, .part p, figcaption, nav, h2')) {
        if (el.scrollHeight>el.clientHeight+2 || el.scrollWidth>el.clientWidth+2)
          errors.push([page.id,el.tagName,el.className,el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth]);
      }
      const result = page.querySelector('.result'), parts = page.querySelector('.parts');
      if (result && result.getBoundingClientRect().top-parts.getBoundingClientRect().bottom < 10)
        errors.push([page.id,'insufficient clearance before result',result.getBoundingClientRect().top-parts.getBoundingClientRect().bottom]);
      if (page.querySelector('main').getBoundingClientRect().bottom>page.querySelector('footer').getBoundingClientRect().top)
        errors.push([page.id,'footer overlap']);
    }
    return {links,errors};
  })()`);
  const issues = [...details.errors, ...browser.problems()];
  if (issues.length) throw new Error(JSON.stringify(issues));
  console.log("Exporting PDF");
  const pdf = await browser.send('Page.printToPDF', {
    printBackground:true, preferCSSPageSize:true, displayHeaderFooter:false,
    marginTop:0, marginBottom:0, marginLeft:0, marginRight:0, generateTaggedPDF:false, transferMode:'ReturnAsStream'
  });
  const handle = pdf.result?.stream;
  if (!handle) throw new Error(JSON.stringify(pdf.error));
  const chunks = [];
  for (;;) {
    const {result} = await browser.send('IO.read', {handle, size:262144});
    chunks.push(Buffer.from(result.data, result.base64Encoded ? 'base64' : 'utf8'));
    if (result.eof) break;
  }
  await browser.send('IO.close',{handle});
  writeFileSync(output,Buffer.concat(chunks));
  writeFileSync(map,JSON.stringify(details.links));
} finally {
  await browser.close();
}
