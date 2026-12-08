"use strict";

const film = document.querySelector("[data-film]");
const pin = film.querySelector(".screening-pin");
const viewport = film.querySelector(".film-viewport");
const video = viewport.querySelector("video");
const still = viewport.querySelector(".film-still");
const slider = film.querySelector("#film-position");
const chooser = film.querySelector(".chapter-select select");
const clock = film.querySelector("output");
const heading = film.querySelector(".film-copy h2");
const description = film.querySelector(".film-copy p");
const quietMotion = matchMedia("(prefers-reduced-motion: reduce)");
const shortScreen = matchMedia("(max-height: 420px)");
const chapters = [...document.querySelectorAll(".film-transcript li")].map(item => ({
  start: Number(item.dataset.start),
  sample: Number(item.dataset.frame),
  shot: item.dataset.shot,
  title: item.querySelector("strong").textContent,
  detail: item.querySelector("p").textContent,
  image: item.querySelector("img").getAttribute("src"),
  stamp: item.querySelector("time").textContent
}));

for (const chapter of chapters) {
  chooser.add(new Option(chapter.stamp + " · " + chapter.title, String(chapter.start)));
}

const duration = Number(slider.max);
let playhead = 0;
let currentChapter;
let scrollFrame = 0;
let lastRequest = -1;
const stamp = seconds => "0" + Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");

// Only one decode at a time. A fast drag or a reversed scroll replaces the pending target.
function seekVideo() {
  if (video.error || !Number.isFinite(video.duration) || video.seeking) return;
  const target = Math.min(playhead, Math.max(0, video.duration - 1 / 24));
  if (Math.abs(target - lastRequest) < 1 / 48) return;
  lastRequest = target;
  if (Math.abs(target - video.currentTime) >= 1 / 48) video.currentTime = target;
}

function displayDecodedFrame() {
  if (!video.seeking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    viewport.classList.add("has-frame");
  }
  seekVideo();
}

function render(seconds) {
  playhead = Math.max(0, Math.min(duration, seconds));
  viewport.classList.toggle("at-opening", playhead === 0);
  const chapter = chapters.findLast(item => item.start <= playhead);
  if (currentChapter !== chapter) {
    currentChapter = chapter;
    viewport.dataset.shot = chapter.shot;
    still.src = chapter.image;
    chooser.value = String(chapter.start);
    heading.textContent = chapter.title;
    description.textContent = chapter.detail;
  }
  slider.value = String(playhead);
  slider.setAttribute("aria-valuetext", stamp(playhead) + " · " + chapter.title);
  clock.textContent = stamp(playhead) + " / 01:00";
  seekVideo();
}

function scrollMode() {
  return !quietMotion.matches && !shortScreen.matches;
}

function travel() {
  return Math.max(1, film.offsetHeight - pin.offsetHeight);
}

function syncScroll() {
  scrollFrame = 0;
  if (scrollMode()) render(-film.getBoundingClientRect().top / travel() * duration);
}

function queueScroll() {
  if (!scrollFrame && scrollMode()) scrollFrame = requestAnimationFrame(syncScroll);
}

function seek(seconds) {
  if (scrollMode()) {
    const top = window.scrollY + film.getBoundingClientRect().top;
    window.scrollTo({ top: top + travel() * seconds / duration, behavior: "instant" });
  }
  render(seconds);
}

function configureMotion() {
  film.classList.toggle("scroll-film", scrollMode());
  film.querySelector(".film-gesture").textContent = scrollMode()
    ? "스크롤하거나 시간 막대를 움직여 장면을 넘기세요."
    : "시간 막대나 장면 목록으로 원하는 순간을 선택하세요.";
  if (scrollMode()) syncScroll();
  else render(playhead);
}

for (const link of document.querySelectorAll("a[data-seek]")) {
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!scrollMode()) film.scrollIntoView({ block: "start", behavior: "instant" });
    seek(Number(link.dataset.seek));
    slider.focus({ preventScroll: true });
  });
}
slider.addEventListener("input", () => seek(Number(slider.value)));
chooser.addEventListener("change", () => seek(chapters[chooser.selectedIndex].sample));
video.addEventListener("loadedmetadata", seekVideo);
video.addEventListener("loadeddata", displayDecodedFrame);
video.addEventListener("seeked", displayDecodedFrame);
video.addEventListener("error", () => viewport.classList.remove("has-frame"));
quietMotion.addEventListener("change", configureMotion);
shortScreen.addEventListener("change", configureMotion);
window.addEventListener("scroll", queueScroll, { passive: true });
window.addEventListener("resize", queueScroll);
film.classList.add("enhanced");
video.controls = false;
configureMotion();
displayDecodedFrame();
