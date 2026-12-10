/* Every building, building site, prop and vehicle is modelled in code as coloured voxels.
   A model's front is its south side (+y); vehicles point along +x. Models are built only when asked for. */
(() => {
  "use strict";
  const P = window.PixelCity, {ink, Vox, hash} = P;
  const C = {
    white: ink("#f4efe2"), cream: ink("#e9dcb9"), sand: ink("#d6c193"), concrete: ink("#bdb8ab"), stone: ink("#9c988d"),
    slate: ink("#6d727a"), coal: ink("#3c4049"), night: ink("#232833"), steel: ink("#8b97a3"), steelDark: ink("#5f6b78"),
    silver: ink("#c5ccd2"), rust: ink("#a8623b"), oxide: ink("#b4513a"), brick: ink("#b45a3e"), brickDark: ink("#8f4532"),
    red: ink("#d8443c"), redDark: ink("#a5302f"), orange: ink("#ee8a33"), yellow: ink("#f3c241"), gold: ink("#d9a33a"),
    green: ink("#58a55c"), greenDark: ink("#3f7f4b"), leaf: ink("#6fb858"), lime: ink("#b4e86a"), mint: ink("#8fe6c8"), teal: ink("#2aa69a"),
    blue: ink("#3f78c4"), sky: ink("#6fb0cf"), navy: ink("#2a3c63"), purple: ink("#7d58c9"), plum: ink("#3d2f6e"), pink: ink("#ea6f9e"),
    magenta: ink("#ff5fb0"), cyan: ink("#6af0ff"), neon: ink("#7dff8a"),
    wood: ink("#9a6b43"), woodDark: ink("#6f4a2f"), soil: ink("#8a6243"), soilDark: ink("#6b4a34"), tyre: ink("#22252c"), glassDark: ink("#2d4257"),
    glass: ink("#7fa3b8"), pane: ink("#bfe6ea", 104), paneRib: ink("#f4f7f2"), warm: ink("#f6d488"), door: ink("#4a3b33"),
    water: ink("#4f9cc4"), waterLight: ink("#8fd0e4"), foam: ink("#e6f6f8"), tile: ink("#44545f"), tileLight: ink("#566874"),
    hazard: ink("#f3c241"), cone: ink("#f06a2a"), netGreen: ink("#3fa56a", 170), netBlue: ink("#3f8fc4", 170), netOrange: ink("#ee8a33", 170)
  };

  const defs = new Map(), built = new Map();
  const define = (name, make) => defs.set(name, make);
  /* A model is {vox, sign, ...}; its stacked sprite is cached for each quarter turn. */
  function sprite(name, turn = 0, grounded = false) {
    const key = name + "/" + turn + (grounded ? "g" : "");
    if (built.has(key)) return built.get(key);
    if (!built.has(name)) { const made = defs.get(name)(); built.set(name, made instanceof Vox ? {vox: made} : made); }
    const model = built.get(name), stacked = P.stack(model.vox.turned(turn), grounded);
    stacked.sign = model.sign || null; stacked.name = name;
    built.set(key, stacked);
    return stacked;
  }

  /* --- parts shared by the finished buildings ------------------------------------------------ */
  const TONES = {
    blue: {glass: "#6fb0cf", dark: "#4b86a8", bright: "#a9d6e6", frame: "#e8e4d8", core: "#aeb4b8", roof: "#9aa0a4"},
    night: {glass: "#3f6f8f", dark: "#2c5270", bright: "#6f9fbd", frame: "#2b3440", core: "#566270", roof: "#4a535e"},
    teal: {glass: "#58b5a8", dark: "#3a8f86", bright: "#9adccf", frame: "#f1ead6", core: "#b9b8a8", roof: "#a3a394"},
    silver: {glass: "#9ad0e6", dark: "#6fb0cf", bright: "#d0ecf4", frame: "#c9ccd0", core: "#aab0b6", roof: "#8d949a"}
  };
  function facade(kind, tone, id) {
    const glass = ink(tone.glass), dark = ink(tone.dark), bright = ink(tone.bright), frame = ink(tone.frame);
    const paneOf = (side, cell, floor) => { const n = hash(id * 7 + side, cell, floor); return n < .16 ? bright : n < .3 ? dark : glass; };
    return (u, k, side, length) => {
      if (u === 0 || u === length - 1) return frame;
      const floor = Math.floor(k / 4), step = k % 4;
      if (kind === "grid") return (u - 1) % 4 === 3 || step === 3 ? frame : paneOf(side, Math.floor((u - 1) / 4), floor);
      if (kind === "bands") return step >= 2 ? frame : paneOf(side, Math.floor(u / 6), floor);
      if (kind === "fins") return (u - 1) % 3 === 2 ? frame : step === 3 ? dark : paneOf(side, Math.floor((u - 1) / 3), floor);
      return step === 3 ? dark : paneOf(side, Math.floor(u / 5), floor);
    };
  }
  function block(v, x, y, z, w, d, h, wall, tone) {
    v.box(x, y, z, w, d, h, ink(tone.core));
    v.walls(x, y, z, w, d, h, (u, k, side, length) => wall(u, k + z, side, length));
    v.box(x, y, z + h - 1, w, d, 1, ink(tone.roof));
    v.walls(x, y, z + h - 1, w, d, 2, () => ink(tone.frame), 1);
  }
  const lobby = (v, x, y, w, d, frame) => v.walls(x, y, 0, w, d, 3, (u, k, side, length) => u < 1 || u >= length - 1 ? frame : side === 0 && Math.abs(u - length / 2) < 3 ? C.door : side === 0 ? C.warm : 0);
  const airUnit = (v, x, y, z) => { v.box(x, y, z, 5, 4, 2, C.silver); v.box(x + 1, y + 1, z + 2, 3, 2, 1, C.slate); };

  /* --- Industry: seven finished works -------------------------------------------------------- */
  define("plc", () => {  // a factory hall with a saw-tooth roof, a stack and an outdoor conveyor
    const v = new Vox(56, 42, 46);
    v.box(2, 4, 0, 50, 30, 16, ink("#8d6a58"));
    v.walls(2, 4, 0, 50, 30, 16, (u, k, side, length) => {
      if (u % 10 === 0 || u === length - 1) return C.brickDark;
      if (side === 0 && u > 30 && u < 44 && k < 10) return k === 9 ? C.hazard : u % 2 ? C.steel : C.silver;
      if (k > 9 && k < 14 && u % 10 > 2 && u % 10 < 8) return hash(side, Math.floor(u / 10), 2) < .5 ? C.warm : C.glass;
      return k === 0 || k === 15 ? C.brickDark : (u + k) % 5 === 0 ? ink("#a55238") : C.brick;
    });
    for (let x = 0; x < 50; x += 1) {
      const rise = Math.floor((x % 10) / 2), drop = x % 10 === 9;
      for (let y = 0; y < 30; y += 1) for (let z = 0; z <= rise; z += 1) v.put(2 + x, 4 + y, 16 + z, drop ? (y % 6 ? ink("#9ad0e6") : C.white) : z === rise ? (y % 4 ? C.steel : C.steelDark) : C.steelDark);
    }
    for (let z = 0; z < 44; z += 1) {
      const reach = 4 - z / 22;
      v.disc(8, 9, reach, z, 1, (i, j) => z > 32 ? (Math.floor((44 - z) / 3) % 2 ? C.white : C.red) : i < 0 ? C.concrete : C.stone);
    }
    v.box(6, 36, 3, 22, 4, 1, C.coal); v.paint(6, 36, 4, 22, 4, 1, i => i % 3 ? C.steelDark : C.steel);
    for (const x of [6, 16, 26]) v.box(x, 36, 0, 2, 4, 3, C.steelDark);
    v.box(10, 37, 5, 4, 3, 3, C.orange); v.box(20, 37, 5, 3, 2, 2, C.sky);
    v.box(0, 35, 0, 4, 6, 8, C.yellow); v.box(1, 40, 3, 2, 1, 3, C.night);
    return {vox: v, sign: [8, 4, 22]};
  });
  define("iiot", () => {  // a gateway station: a low operations block, a core of dark glass and a relay mast
    const v = new Vox(50, 38, 66), tone = TONES.night, wall = facade("bands", tone, 5);
    v.box(2, 4, 0, 46, 30, 16, ink("#d9dcd6"));
    v.walls(2, 4, 0, 46, 30, 16, (u, k, side, length) => u === 0 || u === length - 1 ? C.slate : k === 15 ? C.cyan : k > 6 && k < 11 ? (u % 6 === 0 ? C.slate : hash(side, u >> 1, 1) < .25 ? C.cyan : C.glassDark) : (u + 1) % 8 === 0 ? ink("#c4c8c2") : ink("#e6e8e2"));
    lobby(v, 2, 4, 46, 30, C.slate); v.box(2, 4, 15, 46, 30, 1, ink("#b9bdb8"));
    block(v, 22, 10, 16, 22, 18, 14, wall, tone);
    v.walls(22, 10, 28, 22, 18, 1, () => C.cyan, 1);
    for (let z = 16; z < 62; z += 1) {
      const inset = z > 44 ? 1 : 0;
      v.walls(7 + inset, 12 + inset, z, 8 - inset * 2, 8 - inset * 2, 1, (u, k, side) => u === 0 || u === 7 - inset * 2 || (u + z) % 4 === 0 ? (Math.floor(z / 6) % 2 ? C.red : C.white) : 0, 1);
    }
    v.box(10, 15, 62, 2, 2, 4, C.red);
    for (const [x, y, z] of [[4, 20, 40], [15, 12, 48], [5, 13, 54]]) { v.disc(x, y, 3.2, z, 1, C.white); v.disc(x, y, 1.4, z + 1, 1, C.silver); }
    airUnit(v, 38, 24, 16); airUnit(v, 4, 26, 16);
    return {vox: v, sign: [8, 10, 31]};
  });
  define("twin", () => {  // the real cell and its twin: one solid hall, one drawn only as a glowing frame
    const v = new Vox(56, 36, 42), tone = TONES.teal, wall = facade("grid", tone, 3);
    block(v, 2, 4, 0, 22, 28, 28, wall, tone); lobby(v, 2, 4, 22, 28, C.white);
    airUnit(v, 5, 8, 28); v.box(14, 20, 28, 6, 6, 4, C.concrete);
    const edge = ink("#4fd8ff"), fill = ink("#7fd8f0", 56);
    v.box(32, 4, 0, 22, 28, 28, fill);
    v.paint(32, 4, 0, 22, 28, 29, (i, j, k) => {
      const ex = i === 0 || i === 21, ey = j === 0 || j === 27, ez = k === 0 || k === 28 || k % 7 === 0;
      return (ex && ey) || (ex && ez) || (ey && ez) ? edge : 0;
    });
    v.box(24, 14, 12, 8, 6, 1, C.white); v.paint(24, 14, 13, 8, 6, 3, (i, j) => j === 0 || j === 5 ? (i % 2 ? C.pane : C.paneRib) : 0); v.box(24, 14, 16, 8, 6, 1, C.white);
    v.box(0, 2, 0, 56, 32, 1, ink("#cfd3cd"));
    return {vox: v, sign: [0, 2, 30]};
  });
  define("oee", () => {  // an office with a gauge across its front and a bar chart on the roof
    const v = new Vox(48, 36, 48), tone = TONES.blue, wall = facade("curtain", tone, 9);
    block(v, 2, 4, 0, 44, 28, 28, wall, tone); lobby(v, 2, 4, 44, 28, C.white);
    v.paint(8, 31, 5, 32, 2, 20, (i, j, k) => {
      const x = i - 15.5, y = k - 2, far = Math.hypot(x, y);
      if (y < 0) return k === 1 && Math.abs(x) < 14 ? C.night : 0;
      if (far > 14.5) return 0;
      if (far > 10) { const turn = Math.atan2(y, x); return turn > 2.1 ? C.red : turn > 1.1 ? C.orange : C.green; }
      if (Math.abs(x * .9 + y * .45 - 1) < 1.2 && x < 4 && y < 10) return C.night;
      return far < 2.4 ? C.night : C.white;
    });
    [[8, 6, C.green], [16, 12, C.yellow], [24, 9, C.orange], [32, 16, C.green]].forEach(([x, tall, tone]) => { v.box(x, 10, 28, 6, 6, tall, tone); v.box(x, 10, 28 + tall - 1, 6, 6, 1, C.white); });
    return {vox: v, sign: [0, 12, 29]};
  });
  define("data", () => {  // a data hall with coolers on the roof and a stack of storage drums
    const v = new Vox(58, 38, 40);
    v.box(2, 6, 0, 54, 28, 14, ink("#5a626c"));
    v.walls(2, 6, 0, 54, 28, 14, (u, k, side, length) => u === 0 || u === length - 1 ? C.night : k === 13 ? C.teal : k % 3 === 1 && u % 9 > 1 ? C.coal : side === 0 && Math.abs(u - 8) < 3 && k < 6 ? C.warm : (u % 9 === 0 ? ink("#4d555e") : ink("#69727c")));
    v.box(2, 6, 13, 54, 28, 1, ink("#7b848d"));
    for (const x of [26, 36, 46]) for (const y of [11, 23]) { v.disc(x, y, 4, 14, 3, (i, j) => i * i + j * j < 6 ? C.coal : C.silver); v.disc(x, y, 2, 17, 1, C.steelDark); }
    for (let n = 0; n < 4; n += 1) {
      v.disc(12, 20, 8, 14 + n * 6, 4, (i, j, k) => k === 3 ? C.mint : i * i + j * j > 50 ? C.teal : ink("#1f8278"));
      v.disc(12, 20, 5, 18 + n * 6, 2, C.night);
    }
    v.disc(12, 20, 8, 38, 1, C.mint);
    return {vox: v, sign: [10, 12, 18]};
  });
  define("assist", () => {  // a research tower that carries a lit sphere
    const v = new Vox(40, 38, 76), tone = TONES.silver, wall = facade("fins", tone, 6);
    block(v, 2, 4, 0, 36, 30, 10, facade("bands", tone, 2), tone); lobby(v, 2, 4, 36, 30, C.white);
    block(v, 7, 8, 10, 26, 22, 34, wall, tone);
    block(v, 11, 11, 44, 18, 16, 8, facade("curtain", TONES.teal, 4), TONES.teal);
    v.walls(9, 9, 52, 22, 20, 1, u => u % 2 ? C.mint : C.white, 1);
    for (const [x, y] of [[13, 13], [26, 13], [13, 24], [26, 24]]) v.box(x, y, 52, 1, 1, 8, C.steel);
    v.ball(20, 19, 63, 8.4, (i, j, k) => i + k * .6 < -5 ? C.white : (Math.abs(k) < 1 || Math.abs(i + j) < 1) ? ink("#3fbfa6") : C.mint);
    v.box(20, 19, 72, 1, 1, 3, C.red);
    return {vox: v, sign: [-12, 16, 11], low: true};
  });
  define("asset", () => {  // a hub for assets: a depot with dock doors, a yard of boxes and a cube marker
    const v = new Vox(58, 40, 34);
    v.box(2, 4, 0, 40, 30, 14, ink("#c9c1ae"));
    v.walls(2, 4, 0, 40, 30, 14, (u, k, side, length) => u === 0 || u === length - 1 ? C.greenDark : k > 11 ? C.green : side === 0 && k < 9 && u % 12 > 2 && u % 12 < 10 ? (k === 8 ? C.hazard : k % 2 ? C.silver : C.steel) : u % 4 === 0 ? ink("#d9d2c0") : C.cream);
    for (let t = 0; t < 4; t += 1) v.box(2 + t, 4, 14 + t, 40 - t * 2, 30, 1, t % 2 ? C.greenDark : C.green);
    const crate = (x, y, z, tone) => { v.box(x, y, z, 12, 6, 5, tone); v.walls(x, y, z, 12, 6, 5, (u, k) => u % 2 || k === 0 || k === 4 ? 0 : C.coal, 1); };
    crate(44, 8, 0, C.red); crate(44, 16, 0, C.blue); crate(44, 24, 0, C.orange); crate(44, 12, 5, C.teal); crate(44, 20, 5, C.cream); crate(44, 16, 10, C.yellow);
    v.paint(14, 14, 18, 12, 12, 13, (i, j, k) => {
      const ex = i === 0 || i === 11, ey = j === 0 || j === 11, ez = k === 0 || k === 12;
      return (ex && ey) || (ex && ez) || (ey && ez) ? C.orange : (k > 3 && k < 9 && i > 3 && i < 8 && j > 3 && j < 8 ? C.yellow : 0);
    });
    v.box(19, 19, 17, 2, 2, 1, C.steelDark);
    return {vox: v, sign: [-8, 14, 15], low: true};
  });

  /* --- Team Project -------------------------------------------------------------------------- */
  define("soribit", () => {  // a studio that turns sound into light: level bars on the wall, arcs on the roof
    const v = new Vox(50, 36, 48);
    v.box(2, 6, 0, 46, 26, 22, C.night);
    v.walls(2, 6, 0, 46, 26, 22, (u, k, side, length) => {
      if (u === 0 || u === length - 1 || k === 21) return C.lime;
      if (side === 0 && Math.abs(u - 6) < 3 && k < 7) return C.warm;
      const top = 3 + Math.floor(hash(u >> 1, side, 1) * 15);
      return u % 2 === 0 && k > 1 && k < top ? (k > top - 3 ? C.lime : k > top - 7 ? C.green : C.teal) : C.night;
    });
    v.box(2, 6, 21, 46, 26, 1, ink("#2f3644"));
    for (const [reach, tone] of [[18, C.lime], [13, C.green], [8, C.teal]]) for (let a = 0; a <= 180; a += 1) {
      const x = Math.round(25 + Math.cos(a * Math.PI / 180) * reach), z = Math.round(22 + Math.sin(a * Math.PI / 180) * reach);
      for (const y of [16, 17, 18]) { v.put(x, y, z, tone); v.put(x, y, z + 1, tone); v.put(x + 1, y, z, tone); }
    }
    v.ball(25, 17, 25, 2.4, C.white);
    return {vox: v, sign: [0, 14, 22], front: true};
  });
  define("grow", () => {  // a glasshouse with beds inside, a water tank and solar panels
    const v = new Vox(58, 38, 34);
    v.box(2, 4, 0, 42, 30, 1, C.concrete); v.box(4, 6, 1, 38, 26, 1, C.soilDark);
    for (let row = 0; row < 4; row += 1) {
      const y = 8 + row * 6;
      v.box(5, y, 1, 36, 3, 2, C.woodDark);
      v.paint(5, y, 3, 36, 3, 5, (i, j, k) => { const n = hash(i, row * 9 + j, k); return i % 6 === 5 ? 0 : k > 3 ? (n < .45 ? C.leaf : 0) : n < .14 ? C.red : n < .22 ? C.yellow : j === 1 || n < .7 ? C.green : C.greenDark; });
    }
    v.walls(2, 4, 1, 42, 30, 11, (u, k, side, length) => u % 6 === 0 || u === length - 1 || k === 10 || k === 0 ? C.paneRib : C.pane, 1);
    for (let t = 0; t < 15; t += 1) v.paint(2, 4 + t, 12 + t, 42, 30 - t * 2, 1, (i, j) => {
      const rim = j === 0 || j === 30 - t * 2 - 1;
      if (i === 0 || i === 41) return C.pane;
      return rim || t === 14 ? (i % 6 === 0 || t === 14 ? C.paneRib : C.pane) : 0;
    });
    for (const [x, y] of [[46, 6], [53, 6], [46, 13], [53, 13]]) v.box(x, y, 0, 2, 2, 7, C.steelDark);
    v.disc(50, 10, 5, 7, 7, (i, j, k) => k === 3 ? C.white : C.blue); v.disc(50, 10, 3.4, 14, 1, C.sky);
    v.box(45, 22, 0, 12, 12, 5, C.wood); v.paint(45, 22, 5, 12, 12, 2, (i, j, k) => k === 0 ? C.steelDark : i % 4 === 3 || j % 4 === 3 ? C.sky : C.navy);
    return {vox: v, sign: [-10, 12, 13], front: true};
  });

  /* --- Game: five finished works -------------------------------------------------------------- */
  const INVADER = ["00100000100", "00010001000", "00111111100", "01101110110", "11111111111", "10111111101", "10100000101", "00011011000"];
  define("punch", () => {  // a fight hall: a roped ring on the roof and a giant stick and buttons
    const v = new Vox(52, 38, 42);
    v.box(2, 4, 0, 48, 30, 18, ink("#2f2857"));
    v.walls(2, 4, 0, 48, 30, 18, (u, k, side, length) => {
      if (u === 0 || u === length - 1) return C.magenta;
      if (k === 17 || k === 12) return u % 4 < 2 ? C.yellow : C.plum;
      if (side === 0 && k < 10 && u > 17 && u < 31) return k === 9 || u === 18 || u === 30 ? C.cyan : u % 5 === 0 ? C.plum : C.warm;
      const px = (u - 4) % 15, row = INVADER[11 - k];
      if (k > 3 && k < 12 && px < 11 && row && row[px] === "1" && (side !== 0 || u < 17 || u > 31)) return Math.floor((u - 4) / 15) % 2 ? C.cyan : C.lime;
      return k < 2 ? C.plum : (u + k) % 7 === 0 ? ink("#4a3f86") : C.plum;
    });
    v.box(2, 4, 17, 48, 30, 1, ink("#3a336a"));
    v.box(6, 8, 18, 22, 22, 2, C.white); v.box(8, 10, 20, 18, 18, 1, ink("#4f86c9"));
    [[6, 8, C.red], [26, 8, C.white], [6, 28, C.white], [26, 28, C.blue]].forEach(([x, y, tone]) => v.box(x, y, 20, 2, 2, 7, tone));
    for (const z of [22, 24, 26]) v.walls(7, 9, z, 20, 20, 1, () => z === 24 ? C.red : C.white, 1);
    v.disc(39, 14, 6, 18, 2, C.coal); v.box(38, 13, 20, 3, 3, 8, C.silver); v.ball(39, 14, 30, 4, (i, j, k) => i + k < -3 ? ink("#f06a5f") : C.red);
    for (const [x, y, tone] of [[36, 26, C.yellow], [43, 23, C.cyan], [44, 30, C.lime]]) { v.disc(x, y, 3, 18, 1, C.coal); v.disc(x, y, 2.2, 19, 2, tone); }
    return {vox: v, sign: [-8, 15, 27], front: true};
  });
  define("aos", () => {  // a fortress gate: a stone base with an archway and a tiled pavilion above
    const v = new Vox(56, 34, 44);
    v.box(2, 6, 0, 52, 22, 14, C.stone);
    v.walls(2, 6, 0, 52, 22, 14, (u, k, side, length) => {
      if ((side === 0 || side === 2) && Math.abs(u - length / 2) < 6 && k < 10 - Math.max(0, Math.abs(u - length / 2) - 3)) return C.night;
      return (u + (k % 2) * 3) % 6 === 0 || k % 3 === 2 ? ink("#8a867b") : hash(u, k, side) < .2 ? C.concrete : C.stone;
    });
    v.walls(2, 6, 14, 52, 22, 2, u => u % 4 < 2 ? C.stone : 0, 1); v.box(3, 7, 14, 50, 20, 1, ink("#a9a598"));
    for (const x of [10, 22, 32, 44]) for (const y of [10, 22]) v.box(x, y, 15, 2, 2, 9, C.redDark);
    v.walls(9, 9, 15, 38, 16, 8, (u, k) => k > 5 ? (u % 3 ? ink("#2f7f78") : C.gold) : k < 3 && u % 4 === 1 ? C.wood : 0, 1);
    for (let t = 0; t < 8; t += 1) {
      const w = 48 - t * 4, d = 26 - t * 3;
      if (d < 2) break;
      v.box(28 - w / 2, 17 - Math.floor(d / 2), 24 + t, w, d, 1, t % 2 ? C.tile : C.tileLight);
      if (t === 0) for (const [x, y] of [[4, 4], [51, 4], [4, 29], [51, 29]]) v.put(x, y, 25, C.tile);
    }
    v.box(27, 16, 32, 2, 2, 2, C.gold);
    for (const x of [5, 49]) { v.box(x, 27, 14, 1, 1, 12, C.woodDark); v.box(x + 1, 27, 20, 4, 1, 6, x < 20 ? C.red : C.blue); }
    return {vox: v, sign: [-18, 15, 0], front: true, ground: true};
  });
  define("rhythm", () => {  // a stage hall under a slender tower with a lit deck
    const v = new Vox(44, 36, 80);
    v.box(2, 4, 0, 40, 28, 10, ink("#2b2444"));
    v.walls(2, 4, 0, 40, 28, 10, (u, k, side, length) => u === 0 || u === length - 1 || k === 9 ? C.pink : side === 0 && k < 7 && Math.abs(u - length / 2) < 8 ? (u % 4 === 0 ? C.plum : C.warm) : k > 2 && k < 7 && u % 6 === 2 ? [C.cyan, C.pink, C.lime, C.yellow][(u / 6 | 0) % 4] : C.plum);
    v.box(2, 4, 9, 40, 28, 1, ink("#3a3160"));
    for (const [x, y] of [[6, 8], [36, 8], [6, 26], [36, 26]]) { v.box(x, y, 10, 2, 2, 5, C.coal); v.box(x - 1, y - 1, 15, 4, 4, 2, [C.cyan, C.pink, C.yellow, C.lime][(x + y) % 4]); }
    for (let z = 10; z < 54; z += 1) v.disc(22, 18, z < 16 ? 5 - (z - 10) * .3 : 3, z, 1, (i, j) => i < 0 ? C.white : ink("#d9d5ca"));
    v.disc(22, 18, 6, 54, 1, C.navy); v.disc(22, 18, 9, 55, 2, (i, j) => i * i + j * j > 60 ? C.pink : C.navy);
    v.disc(22, 18, 10, 57, 3, (i, j) => i * i + j * j > 78 ? (Math.floor((Math.atan2(j, i) + 4) * 5) % 2 ? C.cyan : C.glassDark) : C.navy);
    v.disc(22, 18, 9, 60, 1, C.pink); v.disc(22, 18, 6, 61, 2, C.white); v.disc(22, 18, 3, 63, 3, C.silver);
    v.paint(22, 18, 66, 1, 1, 13, (i, j, k) => k > 10 ? C.red : k % 4 < 2 ? C.red : C.white);
    return {vox: v, sign: [-10, 15, 11], low: true};
  });
  define("yut", () => {  // a tiled hall on a stone terrace, with lanterns and four great yut sticks
    const v = new Vox(54, 40, 32);
    v.box(2, 4, 0, 50, 34, 2, C.stone); v.box(4, 6, 2, 46, 30, 1, C.concrete);
    v.box(10, 8, 3, 34, 18, 10, C.white);
    v.walls(10, 8, 3, 34, 18, 10, (u, k, side, length) => u % 8 === 0 || u === length - 1 ? C.redDark : k > 7 ? (u % 3 ? ink("#2f7f78") : C.gold) : side === 0 && Math.abs(u - length / 2) < 3 && k < 7 ? C.woodDark : k > 1 && k < 6 && u % 8 > 1 && u % 8 < 7 ? ((u + k) % 2 ? C.wood : C.cream) : C.white);
    for (let t = 0; t < 9; t += 1) {
      const w = 46 - t * 4, d = 30 - t * 3;
      if (d < 2) break;
      v.box(27 - w / 2, 17 - Math.floor(d / 2), 13 + t, w, d, 1, t % 2 ? C.tile : C.tileLight);
      if (t === 0) for (const [x, y] of [[4, 2], [49, 2], [4, 31], [49, 31]]) v.put(x, y, 14, C.tile);
    }
    v.box(26, 16, 22, 2, 2, 2, C.gold);
    for (const [x, tone] of [[6, C.red], [14, C.yellow], [38, C.yellow], [46, C.red]]) { v.box(x, 33, 3, 1, 1, 6, C.woodDark); v.ball(x, 33, 10, 1.8, tone); }
    [[18, 34], [22, 36], [27, 34], [31, 36]].forEach(([x, y], n) => { v.box(x, y, 3, 3, 2, 2, n === 3 ? C.woodDark : C.sand); v.box(x, y, 5, 3, 2, 1, n === 3 ? C.wood : C.cream); v.put(x + 1, y, 5, C.night); });
    return {vox: v, sign: [0, 11, 14]};
  });
  define("cyber", () => {  // a dark tower of setbacks, traced in signal green
    const v = new Vox(40, 38, 88), wallOf = seed => (u, k, side, length) => {
      if (u === 0 || u === length - 1) return C.neon;
      if (k % 9 === 8) return C.magenta;
      const n = hash(seed + side, u >> 1, k >> 1);
      return u % 5 === 2 ? (n < .5 ? C.neon : ink("#2f8f4a")) : n < .08 ? C.cyan : n < .2 ? ink("#27304a") : ink("#161b2c");
    };
    const part = (x, y, z, w, d, h, seed) => { v.box(x, y, z, w, d, h, C.night); v.walls(x, y, z, w, d, h, (u, k, side, length) => wallOf(seed)(u, k + z, side, length)); v.box(x, y, z + h - 1, w, d, 1, ink("#1d2233")); v.walls(x, y, z + h - 1, w, d, 1, () => C.neon, 1); };
    part(2, 4, 0, 36, 30, 22, 1); part(6, 7, 22, 28, 24, 24, 2); part(11, 10, 46, 18, 18, 20, 3);
    v.walls(2, 4, 0, 36, 30, 4, (u, k, side, length) => side === 0 && Math.abs(u - length / 2) < 4 ? C.neon : 0, 1);
    v.paint(19, 18, 66, 2, 2, 16, (i, j, k) => k > 13 ? C.red : C.steelDark);
    for (const [x, y, tall] of [[13, 12, 8], [26, 12, 6], [13, 25, 5], [26, 25, 10]]) v.box(x, y, 66, 1, 1, tall, C.neon);
    v.walls(14, 13, 74, 12, 12, 1, () => C.magenta, 1);
    return {vox: v, sign: [-11, 16, 23], low: true};
  });

  /* --- Vedio ----------------------------------------------------------------------------------- */
  /* Five award-winning films, each in a building of its own. */
  define("bam", () => {  // a yard at night: a tiled house, a string of lanterns and a great fluffy dokkaebi on its mat
    const v = new Vox(56, 40, 30), fur = ink("#fbf6ea"), shade = ink("#e2d9c6");
    v.box(2, 4, 0, 52, 34, 2, ink("#4f5a72")); v.paint(3, 5, 1, 50, 32, 1, (i, j) => (i * 3 + j * 5) % 11 === 0 ? ink("#66728c") : 0);
    v.box(21, 6, 2, 30, 11, 9, C.cream);
    v.walls(21, 6, 2, 30, 11, 9, (u, k, side, length) => u % 7 === 0 || u === length - 1 ? C.woodDark : k === 0 ? C.stone : side === 0 && k > 1 && k < 7 && u % 7 > 1 && u % 7 < 6 ? (Math.floor(u / 7) % 2 ? C.warm : C.wood) : C.cream);
    for (let t = 0; t < 6; t += 1) {
      const w = 36 - t * 4, d = 17 - t * 3;
      if (d < 2) break;
      v.box(36 - w / 2, 12 - Math.floor(d / 2), 11 + t, w, d, 1, t % 2 ? C.tile : C.tileLight);
    }
    v.box(35, 11, 16, 2, 2, 1, C.gold);
    v.box(8, 23, 2, 28, 12, 1, ink("#d9b45a")); v.paint(8, 23, 2, 28, 12, 1, (i, j) => (i + j) % 3 === 0 ? ink("#c39a45") : 0);
    const dokkaebi = (cx, cy, r, hornA, hornB) => {  // a round, furry one in a jacket and skirt; its face looks south
      const cz = 2 + Math.ceil(r * 1.25);
      v.ball(cx, cy, cz, r, (i, j, k) => {
        if (j >= r * .4 && k >= 1 && k <= 2 && Math.abs(Math.abs(i) - r * .4) < .6) return C.night;
        if (j >= r * .4 && k === -1 && Math.abs(i) < r * .2) return C.oxide;
        if (j >= r * .2 && k <= 0 && k >= -1 && Math.abs(Math.abs(i) - r * .68) < .7) return C.pink;
        if (k <= -r * .78) return C.pink;
        if (k <= -r * .42) return ink("#5fb894");
        return hash(i + 20, j + 20, k + 20) < .14 || i + k < -r ? shade : fur;
      }, 1.25);
      const reach = Math.round(r * .5), top = Math.round(cz + r);
      v.box(cx - reach - 1, cy, top, 2, 2, Math.ceil(r * .45), hornA); v.box(cx + reach, cy, top, 2, 2, Math.ceil(r * .45), hornB);
    };
    dokkaebi(23, 29, 6.6, C.mint, C.pink); dokkaebi(43, 31, 3.6, C.pink, C.mint); dokkaebi(9, 22, 3.2, C.mint, C.mint);
    v.disc(34, 34, 2.2, 3, 3, C.gold); v.disc(34, 34, 1.2, 6, 1, C.yellow);
    for (const [x, tone] of [[3, C.red], [52, ink("#3f78c4")]]) { v.box(x, 37, 2, 1, 1, 9, C.woodDark); v.ball(x, 37, 12, 1.9, tone); v.put(x, 37, 14, C.yellow); }
    v.box(3, 9, 2, 1, 1, 14, C.woodDark);
    for (let x = 4; x < 20; x += 1) {
      const z = 15 - Math.round((x - 4) / 8) - Math.round(2 * Math.sin((x - 4) / 16 * Math.PI));
      v.put(x, 9, z, C.coal);
      if (x % 4 === 2) v.ball(x, 9, z - 2, 1.5, [C.red, C.yellow, ink("#3f78c4")][(x >> 2) % 3]);
    }
    return {vox: v, sign: [14, -8, 16]};
  });
  const HEART = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
  define("seongnam", () => {  // a city with its arms open: a tower, two wings reaching forward and a heart held between them
    const v = new Vox(54, 38, 52), tone = TONES.blue;
    v.box(2, 2, 0, 50, 35, 1, ink("#cfd8dc"));
    block(v, 16, 4, 0, 22, 14, 44, facade("grid", tone, 11), tone);
    v.box(26, 10, 44, 2, 2, 6, C.white); v.put(26, 10, 50, C.red); v.put(27, 10, 50, C.red); airUnit(v, 18, 6, 44);
    for (const x of [4, 38]) {
      block(v, x, 10, 0, 12, 20, 24, facade("bands", TONES.silver, 12 + x), TONES.silver);
      v.box(x + 2, 12, 24, 8, 16, 1, C.green); v.paint(x + 2, 12, 25, 8, 16, 1, (i, j) => hash(i, j, x) < .3 ? C.leaf : 0);
    }
    block(v, 4, 29, 0, 17, 7, 14, facade("curtain", TONES.teal, 21), TONES.teal);
    block(v, 33, 29, 0, 17, 7, 14, facade("curtain", TONES.teal, 22), TONES.teal);
    v.box(26, 24, 1, 2, 2, 17, C.white);
    HEART.forEach((row, r) => [...row].forEach((bit, c) => {
      if (bit === "1") v.box(20 + c * 2, 23, 29 - r * 2, 2, 4, 2, r < 2 && c < 3 ? ink("#ff9cc0") : r > 2 ? ink("#d94672") : ink("#ef5f8c"));
    }));
    return {vox: v, sign: [-17, 1, 25]};
  });
  define("wanju", () => {  // a stadium: stands round a red track, a finishing gantry and floodlights
    const v = new Vox(58, 40, 26), track = ink("#c9584a"), lane = ink("#efd2c8");
    const crowd = (i, j) => { const n = hash(i, j, 3); return n < .24 ? C.red : n < .44 ? C.blue : n < .6 ? C.white : n < .74 ? C.yellow : ink("#d98b6a"); };
    for (let i = 0; i < 56; i += 1) for (let j = 0; j < 36; j += 1) {
      const dx = Math.max(0, Math.abs(i - 27.5) - 12), dy = j - 19.5, r = Math.hypot(dx, dy);
      v.put(1 + i, 2 + j, 0, r < 5.5 ? ((i >> 2) % 2 ? C.green : C.leaf) : r < 6.4 ? C.white : r < 12 ? (Math.abs(r - 8.2) < .45 || Math.abs(r - 10.1) < .45 ? lane : track) : C.concrete);
      if (r < 13.2 || dy > 6) continue;
      const top = Math.min(12, 1 + Math.floor((r - 13.2) * 1.7));
      for (let k = 1; k <= top; k += 1) v.put(1 + i, 2 + j, k, k === top ? (r > 19.5 ? C.slate : crowd(i, j)) : k % 3 === 0 ? C.concrete : C.stone);
    }
    for (let j = 27; j < 35; j += 1) v.put(34, j, 0, C.white);
    for (const y of [26, 35]) v.box(34, y, 1, 1, 1, 9, C.white);
    v.paint(34, 26, 8, 1, 10, 3, (i, j, k) => (j + k) % 2 ? C.night : C.white);
    v.box(24, 30, 1, 2, 2, 3, C.silver); v.put(25, 31, 3, C.cyan); v.box(24, 30, 4, 2, 2, 1, C.orange);
    for (const [x, y, tall] of [[3, 4, 22], [54, 4, 22], [2, 36, 15], [55, 36, 15]]) { v.box(x, y, 1, 1, 1, tall, C.steelDark); v.box(x - 1, y, tall, 3, 1, 3, C.white); v.paint(x - 1, y, tall, 3, 1, 3, (i, j, k) => (i + k) % 2 ? C.warm : 0); }
    return {vox: v, sign: [0, -13, 9]};
  });
  define("sandwich", () => {  // a sandwich shop with the house special, many times life size, on its roof
    const v = new Vox(56, 36, 40), bun = ink("#dda054"), crust = ink("#c38338"), ham = ink("#f08f8f");
    v.box(6, 8, 0, 44, 22, 12, C.cream);
    v.walls(6, 8, 0, 44, 22, 12, (u, k, side, length) => u === 0 || u === length - 1 ? C.greenDark : k === 11 ? C.green : side === 0 && k < 8 ? (Math.abs(u - length / 2) < 3 ? C.door : k > 1 && u % 8 > 1 && u % 8 < 7 ? C.warm : C.cream) : k > 2 && k < 8 && u % 8 > 1 && u % 8 < 7 ? C.glass : C.cream);
    v.box(6, 8, 11, 44, 22, 1, ink("#b9c1b0"));
    for (let t = 0; t < 3; t += 1) v.paint(6, 30 + t, 9 - t, 44, 1, 1, i => (i >> 2) % 2 ? C.green : C.white);
    for (let i = -23; i <= 23; i += 1) for (let j = -9; j <= 9; j += 1) {
      const r = Math.hypot(Math.max(0, Math.abs(i) - 14), j), x = 28 + i, y = 19 + j, frill = r <= 8.2 + hash(i, j, 4) * 1.4;
      if (r <= 8) { for (let z = 12; z < 16; z += 1) v.put(x, y, z, z === 12 ? crust : bun); v.put(x, y, 17, ham); v.put(x, y, 18, ham); }
      if (frill) { v.put(x, y, 16, hash(i, j, 1) < .4 ? C.lime : C.leaf); v.put(x, y, 22, hash(i, j, 2) < .4 ? C.lime : C.leaf); }
      if (r <= 8.5) v.put(x, y, 19, C.yellow);
      if (r <= 8.5 && j > 5 && (i + 30) % 7 < 2) v.put(x, y, 18, C.yellow);
      if (r <= 7.6 && (i + 30) % 9 < 7) { v.put(x, y, 20, C.red); v.put(x, y, 21, (i + 30) % 9 === 3 ? ink("#f06a5f") : C.red); }
      for (let z = 23; z < 30; z += 1) if (r <= 8 * Math.sqrt(1 - ((z - 23) / 7.2) ** 2)) v.put(x, y, z, z > 24 && hash(i, j, z) < .07 ? C.cream : z === 23 ? crust : bun);
    }
    v.box(28, 19, 29, 1, 1, 8, C.wood); v.box(29, 19, 33, 5, 1, 3, C.red); v.put(31, 19, 34, C.white);
    return {vox: v, sign: [-14, 0, 29]};
  });
  define("nodong", () => {  // a roofless hall of old concrete, woken by light: glowing windows, a lit floor inside and beams into the sky
    const v = new Vox(58, 38, 46), wall = ink("#3a4666"), pale = ink("#4d5b80"), deep = ink("#2b3550");
    v.box(1, 2, 0, 56, 35, 1, ink("#1c2742"));
    v.paint(1, 20, 0, 56, 17, 1, (i, j) => { const n = hash(i, j, 8); return n < .05 ? C.magenta : n < .1 ? C.cyan : n < .16 ? ink("#ff8a3c") : j % 4 === 0 ? ink("#27365a") : 0; });
    v.box(8, 6, 1, 42, 10, 1, ink("#ff9a4a")); v.paint(8, 6, 1, 42, 10, 1, (i, j) => hash(i, j, 9) < .3 ? C.warm : 0);
    v.walls(6, 4, 1, 46, 14, 27, (u, k, side, length) => {
      if (k >= 23 + Math.floor(hash(u >> 2, side, 7) * 4)) return 0;
      if (u === 0 || u === length - 1 || u % 6 === 0) return pale;
      const step = (k - 1) % 8, bay = u % 6;
      if (k < 25 && step > 1 && step < 7 && bay > 1 && bay < 5 && !(step === 6 && bay !== 3)) return hash(u, k >> 3, side + 3) < .1 ? C.night : step > 4 ? ink("#e8483a") : step > 2 ? ink("#ff7a3a") : C.warm;
      return k % 8 === 0 ? pale : hash(u, k, side) < .18 ? deep : wall;
    });
    for (const x of [20, 25, 31, 36]) v.box(x, 22, 1, 2, 2, 12, pale);
    v.box(19, 18, 13, 20, 7, 2, pale); v.walls(19, 18, 15, 20, 7, 2, u => u % 2 ? pale : 0, 1);
    v.box(22, 24, 1, 14, 2, 1, pale); v.box(27, 26, 1, 4, 11, 1, C.red);
    [[4, 31, "#6af0ff", .22], [15, 35, "#ff5fb0", .1], [42, 35, "#ffe27a", -.1], [53, 31, "#6af0ff", -.22]].forEach(([x, y, hex, tilt]) => {
      v.box(x, y, 1, 2, 2, 2, C.coal);
      for (let z = 3; z < 46; z += 1) { const at = Math.round(x + (z - 3) * tilt); v.put(at, y, z, ink(hex, 150)); v.put(at + 1, y, z, ink(hex, 80)); }
    });
    return {vox: v, sign: [-6, -8, 24]};
  });

  /* --- building sites -------------------------------------------------------------------------- */
  for (const tall of [58, 72]) define("mast" + tall, () => {
    const v = new Vox(10, 10, tall + 8);
    v.box(0, 0, 0, 10, 10, 2, C.concrete);
    for (let z = 2; z < tall; z += 1) v.walls(2, 2, z, 6, 6, 1, (u, k, side) => u === 0 || u === 5 || (u + z) % 5 === 0 || z % 6 === 0 ? C.yellow : 0, 1);
    v.box(1, 1, tall, 8, 8, 2, C.steelDark); v.box(2, 4, tall + 2, 5, 5, 4, C.white); v.box(2, 8, tall + 3, 5, 1, 2, C.glassDark);
    v.box(4, 4, tall + 6, 2, 2, 2, C.yellow);
    return v;
  });
  for (let seed = 0; seed < 4; seed += 1) define("frame" + seed, () => {  // floors of bare concrete going up, partly wrapped in scaffold and netting
    const w = [44, 40, 46, 38][seed], d = [30, 32, 28, 30][seed], floors = [5, 3, 6, 4][seed], net = [C.netGreen, C.netBlue, C.netOrange, C.netGreen][seed];
    const v = new Vox(w + 6, d + 6, floors * 6 + 12), ox = 3, oy = 2;
    for (let f = 0; f <= floors; f += 1) {
      const z = f * 6, part = f === floors;
      v.paint(ox, oy, z, w, d, 1, (i, j) => part && i > w * .62 ? 0 : (i + j) % 9 === 0 ? ink("#aaa69a") : C.concrete);
      if (f === floors) { for (let x = 2; x < w * .6; x += 6) for (let y = 2; y < d; y += 7) v.box(ox + x, oy + y, z + 1, 1, 1, 3 + (x + y) % 3, C.oxide); break; }
      for (let x = 0; x < w; x += 14) for (const y of [0, Math.floor(d / 2) - 1, d - 2]) v.box(ox + Math.min(x, w - 2), oy + y, z + 1, 2, 2, 5, C.stone);
      v.box(ox + w - 2, oy, z + 1, 2, 2, 5, C.stone); v.box(ox + w - 2, oy + d - 2, z + 1, 2, 2, 5, C.stone);
    }
    const high = floors * 6 + 4, span = Math.floor(w * (seed % 2 ? .55 : .8));
    v.paint(ox, oy + d + 1, 0, span, 1, high, (i, j, k) => i % 6 === 0 || k % 6 === 5 ? C.steelDark : hash(i >> 2, k >> 2, seed) < .72 ? net : 0);
    v.paint(ox - 2, oy + 2, 0, 1, d - 2, high - 4, (i, j, k) => j % 6 === 0 || k % 6 === 5 ? C.steelDark : hash(j >> 2, k >> 2, seed + 4) < .6 ? net : 0);
    v.box(ox + 8, oy + 6, floors * 6 + 1, 6, 5, 3, C.sand); v.box(ox + 18, oy + 12, floors * 6 + 1, 8, 2, 2, C.oxide);
    for (let z = 0; z < high + 4; z += 1) v.walls(ox + w, oy + 4, z, 4, 4, 1, (u, k, side) => u === 0 || u === 3 || z % 4 === 0 ? C.yellow : 0, 1);
    return v;
  });
  for (let seed = 0; seed < 2; seed += 1) define("steel" + seed, () => {  // a steel frame with only its lower floors decked
    const w = 42, d = 28, levels = seed ? 3 : 5, v = new Vox(w + 2, d + 2, levels * 7 + 6), tone = seed ? ink("#3f78c4") : C.oxide;
    for (let x = 0; x <= w; x += 10) for (let y = 0; y <= d; y += 9) {
      const top = (x > 20 && seed === 0 ? levels - 1 : levels) * 7 + ((x + y) % 3);
      v.box(Math.min(x, w - 1), Math.min(y, d - 1), 0, 2, 2, top, tone);
    }
    for (let level = 1; level <= levels; level += 1) {
      const z = level * 7 - 1, last = level === levels;
      for (let y = 0; y <= d; y += 9) v.paint(0, Math.min(y, d - 1), z, last && seed === 0 ? 22 : w + 1, 1, 1, () => tone);
      for (let x = 0; x <= w; x += 10) v.paint(Math.min(x, w - 1), 0, z, 1, d + 1, 1, () => last && x > 20 && seed === 0 ? 0 : tone);
      if (level < 3) v.paint(2, 2, z, w - 2, d - 2, 1, (i, j) => level === 2 && i > w * .5 ? 0 : (i + j) % 7 === 0 ? C.steel : C.silver);
    }
    v.box(6, 6, 7, 7, 5, 3, C.sand);
    return v;
  });
  define("mound", () => { const v = new Vox(22, 16, 9); v.ball(11, 8, 0, 9, (i, j, k) => k < 0 ? 0 : hash(i + 9, j + 9, k) < .22 ? C.soilDark : hash(i, j, k + 3) < .1 ? C.sand : C.soil, .8); return v; });
  define("mound2", () => { const v = new Vox(16, 12, 7); v.ball(8, 6, 0, 6.4, (i, j, k) => k < 0 ? 0 : hash(i + 5, j + 2, k) < .25 ? C.soilDark : C.soil, .9); return v; });
  for (let pose = 0; pose < 3; pose += 1) define("digger" + pose, () => {  // an excavator; the three poses make it dig
    const v = new Vox(26, 10, 16);
    v.box(0, 0, 0, 13, 3, 3, C.tyre); v.box(0, 7, 0, 13, 3, 3, C.tyre); v.paint(0, 0, 2, 13, 10, 1, (i, j) => (j < 3 || j > 6) && i % 2 ? C.coal : 0);
    v.box(1, 1, 3, 11, 8, 4, C.yellow); v.box(1, 1, 7, 5, 5, 4, C.yellow); v.walls(1, 1, 8, 5, 5, 2, () => C.glassDark, 1); v.box(7, 2, 7, 5, 6, 2, C.coal);
    const elbow = [[18, 13], [19, 11], [17, 14]][pose], tip = [[23, 3], [24, 6], [21, 1]][pose];
    const line = (x0, z0, x1, z1, tone) => { for (let t = 0; t <= 1; t += .04) { const x = Math.round(x0 + (x1 - x0) * t), z = Math.round(z0 + (z1 - z0) * t); v.box(x, 5, z, 1, 2, 1, tone); v.put(x, 5, z + 1, tone); } };
    line(10, 7, elbow[0], elbow[1], C.yellow); line(elbow[0], elbow[1], tip[0], tip[1], C.gold);
    v.box(tip[0] - 1, 4, tip[1] - 2, 3, 4, 3, C.coal); v.box(tip[0] - 1, 4, tip[1] - 2, 3, 4, 1, C.steel);
    return v;
  });
  define("cabin", () => {  // a site office in a container
    const v = new Vox(24, 10, 10);
    v.box(0, 0, 0, 24, 10, 9, C.white); v.walls(0, 0, 0, 24, 10, 9, (u, k, side, length) => k < 3 || k === 8 ? C.blue : u % 2 ? 0 : ink("#e6e2d6"), 1);
    v.box(3, 9, 0, 4, 1, 7, C.navy); v.box(11, 9, 4, 9, 1, 3, C.glassDark); v.box(0, 0, 9, 24, 10, 1, C.silver);
    return v;
  });
  define("pipes", () => { const v = new Vox(18, 9, 7); [[0, 0], [3, 0], [6, 0], [1, 2], [4, 2]].forEach(([y, z]) => { v.box(0, y, z, 18, 3, 3, C.concrete); v.box(17, y + 1, z + 1, 1, 1, 1, C.night); v.box(0, y, z + 2, 18, 3, 1, C.silver); }); return v; });
  define("rebar", () => { const v = new Vox(20, 6, 4); v.paint(0, 0, 0, 20, 6, 3, (i, j, k) => (j + k) % 2 ? C.oxide : C.rust); v.box(4, 0, 0, 1, 6, 4, C.woodDark); v.box(15, 0, 0, 1, 6, 4, C.woodDark); return v; });
  define("pallet", () => { const v = new Vox(9, 8, 8); v.box(0, 0, 0, 9, 8, 1, C.wood); v.paint(0, 0, 1, 9, 8, 6, (i, j, k) => (i + k) % 3 === 0 || j === 3 ? C.sand : C.cream); return v; });
  define("barrels", () => { const v = new Vox(11, 6, 6); for (const [x, tone] of [[2, C.blue], [5, C.blue], [8, C.orange]]) { v.disc(x, 2.5, 1.6, 0, 5, tone); v.disc(x, 2.5, 1.6, 5, 1, C.silver); } return v; });
  define("toilet", () => { const v = new Vox(5, 5, 10); v.box(0, 0, 0, 5, 5, 9, C.teal); v.box(1, 4, 0, 3, 1, 7, C.white); v.box(0, 0, 9, 5, 5, 1, C.white); return v; });
  define("fence", () => { const v = new Vox(16, 2, 6); v.paint(0, 0, 1, 16, 1, 4, (i, j, k) => Math.floor((i + k) / 3) % 2 ? C.cone : C.white); for (const x of [0, 15]) v.box(x, 0, 0, 1, 2, 6, C.steelDark); return v; });
  define("cone", () => { const v = new Vox(3, 3, 5); v.box(0, 0, 0, 3, 3, 1, C.cone); v.box(1, 1, 1, 1, 1, 4, C.cone); v.box(1, 1, 2, 1, 1, 1, C.white); return v; });
  define("gravel", () => { const v = new Vox(16, 12, 7); v.ball(8, 6, 0, 6.4, (i, j, k) => k < 0 ? 0 : hash(i + 3, j + 7, k) < .3 ? C.stone : hash(i, j, k) < .2 ? C.silver : C.concrete, .9); return v; });
  define("stake", () => { const v = new Vox(1, 1, 4); v.box(0, 0, 0, 1, 1, 3, C.wood); v.put(0, 0, 3, C.red); return v; });
  define("hoard", () => {  // a stretch of site hoarding
    const v = new Vox(16, 1, 10);
    v.paint(0, 0, 0, 16, 1, 10, (i, j, k) => k === 9 || i === 0 ? C.steelDark : k < 2 ? C.greenDark : k === 6 ? C.green : C.white);
    return v;
  });
  define("flag", () => { const v = new Vox(4, 1, 9); v.box(0, 0, 0, 1, 1, 9, C.white); v.box(1, 0, 6, 3, 1, 2, C.red); return v; });
  define("board", () => {  // a site notice; its words are set on the white panel after stacking
    const v = new Vox(50, 2, 34);
    for (const x of [2, 47]) v.box(x, 0, 0, 1, 2, 32, C.steelDark);
    v.box(0, 1, 6, 50, 1, 26, C.white); v.paint(0, 1, 32, 50, 1, 2, i => Math.floor(i / 3) % 2 ? C.hazard : C.night); v.box(0, 1, 5, 50, 1, 1, C.steelDark);
    return v;
  });
  define("hazard", () => {  // a small warning sign on a post
    const v = new Vox(9, 2, 14);
    v.box(4, 0, 0, 1, 1, 8, C.steelDark);
    for (let k = 0; k < 7; k += 1) { const half = 3.5 - Math.abs(k - 3); v.paint(Math.ceil(4 - half), 1, 7 + k, Math.max(1, Math.floor(half * 2) + 1), 1, 1, i => k === 3 && i === Math.floor(half) ? C.night : C.hazard); }
    return v;
  });
  define("signpost", () => { const v = new Vox(40, 3, 8); for (const x of [6, 33]) v.box(x, 1, 0, 2, 2, 8, C.steelDark); v.box(4, 0, 0, 32, 3, 1, C.concrete); return v; });

  /* --- gates to the four districts -------------------------------------------------------------- */
  for (const [field, hex] of [["industry", "#ee8a33"], ["team", "#58b96a"], ["game", "#9a6be0"], ["vedio", "#e8b93a"]]) define("gate-" + field, () => {
    const v = new Vox(64, 6, 32), tone = ink(hex);
    for (const x of [0, 58]) { v.box(x, 0, 0, 6, 6, 3, C.stone); v.box(x + 1, 1, 3, 4, 4, 24, C.white); v.paint(x + 1, 1, 8, 4, 4, 3, () => tone); v.box(x, 0, 27, 6, 6, 2, tone); v.box(x + 2, 2, 29, 2, 2, 3, C.yellow); }
    v.box(4, 1, 15, 56, 4, 13, C.night); v.walls(4, 1, 15, 56, 4, 13, (u, k) => k === 0 || k === 12 ? tone : 0, 1);
    v.paint(4, 4, 15, 56, 1, 1, i => i % 4 < 2 ? C.yellow : 0);
    return v;
  });

  /* --- trees and street furniture ---------------------------------------------------------------- */
  for (const [kind, tones] of [["round", ["#3f8a4a", "#5fae54", "#93cf66"]], ["cherry", ["#d97fa6", "#f2a9c4", "#fbd9e4"]], ["ginkgo", ["#d19a2c", "#f0c23f", "#fbe08a"]], ["maple", ["#b44a2c", "#de6b35", "#f29a4a"]]]) {
    for (let seed = 0; seed < 2; seed += 1) define("tree-" + kind + seed, () => {
      const v = new Vox(15, 15, 21), t = tones.map(hex => ink(hex)), bend = seed;
      const leafy = (cx, cy, cz, radius) => v.ball(cx, cy, cz, radius, (i, j, k) => { const n = hash(seed + i * 3, j * 5 + 7, k); return n < .16 ? t[2] : k < -radius * .25 || n > .86 ? t[0] : t[1]; });
      v.box(6, 6, 0, 2, 2, 8, C.wood); leafy(7, 7, 13, 6.2); leafy(4 + bend * 5, 8, 10, 3.6);
      return v;
    });
  }
  define("tree-pine0", () => {
    const v = new Vox(13, 13, 24), t = [ink("#2f6b4a"), ink("#3f8558"), ink("#5aa06a")];
    v.box(5, 5, 0, 2, 2, 6, C.woodDark);
    for (let z = 4; z < 24; z += 1) { const tier = Math.floor((z - 4) / 5), reach = Math.max(.6, 6.2 - tier * 1.25 - ((z - 4) % 5) * .8); v.disc(6, 6, reach, z, 1, (i, j) => hash(i, j, z) < .2 ? t[2] : i + j < 0 ? t[1] : t[0]); }
    return v;
  });
  define("sapling", () => { const v = new Vox(7, 7, 11); v.box(3, 3, 0, 1, 1, 6, C.wood); v.ball(3, 3, 7, 2.6, (i, j, k) => hash(i, j, k) < .3 ? C.lime : C.leaf); v.box(1, 3, 0, 1, 1, 5, C.woodDark); v.box(5, 3, 0, 1, 1, 5, C.woodDark); return v; });
  define("bush", () => { const v = new Vox(9, 9, 6); v.ball(4, 4, 2, 3.6, (i, j, k) => hash(i, j, k) < .2 ? C.lime : k < 0 ? C.greenDark : C.green, .8); return v; });
  define("lamp", () => { const v = new Vox(6, 3, 15); v.box(0, 1, 0, 1, 1, 13, C.coal); v.box(0, 0, 0, 2, 3, 1, C.slate); v.box(0, 1, 13, 5, 1, 1, C.coal); v.box(3, 1, 12, 2, 1, 1, C.warm); return v; });
  define("bench", () => { const v = new Vox(11, 5, 5); v.box(0, 2, 2, 11, 3, 1, C.wood); v.box(0, 0, 2, 11, 1, 3, C.woodDark); for (const x of [1, 9]) v.box(x, 1, 0, 1, 3, 2, C.coal); return v; });
  define("fountain", () => {
    const v = new Vox(23, 23, 11);
    v.disc(11, 11, 11, 0, 3, (i, j) => i * i + j * j > 84 ? C.stone : C.concrete); v.disc(11, 11, 8.6, 2, 1, (i, j) => hash(i, j, 9) < .3 ? C.waterLight : C.water);
    v.disc(11, 11, 2.4, 2, 4, C.stone); v.disc(11, 11, 3.6, 6, 1, C.waterLight); v.box(11, 11, 7, 1, 1, 4, C.foam);
    return v;
  });
  define("shelter", () => { const v = new Vox(20, 8, 9); for (const x of [0, 19]) v.box(x, 0, 0, 1, 1, 8, C.steelDark); v.box(0, 0, 2, 20, 1, 5, ink("#bfe6ea", 120)); v.box(0, 0, 7, 20, 7, 1, C.teal); v.box(0, 0, 8, 20, 7, 1, C.white); v.box(3, 2, 2, 13, 2, 1, C.wood); return v; });

  /* --- vehicles ------------------------------------------------------------------------------------ */
  const wheels = (v, width, points) => { for (const x of points) for (const y of [0, width - 1]) v.box(x, y, 0, 3, 1, 2, C.tyre); };
  const lights = (v, length, width) => { v.box(length - 1, 1, 2, 1, 2, 1, C.warm); v.box(length - 1, width - 3, 2, 1, 2, 1, C.warm); v.box(0, 1, 2, 1, width - 2, 1, C.red); };
  const car = (name, hex, kind = "sedan") => define(name, () => {
    const body = ink(hex), van = kind === "van", length = van ? 15 : 14, v = new Vox(length, 8, van ? 8 : 7);
    wheels(v, 8, [2, length - 5]); v.box(0, 1, 1, length, 6, 3, body);
    const cabin = van ? [1, length - 4] : [3, 7];
    v.box(cabin[0], 1, 4, cabin[1], 6, van ? 3 : 2, body); v.walls(cabin[0], 1, 4, cabin[1], 6, van ? 2 : 1, () => C.glassDark, 1);
    lights(v, length, 8);
    if (kind === "taxi") v.box(6, 3, 6, 2, 2, 1, C.warm);
    return v;
  });
  car("car-white", "#e9e4d8"); car("car-red", "#d8443c"); car("car-blue", "#3f78c4"); car("car-teal", "#2aa69a"); car("car-taxi", "#ee8a33", "taxi"); car("car-van", "#f4efe2", "van");
  define("car-bus", () => {
    const v = new Vox(25, 9, 9), body = ink("#3f9b5b");
    v.box(0, 1, 1, 25, 7, 7, body); wheels(v, 9, [4, 18]); v.walls(0, 1, 4, 25, 7, 2, (u, k, side) => side === 1 ? C.glassDark : u % 4 === 3 ? body : C.glassDark, 1);
    v.box(0, 1, 7, 25, 7, 1, C.white); v.box(8, 3, 8, 8, 3, 1, C.silver); v.box(0, 1, 3, 25, 7, 1, C.white); lights(v, 25, 9);
    return v;
  });
  define("car-dump", () => {  // a tipper carrying earth
    const v = new Vox(21, 9, 11);
    wheels(v, 9, [2, 7, 15]); v.box(0, 1, 1, 21, 7, 2, C.coal);
    v.box(0, 1, 3, 14, 7, 5, C.yellow); v.box(1, 2, 4, 12, 5, 4, C.coal); v.paint(1, 2, 6, 12, 5, 3, (i, j, k) => k < 2 || (i > 2 && i < 10 && j > 0 && j < 4) ? (hash(i, j, k) < .3 ? C.soilDark : C.soil) : 0);
    v.box(15, 1, 3, 6, 7, 5, C.orange); v.walls(15, 1, 6, 6, 7, 1, (u, k, side) => side === 3 ? 0 : C.glassDark, 1); v.box(15, 1, 7, 5, 7, 1, C.orange); lights(v, 21, 9);
    return v;
  });
  define("car-mixer", () => {  // a concrete mixer
    const v = new Vox(21, 9, 12);
    wheels(v, 9, [2, 7, 15]); v.box(0, 1, 1, 21, 7, 2, C.coal);
    for (let x = 1; x < 14; x += 1) { const reach = 4.2 - Math.abs(x - 7) * .28; for (let j = -4; j <= 4; j += 1) for (let k = -4; k <= 4; k += 1) if (j * j + k * k <= reach * reach) v.put(x, 4 + j, 7 + k, (x + j + k + 12) % 5 === 0 ? C.red : C.cream); }
    v.box(0, 3, 3, 2, 3, 3, C.steelDark);
    v.box(15, 1, 3, 6, 7, 5, C.white); v.walls(15, 1, 6, 6, 7, 1, (u, k, side) => side === 3 ? 0 : C.glassDark, 1); v.box(15, 1, 7, 5, 7, 1, C.red); lights(v, 21, 9);
    return v;
  });
  define("car-flatbed", () => {  // a lorry with a load of steel
    const v = new Vox(21, 9, 9);
    wheels(v, 9, [2, 7, 15]); v.box(0, 1, 1, 21, 7, 2, C.coal); v.box(0, 1, 3, 14, 7, 1, C.wood);
    v.paint(1, 2, 4, 12, 5, 2, (i, j, k) => (j + k) % 2 ? C.oxide : C.steel);
    v.box(15, 1, 3, 6, 7, 5, C.blue); v.walls(15, 1, 6, 6, 7, 1, (u, k, side) => side === 3 ? 0 : C.glassDark, 1); v.box(15, 1, 7, 5, 7, 1, C.blue); lights(v, 21, 9);
    return v;
  });

  /* A tower crane's jib, one model for each of sixteen headings. The mast is a model of its own. */
  for (let step = 0; step < 16; step += 1) define("jib" + step, () => {
    const v = new Vox(104, 104, 26), c = 52, angle = step * Math.PI / 8, cos = Math.cos(angle), sin = Math.sin(angle);
    const at = (t, z, tone) => v.put(Math.round(c + cos * t), Math.round(c + sin * t), z, tone);
    for (let t = -17; t <= 48; t += .5) {
      at(t, 18, C.yellow);
      if (t >= 0 && Math.round(t * 2) % 6 === 0) { at(t, 19, C.yellow); at(t, 20, C.gold); }
      if (t >= 0) at(t, 20, t % 3 < 1.5 ? C.yellow : 0);
    }
    for (let t = -17; t <= -12; t += .5) for (let z = 14; z < 18; z += 1) { at(t, z, C.concrete); v.put(Math.round(c + cos * t - sin), Math.round(c + sin * t + cos), z, C.stone); }
    v.box(c - 2, c - 2, 14, 4, 4, 4, C.white); v.box(c - 2, c + 1, 15, 4, 1, 2, C.glassDark);
    for (let z = 18; z < 26; z += 1) v.put(c, c, z, C.yellow);
    for (let t = 0; t < 40; t += 2) at(t, Math.round(25 - t * 7 / 40), C.steelDark);
    for (let t = -12; t < 0; t += 2) at(t, Math.round(25 + t * 7 / 12), C.steelDark);
    for (let z = 4; z < 18; z += 1) at(32, z, C.coal);
    for (let t = 27; t <= 37; t += .5) for (let z = 0; z < 2; z += 1) at(t, z, z ? C.oxide : C.rust);
    at(32, 2, C.coal); at(32, 3, C.coal);
    return v;
  });

  /* Clears every stacked sprite, for when the view changes. */
  const resetSprites = () => built.clear();

  Object.assign(P, {sprite, resetSprites, C});
})();
