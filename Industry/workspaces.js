(() => {
  document.documentElement.classList.add("enhanced");

  // Native disclosure panels remain navigable without scripting. The enhanced view
  // exposes keyboard-operable selectors and keeps a single comparison in focus.
  for (const set of document.querySelectorAll(".case-set")) {
    const cases = [...set.querySelectorAll(":scope > details")];
    const controls = document.createElement("div");
    controls.className = "case-options";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", set.getAttribute("aria-label") || "예제 선택");
    set.prepend(controls);
    const buttons = cases.map((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = item.querySelector("summary").textContent;
      controls.append(button);
      button.addEventListener("click", () => activate(index));
      button.addEventListener("keydown", event => {
        const dest = keyboardIndex(event, index, cases.length);
        if (dest !== null) {
          buttons[dest].focus();
          activate(dest);
        }
      });
      return button;
    });
    function activate(index) {
      cases.forEach((item, i) => {
        item.hidden = i !== index;
        item.open = i === index;
        buttons[i].setAttribute("aria-pressed", String(i === index));
      });
    }
    activate(0);
  }

  function keyboardIndex(event, current, length) {
    const delta = { ArrowLeft: -1, ArrowRight: 1, Home: -current, End: length - 1 - current }[event.key];
    if (delta === undefined) return null;
    event.preventDefault();
    return (current + delta + length) % length;
  }

  const study = document.querySelector(".study-layout");
  if (study) {
    const board = study.querySelector(".study-board");
    const steps = [...study.querySelectorAll("[data-step]")];
    const links = [...study.querySelectorAll("[data-step-link]")];
    const figures = [...study.querySelectorAll(".study-plates > figure")];
    const meter = study.querySelector(".study-meter i");
    let active = -1;
    let pending = false;
    function show(index) {
      if (index === active) return;
      active = index;
      links.forEach((link, i) => {
        link.toggleAttribute("aria-current", index === i);
        if (index === i) link.setAttribute("aria-current", "step");
        figures[i].hidden = index !== i;
        steps[i].dataset.active = String(index === i);
      });
      meter.style.width = ((index + 1) / links.length * 100) + "%";
    }
    // With scroll scenes running the steps share one pinned viewport and
    // /assets/studio/scroll-scenes.js reports the step; otherwise the copy scrolls
    // past the board and the nearest article decides.
    const tall = matchMedia("(min-height: 600px)");
    const pinned = () => document.documentElement.classList.contains("scroll-scenes") && tall.matches;
    function travel(index, smooth) {
      const box = study.getBoundingClientRect();
      const top = scrollY + box.top + (box.height - innerHeight) * (index + .5) / links.length;
      scrollTo({ top, behavior: smooth ? "smooth" : "instant" });
    }
    study.addEventListener("scenestep", event => {
      if (event.detail.scene === study && pinned()) show(event.detail.step);
    });
    function onPosition() {
      pending = false;
      if (pinned()) return;
      const mobile = matchMedia("(max-width:690px)").matches;
      const target = mobile ? Math.min(innerHeight * .75, board.offsetHeight + innerHeight * .22) : innerHeight * .55;
      let index = 0;
      for (let i = 1; i < steps.length; i++) {
        if (steps[i].getBoundingClientRect().top <= target) index = i;
      }
      show(index);
    }
    function schedule() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(onPosition);
    }
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    links.forEach((link, index) => {
      link.addEventListener("keydown", event => {
        const dest = keyboardIndex(event, index, links.length);
        if (dest !== null) {
          links[dest].focus({ preventScroll: true });
          links[dest].click();
        }
      });
      link.addEventListener("click", event => {
        if (!pinned()) return show(index);
        event.preventDefault();
        travel(index, true);
      });
    });
    function arrive() {
      const index = steps.findIndex(step => "#" + step.id === location.hash);
      if (index >= 0 && pinned()) travel(index, false);
    }
    addEventListener("hashchange", arrive);
    addEventListener("load", arrive);
    onPosition();
  }

  const plc = document.querySelector(".plc-controls");
  if (plc) {
    let input = false, trip = false, motor = false;
    const buttons = Object.fromEntries([...plc.querySelectorAll("[data-action]")].map(b => [b.dataset.action, b]));
    function render(message) {
      motor = (input || motor) && !trip;
      for (const [name, value] of Object.entries({ input, motor, trip })) {
        const indicator = plc.querySelector('[data-lamp="' + name + '"]');
        indicator.dataset.on = String(value);
        indicator.setAttribute("aria-label", indicator.textContent + (value ? " 켜짐" : " 꺼짐"));
      }
      buttons.start.disabled = input || trip;
      buttons.release.disabled = !input;
      buttons.trip.disabled = trip;
      buttons.clear.disabled = !trip;
      plc.dataset.running = String(motor);
      plc.querySelector("output").textContent = message;
    }
    buttons.start.onclick = () => { input = true; render("기동 입력 ON · 모터와 컨베이어가 운전 중입니다."); };
    buttons.release.onclick = () => { input = false; render(motor ? "기동 입력 OFF · 자기 유지 접점이 모터 운전을 유지합니다." : "기동 입력 OFF · 모터가 정지해 있습니다."); };
    buttons.trip.onclick = () => { trip = true; render("비상 입력 ON · 유지 경로가 끊겨 모터가 정지했습니다."); };
    buttons.clear.onclick = () => { trip = false; render(input ? "비상 입력 OFF · 남아 있는 기동 입력으로 모터가 켜졌습니다." : "비상 입력 OFF · 새 기동 입력 전까지 모터는 정지합니다."); };
    render("대기 · 모터가 정지해 있습니다.");
  }

  const metrics = [...document.querySelectorAll("[data-metric]")];
  if (metrics.length) {
    const samples = document.querySelector("#oee-samples");
    // Outputs keep the number in its own element so it can count up when the calculator appears.
    function write(output, value, percent) {
      const number = output.querySelector("b");
      if (!number) return void (output.textContent = value + (percent ? "%" : ""));
      number.textContent = value;
      const unit = output.querySelector("i");
      if (unit) unit.hidden = !percent;
    }
    function calculate() {
      let total = 100;
      for (const slider of metrics) {
        const raw = Number(slider.value);
        total *= raw / 100;
        write(document.querySelector('[data-metric-value="' + slider.dataset.metric + '"]'), raw.toFixed(1), true);
      }
      write(document.querySelector("[data-total]"), samples.checked ? total.toFixed(1) : "—", samples.checked);
      document.querySelector(".calc-state").textContent = samples.checked ? "계산 가능" : "NoData · 표본 없음";
    }
    for (const slider of metrics) { slider.disabled = false; slider.addEventListener("input", calculate); }
    samples.disabled = false;
    samples.addEventListener("change", calculate);
    calculate();
  }

  const observation = document.querySelector("#obs");
  if (observation) {
    const points = [...document.querySelectorAll(".dots circle")];
    const rows = [...document.querySelectorAll(".data-records tbody tr")];
    function observe() {
      const i = observation.selectedIndex;
      rows.forEach((row, n) => { row.dataset.selected = points[n].dataset.selected = String(i === n); });
      const cells = rows[i].cells;
      document.querySelector("#obs-text").textContent = cells[0].textContent + " · " + cells[1].textContent
        + (i ? " · 직전 차이 " + cells[2].textContent : " · 첫 관측");
    }
    observation.addEventListener("change", observe);
    observe();
  }
})();
