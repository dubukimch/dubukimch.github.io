/* Rhythm Seoul: falling notes, equalizers that answer the scroll, step hits. */
(() => {
  "use strict";
  const motion = window.GameMotion, scenes = window.ScrollScenes;
  if (!motion || !scenes) return;

  // Notes fall down fourteen lane columns behind the opening.
  const hero = document.querySelector(".rhythm-opening");
  motion.particles(hero, {count: 22, size: [5, 9], speed: [70, 150], alpha: [.25, .6], direction: 1, drift: 0, twinkle: .15,
    paint(context, note, seconds, width) {
      const lanes = 14, lane = Math.floor(note.phase / 6.28 * lanes), column = width / lanes;
      context.fillStyle = lane % 2 ? "rgb(255,195,224)" : "rgb(159,216,255)";
      context.fillRect(lane * column + column * .2, note.y, column * .6, note.r);
    }});

  // An equalizer drawn on one small canvas; it jumps higher while the page scrolls fast.
  function equalizer(host, scene) {
    if (!host) return;
    const speed = motion.velocity(scene, null);
    const bars = innerWidth < 700 ? 24 : 48;
    const wave = Array.from({length: bars}, (_, index) => ({
      top: .35 + .65 * Math.abs(Math.sin(index * 1.7) * Math.cos(index * .45)),
      rate: 1 / (.75 + (index * 37 % 11) / 11 * .9),
      phase: (index * 53 % 17) / 3
    }));
    let fill = null;
    const canvas = motion.loop(host, (context, width, height, seconds) => {
      if (!fill || fill.h !== height) {
        fill = context.createLinearGradient(0, height, 0, 0);
        fill.addColorStop(0, "#ff8fc4"); fill.addColorStop(.55, "#ffc3e0"); fill.addColorStop(1, "#9fd8ff");
        fill.h = height;
      }
      context.fillStyle = fill;
      const lift = .45 + Math.min(1, Math.abs(speed.value)) * 1.5, column = width / bars;
      for (const [index, bar] of wave.entries()) {
        const swing = .12 + (bar.top - .12) * (.5 + .5 * Math.sin(seconds * bar.rate * Math.PI + bar.phase));
        const size = Math.min(height, height * swing * lift);
        context.fillRect(index * column + 1.5, height - size, column - 3, size);
      }
    }, {scale: .5, className: "eq"});
    return canvas;
  }
  if (hero) equalizer(hero, hero);
  const statement = document.querySelector(".statement");
  if (statement) equalizer(statement.querySelector(".statement-fx"), statement);

  const gallery = document.querySelector(".filmroll");
  if (gallery) motion.velocity(gallery);

  const manual = document.querySelector(".play-manual");
  manual?.addEventListener("scenestep", event => {
    if (event.detail.previous >= 0) motion.kick(manual.querySelector(".manual-deck"));
  });
})();
