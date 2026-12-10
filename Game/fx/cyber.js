/* CYBERMENTICS: data rain, the reticle lock and channel cuts. */
(() => {
  "use strict";
  const motion = window.GameMotion, scenes = window.ScrollScenes;
  const title = document.querySelector(".cyber-content h1");
  if (title) title.dataset.text = title.textContent;
  if (!motion || !scenes) return;

  const rain = {count: 46, color: "183,252,132", size: [1.4, 3.2], speed: [60, 170], alpha: [.12, .5], direction: 1, drift: 0, shape: "streak", twinkle: .2};
  motion.particles(document.querySelector(".cyber-opening"), rain);

  // The reticle settles on its target at p = .42; flash once whenever the scroll crosses it.
  const statement = document.querySelector(".statement");
  if (statement) {
    const reticle = statement.querySelector(".reticle");
    let before = null;
    scenes.watch(statement, p => {
      const locked = p >= .42;
      if (before !== null && locked !== before) motion.kick(reticle);
      before = locked;
    });
  }

  const manual = document.querySelector(".play-manual");
  manual?.addEventListener("scenestep", event => {
    if (event.detail.previous >= 0) motion.kick(manual.querySelector(".manual-deck"));
  });
})();
