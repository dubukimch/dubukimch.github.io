/* Scroll scenes of the Industry product pages. Progress, steps and reveals come from
   /assets/studio/scroll-scenes.js, which loads after this file; this file prepares the
   markup those scenes use and measures what CSS cannot. */
(() => {
  "use strict";
  const root = document.documentElement;
  const tall = matchMedia("(min-height: 600px)");
  const fine = matchMedia("(pointer: fine)");
  const svg = name => document.createElementNS("http://www.w3.org/2000/svg", name);

  // Parts of each demo arrive in sequence. Tagged here so the markup stays plain.
  const demo = document.querySelector(".instrument");
  if (demo) {
    const parts = demo.querySelectorAll([
      ".machine-top", ".plc-head", ".plc-rig > *", ".gateway-strip", ".gateway-grid > *", ".twin-toolbar",
      ".twin-work > *", ".oee-bar", ".oee-title", ".window-box", ".oee-lab > *", ".oee-ledger", ".data-top",
      ".notebook > *", ".asset-top", ".asset-heading", ".ontology > *", ".dialog-shelf", ".dialog-stream"
    ].join(","));
    demo.setAttribute("data-reveal-group", "");
    for (const part of parts) part.setAttribute("data-reveal", part.matches(".oee-lab > *") ? "scale" : "");
  }

  // The role note lights up word by word: one span per word, indexed for CSS.
  const note = document.querySelector("[data-words]");
  if (note) {
    const words = note.textContent.trim().split(/\s+/);
    note.textContent = "";
    words.forEach((word, index) => {
      const span = document.createElement("span");
      span.className = "word";
      span.style.setProperty("--i", String(index));
      span.textContent = word;
      note.append(span, index < words.length - 1 ? " " : "");
    });
    note.style.setProperty("--n", String(words.length));
  }

  // Cables between the neighbouring products and this one, drawn at layout size.
  const flow = document.querySelector(".role-flow");
  if (flow) {
    const self = flow.querySelector(".role-self");
    for (const side of flow.querySelectorAll(".role-side")) side.dataset.count = String(side.querySelectorAll("li").length);
    const wires = svg("svg");
    wires.setAttribute("class", "role-wires");
    wires.setAttribute("aria-hidden", "true");
    flow.prepend(wires);
    const place = element => {
      let x = 0, y = 0;
      for (let node = element; node && node !== flow; node = node.offsetParent) { x += node.offsetLeft; y += node.offsetTop; }
      return {x, y, w: element.offsetWidth, h: element.offsetHeight};
    };
    const draw = () => {
      wires.setAttribute("viewBox", "0 0 " + flow.offsetWidth + " " + flow.offsetHeight);
      wires.replaceChildren();
      const hub = place(self);
      for (const [selector, incoming] of [[".role-in li", true], [".role-out li", false]]) {
        for (const item of flow.querySelectorAll(selector)) {
          const box = place(item.firstElementChild);
          const beside = box.x + box.w <= hub.x || hub.x + hub.w <= box.x;
          let a, b, bend;
          if (beside) {
            a = incoming ? [box.x + box.w, box.y + box.h / 2] : [hub.x + hub.w, hub.y + hub.h / 2];
            b = incoming ? [hub.x, hub.y + hub.h / 2] : [box.x, box.y + box.h / 2];
            const reach = (b[0] - a[0]) / 2;
            bend = "C" + (a[0] + reach) + " " + a[1] + " " + (b[0] - reach) + " " + b[1] + " ";
          } else {
            a = incoming ? [box.x + box.w / 2, box.y + box.h] : [hub.x + hub.w / 2, hub.y + hub.h];
            b = incoming ? [hub.x + hub.w / 2, hub.y] : [box.x + box.w / 2, box.y];
            const reach = (b[1] - a[1]) / 2;
            bend = "C" + a[0] + " " + (a[1] + reach) + " " + b[0] + " " + (b[1] - reach) + " ";
          }
          const reference = item.classList.contains("is-reference");
          const kind = (incoming ? "wire-in" : "wire-out") + (reference ? " is-reference" : "");
          const path = svg("path");
          path.setAttribute("d", "M" + a.join(" ") + bend + b.join(" "));
          path.setAttribute("class", "wire " + kind);
          if (!reference) path.setAttribute("pathLength", "1");
          wires.append(path);
          if (!reference) {
            const dots = path.cloneNode(false);
            dots.setAttribute("class", "wire-dots " + kind);
            wires.append(dots);
          }
        }
      }
    };
    draw();
    if ("ResizeObserver" in window) new ResizeObserver(draw).observe(flow);
  }

  // Hero: a signal travels the schematic; the screen's flight to the centre is measured.
  const hero = document.querySelector(".product-launch");
  if (hero) {
    for (const stroke of hero.querySelectorAll(".product-schematic > *")) stroke.setAttribute("pathLength", "1");
    const track = hero.querySelector(".product-schematic path");
    if (track) {
      const signal = track.cloneNode(false);
      signal.setAttribute("class", "schematic-signal");
      track.after(signal);
    }
    const stage = hero.querySelector(".scene-sticky");
    const front = hero.querySelector(".product-front");
    const detail = hero.querySelector(".product-detail");
    const centre = element => {
      let x = 0, y = 0;
      for (let node = element; node && node !== stage; node = node.offsetParent) { x += node.offsetLeft; y += node.offsetTop; }
      return [x + element.offsetWidth / 2, y + element.offsetHeight / 2];
    };
    const measure = () => {
      if (!stage || !front || getComputedStyle(stage).position !== "sticky") return;
      const width = stage.clientWidth, height = stage.clientHeight;
      const narrow = width <= 700;
      const grow = Math.max(1, Math.min(width * (narrow ? .95 : .82) / front.offsetWidth, (height - (narrow ? 250 : 190)) / front.offsetHeight, 2.4));
      const [fx, fy] = centre(front);
      hero.style.setProperty("--grow", grow.toFixed(4));
      hero.style.setProperty("--dx", (width / 2 - fx).toFixed(1));
      hero.style.setProperty("--dy", (height / 2 - fy - (narrow ? 20 : 4)).toFixed(1));
      if (detail) {
        // The second screen lands on the lower right corner of the enlarged first one.
        const swell = narrow ? 1.45 : 1.32;
        const [ix, iy] = centre(detail);
        const halfW = detail.offsetWidth * swell / 2, halfH = detail.offsetHeight * swell / 2;
        const tx = Math.min(width - halfW - 14, width / 2 + front.offsetWidth * grow / 2 - halfW * .72);
        const ty = Math.min(height - halfH - 14, height / 2 + front.offsetHeight * grow / 2 - halfH * .35);
        hero.style.setProperty("--inset-grow", String(swell));
        hero.style.setProperty("--ex", (tx - ix).toFixed(1));
        hero.style.setProperty("--ey", (ty - iy).toFixed(1));
      }
    };
    document.addEventListener("DOMContentLoaded", () => {
      measure();
      if ("ResizeObserver" in window && stage) new ResizeObserver(measure).observe(stage);
      // Once the pitch has faded its links leave the tab order.
      window.ScrollScenes?.watch(hero, p => hero.classList.toggle("is-deep", p > .42 && tall.matches));
    });
    window.addEventListener("load", measure);
  }

  // The menu underlines the chapter in view.
  const links = [...document.querySelectorAll('.product-menu a[href^="#"]')];
  if (links.length && "IntersectionObserver" in window) {
    const seen = new Map();
    const watcher = new IntersectionObserver(entries => {
      for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting);
      let current = null;
      for (const link of links) if (seen.get(link.hash.slice(1))) current = link;
      for (const link of links) {
        if (link === current) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      }
    }, {rootMargin: "-45% 0px -50% 0px"});
    for (const link of links) {
      const section = document.getElementById(link.hash.slice(1));
      if (section) watcher.observe(section);
    }
  }

  // Pointer tilt on the finale screen.
  const next = document.querySelector(".adjacent-next");
  const picture = next?.querySelector(".next-screen");
  if (next && picture) {
    let frame = 0, x = 0, y = 0;
    const apply = () => {
      frame = 0;
      const lean = Math.hypot(x, y);
      picture.style.rotate = lean < .01 ? "" : y.toFixed(3) + " " + x.toFixed(3) + " 0 " + (lean * 9).toFixed(2) + "deg";
    };
    next.addEventListener("pointermove", event => {
      if (!fine.matches || root.classList.contains("scroll-still")) return;
      const box = next.getBoundingClientRect();
      x = (event.clientX - box.left) / box.width - .5;
      y = .5 - (event.clientY - box.top) / box.height;
      if (!frame) frame = requestAnimationFrame(apply);
    });
    next.addEventListener("pointerleave", () => { picture.style.rotate = ""; });
  }
})();
