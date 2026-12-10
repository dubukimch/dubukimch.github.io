/* Cinema page: the curtain call, pin fitting and the travelling film strip.
   Loaded in the head (not deferred) so the curtains are closed on the first frame.
   Scroll progress comes from /assets/studio/scroll-scenes.js; this file only measures
   the strip when the programme or the window changes. */
(() => {
  "use strict";
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const REST = .93;          // premiere progress at which the screen has settled
  const LEAD = .06, RUN = .88; // the strip rests on its first and last frame

  if (!reduce.matches) {
    root.classList.add("curtain-call");
    addEventListener("load", () => setTimeout(() => root.classList.remove("curtain-call"), 2600), {once: true});
  }

  function start() {
    const scenes = window.ScrollScenes;
    const premiere = document.querySelector(".premiere");
    const program = document.querySelector(".program");
    if (!scenes || !premiere || !program) return;
    const strip = program.querySelector(".reels");
    const reels = [...strip.querySelectorAll(".reel")];
    const counter = program.querySelector(".strip-count");
    const two = number => String(number).padStart(2, "0");
    let visible = reels, centre = -1, queued = 0;

    // Split the marquee into letters for the entrance; the heading keeps its name.
    const title = premiere.querySelector(".marquee h1");
    if (root.classList.contains("curtain-call") && title) {
      title.setAttribute("aria-label", title.textContent.replace(/\s+/g, " ").trim());
      let order = 0;
      const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
      const texts = [];
      while (walker.nextNode()) texts.push(walker.currentNode);
      for (const text of texts) {
        const letters = document.createDocumentFragment();
        for (const character of text.data) {
          if (!character.trim()) { letters.append(character); continue; }
          const letter = document.createElement("span");
          letter.className = "ch";
          letter.setAttribute("aria-hidden", "true");
          letter.style.setProperty("--n", String(order++));
          letter.textContent = character;
          letters.append(letter);
        }
        text.replaceWith(letters);
      }
    }

    const pinned = scene => scenes.active && !scene.classList.contains("flat");
    const top = scene => scene.getBoundingClientRect().top + scrollY;
    const travel = scene => scene.offsetHeight - innerHeight;

    // A scene whose content is taller than the window goes back to the plain layout.
    function fit(scene, content) {
      scene.classList.remove("flat");
      if (!scenes.active) return;
      const sticky = scene.querySelector(".scene-sticky");
      scene.classList.toggle("flat", content.offsetHeight > sticky.clientHeight);
    }

    // Where the small framed screen waits: centred between the marquee and the fold.
    function stage() {
      premiere.style.removeProperty("--y0");
      if (!pinned(premiere)) return;
      const sticky = premiere.querySelector(".scene-sticky");
      const screening = premiere.querySelector(".screening"), projector = premiere.querySelector(".projector");
      const start = parseFloat(getComputedStyle(premiere).getPropertyValue("--s0")) || .64;
      const small = projector.offsetHeight * start;
      const under = premiere.querySelector(".marquee").offsetHeight;
      const fold = Math.min(sticky.clientHeight, innerHeight - top(premiere)) - 64;
      const place = under + Math.max(12, (fold - under - small) / 2);
      const rest = screening.offsetTop + projector.offsetTop + projector.offsetHeight * (1 - start) / 2;
      premiere.style.setProperty("--y0", (place - rest).toFixed(1) + "px");
    }

    function mark(progress) {
      const pp = Math.min(1, Math.max(0, (progress - LEAD) / RUN));
      const index = Math.round(pp * (visible.length - 1));
      if (index === centre) return;
      centre = index;
      for (const reel of reels) reel.classList.toggle("is-centre", reel === visible[index]);
      counter.textContent = two(index + 1) + " / " + two(visible.length);
    }

    function layout() {
      queued = 0;
      visible = reels.filter(reel => !reel.hidden);
      program.style.setProperty("--view", document.documentElement.clientWidth + "px");
      program.style.setProperty("--scene-length", 100 + Math.max(1, visible.length) * 56 + "vh");
      fit(premiere, premiere.querySelector(".premiere-wrap"));
      fit(program, program.querySelector(".program-fit"));
      stage();
      visible.forEach((reel, index) => {
        reel.style.setProperty("--i", String(index));
        reel.style.setProperty("--tilt", (index % 2 ? .8 : -.8) + "deg");
      });
      const last = visible.length - 1;
      program.style.setProperty("--n1", String(Math.max(0, last)));
      program.style.setProperty("--travel", (pinned(program) && last > 0 ? visible[last].offsetLeft - visible[0].offsetLeft : 0) + "px");
      centre = -1;
      scenes.refresh();
      if (pinned(program) && visible.length) mark(scenes.progress(program)?.p || 0);
    }
    const relayout = () => { if (!queued) queued = requestAnimationFrame(layout); };

    scenes.watch(program, progress => { if (pinned(program) && visible.length) mark(progress); });
    addEventListener("resize", relayout);
    addEventListener("load", () => {
      // Frames wait far off to the side of the window, where lazy loading would start late.
      for (const image of strip.querySelectorAll("img")) image.loading = "eager";
      relayout();
    });
    reduce.addEventListener("change", relayout);
    document.addEventListener("cinema:program", () => {
      // A new selection starts on its first frame.
      if (pinned(program) && program.getBoundingClientRect().top < 0) scrollTo({top: top(program), behavior: "instant"});
      layout();
    });
    document.addEventListener("cinema:screen", () => {
      // Another film's notes can be taller or shorter: fit the opening again, and keep the
      // screen in view when that takes the scene off its pin.
      const was = pinned(premiere);
      layout();
      if (was && !pinned(premiere)) premiere.querySelector(".screening").scrollIntoView({block: "start"});
    });

    window.Theatre = {
      /** Scroll to the settled screen of the pinned opening; false when it is not pinned. */
      showScreen() {
        if (!pinned(premiere)) return false;
        scrollTo({top: top(premiere) + travel(premiere) * REST});
        return true;
      }
    };

    // Keyboard focus follows the scenes: nothing is focused while it is out of sight.
    premiere.querySelector(".feature-notes").addEventListener("focusin", event => {
      if (pinned(premiere) && event.target.matches(":focus-visible") && (scenes.progress(premiere)?.p || 0) < .82) window.Theatre.showScreen();
    });
    premiere.querySelector(".marquee").addEventListener("focusin", event => {
      if (pinned(premiere) && event.target.matches(":focus-visible") && (scenes.progress(premiere)?.p || 0) > .1) scrollTo({top: 0});
    });
    strip.addEventListener("focusin", event => {
      const reel = event.target.closest(".reel");
      if (!reel || !pinned(program) || !reel.matches(":focus-visible")) return;
      const share = visible.length > 1 ? visible.indexOf(reel) / (visible.length - 1) : 0;
      scrollTo({top: top(program) + travel(program) * (LEAD + RUN * share)});
    });

    layout();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  // Loops in blocks that are off screen are paused (.is-away in cinema.css).
  if ("IntersectionObserver" in window) {
    const away = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.classList.toggle("is-away", !entry.isIntersecting);
    }, {rootMargin: "15% 0px"});
    const watchBlocks = () => { for (const block of document.querySelectorAll("main > *")) away.observe(block); };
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
    const later = () => setTimeout(watchStills, 1800);
    if (document.readyState === "complete") later(); else addEventListener("load", later, {once: true});
  }
})();
