/* Scroll choreography shared by the game pages. Builds on /assets/studio/scroll-scenes.js;
   the per-game effects in /Game/fx/ use the helpers exported as window.GameMotion. */
(() => {
  "use strict";
  const html = document.documentElement;
  const scenes = window.ScrollScenes;
  const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
  const roomy = matchMedia("(min-height: 521px)");
  const moving = () => Boolean(scenes && scenes.active);
  const between = ([low, high]) => low + Math.random() * (high - low);

  /** Restart a one-shot CSS animation bound to a class. */
  function kick(element, name = "is-hit") {
    if (!element || !moving() || !html.classList.contains("motion-on")) return;
    element.classList.remove(name);
    void element.offsetWidth;
    element.classList.add(name);
  }

  /** Scroll speed of a scene as --v (-1…1) on the target, easing back to 0 at rest. */
  function velocity(scene, target = scene) {
    if (!scenes || !scene) return {value: 0};
    const state = {value: 0};
    let last = scrollY, speed = 0, frame = 0;
    const settle = () => {
      speed *= .86;
      if (Math.abs(speed) < .004) speed = 0;
      state.value = speed;
      if (target) target.style.setProperty("--v", speed.toFixed(3));
      frame = speed ? requestAnimationFrame(settle) : 0;
    };
    scenes.watch(scene, () => {
      const y = scrollY;
      speed = clamp(speed * .55 + (y - last) / 70, -1, 1);
      last = y;
      if (!frame) frame = requestAnimationFrame(settle);
    });
    return state;
  }

  /** A low-resolution canvas inside host, redrawn at most 30 times a second, only while
      it is on screen and motion is on. draw(context, width, height, seconds, step). */
  function loop(host, draw, {scale = .5, className = "fx-canvas"} = {}) {
    if (!host || !scenes) return null;
    const canvas = document.createElement("canvas");
    canvas.className = className;
    canvas.setAttribute("aria-hidden", "true");
    host.prepend(canvas);
    const context = canvas.getContext("2d");
    let width = 0, height = 0, running = false, visible = false, last = 0, drawn = 0;
    function size() {
      width = canvas.clientWidth || host.clientWidth;
      height = canvas.clientHeight || host.clientHeight;
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      canvas.dispatchEvent(new Event("resized"));
    }
    function frame(now) {
      if (!running) return;
      requestAnimationFrame(frame);
      if (now - drawn < 31) return;
      const step = Math.min(.08, (now - last) / 1000);
      last = drawn = now;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);
      draw(context, width, height, now / 1000, step);
    }
    function sync() {
      const on = visible && moving() && html.classList.contains("motion-on");
      if (on && !running) { running = true; last = drawn = performance.now() - 40; requestAnimationFrame(frame); }
      else if (!on && running) { running = false; context.clearRect(0, 0, canvas.width, canvas.height); }
    }
    new ResizeObserver(size).observe(host);
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }).observe(host);
    new MutationObserver(sync).observe(html, {attributes: true, attributeFilter: ["class"]});
    size();
    return canvas;
  }

  /** Ambient particles drifting over host. */
  function particles(host, options = {}) {
    const set = Object.assign({count: 36, color: "255,255,255", size: [1, 3], speed: [8, 28], alpha: [.2, .8],
      drift: 10, direction: -1, shape: "dot", twinkle: .35, paint: null}, options);
    let items = [], sizedFor = "";
    const spawn = (width, height, anywhere) => ({
      x: Math.random() * width,
      y: anywhere ? Math.random() * height : set.direction < 0 ? height + 10 : -10,
      r: between(set.size), v: between(set.speed), a: between(set.alpha), phase: Math.random() * 6.28
    });
    return loop(host, (context, width, height, seconds, step) => {
      if (sizedFor !== width + "x" + height) {
        sizedFor = width + "x" + height;
        items = Array.from({length: Math.round(set.count * (width < 600 ? .55 : 1))}, () => spawn(width, height, true));
      }
      context.fillStyle = "rgb(" + set.color + ")";
      for (const item of items) {
        item.y += item.v * step * set.direction;
        item.x += Math.sin(seconds * .8 + item.phase) * set.drift * step;
        if (item.y < -12 || item.y > height + 12) Object.assign(item, spawn(width, height, false));
        context.globalAlpha = clamp(item.a * (1 - set.twinkle + set.twinkle * Math.sin(seconds * 1.7 + item.phase)));
        if (set.paint) set.paint(context, item, seconds, width);
        else if (set.shape === "square") context.fillRect(item.x, item.y, item.r * 2, item.r * 2);
        else if (set.shape === "streak") context.fillRect(item.x, item.y, Math.max(1, item.r * .5), item.r * 7);
        else { context.beginPath(); context.arc(item.x, item.y, item.r, 0, 6.2832); context.fill(); }
      }
      context.globalAlpha = 1;
    }, {scale: options.scale || .5});
  }

  window.GameMotion = {clamp, kick, loop, moving, particles, velocity};
  if (!scenes) return;

  // Headings marked data-split rise word by word.
  for (const heading of document.querySelectorAll("[data-split]")) {
    const words = heading.textContent.trim().split(/\s+/);
    heading.replaceChildren(...words.flatMap((word, index) => {
      const span = document.createElement("span");
      span.className = "w";
      span.style.setProperty("--i", String(index));
      span.textContent = word;
      return index ? [" ", span] : [span];
    }));
  }

  // The hero reports how far it has left the first screen as --out (0→1).
  const hero = document.querySelector("[data-hero]");
  if (hero) {
    let end = 1;
    const size = () => { end = Math.max(1, hero.offsetTop + hero.offsetHeight); };
    size();
    addEventListener("resize", size);
    addEventListener("load", size);
    scenes.watch(hero, () => hero.style.setProperty("--out", clamp(scrollY / end).toFixed(4)));
    const cue = document.createElement("span");
    cue.className = "scroll-cue";
    cue.setAttribute("aria-hidden", "true");
    cue.textContent = "SCROLL";
    hero.append(cue);
  }

  // The pinned first-play guide follows the scroll; its step buttons scroll to their step.
  for (const manual of document.querySelectorAll(".play-manual[data-scene]")) {
    const steps = Number(manual.dataset.steps) || 1;
    const pinned = () => moving() && roomy.matches;
    const show = index => manual.dispatchEvent(new CustomEvent("viewer-show", {detail: {index}}));
    manual.addEventListener("scenestep", event => {
      if (event.target === manual && pinned()) show(event.detail.step);
    });
    manual.addEventListener("click", event => {
      const button = event.target.closest("[data-pick]");
      if (!button || !pinned()) return;
      event.stopPropagation();
      const box = manual.getBoundingClientRect();
      const top = box.top + scrollY + (box.height - innerHeight) * (Number(button.dataset.pick) + .5) / steps;
      scrollTo({top, behavior: "smooth"});
    }, true);
    if (pinned() && manual.dataset.step) show(Number(manual.dataset.step));
    // A clipped figure never counts as visible, so its lazy image would only start loading
    // once its step is current. Fetch the three stills as the scene approaches instead.
    new IntersectionObserver((entries, watcher) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      for (const image of manual.querySelectorAll("img[loading=lazy]")) image.loading = "eager";
      watcher.disconnect();
    }, {rootMargin: "100% 0px"}).observe(manual);
  }

  // Horizontal galleries travel exactly their own overflow.
  const rolls = [...document.querySelectorAll("[data-roll]")];
  function measure() {
    for (const track of rolls) {
      track.style.setProperty("--travel", Math.max(0, track.scrollWidth - html.clientWidth) + "px");
    }
  }
  if (rolls.length) {
    measure();
    addEventListener("resize", measure);
    addEventListener("load", measure);
    document.fonts?.ready.then(measure);
  }

  // Shared reveals for the blocks every game page has. A page may set its own data-reveal.
  const reveals = [
    [".exhibit-title > h2, .gallery-head h2, .design-notes > h2, .control-sheet > h2", "rise"],
    [".exhibit-title > p, .gallery-head p", "blur"],
    [".viewer-layout", "up"],
    [".choice-desk, .rhythm-desk, .yut-desk, .draft-desk", "tilt"],
    [".notes-entry", "left"],
    [".control-sheet dl > div", "right"],
    [".build-status", "up"],
    [".credits p", "fade"]
  ];
  for (const [selector, kind] of reveals) {
    for (const element of document.querySelectorAll(selector)) {
      if (!element.hasAttribute("data-reveal")) element.dataset.reveal = kind;
    }
  }
  for (const group of document.querySelectorAll(".exhibit-title, .design-notes, .control-sheet dl, .credits")) {
    group.setAttribute("data-reveal-group", "");
  }
  // "rise" lifts the text from behind the heading's own edge. The heading itself stays
  // unclipped: an element clipped away entirely never reports as intersecting.
  for (const heading of document.querySelectorAll("[data-reveal=rise]")) {
    if (heading.firstElementChild?.classList.contains("rise")) continue;
    const line = document.createElement("span");
    line.className = "rise";
    line.append(...heading.childNodes);
    heading.append(line);
  }

  // Exhibits lean toward the pointer.
  for (const stage of document.querySelectorAll(".view-stage, .duel-stage, .choice-art")) stage.setAttribute("data-tilt", "");
  for (const stage of document.querySelectorAll("[data-tilt]")) {
    stage.addEventListener("pointermove", event => {
      if (event.pointerType !== "mouse" || !moving()) return;
      const box = stage.getBoundingClientRect();
      stage.style.setProperty("--tx", ((event.clientX - box.left) / box.width * 2 - 1).toFixed(2));
      stage.style.setProperty("--ty", ((event.clientY - box.top) / box.height * 2 - 1).toFixed(2));
    });
    stage.addEventListener("pointerleave", () => { stage.style.removeProperty("--tx"); stage.style.removeProperty("--ty"); });
  }

  // Entry animations play once; pausing and resuming motion must not replay them.
  setTimeout(() => html.classList.add("intro-done"), 3200);

  // Decode stills a screen and a half before they arrive, so scrolling never waits on a decode.
  if ("IntersectionObserver" in window) {
    const warm = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        warm.unobserve(entry.target);
        entry.target.loading = "eager";
        entry.target.decode?.().catch(() => {});
      }
    }, {rootMargin: "150% 0px"});
    // Start once the entry has played, so decoding never competes with it.
    const watchStills = () => setTimeout(() => { for (const image of document.querySelectorAll("main img")) warm.observe(image); }, 1500);
    if (document.readyState === "complete") watchStills(); else addEventListener("load", watchStills, {once: true});
  }

  // Loops in blocks that are off screen are paused (see .is-away in motion.css).
  const away = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.classList.toggle("is-away", !entry.isIntersecting);
  }, {rootMargin: "15% 0px"});
  for (const block of document.querySelectorAll("main > *, .site-footer")) away.observe(block);

  // Rescan once every deferred script (including /Game/fx/*.js) has added its markup.
  if (document.readyState === "loading" || document.readyState === "interactive") {
    document.addEventListener("DOMContentLoaded", () => scenes.refresh(), {once: true});
  } else scenes.refresh();
})();
