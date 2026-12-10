/* Game room scenes on top of scroll-scenes.js: the first-arrival power-on, the hero
   exit, lights-off, and the five-game stage with its rail. Loaded in <head> without
   defer so the arrival is marked before the first paint. */
(() => {
  "use strict";
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = n => Math.min(1, Math.max(0, n));

  // Returning from a game page keeps the room as it was; any other arrival powers it on.
  let fromGame = false;
  try {
    const from = document.referrer ? new URL(document.referrer) : null;
    fromGame = Boolean(from) && from.origin === location.origin && /^\/Game\/./.test(from.pathname);
  } catch { /* An unreadable referrer counts as a first arrival. */ }
  if (!reduce.matches) {
    root.classList.add(fromGame ? "room-warm" : "room-boot");
    setTimeout(() => root.classList.remove("room-boot"), 3800);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const scenes = window.ScrollScenes;
    const hero = document.querySelector(".console-layout");
    const stage = document.querySelector("#stage");
    if (!scenes || !hero || !stage) return;
    const rail = stage.querySelector(".stage-rail");
    const count = stage.querySelector(".stage-count b");
    const stops = [...rail.querySelectorAll("[data-goto]")];
    const crt = document.querySelector(".crt-on");
    const display = document.querySelector(".screen-link");

    // scroll-scenes.js has no "how far has this left the top" value for an element that
    // starts on screen, so the hero exit is measured here: 0 at the top of the page,
    // 1 once the hero has scrolled away.
    let span = 1, queued = false, last = "";
    function leave() {
      queued = false;
      const value = scenes.active ? clamp(scrollY / span).toFixed(4) : "";
      if (value === last) return;
      last = value;
      if (value) hero.style.setProperty("--leave", value);
      else hero.style.removeProperty("--leave");
    }
    function measure() {
      span = Math.max(1, hero.offsetTop + hero.offsetHeight);
      leave();
    }
    addEventListener("scroll", () => {
      if (!queued) { queued = true; requestAnimationFrame(leave); }
    }, {passive: true});
    addEventListener("resize", measure);
    addEventListener("load", measure);

    function mark(step) {
      count.textContent = String(step + 1).padStart(2, "0");
      for (const [index, stop] of stops.entries()) {
        if (index === step) stop.setAttribute("aria-current", "step");
        else stop.removeAttribute("aria-current");
      }
    }
    stage.addEventListener("scenestep", event => mark(event.detail.step));
    // Shortly before an act takes the stage its still is put on screen at a near-zero opacity,
    // so it is rastered ahead and the change of act does not stall on a first raster.
    const acts = [...stage.querySelectorAll(".act")];
    let prepared = null;
    scenes.watch(stage, (p, state) => {
      const local = p * acts.length - Math.max(0, state.step);
      const next = local > .62 ? state.step + 1 : local < .38 ? state.step - 1 : -1;
      const act = state.pinned && stage.classList.contains("is-live") ? acts[next] || null : null;
      if (act === prepared) return;
      prepared?.classList.remove("is-prep");
      act?.classList.add("is-prep");
      prepared = act;
    });
    for (const [index, stop] of stops.entries()) {
      stop.addEventListener("click", () => {
        const top = stage.getBoundingClientRect().top + scrollY;
        const travel = stage.offsetHeight - innerHeight;
        scrollTo({top: top + travel * (index + .5) / stops.length, behavior: "smooth"});
      });
    }

    // The room lights go off as the stage rises into view and the first act follows;
    // both undo when the stage is scrolled back down.
    scenes.watch(stage, (p, state) => {
      stage.classList.toggle("is-live", state.enter > .42);
      document.body.classList.toggle("lights-off", state.enter > .3);
    });

    function sync() {
      const moving = scenes.active;
      rail.hidden = !moving;
      if (moving) mark(Number(stage.dataset.step || 0));
      else {
        stage.classList.remove("is-live");
        document.body.classList.remove("lights-off");
      }
      measure();
    }
    reduce.addEventListener("change", () => setTimeout(sync));
    sync();

    // Each inserted cartridge switches the tube on again.
    if (crt && display) {
      new MutationObserver(() => {
        if (display.hidden || !scenes.active) return;
        crt.classList.remove("replay");
        void crt.offsetWidth;
        crt.classList.add("replay");
      }).observe(display, {attributes: true, attributeFilter: ["hidden"]});
      crt.addEventListener("animationend", () => crt.classList.remove("replay"));
    }
  });
  // Loops in blocks that are off screen are paused (.is-away in room-scenes.css).
  if ("IntersectionObserver" in window) {
    const away = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.classList.toggle("is-away", !entry.isIntersecting);
    }, {rootMargin: "15% 0px"});
    const watchBlocks = () => { for (const block of document.querySelectorAll("main > *, body > footer")) away.observe(block); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchBlocks, {once: true});
    else watchBlocks();
  }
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
    const watchStills = () => { for (const image of document.querySelectorAll("main img")) warm.observe(image); };
    // Start once the entry has played, so decoding never competes with it.
    const later = () => setTimeout(watchStills, 2800);
    if (document.readyState === "complete") later(); else addEventListener("load", later, {once: true});
  }
})();
