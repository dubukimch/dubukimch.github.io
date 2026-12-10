(() => {
  const menu = document.querySelector(".quick-menu");
  const trigger = menu.querySelector("summary");
  document.addEventListener("pointerdown", event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("focusin", event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !menu.open) return;
    menu.open = false;
    trigger.focus({preventScroll:true});
  });
})();
