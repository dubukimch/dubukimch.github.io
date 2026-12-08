"use strict";

const rack = document.querySelector(".cartridges");
const carts = [...rack.querySelectorAll(".cart")];
const display = document.querySelector(".screen-link");
const glass = display.parentElement;
const off = document.querySelector(".off-screen");
const eject = document.querySelector("#eject");
const filters = document.querySelector(".filters");
const station = document.querySelector(".slot");
const title = document.querySelector("#game-name");
const guide = document.querySelector("#synopsis");
const detail = document.querySelector(".open-game");
const format = document.querySelector("#format");
const statusText = document.querySelector("#announcement");
const emptyShelf = document.querySelector(".no-console");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let loaded = carts[0];
let flight;
let ghost;
let swapId = 0;

function cancelFlight() {
  flight?.cancel();
  ghost?.remove();
  flight = null;
  ghost = null;
}

function show(cart) {
  loaded = cart;
  for (const item of carts) {
    const selected = item === cart;
    item.setAttribute("aria-current", String(selected));
    item.setAttribute("aria-label", item.dataset.insertTitle + (selected ? " 게임 소개 열기" : " 카트리지 넣기"));
  }
  document.body.classList.toggle("empty", !cart);
  display.hidden = !cart;
  off.hidden = Boolean(cart);
  eject.disabled = !cart;
  detail.hidden = !cart;
  if (!cart) {
    title.textContent = emptyShelf.hidden ? "카트리지를 넣어 주세요" : "콘솔";
    guide.textContent = emptyShelf.hidden ? "아래 선반에서 다른 게임을 고를 수 있습니다." : "PC 또는 모바일에서 개발 중인 작품을 살펴보세요.";
    format.textContent = "";
    statusText.textContent = title.textContent;
    return;
  }
  const name = cart.dataset.insertTitle;
  title.textContent = name;
  guide.textContent = cart.dataset.synopsis;
  format.textContent = cart.dataset.genre + "　/　" + cart.querySelector("small").textContent;
  document.querySelector(".screen-title").replaceChildren(...[...cart.querySelector(".cart-label span").childNodes].map(node => node.cloneNode(true)));
  for (const image of display.querySelectorAll("[data-art]")) image.hidden = image.dataset.art !== cart.dataset.key;
  detail.href = display.href = cart.href;
  display.setAttribute("aria-label", name + " 게임 소개 열기");
  statusText.textContent = name + " 카트리지가 들어갔습니다. 게임 소개를 열 수 있습니다.";
}

function fly(cart, inserting) {
  const face = cart.querySelector(".cart-body");
  const from = face.getBoundingClientRect();
  const to = station.getBoundingClientRect();
  if (reduced.matches || !from.width || !face.animate) return Promise.resolve();

  ghost = face.cloneNode(true);
  ghost.classList.add("ghost-cart");
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {left:from.x+"px",top:from.y+"px",width:from.width+"px",height:from.height+"px",padding:"0"});
  const computed = getComputedStyle(face);
  ghost.style.padding = [computed.paddingTop,computed.paddingRight,computed.paddingBottom,computed.paddingLeft].join(" ");
  ghost.style.setProperty("--label",cart.style.getPropertyValue("--label"));
  document.body.append(ghost);
  const x = to.x + to.width / 2 - (from.x + from.width / 2);
  const y = to.y + to.height / 2 - (from.y + from.height / 2);
  const size = Math.min(to.width / from.width * .8,1);
  const path = [
    {transform:"translate(0,0) rotate(0deg)",opacity:1,offset:0},
    {transform:"translate("+x*.38+"px,"+(y*.4-55)+"px) rotate(-9deg) scale(1.03)",opacity:1,offset:.42},
    {transform:"translate("+x+"px,"+(y-6)+"px) rotate(1deg) scale("+size+",.23)",opacity:1,offset:.86},
    {transform:"translate("+x+"px,"+y+"px) rotate(1deg) scale("+size+",.045)",opacity:0,offset:1}
  ];
  flight = ghost.animate(path,{duration:460,easing:"cubic-bezier(.32,.06,.23,1)",direction:inserting?"normal":"reverse",fill:"both"});
  return flight.finished.catch(() => {});
}

async function change(cart, reveal = false) {
  const job = ++swapId;
  cancelFlight();
  // Keep the newest choice authoritative even while a previous cartridge is moving.
  const previous = loaded;
  if (previous && previous !== cart) {
    show(null);
    await fly(previous,false);
    if (job !== swapId) return;
    cancelFlight();
  }
  if (cart) {
    await fly(cart,true);
    if (job !== swapId) return;
    cancelFlight();
    show(cart);
    if (reveal && display.getBoundingClientRect().bottom < 80) {
      document.querySelector(".desk").scrollIntoView({block:"center",behavior:reduced.matches?"instant":"smooth"});
    }
    if (!reduced.matches && glass.animate) {
      glass.animate([{filter:"brightness(1.55)"},{filter:"brightness(1)"}],{duration:210});
    }
  }
}

for (const cart of carts) {
  cart.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || cart === loaded) return;
    event.preventDefault();
    change(cart, true);
  });
}

eject.addEventListener("click", () => {
  if (!loaded) return;
  const previous = loaded;
  change(null);
  previous.focus({preventScroll:true});
});

for (const button of filters.querySelectorAll("button")) {
  button.addEventListener("click", () => {
    ++swapId;
    cancelFlight();
    const platform = button.dataset.platform;
    for (const choice of filters.querySelectorAll("button")) choice.setAttribute("aria-pressed", String(choice === button));
    for (const cart of carts) cart.hidden = platform !== "all" && !cart.dataset.formats.split(" ").includes(platform);
    const available = carts.filter(cart => !cart.hidden);
    emptyShelf.hidden = available.length > 0;
    show(available.includes(loaded) ? loaded : available[0]);
  });
}
reduced.addEventListener("change", () => { if (reduced.matches) flight?.finish(); });
filters.hidden = false;
eject.hidden = false;
show(loaded);
