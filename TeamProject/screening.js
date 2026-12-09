"use strict";

const film = document.querySelector("[data-film]");
const pin = film.querySelector(".screening-pin");
const viewport = film.querySelector(".film-viewport");
const video = viewport.querySelector("video");
const still = viewport.querySelector(".film-still");
still.decoding = "async";
const slider = film.querySelector("#film-position");
const chooser = film.querySelector(".chapter-select select");
const clock = film.querySelector("output");
const heading = film.querySelector(".film-copy h2");
const description = film.querySelector(".film-copy h2 + p");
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

// A server without byte ranges leaves the video unable to seek; the chapter still stays up then.
function canReach(target) {
  for (let i = 0; i < video.seekable.length; i += 1) {
    if (video.seekable.start(i) <= target + .05 && video.seekable.end(i) >= target - .05) return true;
  }
  return false;
}

// Only one decode at a time, and at most one request per SEEK_GAP ms: on weak graphics each
// decoded frame competes with the page's own scroll frames. A fast drag or a reversed
// scroll replaces the pending target, and the last position is always decoded.
const SEEK_GAP = 200;
let lastSeek = -Infinity, seekTimer = 0;
function seekVideo() {
  if (video.error || !Number.isFinite(video.duration) || video.seeking) return;
  const wait = lastSeek + SEEK_GAP - performance.now();
  if (wait > 0) {
    if (!seekTimer) seekTimer = setTimeout(() => { seekTimer = 0; seekVideo(); }, wait);
    return;
  }
  const target = Math.min(playhead, Math.max(0, video.duration - 1 / 24));
  if (!canReach(target)) {
    viewport.classList.remove("has-frame");
    return;
  }
  if (Math.abs(target - lastRequest) < 1 / 48) return;
  lastRequest = target;
  if (Math.abs(target - video.currentTime) >= 1 / 48) {
    lastSeek = performance.now();
    video.currentTime = target;
  }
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
    const previous = currentChapter;
    currentChapter = chapter;
    viewport.dataset.shot = chapter.shot;
    film.dataset.shot = chapter.shot;
    still.src = chapter.image;
    chooser.value = String(chapter.start);
    // soribit-story.js cross-fades the outgoing title and tints the page from this event.
    film.dispatchEvent(new CustomEvent("filmchapter", {
      detail: { chapter, index: chapters.indexOf(chapter), previous: previous ? chapters.indexOf(previous) : -1, count: chapters.length }
    }));
    heading.textContent = chapter.title;
    description.textContent = chapter.detail;
  }
  slider.value = String(playhead);
  slider.setAttribute("aria-valuetext", stamp(playhead) + " · " + chapter.title);
  clock.textContent = stamp(playhead) + " / 01:00";
  seekVideo();
  film.dispatchEvent(new CustomEvent("filmtime", { detail: { time: playhead, duration, chapters } }));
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
film.addEventListener("filmseek", event => seek(Number(event.detail.time)));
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
