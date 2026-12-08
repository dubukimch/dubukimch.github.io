(() => {
  const stage = document.querySelector(".product-launch");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = true;
  let frame = 0;
  function update() {
    frame = 0;
    if (!visible || reduce.matches) return;
    const bounds = stage.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, -bounds.top / Math.max(1, bounds.height)));
    stage.style.setProperty("--travel", fraction.toFixed(3));
  }
  function schedule() {
    if (!frame && visible && !reduce.matches) frame = requestAnimationFrame(update);
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    }).observe(stage);
  }
  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", schedule);
  reduce.addEventListener("change", schedule);
  schedule();
})();
