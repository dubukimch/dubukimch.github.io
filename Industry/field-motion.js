/* Scroll scenes of the Industry hub. Progress and steps come from
   /assets/studio/scroll-scenes.js; this file only prepares what the scenes draw. */
(() => {
  "use strict";
  const hero = document.querySelector(".field-hero");
  const field = document.querySelector(".field-map");
  if (!hero || !field) return;
  const root = document.documentElement;
  const tall = matchMedia("(min-height: 600px)");
  const pinned = () => root.classList.contains("scroll-scenes") && tall.matches;
  const sticky = hero.querySelector(".scene-sticky");
  const heading = hero.querySelector(".field-heading");
  const atlas = hero.querySelector(".atlas");
  const rigs = [...field.querySelectorAll(".rig-link")]
    .sort((a, b) => a.style.getPropertyValue("--k") - b.style.getPropertyValue("--k"));

  // A bright copy of every cable is drawn on while its stage approaches.
  const stageOf = {"plc gateway": 1, "gateway twin": 2, "gateway oee": 3, "twin oee": 3, "data": 4,
    "gateway asset": 5, "plc ai": 6, "gateway ai": 6, "data ai": 6};
  const wires = [...field.querySelectorAll(".trace")].map(wire => {
    const reference = wire.classList.contains("reference");
    const draw = wire.cloneNode(false);
    draw.setAttribute("class", reference ? "flow-draw flow-ref" : "flow-draw");
    draw.removeAttribute("data-ends");
    const stage = stageOf[wire.dataset.ends] ?? 0;
    draw.style.setProperty("--k", String(stage));
    wire.after(draw);
    let ribbon = draw.nextElementSibling;
    while (ribbon && !ribbon.classList.contains("travel-signal") && !ribbon.classList.contains("trace")) ribbon = ribbon.nextElementSibling;
    return {wire, draw, stage, ribbon: !reference && ribbon?.classList.contains("travel-signal") ? ribbon : null};
  });

  // Captions take the place of the page title while the signal passes each product.
  const captions = document.createElement("div");
  captions.className = "flow-captions";
  captions.setAttribute("aria-hidden", "true");
  const line = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  };
  rigs.forEach((rig, index) => {
    const caption = line("div", "flow-caption");
    caption.dataset.stepItem = String(index + 1);
    const name = line("p", "flow-name");
    const order = line("small");
    order.append(line("b", "", String(index + 1).padStart(2, "0")), " · " + rig.querySelector(".rig-bar").textContent);
    const title = line("strong", "", rig.querySelector("strong").textContent);
    title.lang = "en";
    name.append(order, title);
    caption.append(name, line("p", "flow-text", document.getElementById(rig.getAttribute("aria-describedby"))?.textContent || ""));
    captions.append(caption);
  });
  const outro = line("div", "flow-caption flow-outro");
  outro.dataset.stepItem = String(rigs.length + 1);
  outro.append(line("p", "flow-text", hero.querySelector(".field-intro")?.textContent || ""));
  captions.append(outro);
  sticky.append(captions);

  function measure() {
    for (const {wire, draw} of wires) {
      const drawing = wire.ownerSVGElement;
      const sx = drawing.clientWidth / 1000, sy = drawing.clientHeight / 1000;
      if (!sx || !sy) continue;
      // Non-scaling strokes dash in screen pixels, so measure the stretched path.
      const total = wire.getTotalLength();
      let length = 0, last = wire.getPointAtLength(0);
      for (let i = 1; i <= 64; i++) {
        const point = wire.getPointAtLength(total * i / 64);
        length += Math.hypot((point.x - last.x) * sx, (point.y - last.y) * sy);
        last = point;
      }
      draw.style.setProperty("--len", String(Math.ceil(length * 1.05 + 6)));
    }
    // Once the title has receded the map moves up and fills what is left of the viewport.
    const zone = captions.offsetHeight || 150;
    const room = sticky.clientHeight - zone - 6;
    const fit = Math.min(1.07, room / Math.max(1, atlas.offsetHeight), (sticky.clientWidth - 12) / Math.max(1, atlas.offsetWidth));
    sticky.style.setProperty("--fit", Math.max(.55, fit).toFixed(4));
    sticky.style.setProperty("--lift", String(Math.round(heading.offsetHeight - zone)));
  }

  const port = field.querySelector(".file-port");
  function stream(stage) {
    rigs.forEach((rig, index) => {
      rig.classList.toggle("is-live", index === stage);
      rig.classList.toggle("is-lit", index <= stage);
    });
    port?.classList.toggle("is-lit", stage >= 4);
    // Only the cables that reach the product on stage carry a moving signal: each
    // stroke animation repaints its whole bounding box every frame.
    for (const {ribbon, stage: at} of wires) ribbon?.classList.toggle("is-streaming", at === stage && stage > 0);
  }
  hero.addEventListener("scenestep", event => {
    if (event.detail.scene === hero) stream(pinned() ? event.detail.step - 1 : -1);
  });
  stream(-1);
  measure();
  if ("ResizeObserver" in window) new ResizeObserver(measure).observe(sticky);
  document.fonts?.ready.then(measure);
  tall.addEventListener("change", () => stream(-1));

  // Sections off screen stop their loops; the showcase images are
  // decoded before they come on stage so a step change never waits for a decode.
  const showcaseImages = [...document.querySelectorAll(".showcase img")];
  if ("IntersectionObserver" in window) {
    const away = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.classList.toggle("is-away", !entry.isIntersecting);
      }
    }, {rootMargin: "10% 0px 10% 0px"});
    for (const section of document.querySelectorAll(".field-hero,.showcase")) away.observe(section);
    new IntersectionObserver((entries, watcher) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      watcher.disconnect();
      for (const image of showcaseImages) {
        image.loading = "eager";
        image.decode?.().catch(() => {});
      }
    }, {rootMargin: "150% 0px 150% 0px"}).observe(document.querySelector(".showcase") || hero);
  }

  // Running progress for the parts that follow the scroll continuously: the cables of the
  // hero, the product on stage and the progress rail. Set on them alone (see field.css).
  const lines = [...field.querySelectorAll(".route-lines")];
  const rail = document.querySelector(".showcase-rail");
  const put = (element, value) => {
    const text = value.toFixed(4);
    if (element && element.style.getPropertyValue("--q") !== text) element.style.setProperty("--q", text);
  };
  document.addEventListener("DOMContentLoaded", () => {
    const scenes = window.ScrollScenes;
    if (!scenes) return;
    let rest = 0, moving = false;
    scenes.watch(hero, p => {
      for (const drawing of lines) put(drawing, p);
      if (!moving) { moving = true; for (const drawing of lines) drawing.classList.add("is-moving"); }
      clearTimeout(rest);
      rest = setTimeout(() => { moving = false; for (const drawing of lines) drawing.classList.remove("is-moving"); }, 160);
    });
    if (showcase) scenes.watch(showcase, p => {
      put(rail, p);
      put(showcase.querySelector(".showcase-item.is-current"), p);
    });
  });

  // A product that receives keyboard focus while it is off stage is brought on stage.
  const showcase = document.querySelector(".showcase");
  showcase?.addEventListener("focusin", event => {
    const item = event.target.closest(".showcase-item");
    if (!item || !pinned() || item.classList.contains("is-current")) return;
    const box = showcase.getBoundingClientRect();
    const count = showcase.querySelectorAll(".showcase-item").length;
    scrollTo({top: scrollY + box.top + (box.height - innerHeight) * (Number(item.dataset.stepItem) + .5) / count, behavior: "instant"});
  });
})();
