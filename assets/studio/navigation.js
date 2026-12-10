/* Page transitions for every page (loaded in <head>, not deferred).
   1. CityWarp: the city's black-hole tunnel. CityWarp.go(url, {x, y, color}) zooms <main> into
      the pressed point, opens a tunnel there, warms the HTTP cache for the next page and then
      navigates. A one-shot sessionStorage mark lets the arriving page put the same tunnel, at the
      same phase, over itself before its first paint and open it once the page is ready.
   2. Elsewhere, same-origin View Transitions carry a visible project still across the jump. */
(() => {
  const KEY = 'city-warp';
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const RINGS = 6, STREAKS = 16, STREAK_LOOP = 940;
  const LEAVE_MIN = 650, WARM_MAX = 3000, STALE = 8000;
  const ARRIVE_MAX = 2500, TUNNEL_MIN = 1000, OPEN_TIME = 920;
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const capped = (promise, ms) => Promise.race([Promise.resolve(promise).catch(() => {}), wait(ms)]);

  /* Pixel sprites for the glows (stepped like the city's pixel art). */
  function sprite(size, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const pen = canvas.getContext('2d'), image = pen.createImageData(size, size);
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
      const d = Math.hypot(x + .5 - size / 2, y + .5 - size / 2) / (size / 2);
      image.data.set(paint(d), (y * size + x) * 4);
    }
    pen.putImageData(image, 0, 0);
    return `url("${canvas.toDataURL()}")`;
  }
  function rgb(color) {
    const pen = document.createElement('canvas').getContext('2d');
    pen.fillStyle = color;
    pen.fillRect(0, 0, 1, 1);
    return [...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  }
  const INK = [4, 5, 11];
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  function tunnel(mode, color, age) {
    const el = document.createElement('div');
    el.className = 'warp warp-' + mode;
    el.setAttribute('aria-hidden', 'true');
    const tone = rgb(color), light = mix(tone, [255, 255, 255], .55);
    el.style.setProperty('--warp-color', `rgb(${tone})`);
    el.style.setProperty('--warp-light', `rgb(${light})`);
    el.style.setProperty('--warp-age', String(Math.round(age)));
    el.style.setProperty('--warp-glow-img', sprite(24, d => [...mix(INK, tone, Math.max(0, Math.ceil((1 - d) * 5) / 5) * .4), 255]));
    el.style.setProperty('--warp-core-img', sprite(24, d =>
      d < .22 ? [255, 255, 255, 255] : d < .42 ? [...light, 255] : d < .62 ? [...tone, 210] : d < .82 ? [...tone, 90] : d < 1 ? [...tone, 32] : [0, 0, 0, 0]));
    let html = '<div class="warp-hole"><i class="warp-glow"></i>';
    if (mode === 'leave') {
      el.style.setProperty('--warp-veil-img', sprite(48, d => [3, 4, 10, Math.round(Math.min(1, Math.max(0, (d - .08) / .62)) * 235)]));
      html = '<i class="warp-veil"></i>' + html;
    }
    for (let i = 0; i < RINGS; i += 1) html += `<i class="warp-ring" style="--warp-i:${i}"></i>`;
    for (let i = 0; i < STREAKS; i += 1) {
      const angle = i * 360 / STREAKS + ((i * 37) % 11 - 5) * 2.2;
      html += `<i class="warp-streak" style="--warp-a:${angle.toFixed(1)}deg;--warp-d:${(i * 7) % STREAKS * STREAK_LOOP / STREAKS}"></i>`;
    }
    el.innerHTML = html + '<b class="warp-core"></b></div>' + (mode === 'arrive' ? '<i class="warp-gate"></i>' : '');
    root.append(el);
    // The top layer keeps the tunnel above any z-index the page uses.
    try { el.popover = 'manual'; el.showPopover(); } catch { el.removeAttribute('popover'); }
    return el;
  }
  const sameRoute = (a, b) => a.replace(/\/index\.html$/, '/').replace(/\/$/, '') === b.replace(/\/index\.html$/, '/').replace(/\/$/, '');

  /* --- arriving ------------------------------------------------------------------------------- */
  let arrival = null;
  function arrive() {
    let mark = null;
    try { mark = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch { return; }
    if (!mark || reduce.matches) return;
    const age = Date.now() - mark.t;
    const entry = performance.getEntriesByType?.('navigation')[0];
    if (!(age >= 0 && age < STALE) || !sameRoute(mark.p, location.pathname) || (entry && entry.type !== 'navigate')) return;
    const overlay = tunnel('arrive', mark.c || '#6fd3ff', age);
    const state = arrival = {overlay, opened: false};
    const finish = () => {
      overlay.remove();
      if (arrival === state) arrival = null;
    };
    state.open = () => {
      if (state.opened) return;
      state.opened = true;
      try { overlay.classList.add('warp-open'); } catch { finish(); return; }
      setTimeout(finish, OPEN_TIME);
    };
    state.finish = finish;
    setTimeout(state.open, ARRIVE_MAX);
    capped(ready(), ARRIVE_MAX)
      .then(() => wait(TUNNEL_MIN - (Date.now() - mark.t)))
      .then(state.open, state.open);
  }
  /* Ready: parsed, styled, fonts loaded and the images of the first screen decoded. */
  async function ready() {
    if (document.readyState === 'loading') await new Promise(done => document.addEventListener('DOMContentLoaded', done, {once: true}));
    const sheets = [...document.querySelectorAll('link[rel~="stylesheet"]')].filter(link => !link.sheet && !link.disabled)
      .map(link => new Promise(done => { link.addEventListener('load', done, {once: true}); link.addEventListener('error', done, {once: true}); }));
    await capped(Promise.all(sheets), 1500);
    if (document.fonts) await capped(document.fonts.ready, 1200);
    const shown = [...document.images].filter(image => {
      if (image.loading === 'lazy' || !image.currentSrc && !image.src) return false;
      const box = image.getBoundingClientRect();
      return box.width > 1 && box.height > 1 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
    }).slice(0, 12);
    await Promise.all(shown.map(image => capped(image.decode(), 1800)));
    // Open once frames flow steadily again: the page's first raster can hold the GPU for a while.
    await capped(new Promise(done => {
      let last = performance.now(), calm = 0;
      requestAnimationFrame(function tick(now) {
        calm = now - last < 26 ? calm + 1 : 0;
        last = now;
        if (calm >= 4) done(); else requestAnimationFrame(tick);
      });
    }), 900);
  }
  try { arrive(); } catch { arrival?.finish?.(); }

  /* --- leaving -------------------------------------------------------------------------------- */
  let leaving = null;
  function reset() {
    if (!leaving) return;
    leaving.abort.abort();
    for (const animation of leaving.animations) animation.cancel();
    if (leaving.zoomed) {
      leaving.zoomed.style.removeProperty('transform-origin');
      if (!leaving.styled && !leaving.zoomed.getAttribute('style')) leaving.zoomed.removeAttribute('style');
    }
    leaving.overlay.remove();
    leaving = null;
  }
  /* Fetch the page and what its first screen needs, so the swap and the arrival are quick. */
  async function warm(url, signal) {
    const response = await fetch(url, {signal, credentials: 'same-origin'});
    if (!response.ok) return;
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    const local = value => { try { const at = new URL(value, response.url || url); return at.origin === location.origin ? at.href : null; } catch { return null; } };
    const files = new Set(), images = new Set();
    for (const node of doc.querySelectorAll('link[rel~="stylesheet"][href], script[src], link[rel="preload"][href]')) {
      const at = local(node.getAttribute('href') || node.getAttribute('src'));
      if (!at) continue;
      if (node.getAttribute('as') === 'image') images.add(at);
      else if (!/^(video|audio|fetch)$/.test(node.getAttribute('as') || '')) files.add(at);
    }
    for (const node of doc.querySelectorAll('img[src], video[poster]')) {
      if (images.size >= 6) break;
      if (node.getAttribute('loading') === 'lazy') continue;
      const at = local(node.getAttribute('src') || node.getAttribute('poster'));
      if (at) images.add(at);
    }
    await Promise.allSettled([
      ...[...files].map(at => fetch(at, {signal, credentials: 'same-origin'}).then(reply => reply.arrayBuffer())),
      ...[...images].map(at => new Promise(done => {
        const image = new Image();
        image.onload = image.onerror = done;
        signal.addEventListener('abort', done);
        image.src = at;
      })),
    ]);
  }
  function go(url, {x, y, color} = {}) {
    let target;
    try { target = new URL(url, location.href); } catch { return false; }
    if (target.origin !== location.origin) return false;
    if (leaving) return true;
    const sameDocument = target.pathname === location.pathname && target.search === location.search && target.hash;
    if (reduce.matches || sameDocument || !document.body) { location.assign(target.href); return true; }
    const width = innerWidth, height = innerHeight;
    x = Number.isFinite(x) ? Math.min(Math.max(x, 0), width) : width / 2;
    y = Number.isFinite(y) ? Math.min(Math.max(y, 0), height) : height / 2;
    color = typeof color === 'string' && CSS.supports('color', color) ? color.trim() : '#6fd3ff';
    const began = Date.now();
    const state = leaving = {abort: new AbortController(), animations: []};
    try {
      const overlay = state.overlay = tunnel('leave', color, 0);
      overlay.style.setProperty('--warp-x', x + 'px');
      overlay.style.setProperty('--warp-y', y + 'px');
      overlay.style.setProperty('--warp-dx', x - width / 2 + 'px');
      overlay.style.setProperty('--warp-dy', y - height / 2 + 'px');
      // Zoom the city's canvas (a GPU texture, nothing to raster again) and fade the labels on it.
      // Scaling all of <main> made the browser raster its shadowed signs at the new scale: ~200 ms.
      const main = document.querySelector('main');
      const canvas = main && [...main.querySelectorAll('canvas')].map(item => [item, item.getBoundingClientRect()])
        .filter(([, box]) => box.width * box.height > width * height * .4).sort((a, b) => b[1].width * b[1].height - a[1].width * a[1].height)[0]?.[0];
      const zoomed = canvas || main;
      if (zoomed) {
        const box = zoomed.getBoundingClientRect();
        state.styled = zoomed.hasAttribute('style');
        zoomed.style.transformOrigin = `${x - box.left}px ${y - box.top}px`;
        state.zoomed = zoomed;
        state.animations.push(zoomed.animate([{transform: 'scale(1)', easing: 'cubic-bezier(.55,0,1,.4)'}, {transform: 'scale(9)'}], {duration: 640, fill: 'forwards'}));
        if (canvas) for (const sibling of canvas.parentElement.children) {
          if (sibling !== canvas) state.animations.push(sibling.animate([{opacity: 1}, {opacity: 0}], {duration: 220, easing: 'ease-in', fill: 'forwards'}));
        }
      }
    } catch { reset(); location.assign(target.href); return true; }
    capped(warm(target.href, state.abort.signal), WARM_MAX)
      .then(() => wait(LEAVE_MIN - (Date.now() - began)))
      .then(() => {
        if (leaving !== state) return;
        state.abort.abort();
        try { sessionStorage.setItem(KEY, JSON.stringify({t: began, c: color, p: target.pathname})); } catch { /* no tunnel on arrival */ }
        location.assign(target.href);
        // A navigation that never leaves (download, 204, stopped) must not strand the city.
        setTimeout(() => { if (leaving === state) { reset(); try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } } }, 8000);
      });
    return true;
  }
  window.CityWarp = {go};

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest('a[data-warp][href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const box = link.getBoundingClientRect();
    const pointer = event.detail > 0 && (event.clientX || event.clientY);
    const color = getComputedStyle(link).getPropertyValue('--warp-color').trim() || undefined;
    if (go(link.href, {x: pointer ? event.clientX : box.left + box.width / 2, y: pointer ? event.clientY : box.top + box.height / 2, color})) event.preventDefault();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    reset();
    arrival?.finish?.();
  });

  /* --- View Transitions between ordinary pages --------------------------------------------------- */
  if (!('onpagereveal' in window)) return;
  function nameStills(event) {
    const transition = event.viewTransition;
    if (!transition) return;
    // The outgoing transition's ready promise rejects as the browser hides the page.
    transition.ready.catch(() => {});
    // The tunnel covers both sides of a warp; a cross-fade of two tunnel frames would only ghost.
    if (reduce.matches || (event.type === 'pageswap' ? leaving : arrival)) {
      transition.skipTransition();
      return;
    }
    const tagged = [], names = new Set();
    for (const image of document.querySelectorAll('main img')) {
      if (tagged.length === 3) break;
      const source = image.getAttribute('src') || '';
      if (!/^\/(Industry|TeamProject|Game)\/media\/[a-z0-9-]+\.webp$/.test(source) || !image.complete || !image.naturalWidth) continue;
      const box = image.getBoundingClientRect();
      if (box.width < 140 || box.height < 65 || box.bottom < 40 || box.top > innerHeight - 40 || box.right < 40 || box.left > innerWidth - 40) continue;
      if (image.checkVisibility && !image.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue;
      const name = 'portfolio' + source.slice(0,-5).replaceAll('/','-');
      if (names.has(name)) continue;
      names.add(name);tagged.push(image);
      image.style.viewTransitionName = name;
    }
    const clearNames = () => { for (const image of tagged) image.style.removeProperty('view-transition-name'); };
    transition.finished.then(clearNames, clearNames);
  }
  window.addEventListener('pageswap',nameStills);
  window.addEventListener('pagereveal',nameStills);
})();
