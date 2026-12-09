const switcher = document.querySelector(".feature-switch");
const buttons = [...switcher.querySelectorAll("[data-feature]")];
const features = [...document.querySelectorAll(".spotlight")];

function selectFeature(button) {
  const target = button.getAttribute("aria-controls");
  for (const feature of features) feature.hidden = feature.id !== target;
  for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
}

for (const button of buttons) {
  button.addEventListener("click", () => selectFeature(button));
}
switcher.hidden = false;
