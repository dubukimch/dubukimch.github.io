(() => {
  const rail = document.querySelector(".reel");
  const previous = document.querySelector(".reel-controls .previous");
  const next = document.querySelector(".reel-controls .next");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let drag;
  let suppressClick = false;

  function updateControls() {
    previous.disabled = rail.scrollLeft < 3;
    next.disabled = rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 3;
  }
  function show(last) {
    rail.scrollTo({left: last ? rail.scrollWidth - rail.clientWidth : 0,
      behavior: reducedMotion.matches ? "instant" : "smooth"});
  }
  previous.addEventListener("click", () => show(false));
  next.addEventListener("click", () => show(true));
  rail.addEventListener("keydown", event => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const last = event.key === "ArrowRight";
    rail.querySelectorAll(".poster-link")[last ? 1 : 0].focus({preventScroll:true});
    show(last);
  });
  rail.addEventListener("dragstart", event => event.preventDefault());
  rail.addEventListener("pointerdown", event => {
    suppressClick = false;
    if (event.pointerType !== "mouse" || event.button !== 0) return;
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
    if (moved) show(last);
  }
  window.addEventListener("pointerup", drop);
  window.addEventListener("pointercancel", drop);
  rail.addEventListener("click", event => {
    if (suppressClick && event.detail > 0) { event.preventDefault(); suppressClick = false; }
  }, true);
  rail.addEventListener("scroll", updateControls, {passive:true});
  window.addEventListener("resize", updateControls);
  rail.closest(".projects").classList.add("reel-ready");
  updateControls();
})();
