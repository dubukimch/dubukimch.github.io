const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const html = document.documentElement;
function savedPause() {
  try { return sessionStorage.getItem("game-exhibit-paused") === "yes"; }
  catch { return false; }
}
let paused = savedPause();
const motion = document.createElement("button");
motion.type = "button";
motion.className = "motion-toggle";
document.querySelector(".nav-wrap").append(motion);
function setMotion() {
  const still = paused || reduced.matches;
  html.classList.toggle("still", still);
  html.classList.toggle("motion-on", !still);
  for (const source of document.querySelectorAll("[data-duel] source")) {
    source.media = still ? "not all" : "all";
  }
  motion.setAttribute("aria-pressed", String(still));
  motion.textContent = reduced.matches ? "모션 감소 적용" : still ? "모션 재생" : "모션 정지";
  motion.disabled = reduced.matches;
}
motion.addEventListener("click", () => {
  paused = !paused;
  try { sessionStorage.setItem("game-exhibit-paused", paused ? "yes" : "no"); }
  catch { /* The preference still works for the current page. */ }
  setMotion();
});
reduced.addEventListener("change", setMotion);
setMotion();

function markChoice(buttons, active) {
  for (const button of buttons) button.setAttribute("aria-pressed", String(button === active));
}
function showPanel(panels, index, animate = true) {
  for (const [number, panel] of panels.entries()) {
    panel.hidden = number !== index;
    panel.classList.toggle("switched", number === index && animate);
  }
}
for (const exhibit of document.querySelectorAll("[data-viewer]")) {
  const panels = [...exhibit.querySelectorAll("[data-panel]")];
  const buttons = [...exhibit.querySelectorAll("[data-pick]")];
  const text = exhibit.querySelector(".view-count");
  let index = 0;
  function choose(number, animate) {
    index = (number + panels.length) % panels.length;
    showPanel(panels, index, animate);
    markChoice(buttons, buttons[index]);
    text.textContent = String(index + 1).padStart(2, "0") + " / " + String(panels.length).padStart(2, "0") + "　" + buttons[index].textContent;
  }
  for (const [number, button] of buttons.entries()) {
    button.addEventListener("click", () => choose(number, true));
  }
  for (const button of exhibit.querySelectorAll("[data-step]")) {
    button.addEventListener("click", () => choose(index + Number(button.dataset.step), true));
  }
  // A pinned scroll scene (motion.js) drives the same viewer through this event.
  exhibit.addEventListener("viewer-show", event => {
    if (event.target === exhibit && event.detail.index !== index) choose(event.detail.index, true);
  });
  exhibit.classList.add("enhanced");
  exhibit.querySelector(".view-console").hidden = panels.length < 2;
  if (panels.length < 2) exhibit.classList.add("solo-view");
  choose(0, false);
}

for (const opening of document.querySelectorAll("[data-opening]")) {
  const rail = opening.querySelector(".banner-picks");
  const image = opening.querySelector(".opening-image");
  const caption = opening.querySelector("[data-cover-caption]");
  const buttons = [...rail.querySelectorAll("button")];
  rail.hidden = false;
  for (const button of buttons) {
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      image.src = "/Game/media/" + button.dataset.cover + ".webp";
      image.alt = button.dataset.caption;
      image.classList.remove("switched");
      void image.offsetWidth;
      image.classList.add("switched");
      caption.textContent = button.dataset.caption;
      markChoice(buttons, button);
    });
  }
}

for (const desk of document.querySelectorAll(".choice-desk")) {
  const buttons = [...desk.querySelectorAll("[data-choice]")];
  const panels = [...desk.querySelectorAll("[data-choice-panel]")];
  const lab = desk.closest("[data-lab]");
  function select(index) {
    markChoice(buttons, buttons[index]);
    showPanel(panels, index);
    lab.dataset.active = String(index);
  }
  for (const [index, button] of buttons.entries()) button.addEventListener("click", () => select(index));
  desk.querySelector("[data-controls]").hidden = false;
  select(0);
}

const rhythm = document.querySelector("[data-lab=rhythm]");
if (rhythm) {
  const controls = [...rhythm.querySelectorAll("[data-lanes]")];
  const keys = { 3: ["D","F","J"], 5: ["D","F","Space","J","K"], 7: ["S","D","F","Space","J","K","L"] };
  const pads = rhythm.querySelector(".keyboard-pads");
  const status = rhythm.querySelector(".demo-caption");
  const timers = new WeakMap();
  let hits = 0;
  function hit(button) {
    clearTimeout(timers.get(button));
    button.classList.add("is-hit");
    hits++;
    status.textContent = (Number(button.dataset.position) + 1) + "번 레인 · " + button.textContent + " 입력　/　총 " + hits + "회";
    timers.set(button, setTimeout(() => button.classList.remove("is-hit"), 190));
  }
  function lanes(control) {
    hits = 0;
    pads.replaceChildren();
    const selected = keys[control.dataset.lanes];
    for (const [i, key] of selected.entries()) {
      const pad = document.createElement("button");
      pad.type = "button";
      pad.dataset.position = String(i);
      pad.dataset.key = key;
      pad.textContent = key;
      pad.setAttribute("aria-label", (i + 1) + "번 레인 " + key);
      pad.addEventListener("click", () => hit(pad));
      pads.append(pad);
    }
    markChoice(controls, control);
    status.textContent = selected.length + "레인　" + selected.join(" · ");
  }
  pads.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key === " " ? "Space" : event.key.toUpperCase();
    const pad = [...pads.children].find(button => button.dataset.key === key);
    if (!pad) return;
    event.preventDefault();
    if (!event.repeat) hit(pad);
  });
  for (const control of controls) control.addEventListener("click", () => lanes(control));
  rhythm.querySelector("[data-controls]").hidden = false;
  lanes(controls[0]);
}

const yut = document.querySelector("[data-lab=yut]");
if (yut) {
  const sticks = yut.querySelector(".yut-sticks");
  const result = yut.querySelector("output");
  const names = ["모 · 5칸 이동 · 한 번 더 던지기","도 · 1칸 이동","개 · 2칸 이동","걸 · 3칸 이동","윷 · 4칸 이동 · 한 번 더 던지기"];
  const faces = [true, false, false, false];
  for (let index = 0; index < faces.length; index++) {
    const stick = document.createElement("button");
    stick.type = "button";
    stick.addEventListener("click", () => { faces[index] = !faces[index]; paint(); });
    sticks.append(stick);
  }
  function paint() {
    for (const [index, stick] of [...sticks.children].entries()) {
      stick.textContent = faces[index] ? "━" : "×";
      stick.setAttribute("aria-pressed", String(faces[index]));
      stick.setAttribute("aria-label", (index + 1) + "번 가락 " + (faces[index] ? "납작한 면" : "둥근 면") + " · 뒤집기");
    }
    const count = faces.filter(Boolean).length;
    yut.querySelector("[data-flat-count]").textContent = String(count);
    result.textContent = names[count];
  }
  sticks.hidden = false;
  paint();
}

const classic = document.querySelector("[data-lab=classic]");
if (classic) {
  const roles = ["탑", "미드", "정글", "서포트", "바텀"];
  const slots = classic.querySelector(".draft-slots");
  const reset = classic.querySelector("[data-reset]");
  const message = classic.querySelector("output");
  const assigned = new Set();
  let player = null;
  const buttons = roles.map(role => {
    const button = document.createElement("button");
    button.type = "button";
    const label = document.createElement("span");
    button.append(role,label);
    button.addEventListener("click", () => {
      if (assigned.size === roles.length) player = role;
      else if (assigned.has(role)) assigned.delete(role);
      else assigned.add(role);
      render();
    });
    slots.append(button);
    return button;
  });
  function render() {
    for (const [i, role] of roles.entries()) {
      buttons[i].setAttribute("aria-pressed", String(assigned.has(role)));
      buttons[i].dataset.player = String(player === role);
      buttons[i].lastElementChild.textContent = player === role ? "직접 조작" : assigned.has(role) ? "편성됨" : "빈 자리";
    }
    message.textContent = player ? player + " 포지션을 맡았습니다. 다른 자리를 골라 조작 대상을 바꿀 수 있습니다." : assigned.size === roles.length ? "편성 완료 · 이제 직접 조작할 포지션을 선택하세요." : assigned.size + " / 5자리 편성 · 포지션을 골라 채우세요.";
    reset.hidden = assigned.size === 0;
  }
  reset.addEventListener("click", () => { assigned.clear(); player = null; render(); });
  slots.hidden = false;
  render();
}

const filter = document.querySelector(".catalog-filter");
if (filter) {
  const choices = [...filter.querySelectorAll("[data-filter]")];
  const cards = [...document.querySelectorAll(".game-card")];
  function apply(button) {
    const group = button.dataset.filter;
    let count = 0;
    for (const card of cards) {
      card.hidden = group !== "전체" && group !== card.dataset.group;
      if (!card.hidden) count++;
    }
    markChoice(choices, button);
    filter.querySelector("output").textContent = count + "개 작품";
  }
  for (const button of choices) button.addEventListener("click", () => apply(button));
  filter.hidden = false;
  apply(choices[0]);
}

if ("IntersectionObserver" in window) {
  const titles = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add("in-view");
      titles.unobserve(entry.target);
    }
  }, {threshold: .35});
  for (const title of document.querySelectorAll(".exhibit-title")) titles.observe(title);
  const jumps = [...document.querySelectorAll(".game-jumps a")];
  if (jumps.length) {
    const sections = jumps.map(a => document.querySelector(a.hash));
    function position() {
      let active = 0;
      sections.forEach((section, i) => { if (section.getBoundingClientRect().top <= innerHeight * .45) active = i; });
      jumps.forEach((a, i) => { if (i === active) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
    }
    let queued = false;
    window.addEventListener("scroll", () => {
      if (!queued) requestAnimationFrame(() => { position(); queued = false; });
      queued = true;
    }, {passive:true});
    position();
  }
}

for (const hero of document.querySelectorAll(".showcase, .fighter-opening, .rhythm-opening, .cyber-opening")) {
  hero.addEventListener("pointermove", event => {
    if (!html.classList.contains("motion-on") || event.pointerType !== "mouse") return;
    const bounds = hero.getBoundingClientRect();
    hero.style.setProperty("--px", ((event.clientX - bounds.left) / bounds.width * 12 - 6).toFixed(1) + "px");
    hero.style.setProperty("--py", ((event.clientY - bounds.top) / bounds.height * 9 - 4.5).toFixed(1) + "px");
  });
  hero.addEventListener("pointerleave", () => { hero.style.removeProperty("--px"); hero.style.removeProperty("--py"); });
}

for (const rail of document.querySelectorAll(".spot-mode")) {
  const feature = rail.closest(".spotlight");
  const image = feature.querySelector(".spot-art img");
  const canonicalAlt = image.alt;
  const buttons = [...rail.querySelectorAll("button")];
  rail.hidden = false;
  for (const [index, button] of buttons.entries()) {
    button.addEventListener("click", () => {
      image.src = "/Game/media/" + button.dataset.image + ".webp";
      image.alt = button.dataset.alt || canonicalAlt;
      feature.classList.toggle("shows-screen", index === 1);
      markChoice(buttons, button);
    });
  }
}
