/* Moonlit Yut: petals over the paper, stars over the night, a piece that hops with the scroll. */
(() => {
  "use strict";
  const motion = window.GameMotion, scenes = window.ScrollScenes;
  if (!motion || !scenes) return;

  motion.particles(document.querySelector(".yut-opening"), {count: 16, color: "173,64,51", size: [2, 4], speed: [10, 24], alpha: [.2, .55], direction: 1, drift: 26,
    paint(context, petal, seconds) {
      context.save();
      context.translate(petal.x, petal.y);
      context.rotate(seconds * .6 + petal.phase);
      context.beginPath();
      context.ellipse(0, 0, petal.r * 1.6, petal.r * .8, 0, 0, 6.2832);
      context.fill();
      context.restore();
    }});

  const statement = document.querySelector(".statement");
  if (statement) {
    motion.particles(statement.querySelector(".scene-sticky"), {count: 60, color: "255,240,205", size: [.5, 1.6], speed: [1, 5], alpha: [.25, .95], drift: 3, twinkle: .7});
    // 걸: three flat faces move the piece three stations, one hop per stretch of scroll.
    const trail = statement.querySelector(".trail"), token = statement.querySelector(".token");
    let hop = 0;
    scenes.watch(statement, p => {
      const next = Math.floor(motion.clamp((p - .38) / .16) * 3 + .001);
      if (next === hop) return;
      hop = next;
      trail.style.setProperty("--hop", String(hop));
      motion.kick(token);
    });
  }

  const manual = document.querySelector(".play-manual");
  manual?.addEventListener("scenestep", event => {
    if (event.detail.previous >= 0) motion.kick(manual.querySelector(".manual-deck"));
  });

  const result = document.querySelector("[data-lab=yut] output");
  if (result) new MutationObserver(() => motion.kick(result)).observe(result, {childList: true, characterData: true, subtree: true});
})();
