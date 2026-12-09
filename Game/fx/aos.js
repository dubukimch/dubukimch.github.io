/* Dokebi Punch AOS: drifting dust over the atlas, fireflies over the field, step pings. */
(() => {
  "use strict";
  const motion = window.GameMotion;
  if (!motion || !window.ScrollScenes) return;

  motion.particles(document.querySelector(".atlas-opening"), {count: 26, color: "112,96,58", size: [.8, 2], speed: [4, 14], alpha: [.15, .5], drift: 14});

  const manual = document.querySelector(".play-manual");
  manual?.addEventListener("scenestep", event => {
    if (event.detail.previous >= 0) motion.kick(manual.querySelector(".manual-deck"));
  });
})();
