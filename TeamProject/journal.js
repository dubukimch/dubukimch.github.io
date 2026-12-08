/* Each exhibit uses the published case notes and illustrations already on this page. */
"use strict";

function activateChoices(buttons, choose) {
  function activate(button) {
    for (const other of buttons) {
      other.setAttribute("aria-pressed", String(other === button));
    }
    choose(button);
  }
  for (const [index, button] of buttons.entries()) {
    button.addEventListener("click", () => activate(button));
    button.addEventListener("keydown", event => {
      const offsets = { ArrowRight: 1, ArrowLeft: -1 };
      if (!(event.key in offsets)) return;
      event.preventDefault();
      const target = buttons[(index + offsets[event.key] + buttons.length) % buttons.length];
      target.focus();
      activate(target);
    });
  }
  const first = buttons.find(button => button.getAttribute("aria-pressed") === "true");
  if (first) activate(first);
}

for (const exhibit of document.querySelectorAll("[data-switch]")) {
  const panels = [...exhibit.querySelectorAll("[data-panel]")];
  const buttons = [...exhibit.querySelectorAll("[data-pick]")];
  for (const panel of panels) {
    panel.id ||= "exhibit-" + panel.dataset.panel;
  }
  for (const button of buttons) {
    const panel = panels.find(item => item.dataset.panel === button.dataset.pick);
    if (panel) button.setAttribute("aria-controls", panel.id);
  }
  activateChoices(buttons, button => {
    for (const panel of panels) {
      panel.hidden = panel.dataset.panel !== button.dataset.pick;
    }
  });
  exhibit.classList.add("enhanced");
}

const chapterLinks = [...document.querySelectorAll(".contents a[href^='#']")];
if (chapterLinks.length && "IntersectionObserver" in window) {
  const chapters = chapterLinks.map(link => document.getElementById(link.hash.slice(1)));
  function markChapter() {
    const threshold = innerHeight * .35;
    let selected = chapters[0];
    for (const chapter of chapters) {
      if (chapter.getBoundingClientRect().top <= threshold + 1) selected = chapter;
    }
    for (const [i, link] of chapterLinks.entries()) {
      if (chapters[i] === selected) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  const observer = new IntersectionObserver(markChapter, { rootMargin: "-34% 0px -64% 0px" });
  for (const chapter of chapters) observer.observe(chapter);
  markChapter();
}
