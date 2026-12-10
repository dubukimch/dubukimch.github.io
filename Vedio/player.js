(() => {
  const screen = document.querySelector("#screen");
  const program = [...document.querySelectorAll(".reel[data-film]")];
  const filterBar = document.querySelector("#genre-controls");
  const transport = document.querySelector(".transport");
  const groups = ["전체", ...new Set(program.map(card => card.dataset.group))];
  let selected = program[0];
  let group = groups[0];

  function visibleFilms() {
    return program.filter(card => group === "전체" || card.dataset.group === group);
  }

  function programDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = seconds % 60;
    return [hours && hours + "시간", minutes && minutes + "분", rest && rest + "초"].filter(Boolean).join(" ");
  }

  function updateTransport() {
    const visible = visibleFilms();
    const index = visible.indexOf(selected);
    document.querySelector("#selection").textContent = group + " 편성 · "
      + (index < 0 ? visible.length + "편" : (index + 1) + " / " + visible.length);
    for (const button of transport.querySelectorAll("button")) {
      button.disabled = visible.length < 2 && index !== -1;
    }
  }

  function selectGenre(name) {
    group = name;
    for (const card of program) {
      card.hidden = name !== "전체" && card.dataset.group !== name;
    }
    for (const button of filterBar.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.textContent === name));
    }
    const visible = visibleFilms();
    const duration = visible.reduce((seconds, card) => seconds + Number(card.dataset.seconds), 0);
    document.querySelector("#program-count").textContent =
      visible.length + "편 · 총 " + programDuration(duration);
    updateTransport();
    // The film strip in theatre.js lays itself out again for the new selection.
    document.dispatchEvent(new CustomEvent("cinema:program"));
  }

  for (const name of groups) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.addEventListener("click", () => selectGenre(name));
    filterBar.append(button);
  }
  filterBar.hidden = false;
  transport.hidden = false;
  selectGenre(group);

  function project(card, moveToPlayer) {
    selected = card;
    const title = card.querySelector("h3").textContent;
    const player = document.createElement("iframe");
    player.title = title + " · YouTube 플레이어";
    player.src = "https://www.youtube-nocookie.com/embed/" + card.dataset.film + "?autoplay=1&playsinline=1";
    player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    player.allowFullscreen = true;
    player.referrerPolicy = "strict-origin-when-cross-origin";
    screen.replaceChildren(player);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const shutter = document.createElement("span");
      shutter.className = "shutter";
      shutter.setAttribute("aria-hidden", "true");
      shutter.addEventListener("animationend", () => shutter.remove(), { once: true });
      screen.append(shutter);
    }
    document.querySelector("#show-title").textContent = title;
    document.querySelector("#show-type").textContent = card.querySelector(".kind").textContent;
    document.querySelector("#show-description").textContent = card.querySelector(".film-note").textContent;
    const runtime = card.querySelector("time");
    const displayTime = document.querySelector("#show-runtime");
    displayTime.textContent = runtime.textContent;
    displayTime.dateTime = runtime.dateTime;
    document.querySelector("#show-motifs").replaceChildren(
      ...[...card.querySelectorAll(".card-motifs li")].map(item => item.cloneNode(true))
    );
    document.querySelector("#watch").href = card.href;
    for (const film of program) {
      if (film === card) film.setAttribute("aria-current", "true");
      else film.removeAttribute("aria-current");
    }
    updateTransport();
    // While the opening scene is pinned, the theatre scrolls to the settled screen itself.
    if (!window.Theatre?.showScreen() && moveToPlayer) {
      document.querySelector("#screening").scrollIntoView({ block: "start" });
    }
    player.focus({ preventScroll: true });
  }

  function bind(link, card, moveToPlayer) {
    link.addEventListener("click", event => {
      if (event.button || event.metaKey || event.shiftKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      project(card, moveToPlayer);
    });
  }
  bind(document.querySelector("#poster"), program[0], false);
  for (const card of program) bind(card, card, true);

  function step(direction) {
    const visible = visibleFilms();
    const current = visible.indexOf(selected);
    const next = current < 0 ? (direction > 0 ? 0 : visible.length - 1)
      : (current + direction + visible.length) % visible.length;
    project(visible[next], false);
  }
  document.querySelector("#previous").addEventListener("click", () => step(-1));
  document.querySelector("#next").addEventListener("click", () => step(1));

  for (const image of document.querySelectorAll(".screen img,.still img")) {
    const hideBroken = () => { image.style.visibility = "hidden"; };
    image.addEventListener("error", hideBroken);
    if (image.complete && !image.naturalWidth) hideBroken();
  }
})();
