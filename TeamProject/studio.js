(() => {
  const root = document.documentElement;
  const scenes = window.ScrollScenes;
  const show = document.querySelector(".show");
  const rail = document.querySelector(".reel");
  const links = [...rail.querySelectorAll(".poster-link")];
  const previous = document.querySelector(".reel-controls .previous");
  const next = document.querySelector(".reel-controls .next");
  const notes = document.querySelector(".cross-read");
  const picks = [...notes.querySelectorAll("[data-pick]")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  // The pinned stage needs room: a wide landscape viewport, or a tall one.
  const roomy = matchMedia("(min-height: 561px) and (min-width: 761px) and (min-aspect-ratio: 1/1), (min-height: 700px)");
  // Scene progress where each project has settled, where the second takes over and where
  // the masthead has lifted. Keep in step with the ranges in studio.css.
  const SETTLED = [.546, .915], TURN = .66, LIFTED = .2;
  let staged = false, current = 0;
  let drag;
  let suppressClick = false;

  function progress(scene) {
    return scenes?.progress(scene) || {p: 0, step: 0};
  }
  // Scroll the page so a pinned scene shows the given progress.
  function seek(scene, p) {
    const box = scene.getBoundingClientRect();
    scrollTo({top: box.top + scrollY + p * (box.height - innerHeight), behavior: reducedMotion.matches ? "instant" : "smooth"});
  }
  function pinned(scene) {
    const box = scene.getBoundingClientRect();
    return box.top <= 1 && box.bottom >= innerHeight - 1;
  }

  function disable(button, other, off) {
    if (off && document.activeElement === button) other.focus({preventScroll: true});
    button.disabled = off;
  }
  function updateControls() {
    const atStart = staged ? current === 0 : rail.scrollLeft < 3;
    const atEnd = staged ? current === 1 : rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 3;
    disable(previous, next, atStart);
    disable(next, previous, atEnd);
  }
  function showProject(last) {
    if (staged) seek(show, SETTLED[last ? 1 : 0]);
    else rail.scrollTo({left: last ? rail.scrollWidth - rail.clientWidth : 0,
      behavior: reducedMotion.matches ? "instant" : "smooth"});
  }
  previous.addEventListener("click", () => showProject(false));
  next.addEventListener("click", () => showProject(true));
  rail.addEventListener("keydown", event => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const last = event.key === "ArrowRight";
    links[last ? 1 : 0].focus({preventScroll: true});
    showProject(last);
  });
  rail.addEventListener("dragstart", event => event.preventDefault());
  rail.addEventListener("pointerdown", event => {
    suppressClick = false;
    if (staged || event.pointerType !== "mouse" || event.button !== 0) return;
    drag = {id: event.pointerId, x: event.clientX, left: rail.scrollLeft};
  });
  rail.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    const distance = event.clientX - drag.x;
    if (!rail.classList.contains("dragging") && Math.abs(distance) <= 6) return;
    rail.classList.add("dragging");
    rail.setPointerCapture(event.pointerId);
    suppressClick = true;
    rail.scrollLeft = drag.left - distance;
  });
  function drop(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const moved = rail.classList.contains("dragging");
    const offset = rail.scrollLeft - drag.left;
    const last = Math.abs(offset) > 30 ? offset > 0 : rail.scrollLeft > (rail.scrollWidth - rail.clientWidth) / 2;
    drag = undefined;
    rail.classList.remove("dragging");
    if (rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    if (moved) showProject(last);
  }
  window.addEventListener("pointerup", drop);
  window.addEventListener("pointercancel", drop);
  rail.addEventListener("click", event => {
    if (suppressClick && event.detail > 0) { event.preventDefault(); suppressClick = false; }
  }, true);
  rail.addEventListener("scroll", updateControls, {passive: true});
  window.addEventListener("resize", updateControls);

  // Keyboard focus on the stage brings the focused project (or the stage itself) on screen.
  show.addEventListener("focusin", event => {
    if (!staged || !event.target.matches(":focus-visible")) return;
    const index = links.indexOf(event.target.closest(".poster-link"));
    const p = progress(show).p;
    if (index < 0) {
      if (event.target.closest(".reel-tools") && p < LIFTED) seek(show, SETTLED[0]);
    } else if (!pinned(show) || (index === 0 ? p < .5 || p > .6 : p < .88)) seek(show, SETTLED[index]);
  });

  // 현장 노트: scroll steps press the matching tab; a pressed tab scrolls to its step.
  let syncing = false, bound = -1, boundTimer = 0;
  function pressStep(step) {
    const button = picks[step];
    if (!button || button.getAttribute("aria-pressed") === "true") return;
    syncing = true;
    button.click();
    syncing = false;
  }
  function release() {
    if (bound < 0) return;
    bound = -1;
    clearTimeout(boundTimer);
    if (staged) pressStep(progress(notes).step);
  }
  function seekPick() {
    if (!staged || syncing) return;
    const index = picks.findIndex(button => button.getAttribute("aria-pressed") === "true");
    if (index < 0 || (progress(notes).step === index && pinned(notes))) return;
    // Hold the chosen tab while the page scrolls past the steps in between.
    bound = index;
    clearTimeout(boundTimer);
    boundTimer = setTimeout(release, 1600);
    seek(notes, (index + .5) / picks.length);
  }
  notes.addEventListener("scenestep", event => {
    if (event.target !== notes || !staged) return;
    if (bound >= 0 && event.detail.step !== bound) return;
    bound = -1;
    pressStep(event.detail.step);
  });
  notes.addEventListener("click", event => {
    if (event.target.closest("[data-pick]")) seekPick();
  });
  notes.addEventListener("keydown", event => {
    if ((event.key === "ArrowRight" || event.key === "ArrowLeft") && event.target.closest("[data-pick]")) seekPick();
  });
  notes.addEventListener("focusin", event => {
    if (!staged || bound >= 0 || pinned(notes) || !event.target.matches(":focus-visible")) return;
    seek(notes, (Math.max(0, progress(notes).step) + .5) / picks.length);
  });
  window.addEventListener("scrollend", release);

  function setStage() {
    const on = Boolean(scenes) && "IntersectionObserver" in window && !reducedMotion.matches && roomy.matches;
    if (on !== staged) {
      staged = on;
      root.classList.toggle("hub-stage", on);
      if (on) rail.scrollLeft = 0;
      // The layout changed height: let the scenes measure again.
      scenes?.refresh();
      if (on) pressStep(progress(notes).step);
    }
    updateControls();
  }
  // Which parts of the stage are showing, so the loops of the others can rest.
  let act = "";
  scenes?.watch(show, p => {
    const showing = (p < .21 ? "mast " : "") + (p > .08 && p < .74 ? "soribit " : "") + (p > .59 ? "grow" : "");
    if (showing !== act) show.dataset.act = act = showing;
    const now = p >= TURN ? 1 : 0;
    if (now === current) return;
    current = now;
    if (staged) updateControls();
  });
  if ("IntersectionObserver" in window) {
    const near = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.classList.toggle("is-near", entry.isIntersecting);
    }, {rootMargin: "10% 0px"});
    for (const part of document.querySelectorAll(".show,.doors")) near.observe(part);
    root.classList.add("ambient-watch");
  }
  // Covered posters are kept painted (html.stage-warm) except around page navigations, when the
  // view transition must see only what is really showing. The capture listener runs first.
  let warming = 0;
  window.addEventListener("pageshow", () => {
    clearTimeout(warming);
    warming = setTimeout(() => root.classList.add("stage-warm"), 700);
  });
  window.addEventListener("pageswap", () => {
    clearTimeout(warming);
    root.classList.remove("stage-warm");
  }, {capture: true});
  roomy.addEventListener("change", setStage);
  reducedMotion.addEventListener("change", setStage);
  rail.closest(".projects").classList.add("reel-ready");
  setStage();
})();
