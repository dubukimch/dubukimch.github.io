/* Smart Grow page wiring. Scroll progress, steps and reveals come from
   /assets/studio/scroll-scenes.js; this file only connects the scene buttons,
   the timeline fill and the contents bar to it. */
(() => {
  "use strict";
  const root = document.documentElement;
  const scenesApi = window.ScrollScenes;
  // Mirrors the un-pin media query in farm-story.css.
  const short = matchMedia("(max-height: 560px), (max-width: 760px) and (max-height: 620px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = value => Math.max(0, Math.min(1, value));
  const pinned = () => Boolean(scenesApi && scenesApi.active) && !short.matches;
  // Progress goes only to the elements that draw from it, and only when it changed, so a
  // scroll frame restyles a handful of nodes instead of a whole scene.
  const put = (element, name, value) => {
    if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
  };
  function feed(scene, targets) {
    let written = false;
    const clear = () => {
      if (!written) return;
      written = false;
      for (const [element, name] of targets) element.style.removeProperty(name);
    };
    scenesApi.watch(scene, p => {
      if (!pinned()) return clear();
      written = true;
      for (const [element, name, value] of targets) put(element, name, value(p).toFixed(4));
    });
    short.addEventListener("change", () => { if (!pinned()) clear(); });
    reduced.addEventListener("change", () => { if (!pinned()) clear(); });
  }

  // Exhibit: step 0 is the opening, steps 1-4 are the four views the buttons name.
  const story = document.querySelector("[data-tour]");
  if (story) {
    const views = [...story.querySelectorAll(".grow-scene")];
    const buttons = [...story.querySelectorAll("[data-go]")];
    const hint = story.querySelector(".grow-hint");
    const steps = views.length + 1;
    let chosen = 0;

    function press(index) {
      for (const [i, button] of buttons.entries()) button.setAttribute("aria-pressed", String(i === index));
    }
    function select(index) {
      chosen = index;
      if (pinned()) {
        // Land late enough in the step that its drawing is complete.
        const travel = story.offsetHeight - innerHeight;
        const top = scrollY + story.getBoundingClientRect().top + travel * (index + 1.72) / steps;
        scrollTo({top, behavior: "instant"});
      } else {
        views[index].scrollIntoView({block: "start", behavior: "instant"});
      }
      press(index);
    }
    function mode() {
      const live = pinned();
      hint.textContent = live ? "스크롤하거나 장면을 선택하세요." : "아래 버튼으로 전시 장면을 선택하세요.";
      const state = live && scenesApi.progress(story);
      press(state ? state.step - 1 : chosen);
    }
    for (const [i, button] of buttons.entries()) {
      button.addEventListener("click", () => select(i));
      button.addEventListener("keydown", event => {
        const direction = {ArrowLeft: -1, ArrowRight: 1}[event.key];
        if (!direction) return;
        event.preventDefault();
        const next = (i + direction + buttons.length) % buttons.length;
        buttons[next].focus({preventScroll: true});
        select(next);
      });
    }
    story.addEventListener("scenestep", event => {
      if (event.detail.scene === story && pinned()) press(event.detail.step - 1);
    });
    if (scenesApi) {
      // --o runs 1→0 through the opening; --l1…--l4 run 0→1 inside each view.
      const opening = [".sprig-a", ".sprig-b", ".grow-bloom i", ".grow-title", ".open-mask", ".scene-greenhouse figcaption", ".grow-control-strip"]
        .map(selector => story.querySelector(selector)).filter(Boolean);
      const targets = opening.map(element => [element, "--o", p => clamp(1 - p * 6.25)]);
      for (const [i, view] of views.entries()) {
        const local = p => clamp(p * steps - (i + 1));
        targets.push([view, "--l" + (i + 1), local], [buttons[i], "--l" + (i + 1), local]);
      }
      feed(story, targets);
      // Composite the title and plate only while the opening is being scrubbed (see farm-story.css).
      scenesApi.watch(story, p => story.classList.toggle("is-opening", pinned() && p > .0005 && p < .165));
    }
    story.classList.add("enhanced");
    mode();
    short.addEventListener("change", mode);
    reduced.addEventListener("change", mode);
  }

  // Flow board: 관찰 lights through the first step, 제어 through the second.
  const flow = document.querySelector(".flow-scene"), board = flow && flow.querySelector(".flow-board");
  if (board && scenesApi) {
    feed(flow, [[board, "--a", p => clamp(p * 3.75)], [board, "--b", p => clamp((p * 3 - 1) * 1.25)]]);
    flow.classList.add("is-wired");
  }

  // Timeline: the rail fills to a line two thirds down the viewport; markers pop as it
  // reaches them and drop back when the page is scrolled up again.
  const line = document.querySelector("[data-timeline]");
  if (line && scenesApi) {
    const items = [...line.querySelectorAll("[data-tl]")];
    const result = document.querySelector("[data-lands]");
    let height = 1, marks = [];
    const measure = () => {
      height = line.offsetHeight || 1;
      marks = items.map(item => (item.offsetTop + 16) / height);
    };
    measure();
    new ResizeObserver(measure).observe(line);
    scenesApi.watch(line, (p, state) => {
      const view = innerHeight;
      // The library reports a list taller than the viewport as a pinned scene, whose --p
      // only starts at the viewport top; rebuild the list's top edge from enter/exit.
      const top = state.enter < 1 ? view * (1 - state.enter)
        : state.exit > 0 ? view * (1 - state.exit) - height
        : state.pinned ? -p * (height - view) : view - p * (view + height);
      const fill = clamp((view * .66 - top) / height);
      line.style.setProperty("--fill", fill.toFixed(4));
      for (const [i, item] of items.entries()) item.classList.toggle("is-reached", fill >= marks[i]);
      if (result) result.classList.toggle("is-landed", fill >= .995);
    });
    root.classList.add("farm-live");
  }

  // Looping decoration rests while its scene is off screen.
  if ("IntersectionObserver" in window) {
    const resting = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.classList.toggle("is-away", !entry.isIntersecting);
    });
    for (const scene of document.querySelectorAll(".grow-story, .flow-scene, .next-band")) resting.observe(scene);
  }

  // Contents bar: keep the current chapter in view when the bar scrolls sideways.
  const bar = document.querySelector(".contents");
  if (bar && "MutationObserver" in window) {
    new MutationObserver(() => {
      const current = bar.querySelector("[aria-current=location]");
      if (current && bar.scrollWidth > bar.clientWidth) bar.scrollTo({left: current.offsetLeft - 24, behavior: reduced.matches ? "instant" : "smooth"});
    }).observe(bar, {attributes: true, attributeFilter: ["aria-current"], subtree: true});
  }
})();
