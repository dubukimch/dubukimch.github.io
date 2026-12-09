/* The new town, laid out by hand: four districts, one finished building for each work, and building
   sites everywhere else. "wide" is the landscape plan, "tall" the portrait one; both hold the same lots. */
(() => {
  "use strict";
  const P = window.PixelCity, {hash, surface, pen} = P;
  const LOT_W = 64, LOT_D = 62, ROAD = 20, WALK = 5, LANE = 5;

  /* Rows run north (back) to south (front). The gate lot always faces a road. */
  const DISTRICTS = {
    industry: {tone: "#ee8a33", ground: "#cdc3ad", pad: "#d9d0bb", lots: [
      ["assist", "iiot", "frame0", "data"],
      ["plc", "steel0", "oee", "dig"],
      ["gate", "twin", "frame1", "asset"]]},
    team: {tone: "#58b96a", ground: "#c3d1b1", pad: "#d2dcc2", lots: [
      ["frame2", "grow", "empty"],
      ["gate", "soribit", "dig"]]},
    game: {tone: "#9a6be0", ground: "#cfc4dc", pad: "#ddd3e8", lots: [
      ["rhythm", "cyber", "frame3", "aos"],
      ["gate", "punch", "steel1", "yut"]]},
    vedio: {tone: "#e8b93a", ground: "#d9c8aa", pad: "#e6d7bc", lots: [
      ["empty", "dig", "empty"],
      ["gate", "cinema", "steel1"]]}
  };
  const WORKS = ["plc", "iiot", "twin", "oee", "data", "assist", "asset", "soribit", "grow", "punch", "aos", "rhythm", "yut", "cyber", "cinema"];
  /* Cells sit between the roads. Each lists what it holds, in lot columns and rows. */
  const PLANS = {
    wide: {columns: [4, 3], rows: [3, 2], cells: [
      [0, 0, [{field: "industry", c: 0, r: 0}]],
      [1, 0, [{park: [[0, 0], [1, 0], [2, 0]]}, {field: "team", c: 0, r: 1}]],
      [0, 1, [{field: "game", c: 0, r: 0}]],
      [1, 1, [{field: "vedio", c: 0, r: 0}]]]},
    tall: {columns: [4], rows: [3, 2, 2, 2], cells: [
      [0, 0, [{field: "industry", c: 0, r: 0}]],
      [0, 1, [{field: "team", c: 0, r: 0}, {park: [[3, 0], [3, 1]]}]],
      [0, 2, [{field: "game", c: 0, r: 0}]],
      [0, 3, [{park: [[0, 0], [0, 1]]}, {field: "vedio", c: 1, r: 0}]]]}
  };
  const TRAFFIC = ["car-white", "car-dump", "car-blue", "car-mixer", "car-taxi", "car-flatbed", "car-red", "car-bus", "car-teal", "car-dump", "car-van", "car-mixer"];
  const TREES = ["tree-round0", "tree-cherry0", "tree-round1", "tree-ginkgo0", "tree-maple0", "tree-pine0", "tree-cherry1", "tree-ginkgo1", "tree-maple1"];

  function plan(mode) {
    const spec = PLANS[mode], statics = [], cranes = [], diggers = [], workers = [], smoke = [], districts = [], lots = [];
    const add = (name, x, y, more) => { const item = Object.assign({name, x, y, z: 0, turn: 0}, more); statics.push(item); return item; };
    const lines = (counts, size) => {
      const out = [ROAD / 2];
      for (const count of counts) out.push(out[out.length - 1] + ROAD + WALK * 2 + count * size);
      return out;
    };
    const xs = lines(spec.columns, LOT_W), ys = lines(spec.rows, LOT_D);
    const cityW = xs[xs.length - 1] + ROAD / 2, cityD = ys[ys.length - 1] + ROAD / 2;

    for (const [column, row, items] of spec.cells) {
      const x0 = xs[column] + ROAD / 2 + WALK, y0 = ys[row] + ROAD / 2 + WALK;
      const centre = (c, r) => [x0 + c * LOT_W + LOT_W / 2, y0 + r * LOT_D + LOT_D / 2];
      for (const item of items) {
        if (item.park) { for (const [c, r] of item.park) lots.push({type: "park", at: centre(c, r), seed: c * 7 + r * 3 + column * 11 + row * 5}); continue; }
        const district = DISTRICTS[item.field], rows = district.lots;
        districts.push({field: item.field, x: x0 + item.c * LOT_W, y: y0 + item.r * LOT_D, w: rows[0].length * LOT_W, d: rows.length * LOT_D});
        rows.forEach((line, r) => line.forEach((type, c) => lots.push({type, field: item.field, at: centre(item.c + c, item.r + r), seed: r * 13 + c * 5 + item.field.length * 3})));
      }
    }

    /* --- what stands on each lot ------------------------------------------------------------- */
    let worker = 0;
    const crew = (x, y, reach) => { for (let n = 0; n < 2; n += 1) workers.push({a: [x - reach + n * 6, y + n * 3], b: [x + reach - n * 4, y + n * 3], speed: 5 + n * 2, phase: worker++ * 1.7}); };
    const fenceRow = (x, y, count) => { for (let n = 0; n < count; n += 1) add("fence", x + n * 16, y); };
    const told = new Set();
    const notice = (lot, n, x, y) => {
      if (told.has(lot.field)) { add("hazard", x - 18, y + 3); return; }
      told.add(lot.field); add("board", x, y, {notice: n});
    };
    for (const lot of lots) {
      const [x, y] = lot.at, seed = lot.seed;
      if (WORKS.includes(lot.type)) {
        add(lot.type, x, y + 1, {work: WORKS.indexOf(lot.type), field: lot.field});
        if (lot.type === "plc") smoke.push({x: x - 20, y: y - 11, z: 45});
      } else if (lot.type === "gate") {
        add("gate-" + lot.field, x, y + 26, {gate: lot.field});
        add("fountain", x, y - 6);
        add(TREES[seed % 3], x - 24, y - 15); add(TREES[(seed + 4) % 9], x + 24, y - 15);
        add("bench", x - 18, y + 4); add("bench", x + 18, y + 4);
        add("lamp", x - 28, y + 8); add("lamp", x + 24, y + 8);
      } else if (lot.type.startsWith("frame")) {
        const k = Number(lot.type.slice(5)), tall = k % 2 ? 58 : 72;
        add(lot.type, x - 5, y - 3);
        add("mast" + tall, x + 26, y - 14, {mast: true});
        cranes.push({x: x + 26, y: y - 14, tall, from: [9, 13, 11, 3][k], span: [5, 4, 6, 5][k], phase: k * 1.3});
        notice(lot, k === 1 ? 1 : 0, x - 6, y + 27);
        add("cone", x + 22, y + 26); add("cone", x + 28, y + 28);
        crew(x + 10, y + 18, 9);
      } else if (lot.type.startsWith("steel")) {
        add(lot.type, x - 6, y - 6);
        notice(lot, 1, x - 4, y + 27);
        add("pallet", x + 25, y - 14); add("rebar", x + 20, y + 10); add("barrels", x + 24, y - 1); add("toilet", x - 28, y + 15);
        crew(x - 2, y + 16, 12);
      } else if (lot.type === "dig") {
        diggers.push({x: x - 6, y: y - 4, phase: seed});
        add("mound", x + 18, y - 13); add("mound2", x + 22, y + 3);
        add("car-dump", x - 18, y + 16, {turn: 0});
        add("cabin", x + 17, y + 22);
        notice(lot, 0, x - 18, y + 27);
        crew(x - 4, y + 18, 10);
      } else if (lot.type === "empty") {
        for (const [dx, dy] of [[-27, -26], [27, -26], [-27, 26], [27, 26]]) add("flag", x + dx, y + dy);
        notice(lot, 2, x, y + 14);
        add("sapling", x - 16, y - 10); add("sapling", x + 14, y - 12);
        add("cone", x + 24, y + 12); add("cone", x - 22, y + 12);
      } else if (lot.type === "park") {
        add(TREES[seed % 9], x - 18, y - 13); add(TREES[(seed + 2) % 9], x + 20, y - 12); add(TREES[(seed + 5) % 9], x - 22, y + 12);
        add("bush", x + 14, y + 13); add("bush", x + 24, y + 6);
        add(seed % 2 ? "bench" : "fountain", x, y);
        add("lamp", x + 4, y - 18);
      }
    }
    /* Street lamps along the pavements, and a bus stop or two. */
    for (let i = 0; i < xs.length; i += 1) for (let j = 0; j + 1 < ys.length; j += 1) {
      for (let y = ys[j] + 34; y < ys[j + 1] - 24; y += 48) { if (i + 1 < xs.length) add("lamp", xs[i] + ROAD / 2 + 1, y); }
    }
    for (let j = 0; j < ys.length; j += 1) for (let i = 0; i + 1 < xs.length; i += 1) {
      for (let x = xs[i] + 40; x < xs[i + 1] - 30; x += 64) if (j > 0) add("lamp", x, ys[j] - ROAD / 2 - 1);
    }
    add("shelter", xs[0] + 70, ys[ys.length - 1] - ROAD / 2 - 5);

    /* --- the land around the town, still waiting ------------------------------------------------- */
    const GX = mode === "wide" ? 230 : 120, GY = mode === "wide" ? 200 : 300;
    for (const x of xs) for (const [y, way] of [[-ROAD / 2 - 36, -1], [cityD + ROAD / 2 + 36, 1]]) { add("cone", x - 5, y); add("cone", x + 4, y + way); }
    for (const y of ys) for (const [x, way] of [[-ROAD / 2 - 36, -1], [cityW + ROAD / 2 + 36, 1]]) { add("cone", x, y - 5); add("cone", x + way, y + 4); }
    for (let n = 0; n < 70; n += 1) {
      const side = n % 4, along = hash(n, 3, 7), out = 26 + hash(n, 5, 1) * (side % 2 ? GX - 40 : GY - 40);
      const x = side === 1 ? cityW + out : side === 3 ? -out : -GX + 30 + along * (cityW + GX * 2 - 60);
      const y = side === 0 ? -out : side === 2 ? cityD + out : -GY + 30 + along * (cityD + GY * 2 - 60);
      if (xs.some(line => Math.abs(line - x) < 18) || ys.some(line => Math.abs(line - y) < 18)) continue;
      add(hash(n, 1, 1) < .2 ? "bush" : TREES[n % TREES.length], x, y);
    }
    const yard = mode === "wide" ? [[-120, cityD * .5], [cityW + 110, cityD * .3]] : [[cityW * .3, -110], [cityW * .7, cityD + 100]];
    for (const [x, y] of yard) {
      add("board", x, y + 14, {notice: 2});
      for (const [dx, dy] of [[-30, -18], [30, -18], [-30, 22], [30, 22]]) add("flag", x + dx, y + dy);
      add("mound2", x + 18, y - 6);
    }

    /* --- traffic: a loop round each cell, and one round the whole town the other way -------------- */
    const routes = [];
    const loop = (x0, y0, x1, y1, inward) => {
      const k = inward ? LANE : -LANE;
      return inward ? [[x0 + k, y0 + k], [x1 - k, y0 + k], [x1 - k, y1 - k], [x0 + k, y1 - k]]
        : [[x0 + k, y0 + k], [x0 + k, y1 - k], [x1 - k, y1 - k], [x1 - k, y0 + k]];
    };
    let car = 0;
    for (let i = 0; i + 1 < xs.length; i += 1) for (let j = 0; j + 1 < ys.length; j += 1) {
      routes.push({points: loop(xs[i], ys[j], xs[i + 1], ys[j + 1], true), cars: [TRAFFIC[car++ % TRAFFIC.length], TRAFFIC[car++ % TRAFFIC.length]]});
    }
    routes.push({points: loop(xs[0], ys[0], xs[xs.length - 1], ys[ys.length - 1], false), cars: [TRAFFIC[car++ % 12], TRAFFIC[car++ % 12], TRAFFIC[car++ % 12]]});

    return {mode, cityW, cityD, GX, GY, xs, ys, statics, cranes, diggers, workers, smoke, routes, districts, lots, ground: () => paint({cityW, cityD, GX, GY, xs, ys, districts, lots})};
  }

  /* --- the ground, painted once, flat, before it is laid into the view ---------------------------- */
  function paint({cityW, cityD, GX, GY, xs, ys, districts, lots}) {
    const W = cityW + GX * 2, D = cityD + GY * 2, canvas = surface(W, D), c = pen(canvas);
    const rect = (tone, x, y, w, h) => { c.fillStyle = tone; c.fillRect(Math.round(x + GX), Math.round(y + GY), Math.round(w), Math.round(h)); };
    // Grain is a small tile of specks laid as a pattern: one fill per area instead of one per speck.
    const tiles = new Map();
    const speck = (x, y, w, h, tones, count, seed) => {
      const density = Math.max(2, Math.round(w * h / Math.max(1, count))), key = tones.join() + density + (seed % 3);
      if (!tiles.has(key)) {
        const tile = surface(48, 48), t = pen(tile);
        for (let n = 0; n < 48 * 48 / density; n += 1) { t.fillStyle = tones[n % tones.length]; t.fillRect(Math.floor(hash(seed % 3, n, 1) * 47), Math.floor(hash(seed % 3, n, 2) * 48), hash(seed % 3, n, 3) < .3 ? 2 : 1, 1); }
        tiles.set(key, c.createPattern(tile, "repeat"));
      }
      c.fillStyle = tiles.get(key); c.fillRect(Math.round(x + GX), Math.round(y + GY), Math.round(w), Math.round(h));
    };
    rect("#b8b487", -GX, -GY, W, D);
    speck(-GX, -GY, W, D, ["#aca87b", "#c5c294", "#a3a074", "#bdb98c"], W * D / 12, 1);
    // Fields and graded plots waiting at the edge of town.
    for (let n = 0; n < 9; n += 1) {
      const w = 60 + hash(n, 2, 2) * 70, h = 36 + hash(n, 4, 4) * 40, side = n % 4;
      const x = side === 1 ? cityW + 30 + hash(n, 6, 1) * (GX - w - 40) : side === 3 ? -GX + 10 + hash(n, 6, 1) * (GX - w - 40) : -GX / 2 + hash(n, 7, 1) * (cityW + GX - w);
      const y = side === 0 ? -GY + 14 + hash(n, 8, 1) * (GY - h - 50) : side === 2 ? cityD + 40 + hash(n, 8, 1) * (GY - h - 50) : hash(n, 9, 1) * (cityD - h);
      const furrow = n % 3 === 0;
      rect(furrow ? "#a48b5e" : "#c4ab7f", x, y, w, h);
      if (furrow) for (let k = 2; k < h; k += 4) rect("#927a50", x + 2, y + k, w - 4, 1);
      else { speck(x, y, w, h, ["#b49b6f", "#d2ba8e"], w * h / 10, n + 20); for (let k = 0; k < w; k += 6) rect("#f4efe2", x + k, y, 3, 1); for (let k = 0; k < w; k += 6) rect("#f4efe2", x + k, y + h - 1, 3, 1); }
    }
    // Dirt tracks carry each street out of town.
    for (const x of xs) { rect("#a98e62", x - 7, -GY, 14, GY); rect("#a98e62", x - 7, cityD, 14, GY); }
    for (const y of ys) { rect("#a98e62", -GX, y - 7, GX, 14); rect("#a98e62", cityW, y - 7, GX, 14); }
    rect("#aaa391", -3, -3, cityW + 6, cityD + 6);
    rect("#c4bdae", -1, -1, cityW + 2, cityD + 2);
    speck(0, 0, cityW, cityD, ["#bbb4a5", "#cbc5b7"], cityW * cityD / 16, 2);
    const asphalt = "#4a505b";
    for (const x of xs) rect(asphalt, x - ROAD / 2, -ROAD / 2 - 40, ROAD, cityD + ROAD + 80);
    for (const y of ys) rect(asphalt, -ROAD / 2 - 40, y - ROAD / 2, cityW + ROAD + 80, ROAD);
    for (const x of xs) speck(x - ROAD / 2, -40, ROAD, cityD + 80, ["#424852", "#545a65"], cityD * 2, x);
    for (const y of ys) speck(-40, y - ROAD / 2, cityW + 80, ROAD, ["#424852", "#545a65"], cityW * 2, y + 3);
    for (const x of xs) for (let y = -40; y < cityD + 40; y += 10) if (!ys.some(line => Math.abs(line - y - 3) < ROAD / 2 + 4)) rect("#e2b33c", x - 1, y, 1, 6);
    for (const y of ys) for (let x = -40; x < cityW + 40; x += 10) if (!xs.some(line => Math.abs(line - x - 3) < ROAD / 2 + 4)) rect("#e2b33c", x, y, 6, 1);
    for (const x of xs) for (const y of ys) for (let k = -8; k < 9; k += 3) {
      rect("#e6e1d0", x + k, y - ROAD / 2 - 6, 2, 5); rect("#e6e1d0", x + k, y + ROAD / 2 + 1, 2, 5);
      rect("#e6e1d0", x - ROAD / 2 - 6, y + k, 5, 2); rect("#e6e1d0", x + ROAD / 2 + 1, y + k, 5, 2);
    }
    for (const x of xs) for (const y of [-ROAD / 2 - 40, cityD + ROAD / 2 + 38]) for (let k = -10; k < 10; k += 4) rect(k % 8 ? "#f4efe2" : "#d8443c", x + k, y, 4, 2);
    for (const y of ys) for (const x of [-ROAD / 2 - 40, cityW + ROAD / 2 + 38]) for (let k = -10; k < 10; k += 4) rect(k % 8 ? "#f4efe2" : "#d8443c", x, y + k, 2, 4);

    for (const district of districts) {
      const tone = DISTRICTS[district.field];
      rect(tone.tone, district.x - 3, district.y - 3, district.w + 6, district.d + 6);
      rect(tone.ground, district.x - 1, district.y - 1, district.w + 2, district.d + 2);
    }
    for (const lot of lots) {
      const [cx, cy] = lot.at, x = cx - LOT_W / 2 + 1, y = cy - LOT_D / 2 + 1, w = LOT_W - 2, h = LOT_D - 2, s = lot.seed + 40, tone = lot.field && DISTRICTS[lot.field];
      if (lot.type === "park") {
        rect("#79ad5c", x - 1, y - 1, w + 2, h + 2); speck(x, y, w, h, ["#6c9f50", "#8bbd68", "#9ccd73"], w * h / 5, s);
        rect("#d8c79e", x, cy - 2, w, 4); rect("#d8c79e", cx - 2, y, 4, h);
        for (let n = 0; n < 24; n += 1) rect(["#f3c241", "#f2a9c4", "#f4efe2"][n % 3], x + hash(s, n, 5) * w, y + hash(s, n, 6) * h, 1, 1);
      } else if (lot.type === "gate") {
        for (let a = 0; a < w; a += 6) for (let b = 0; b < h; b += 6) rect((a + b) % 12 ? tone.pad : tone.ground, x + a, y + b, Math.min(6, w - a), Math.min(6, h - b));
        rect(tone.tone, x, y + h - 2, w, 2);
      } else if (lot.type.startsWith("frame") || lot.type.startsWith("steel")) {
        rect("#c2ad86", x, y, w, h); speck(x, y, w, h, ["#b29b72", "#cdb993", "#a88f66"], w * h / 6, s);
        for (let k = 0; k < w; k += 3) { rect("#9f875f", x + k, y + h - 7, 2, 1); rect("#9f875f", x + k + 1, y + h - 4, 2, 1); }
      } else if (lot.type === "dig") {
        rect("#b39468", x, y, w, h); speck(x, y, w, h, ["#a3835b", "#c2a477"], w * h / 6, s);
        rect("#8f6f4a", x + 6, y + 6, w - 24, h - 14); rect("#7a5a3c", x + 10, y + 10, w - 32, h - 22); rect("#664a31", x + 14, y + 14, w - 40, h - 30);
        rect("#6f8f9a", x + 18, y + 18, 6, 2); speck(x + 6, y + 6, w - 24, h - 14, ["#6f5236", "#9a7a52"], 60, s + 1);
      } else if (lot.type === "empty") {
        rect("#c9b089", x, y, w, h); speck(x, y, w, h, ["#bba27b", "#d6bf98"], w * h / 7, s);
        for (let k = 0; k < w; k += 4) { rect("#f4efe2", x + 2 + k, y + 2, 2, 1); rect("#f4efe2", x + 2 + k, y + h - 3, 2, 1); }
        for (let k = 0; k < h; k += 4) { rect("#f4efe2", x + 2, y + 2 + k, 1, 2); rect("#f4efe2", x + w - 3, y + 2 + k, 1, 2); }
      } else {
        rect(tone.pad, x, y, w, h); rect(tone.ground, x + 2, y + 2, w - 4, h - 4);
        speck(x, y, w, h, [tone.pad], w * h / 20, s);
      }
    }
    return canvas;
  }

  Object.assign(P, {plan, DISTRICTS, WORKS});
})();
