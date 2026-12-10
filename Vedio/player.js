(() => {
  const screen = document.querySelector("#screen");
  const poster = document.querySelector("#poster");
  const program = [...document.querySelectorAll(".reel[data-film]")];
  const filterBar = document.querySelector("#genre-controls");
  const transport = document.querySelector(".transport");
  const ALL = "전체", AWARDED = "수상작";
  // Award winners are a selection across the genres; every other selection is one genre.
  const groups = [ALL, ...(program.some(card => card.dataset.award) ? [AWARDED] : []),
    ...new Set(program.map(card => card.dataset.group))];
  let selected = program[0];
  let group = ALL;

  function inGroup(card, name) {
    if (name === ALL) return true;
    return name === AWARDED ? Boolean(card.dataset.award) : card.dataset.group === name;
  }

  function visibleFilms() {
    return program.filter(card => inGroup(card, group));
  }

  function programDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = seconds % 60;
    return [hours && hours + "시간", minutes && minutes + "분", rest && rest + "초"].filter(Boolean).join(" ");
  }

  // A still that cannot be loaded leaves its striped frame; a medal leaves only the award's name.
  function watchImage(image) {
    const hideBroken = () => {
      if (image.closest(".award,.honour")) image.hidden = true;
      else image.style.visibility = "hidden";
    };
    image.addEventListener("error", hideBroken);
    if (image.complete && !image.naturalWidth) hideBroken();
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
      card.hidden = !inGroup(card, name);
    }
    for (const button of filterBar.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.group === name));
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
    button.dataset.group = name;
    button.addEventListener("click", () => selectGenre(name));
    filterBar.append(button);
  }
  filterBar.hidden = false;
  transport.hidden = false;
  selectGenre(group);

  /** Put a film's details beside the screen and mark its card; returns the title. */
  function announce(card) {
    selected = card;
    const title = card.querySelector("h3").textContent;
    document.querySelector("#show-title").textContent = title;
    document.querySelector("#show-type").textContent = card.querySelector(".kind").textContent;
    document.querySelector("#show-description").replaceChildren(
      ...[...card.querySelector(".film-note").childNodes].map(part => part.cloneNode(true))
    );
    const runtime = card.querySelector("time");
    const displayTime = document.querySelector("#show-runtime");
    displayTime.textContent = runtime.textContent;
    displayTime.dateTime = runtime.dateTime;
    document.querySelector("#show-motifs").replaceChildren(
      ...[...card.querySelectorAll(".card-motifs li")].map(item => item.cloneNode(true))
    );
    const honour = document.querySelector("#show-award");
    const award = card.querySelector(".award");
    honour.hidden = !award;
    if (award) {
      const winner = document.createElement("span");
      winner.textContent = "수상작";
      honour.dataset.award = card.dataset.award;
      honour.replaceChildren(...[...award.children].map(part => part.cloneNode(true)), " ", winner);
      for (const medal of honour.querySelectorAll("img")) watchImage(medal);
    } else {
      delete honour.dataset.award;
      honour.replaceChildren();
    }
    document.querySelector("#watch").href = card.href;
    // A vertical film gets a taller screen on narrow windows (cinema.css).
    if (card.dataset.shape) screen.dataset.shape = card.dataset.shape;
    else delete screen.dataset.shape;
    for (const film of program) {
      if (film === card) film.setAttribute("aria-current", "true");
      else film.removeAttribute("aria-current");
    }
    updateTransport();
    // The notes changed height: theatre.js fits the opening scene again.
    document.dispatchEvent(new CustomEvent("cinema:screen"));
    return title;
  }

  /** Show a film as the waiting poster, ready to play, without starting it. */
  function standBy(card) {
    const title = announce(card);
    poster.href = card.href;
    poster.setAttribute("aria-label", title + " 재생");
    // Shorts have a thumbnail in their own proportions; hqdefault holds only its middle band.
    poster.querySelector("img").src = "https://i.ytimg.com/vi/" + card.dataset.film
      + (card.dataset.shape === "tall" ? "/oardefault.jpg" : "/hqdefault.jpg");
  }

  function project(card, moveToPlayer) {
    const title = announce(card);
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
    // While the opening scene is pinned, the theatre scrolls to the settled screen itself.
    if (!window.Theatre?.showScreen() && moveToPlayer) {
      document.querySelector("#screening").scrollIntoView({ block: "start" });
    }
    player.focus({ preventScroll: true });
  }

  function bind(link, film, moveToPlayer) {
    link.addEventListener("click", event => {
      if (event.button || event.metaKey || event.shiftKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      project(film(), moveToPlayer);
    });
  }
  bind(poster, () => selected, false);
  for (const card of program) bind(card, () => card, true);

  function step(direction) {
    const visible = visibleFilms();
    const current = visible.indexOf(selected);
    const next = current < 0 ? (direction > 0 ? 0 : visible.length - 1)
      : (current + direction + visible.length) % visible.length;
    project(visible[next], false);
  }
  document.querySelector("#previous").addEventListener("click", () => step(-1));
  document.querySelector("#next").addEventListener("click", () => step(1));

  for (const image of document.querySelectorAll(".screen img,.still img,.award img")) watchImage(image);

  // /Vedio/?film=<YouTube ID> opens with that film waiting on the screen; an unknown ID keeps the first.
  const requested = new URLSearchParams(location.search).get("film");
  const entry = requested && program.find(card => card.dataset.film === requested);
  if (entry && entry !== selected) standBy(entry);
})();
