(() => {
  const field = document.querySelector(".field-map");
  const wires = [...field.querySelectorAll(".trace")];
  const points = [...field.querySelectorAll(".rig-link")];
  const caption = document.querySelector(".wire-caption");
  const ribbons = wires.map(wire => {
    const highlight = wire.cloneNode(false);
    highlight.setAttribute("class", "travel-signal");
    highlight.setAttribute("pathLength", "100");
    wire.after(highlight);
    return highlight;
  });
  // Put direction marks in the exposed cable between screens. The two field
  // layouts use different aspect ratios, so their marks have pixel-sized arms.
  const arrows = wires.flatMap(wire => {
    if (wire.classList.contains("reference")) return [];
    const bothWays = wire.dataset.ends === "twin oee";
    return (bothWays ? [[.42, -1], [.59, 1]] : [[.5, 1]]).map(([at, sign]) => {
      const arrow = document.createElementNS("http://www.w3.org/2000/svg", "path");
      arrow.setAttribute("class", "route-tip");
      wire.after(arrow);
      return {wire, arrow, at, sign};
    });
  });
  function shapeArrows() {
    for (const {wire, arrow, at, sign} of arrows) {
      const drawing = wire.ownerSVGElement;
      const sx = drawing.clientWidth / 1000, sy = drawing.clientHeight / 1000;
      if (!sx || !sy) continue;
      const distance = wire.getTotalLength() * at;
      const p = wire.getPointAtLength(distance), q = wire.getPointAtLength(distance + .8);
      const dx = (q.x - p.x) * sx, dy = (q.y - p.y) * sy;
      const length = Math.hypot(dx, dy);
      if (!length) continue;
      const ux = dx / length * sign, uy = dy / length * sign;
      const wing = side => [p.x - (ux * 5 + uy * side * 3) / sx, p.y - (uy * 5 - ux * side * 3) / sy];
      arrow.setAttribute("d", "M" + wing(-1).join(" ") + " L" + p.x + " " + p.y + " L" + wing(1).join(" "));
    }
  }
  shapeArrows();
  if ("ResizeObserver" in window) new ResizeObserver(shapeArrows).observe(field);
  const trackPointer = matchMedia("(pointer: fine) and (min-width: 851px) and (prefers-reduced-motion: no-preference)");
  let hovered = null;
  let frame = 0;
  let x = 0, y = 0;
  function highlight() {
    const active = hovered || (points.includes(document.activeElement) ? document.activeElement : null);
    field.classList.toggle("is-tracing", Boolean(active));
    wires.forEach((wire, index) => {
      const related = Boolean(active && wire.dataset.ends.split(" ").includes(active.dataset.id));
      wire.classList.toggle("is-related", related);
      ribbons[index].classList.toggle("is-running", related && !wire.classList.contains("reference"));
    });
    caption.textContent = active ? document.getElementById(active.getAttribute("aria-describedby")).textContent : "";
  }
  for (const point of points) {
    point.addEventListener("pointerenter", () => { hovered = point; highlight(); });
    point.addEventListener("pointerleave", () => { hovered = null; highlight(); });
    point.addEventListener("focus", highlight);
    point.addEventListener("blur", () => requestAnimationFrame(highlight));
  }
  function position() {
    field.style.setProperty("--rx", y.toFixed(2) + "deg");
    field.style.setProperty("--ry", x.toFixed(2) + "deg");
    frame = 0;
  }
  const stage = field.parentElement;
  stage.addEventListener("pointermove", event => {
    if (!trackPointer.matches) return;
    const box = stage.getBoundingClientRect();
    x = 2.8 * ((event.clientX - box.left) / box.width - .5);
    y = 2.2 * (.5 - (event.clientY - box.top) / box.height);
    if (!frame) frame = requestAnimationFrame(position);
  });
  function reset() { x = 0; y = 0; if (!frame) frame = requestAnimationFrame(position); }
  stage.addEventListener("pointerleave", reset);
  trackPointer.addEventListener("change", reset);
})();
