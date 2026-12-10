/* Dokebi Punch: embers, the clash impact and hit reactions. */
(() => {
  "use strict";
  const motion = window.GameMotion, scenes = window.ScrollScenes;
  if (!motion || !scenes) return;

  const embers = {count: 42, color: "255,196,110", size: [.8, 2.4], speed: [14, 46], alpha: [.25, .9], drift: 16};
  motion.particles(document.querySelector(".fighter-opening"), embers);

  // The two guardians meet at p = .15; shake once each time the scroll crosses that point.
  const statement = document.querySelector(".statement");
  if (statement) {
    const stage = statement.querySelector(".scene-sticky");
    let before = null;
    scenes.watch(statement, p => {
      const met = p >= .15;
      if (before !== null && met !== before && p < .5) motion.kick(stage);
      before = met;
    });
  }

  const manual = document.querySelector(".play-manual");
  manual?.addEventListener("scenestep", event => {
    if (event.detail.previous >= 0) motion.kick(manual.querySelector(".manual-deck"));
  });

  const gallery = document.querySelector(".filmroll");
  if (gallery) motion.velocity(gallery);

  const lab = document.querySelector("[data-lab=fight]");
  if (lab) {
    new MutationObserver(() => motion.kick(lab.querySelector(".duel-stage")))
      .observe(lab, {attributes: true, attributeFilter: ["data-active"]});
  }
})();
