/* SORIBIT story layer. Scroll progress comes from /assets/studio/scroll-scenes.js and the
   film clock from screening.js ("filmchapter" / "filmtime" events); this file only draws:
   the hero waveform that opens into a frame, the film's mood tint and scrub waveform,
   chapter-word cross-fades, step counters and the closing line. */
(() => {
  "use strict";
  const scenes = window.ScrollScenes;
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
  const smooth = n => { const t = clamp(n); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  // Deterministic per-bar variation, so the drawing is the same on every visit.
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const moving = () => Boolean(scenes && scenes.active);

  // Big canvases are drawn at most at 1 device pixel per CSS pixel: rastering a full-screen
  // canvas at 2× every frame is what made scrolling stutter on integrated graphics.
  function prepare(canvas, most = 1) {
    const ratio = Math.min(window.devicePixelRatio || 1, most);
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const context = canvas.getContext("2d");
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return {context, width, height};
  }

  // Runs draw(now) on every frame, but only while the host is on screen and motion is on.
  // While settled() says nothing moved, ambient redraws drop to `rest` ms apart (0: none),
  // so an idle page does not re-composite a full-screen canvas every frame.
  function animate(host, draw, settled = () => false, rest = 33) {
    let frame = 0, seen = false, drawn = -1e9;
    const tick = now => {
      frame = 0;
      if (!seen || !moving()) return;
      const calm = settled();
      if (!calm || (rest && now - drawn >= rest - 2)) { draw(now); drawn = now; }
      if (calm && !rest) return;
      frame = requestAnimationFrame(tick);
    };
    const wake = () => { if (!frame && seen && moving()) frame = requestAnimationFrame(tick); };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => { seen = entries.at(-1).isIntersecting; wake(); }).observe(host);
    }
    reduce.addEventListener("change", wake);
    return wake;
  }

  /* ── Pinned scenes keep their pin only while their content fits the viewport ────── */
  const pins = [...document.querySelectorAll(".story .scene-pin")];
  function fitPins() {
    // Transitions would make the pinned layout report its pre-pin sizes.
    root.classList.add("sb-measuring");
    for (const pin of pins) {
      if (!moving()) { pin.classList.remove("is-pinned"); continue; }
      pin.classList.add("is-pinned");
      const sticky = pin.querySelector(":scope > .scene-sticky");
      // Layout heights only: transforms of waiting steps must not count as overflow.
      let needed = sticky.firstElementChild.offsetHeight + parseFloat(getComputedStyle(sticky).paddingTop);
      // An accordion is measured with its longest answer open.
      const answers = [...pin.querySelectorAll(".sb-steps dd")];
      if (answers.length) {
        const open = pin.querySelector(".sb-steps .is-current dd") || answers[0];
        needed += Math.max(...answers.map(item => item.scrollHeight)) - open.scrollHeight;
      }
      const fits = pin.classList.contains("sb-hero") ? sticky.clientHeight >= 540 : needed <= sticky.clientHeight - 12;
      pin.classList.toggle("is-pinned", fits);
    }
    void root.offsetWidth;
    root.classList.remove("sb-measuring");
    window.dispatchEvent(new Event("sb-layout"));
  }
  let fitTimer = 0;
  const queueFit = () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitPins, 140); };
  fitPins();
  window.addEventListener("resize", queueFit);
  window.addEventListener("load", fitPins);
  reduce.addEventListener("change", queueFit);
  if (document.fonts) document.fonts.ready.then(fitPins);

  /* ── Hero: a trembling line of sound bends into the frame around the picture ───── */
  const hero = document.querySelector(".sb-hero");
  if (hero && scenes) {
    const sticky = hero.querySelector(".scene-sticky");
    const canvas = hero.querySelector(".sb-wave");
    const box = hero.querySelector(".sb-frame");
    const title = hero.querySelector("h1"), subtitle = hero.querySelector(".sb-hero-title p");
    let points = [], frameBox = null, progress = 0, size = null;

    function layout() {
      if (!hero.classList.contains("is-pinned")) { points = []; return; }
      size = prepare(canvas);
      // Offsets ignore the scroll transform the title may carry when the page loads mid-way.
      const block = title.parentElement;
      const lineY = block.offsetTop + (title.offsetTop + title.offsetHeight + subtitle.offsetTop) / 2;
      const f = {width: box.offsetWidth, height: box.offsetHeight};
      const left = box.offsetLeft, top = box.offsetTop, right = left + f.width, bottom = top + f.height;
      const middle = (left + right) / 2, perimeter = 2 * (f.width + f.height);
      frameBox = {left, top, width: f.width, height: f.height};
      const count = Math.round(clamp(perimeter / 9, 110, 420));
      const x0 = size.width * .07, x1 = size.width * .93;
      // Bottom centre → left edge → top → right edge → bottom centre, so the line's middle rises.
      const sides = [
        [f.width / 2, middle, bottom, -1, 0, 0, 1],
        [f.height, left, bottom, 0, -1, -1, 0],
        [f.width, left, top, 1, 0, 0, -1],
        [f.height, right, top, 0, 1, 1, 0],
        [f.width / 2, right, bottom, -1, 0, 0, 1]
      ];
      points = Array.from({length: count}, (_, i) => {
        const u = (i + .5) / count;
        let distance = u * perimeter, side = sides[0];
        for (const candidate of sides) {
          side = candidate;
          if (distance <= candidate[0]) break;
          distance -= candidate[0];
        }
        return {
          u,
          lx: mix(x0, x1, u), ly: lineY,
          fx: side[1] + side[3] * distance, fy: side[2] + side[4] * distance,
          nx: side[5], ny: side[6],
          weight: .3 + .7 * hash(i), speed: .6 + hash(i + 900) * 1.6, phase: hash(i + 400) * 6.283
        };
      });
    }

    function draw(now) {
      if (!points.length) return;
      const {context, width, height} = size;
      const p = progress;
      const open = smooth((p - .1) / .27);
      const swell = smooth((p - .64) / .1);
      const lap = (now * .00022) % 1;
      const wander = .5 + .3 * Math.sin(now * .0007);
      context.clearRect(0, 0, width, height);
      context.lineWidth = width < 600 ? 1.6 : 2.2;
      context.lineCap = "round";
      context.strokeStyle = `rgb(${Math.round(mix(142, 209, open))} ${Math.round(mix(156, 244, open))} ${Math.round(mix(146, 120, open))})`;
      context.globalAlpha = mix(.75, .95, open);
      context.beginPath();
      const lineHeight = height * (width < 600 ? .1 : .14);
      for (const point of points) {
        const wobble = .55 + .45 * Math.sin(now * .004 * point.speed + point.phase);
        const voice = .2 + .8 * Math.exp(-(((point.u - .5) / .2) ** 2)) + .45 * Math.exp(-(((point.u - wander) / .07) ** 2));
        const asLine = lineHeight * voice * point.weight * wobble;
        let around = Math.abs(point.u - lap);
        around = Math.min(around, 1 - around);
        const asFrame = (7 + 21 * point.weight * wobble) * (1 + swell * (.5 + 1.7 * Math.exp(-((around / .06) ** 2))));
        const ax = mix(point.lx, point.fx, open), ay = mix(point.ly - asLine / 2, point.fy, open);
        const bx = mix(point.lx, point.fx + point.nx * asFrame, open), by = mix(point.ly + asLine / 2, point.fy + point.ny * asFrame, open);
        context.moveTo(ax, ay);
        context.lineTo(bx, by);
      }
      context.stroke();
      if (open > .02) {
        context.globalAlpha = open * .55;
        context.lineWidth = 1;
        context.strokeRect(frameBox.left, frameBox.top, frameBox.width, frameBox.height);
      }
      context.globalAlpha = 1;
    }

    let shown = -1;
    scenes.watch(hero, p => {
      progress = p;
      hero.classList.toggle("is-under-way", p > .06);
    });
    const wake = animate(hero, now => { shown = progress; draw(now); }, () => shown === progress);
    const relayout = () => { layout(); wake(); };
    window.addEventListener("sb-layout", relayout);
    relayout();
  }

  /* ── Film: mood colour, chapter counter, crossing words and the scrub waveform ─── */
  const film = document.querySelector("[data-film]");
  if (film) {
    // The colour each chapter of the submitted film is graded in, and how far it spreads.
    const moods = {
      opening: ["#7d8b80", .1], reveal: ["#b9e45a", .16], brand: ["#c4ef62", .2], login: ["#e9e2cf", .1],
      library: ["#e9e2cf", .1], switches: ["#8ea093", .1], wave: ["#e5484d", .36], direction: ["#f08a2e", .3],
      mood: ["#4f7cf7", .38], captions: ["#4f7cf7", .32], haptic: ["#3fbf8f", .24], palette: ["#6fb4ff", .24],
      upload: ["#e9e2cf", .1], outro: ["#b9e45a", .12], end: ["#c4ef62", .22]
    };
    const loudness = {opening: .3, login: .32, library: .32, upload: .34, switches: .45, outro: .5, wave: 1, direction: .92, haptic: .85, captions: .7};
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const copy = film.querySelector(".film-copy"), words = film.querySelector(".film-words");
    const counter = film.querySelector(".film-count b"), total = film.querySelector(".film-count span");
    const canvas = film.querySelector(".film-wave");
    const aura = film.querySelector(".film-aura"), auraContext = aura.getContext("2d");
    let time = 0, duration = 60.125, chapters = [], tint = rgb(moods.opening[0]), goal = tint, bars = [], size = null;
    let glow = moods.opening[1], glowGoal = glow, painted = "", changed = 0;

    // The glow behind the film: a 160×100 bitmap the browser stretches over the pin.
    function paintAura() {
      const key = tint.map(Math.round).join(",") + "/" + glow.toFixed(3);
      if (key === painted) return;
      painted = key;
      const {width, height} = aura, colour = tint.map(Math.round).join(" ");
      auraContext.clearRect(0, 0, width, height);
      const light = auraContext.createRadialGradient(width / 2, height * .4, 0, width / 2, height * .4, width * .55);
      light.addColorStop(0, `rgb(${colour} / ${glow * .9})`);
      light.addColorStop(1, `rgb(${colour} / 0)`);
      auraContext.fillStyle = light;
      auraContext.fillRect(0, 0, width, height);
      const rim = (x0, y0, x1, y1) => {
        const edge = auraContext.createLinearGradient(x0, y0, x1, y1);
        edge.addColorStop(0, `rgb(${colour} / ${glow * .55})`);
        edge.addColorStop(1, `rgb(${colour} / 0)`);
        auraContext.fillStyle = edge;
        auraContext.fillRect(0, 0, width, height);
      };
      rim(0, 0, width * .07, 0); rim(width, 0, width * .93, 0); rim(0, 0, 0, height * .1); rim(0, height, 0, height * .9);
    }

    // The film's entrance (scale-up and fading controls) reads --enter, set here on the film
    // only while it changes, so the long film section carries no other per-frame variable.
    // (A zero-height marker scene is not re-measured after a jump, so this is computed directly.)
    let entering = 0;
    const enter = () => {
      entering = 0;
      const value = clamp((window.innerHeight - film.getBoundingClientRect().top) / window.innerHeight).toFixed(3);
      if (film.style.getPropertyValue("--enter") !== value) film.style.setProperty("--enter", value);
    };
    window.addEventListener("scroll", () => { if (!entering) entering = requestAnimationFrame(enter); }, {passive: true});
    window.addEventListener("resize", enter);
    enter();
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => film.classList.toggle("is-seen", entries.at(-1).isIntersecting)).observe(film);
    }

    function restart(element, name) {
      element.classList.remove(name);
      void element.offsetWidth;
      element.classList.add(name);
    }

    film.addEventListener("filmchapter", event => {
      const {chapter, index, previous, count} = event.detail;
      const [colour, strength] = moods[chapter.shot] || moods.opening;
      film.style.setProperty("--mood", colour);
      film.style.setProperty("--mood-strength", String(strength));
      goal = rgb(colour);
      glowGoal = strength;
      if (!moving()) { tint = goal; glow = glowGoal; paintAura(); }
      counter.textContent = String(index + 1).padStart(2, "0");
      total.textContent = "/ " + count;
      if (previous < 0 || !moving()) return;
      restart(counter, "is-ticking");
      copy.dataset.dir = index > previous ? "forward" : "back";
      for (const old of copy.querySelectorAll(".is-leaving")) old.remove();
      // screening.js replaces the words right after this event; the copy carries the old ones out.
      const ghost = words.cloneNode(true);
      ghost.classList.remove("is-entering");
      ghost.classList.add("is-leaving");
      ghost.setAttribute("aria-hidden", "true");
      Object.assign(ghost.style, {left: words.offsetLeft + "px", top: words.offsetTop + "px", width: words.offsetWidth + "px"});
      copy.append(ghost);
      setTimeout(() => ghost.remove(), 420);
      restart(words, "is-entering");
    });

    function measure() {
      size = prepare(canvas, 1.5);
      const count = Math.max(24, Math.floor(size.width / 5));
      bars = Array.from({length: count}, (_, i) => {
        const at = (i + .5) / count * duration;
        const chapter = chapters.findLast(item => item.start <= at);
        return {at, level: (.28 + .72 * hash(i + 7)) * (chapter ? loudness[chapter.shot] ?? .62 : .62), edge: chapters.some(item => item.start > 0 && Math.abs(item.start - at) < duration / count / 2)};
      });
    }

    function draw(now = 0) {
      if (!size || !bars.length) return;
      const {context, width, height} = size;
      const live = moving();
      tint = live ? tint.map((value, i) => Math.abs(goal[i] - value) < .6 ? goal[i] : mix(value, goal[i], .1)) : goal;
      glow = live && Math.abs(glowGoal - glow) > .004 ? mix(glow, glowGoal, .1) : glowGoal;
      paintAura();
      const gap = width / bars.length;
      context.clearRect(0, 0, width, height);
      for (const played of [false, true]) {
        context.fillStyle = played ? `rgb(${tint.map(Math.round).join(" ")})` : "#3b4a41";
        for (const [i, bar] of bars.entries()) {
          if (bar.at <= time !== played) continue;
          const near = Math.exp(-(((bar.at - time) / 1.15) ** 2));
          const tremble = live ? 1 + near * .4 * Math.sin(now * .011 + i * 1.7) : 1;
          const tall = Math.max(2, height * .8 * Math.min(1, bar.level * (1 + near * .85) * tremble));
          context.fillRect(i * gap + (gap - 3) / 2, (height - tall) / 2, bar.edge ? 1 : 3, tall);
        }
      }
      context.fillStyle = "#f1f5e9";
      context.fillRect(clamp(time / duration) * width - 1, 0, 2, height);
    }

    film.addEventListener("filmtime", event => {
      if (time !== event.detail.time) changed = performance.now();
      time = event.detail.time;
      duration = event.detail.duration;
      if (!chapters.length) { chapters = event.detail.chapters; measure(); }
      if (!moving()) draw();
    });
    // The timeline trembles for a moment after the clock moves, then holds still.
    const wake = animate(film, draw, () => performance.now() - changed > 900 && tint.every((value, i) => value === goal[i]) && glow === glowGoal, 0);
    film.addEventListener("filmtime", () => wake());
    window.addEventListener("sb-layout", () => { measure(); draw(); wake(); });
    new ResizeObserver(() => { measure(); draw(); }).observe(canvas);

    // The waveform is a second scrubber for pointers; the range input stays the labelled control.
    const scrub = event => {
      const area = canvas.getBoundingClientRect();
      film.dispatchEvent(new CustomEvent("filmseek", {detail: {time: clamp((event.clientX - area.left) / area.width) * duration}}));
    };
    canvas.addEventListener("pointerdown", event => {
      if (event.button) return;
      canvas.setPointerCapture(event.pointerId);
      scrub(event);
    });
    canvas.addEventListener("pointermove", event => { if (canvas.hasPointerCapture(event.pointerId)) scrub(event); });
  }

  /* ── Step counter beside the pipeline ───────────────────────────────────────────── */
  for (const flow of document.querySelectorAll(".sb-flow")) {
    const number = flow.querySelector(".sb-step-count b");
    flow.addEventListener("scenestep", event => {
      if (event.target !== flow) return;
      number.textContent = String(event.detail.step + 1);
      if (event.detail.previous >= 0) {
        number.classList.remove("is-ticking");
        void number.offsetWidth;
        number.classList.add("is-ticking");
      }
    });
    const state = scenes && scenes.progress(flow);
    if (state && state.step >= 0) number.textContent = String(state.step + 1);
  }

  /* ── Chapter bar: keep the current chapter in view on narrow screens ───────────── */
  const bar = document.querySelector(".story .contents");
  // Reading progress under the bar: one transformed line, measured once per resize.
  const line = document.querySelector(".contents-line"), reading = bar && bar.parentElement;
  if (line && reading) {
    let top = 0, span = 1, queued = 0;
    const measureReading = () => {
      top = reading.getBoundingClientRect().top + window.scrollY;
      span = Math.max(1, reading.offsetHeight - window.innerHeight);
      update();
    };
    const update = () => {
      queued = 0;
      const value = clamp((window.scrollY - top) / span).toFixed(4);
      if (line.style.getPropertyValue("--read") !== value) line.style.setProperty("--read", value);
    };
    window.addEventListener("scroll", () => { if (!queued) queued = requestAnimationFrame(update); }, {passive: true});
    window.addEventListener("sb-layout", measureReading);
    window.addEventListener("load", measureReading);
    if ("ResizeObserver" in window) new ResizeObserver(measureReading).observe(reading);
    measureReading();
  }
  if (bar && "MutationObserver" in window) {
    new MutationObserver(() => {
      const current = bar.querySelector("[aria-current]");
      if (!current || bar.scrollWidth <= bar.clientWidth) return;
      bar.scrollTo({left: current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2, behavior: moving() ? "smooth" : "instant"});
    }).observe(bar, {attributes: true, subtree: true, attributeFilter: ["aria-current"]});
  }

  /* ── Closing: the waveform calms into a single line as the page ends ───────────── */
  const close = document.querySelector(".sb-close");
  if (close && scenes) {
    const canvas = close.querySelector(".sb-close-wave");
    let progress = 0, size = null, last = .5;
    function draw(now) {
      if (!size) {
        size = prepare(canvas);
        // The progress this scene has when the page cannot scroll any further.
        const view = window.innerHeight, below = root.scrollHeight - (close.offsetTop + close.offsetHeight);
        last = clamp((close.offsetHeight + below) / (view + close.offsetHeight), .2, 1);
      }
      const {context, width, height} = size;
      const calm = smooth((progress - (last - .13)) / .12);
      const count = Math.round(clamp(width / 7, 60, 260)), y = height * .2, reach = height * mix(.24, .012, calm);
      context.clearRect(0, 0, width, height);
      context.strokeStyle = "#d1f478";
      context.lineWidth = 2;
      context.lineCap = "round";
      context.globalAlpha = mix(.55, .9, calm);
      context.beginPath();
      for (let i = 0; i < count; i += 1) {
        const u = (i + .5) / count, x = width * (.06 + .88 * u);
        const wobble = .5 + .5 * Math.sin(now * .004 * (.6 + hash(i + 900) * 1.6) + hash(i + 400) * 6.283);
        const tall = Math.max(1.5, reach * (.25 + .75 * hash(i)) * wobble * (.35 + .65 * Math.sin(u * Math.PI)));
        context.moveTo(x, y - tall / 2);
        context.lineTo(x, y + tall / 2);
      }
      context.stroke();
      context.globalAlpha = 1;
    }
    let shown = -1;
    scenes.watch(close, p => { progress = p; });
    const wake = animate(close, now => { shown = progress; draw(now); }, () => shown === progress);
    window.addEventListener("sb-layout", () => { size = null; wake(); });
  }
})();
