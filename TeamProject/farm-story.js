(() => {
  const story = document.querySelector("[data-tour]");
  const pin = story.querySelector(".grow-pin");
  const scenes = [...story.querySelectorAll(".grow-scene")];
  const steps = [...story.querySelectorAll("[data-step]")];
  const hint = story.querySelector(".grow-hint");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = value => Math.max(0, Math.min(1, value));
  let active = -1;
  let value = 0;
  let pending = 0;
  let tracking = false;

  function paint(progress) {
    value = clamp(progress);
    const position = value * (scenes.length - 1);
    const start = Math.floor(position);
    const fraction = position - start;
    // Keep each source photograph readable before dissolving to the next.
    const mix = clamp((fraction - .52) / .44);
    const current = mix < .5 ? start : Math.min(start + 1, scenes.length - 1);
    for (const [i, scene] of scenes.entries()) {
      const exposure = i === start ? 1 - mix : i === start + 1 ? mix : 0;
      scene.style.setProperty("--exposure", String(exposure));
      scene.style.setProperty("--zoom", String(1 + clamp(position - i) * .065));
    }
    if (current === active) return;
    active = current;
    story.dataset.current = String(current);
    for (const [i, scene] of scenes.entries()) {
      scene.classList.toggle("current", i === active);
      scene.setAttribute("aria-hidden", String(i !== active));
      steps[i].setAttribute("aria-pressed", String(i === active));
    }
  }
  function travel() { return Math.max(1, story.offsetHeight - pin.offsetHeight); }
  function sync() {
    pending = 0;
    if (!tracking) return;
    const progress = clamp(-story.getBoundingClientRect().top / travel());
    if (progress !== value || active < 0) paint(progress);
  }
  function queue() {
    if (!pending && tracking) pending = requestAnimationFrame(sync);
  }
  function configure() {
    story.style.setProperty("--pin-height", pin.offsetHeight + "px");
    tracking = !reduced.matches && window.innerHeight > pin.offsetHeight + 3;
    story.classList.toggle("tracking", tracking);
    hint.textContent = tracking ? "스크롤하거나 장면을 선택하세요." : "아래 버튼으로 전시 장면을 선택하세요.";
    if (tracking) sync();
    else paint(value);
  }
  function select(index) {
    const next = index / (scenes.length - 1);
    if (tracking) {
      const top = scrollY + story.getBoundingClientRect().top + travel() * next;
      window.scrollTo({top, behavior:"instant"});
    }
    paint(next);
  }
  for (const [i, step] of steps.entries()) {
    step.addEventListener("click", () => select(i));
    step.addEventListener("keydown", event => {
      const direction = {ArrowLeft:-1,ArrowRight:1}[event.key];
      if (!direction) return;
      event.preventDefault();
      const next = (i + direction + steps.length) % steps.length;
      steps[next].focus({preventScroll:true});
      select(next);
    });
  }
  story.classList.add("enhanced");
  paint(0);
  configure();
  new ResizeObserver(configure).observe(pin);
  reduced.addEventListener("change", configure);
  window.addEventListener("resize", configure);
  window.addEventListener("scroll", queue, {passive:true});
  const board = document.querySelector(".flow-board");
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      board.classList.add("in-view");
      observer.disconnect();
    }
  });
  observer.observe(board);
})();
