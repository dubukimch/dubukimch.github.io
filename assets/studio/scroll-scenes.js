/* Scroll-linked scenes shared by the section pages. No dependencies.
 *
 * Markup
 *   data-reveal[="up|down|left|right|scale|clip|blur|fade"]
 *       Gains .is-in when it enters the viewport. Add data-reveal-repeat to drop the
 *       class again when it leaves. data-reveal-delay="120" delays it by milliseconds.
 *   data-reveal-group
 *       Direct and nested [data-reveal] children are staggered through --reveal-order.
 *   data-scene
 *       While on screen the element receives, on every scroll frame,
 *         --p      0→1 through the scene. Taller than the viewport (a pinned scene with a
 *                  .scene-sticky child): 0 when its top reaches the viewport top, 1 when
 *                  its bottom reaches the viewport bottom. Otherwise 0 as it enters at the
 *                  bottom edge, 1 once it has left at the top.
 *                  Pinned markup: <section data-scene class="scene-pin"
 *                  style="--scene-length:320vh"><div class="scene-sticky">…</div></section>;
 *                  the extra height applies only while html.scroll-scenes is set.
 *         --enter  0→1 while its top travels from the viewport bottom to the viewport top.
 *         --exit   0→1 while its bottom travels from the viewport bottom to the top.
 *       data-steps="4" also sets data-step="0…3" and --step on the scene, marks
 *       descendants [data-step-item] (DOM order, or an explicit data-step-item="2";
 *       several may share an index) with .is-current / .is-past / .is-next, and
 *       dispatches a bubbling "scenestep" event with detail {step, previous, scene}.
 *   data-drift="0.12"
 *       Sets --drift (px) from the element's distance to the viewport centre: parallax.
 *   data-count-to="92.4" [data-count-decimals="1"]
 *       Counts up from 0 once revealed. Keep the final value as the element's text so
 *       the page reads correctly without scripts.
 *
 * State
 *   html.scroll-scenes   motion is running; style animated states only under this class.
 *   html.scroll-still    reduced motion: everything is revealed, no variables are set.
 *   Without scripts neither class exists and the page must read as a plain document.
 *
 * Script
 *   ScrollScenes.watch(element, (p, state) => {})  per-frame callback for a data-scene
 *       element; state is {p, enter, exit, step, pinned}. Returns an unsubscribe function.
 *   ScrollScenes.refresh()   rescan after adding or removing markup.
 *   ScrollScenes.active      false while reduced motion is requested.
 *   ScrollScenes.progress(element)  the last state of a scene, or null.
 */
(() => {
  "use strict";
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
  const scenes = new Map(), watchers = new Map(), live = new Set(), drifting = new Set();
  let frame = 0, revealer = null, tracker = null, drifts = [];

  function put(element, name, value) {
    if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
  }

  function stepItems(element, count) {
    const groups = Array.from({length: count}, () => []);
    let next = 0;
    for (const item of element.querySelectorAll("[data-step-item]")) {
      if (item.closest("[data-scene]") !== element) continue;
      const given = item.dataset.stepItem;
      const index = given === "" ? next++ : Number(given);
      if (groups[index]) groups[index].push(item);
    }
    return groups;
  }

  function markStep(scene, step) {
    const previous = scene.state.step;
    if (previous === step) return;
    scene.state.step = step;
    scene.el.dataset.step = String(step);
    put(scene.el, "--step", String(step));
    scene.items.forEach((group, index) => {
      for (const item of group) {
        item.classList.toggle("is-current", index === step);
        item.classList.toggle("is-past", index < step);
        item.classList.toggle("is-next", index > step);
      }
    });
    scene.el.dispatchEvent(new CustomEvent("scenestep", {bubbles: true, detail: {step, previous, scene: scene.el}}));
  }

  function measure(scene) {
    const box = scene.el.getBoundingClientRect(), view = innerHeight || 1, state = scene.state;
    state.pinned = box.height > view * 1.15;
    state.p = state.pinned ? clamp(-box.top / Math.max(1, box.height - view)) : clamp((view - box.top) / (view + box.height));
    state.enter = clamp((view - box.top) / view);
    state.exit = clamp((view - box.bottom) / view);
    put(scene.el, "--p", state.p.toFixed(4));
    put(scene.el, "--enter", state.enter.toFixed(4));
    put(scene.el, "--exit", state.exit.toFixed(4));
    if (scene.steps) markStep(scene, Math.min(scene.steps - 1, Math.floor(state.p * scene.steps)));
    const listeners = watchers.get(scene.el);
    if (listeners) for (const listener of listeners) listener(state.p, state);
  }

  function update() {
    frame = 0;
    if (reduce.matches) return;
    for (const scene of live) measure(scene);
    const middle = innerHeight / 2;
    for (const element of drifting) {
      const box = element.getBoundingClientRect();
      const offset = box.top + box.height / 2 - middle - (parseFloat(element.style.getPropertyValue("--drift")) || 0);
      put(element, "--drift", (-offset * Number(element.dataset.drift || .1)).toFixed(1) + "px");
    }
  }

  function schedule() {
    if (!frame && !reduce.matches) frame = requestAnimationFrame(update);
  }

  function count(element) {
    if (element.dataset.counted) return;
    element.dataset.counted = "true";
    const target = Number(element.dataset.countTo), places = Number(element.dataset.countDecimals || 0);
    if (!Number.isFinite(target) || reduce.matches) return;
    const format = value => value.toLocaleString("ko-KR", {minimumFractionDigits: places, maximumFractionDigits: places});
    const began = performance.now(), length = 1100;
    (function tick(now) {
      const t = clamp((now - began) / length), eased = 1 - Math.pow(1 - t, 3);
      element.textContent = format(target * eased);
      if (t < 1) requestAnimationFrame(tick);
    })(began);
  }

  function reveal(entries) {
    for (const entry of entries) {
      const element = entry.target;
      if (entry.isIntersecting) {
        element.classList.add("is-in");
        if ("countTo" in element.dataset) count(element);
        if (!("revealRepeat" in element.dataset)) revealer.unobserve(element);
      } else if ("revealRepeat" in element.dataset) element.classList.remove("is-in");
    }
  }

  function track(entries) {
    for (const entry of entries) {
      const scene = scenes.get(entry.target);
      if (scene) {
        if (entry.isIntersecting) live.add(scene);
        else {
          // Settle on the nearest end so a fast scroll never leaves a scene half way.
          if (live.delete(scene) && !reduce.matches) measure(scene);
        }
      } else if (entry.isIntersecting) drifting.add(entry.target);
      else drifting.delete(entry.target);
    }
    schedule();
  }

  function still() {
    for (const element of document.querySelectorAll("[data-reveal],[data-count-to]")) element.classList.add("is-in");
    for (const scene of scenes.values()) {
      for (const name of ["--p", "--enter", "--exit", "--step"]) scene.el.style.removeProperty(name);
      delete scene.el.dataset.step;
      scene.state.step = -1;
      for (const item of scene.items.flat()) item.classList.remove("is-current", "is-past", "is-next");
    }
    for (const element of drifts) element.style.removeProperty("--drift");
  }

  function refresh() {
    revealer?.disconnect();
    tracker?.disconnect();
    live.clear();
    drifting.clear();
    const known = new Map(scenes);
    scenes.clear();
    for (const group of document.querySelectorAll("[data-reveal-group]")) {
      let order = 0;
      for (const item of group.querySelectorAll("[data-reveal]")) {
        if (item.closest("[data-reveal-group]") === group) item.style.setProperty("--reveal-order", String(order++));
      }
    }
    for (const element of document.querySelectorAll("[data-reveal-delay]")) {
      element.style.setProperty("--reveal-delay", Number(element.dataset.revealDelay || 0) + "ms");
    }
    for (const el of document.querySelectorAll("[data-scene]")) {
      const steps = Math.max(0, Math.floor(Number(el.dataset.steps || 0)));
      const state = known.get(el)?.state || {p: 0, enter: 0, exit: 0, step: -1, pinned: false};
      scenes.set(el, {el, steps, items: steps ? stepItems(el, steps) : [], state});
    }
    drifts = [...document.querySelectorAll("[data-drift]")];
    const moving = !reduce.matches && "IntersectionObserver" in window;
    root.classList.toggle("scroll-scenes", moving);
    root.classList.toggle("scroll-still", !moving);
    if (!moving) {
      still();
      return;
    }
    revealer = new IntersectionObserver(reveal, {rootMargin: "0px 0px -10% 0px", threshold: .12});
    for (const element of document.querySelectorAll("[data-reveal],[data-count-to]")) {
      if (!element.classList.contains("is-in") || "revealRepeat" in element.dataset) revealer.observe(element);
    }
    tracker = new IntersectionObserver(track, {rootMargin: "20% 0px 20% 0px"});
    for (const scene of scenes.values()) {
      scene.state.step = -1;
      tracker.observe(scene.el);
      measure(scene);
    }
    for (const element of drifts) tracker.observe(element);
    schedule();
  }

  window.ScrollScenes = {
    refresh,
    get active() { return root.classList.contains("scroll-scenes"); },
    progress: element => scenes.get(element)?.state || null,
    watch(element, listener) {
      if (!watchers.has(element)) watchers.set(element, new Set());
      watchers.get(element).add(listener);
      const scene = scenes.get(element);
      if (scene && !reduce.matches) listener(scene.state.p, scene.state);
      return () => watchers.get(element)?.delete(listener);
    }
  };

  window.addEventListener("scroll", schedule, {passive: true});
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  reduce.addEventListener("change", refresh);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refresh);
  else refresh();
})();
