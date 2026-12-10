/* The new town, laid out by hand: four districts, one finished building for each work, and building
   sites everywhere else. "wide" is the landscape plan, "tall" the portrait one; both hold the same lots. */
(() => {
  "use strict";
  const P = window.PixelCity, {hash, surface, pen} = P;
  const LOT_W = 64, ROAD = 20, WALK = 5, LANE = 5;
  let LOT_D = 62;  // a little shallower in the portrait plan, so the town stands whole on a tablet

  /* Rows run north (back) to south (front). The gate lot always faces a road. */
  const DISTRICTS = {
    industry: {tone: "#ee8a33", ground: "#cdc3ad", pad: "#d9d0bb", lots: [
      ["assist", "iiot", "frame0", "data"],
      ["plc", "steel0", "oee", "dig"],
      ["gate", "twin", "frame1", "asset"]]},
    team: {tone: "#58b96a", ground: "#c3d1b1", pad: "#d2dcc2", lots: [
      ["soribit", "empty", "frame2"],
      ["gate", "grow", "dig"]]},
    game: {tone: "#9a6be0", ground: "#cfc4dc", pad: "#ddd3e8", lots: [
      ["yut", "cyber", "frame3", "aos"],
      ["gate", "punch", "steel1", "rhythm"]]},
    vedio: {tone: "#e8b93a", ground: "#d9c8aa", pad: "#e6d7bc", lots: [
      ["sandwich", "nodong", "bam"],
      ["wanju", "seongnam", "dig"],
      ["gate", "empty", "steel1"]],
      // The portrait plan is four lots wide, so there the same buildings stand in two rows.
      tall: [
      ["dig", "sandwich", "nodong", "bam"],
      ["gate", "wanju", "seongnam", "steel1"]]}
  };
  const WORKS = ["plc", "iiot", "twin", "oee", "data", "assist", "asset", "soribit", "grow", "punch", "aos", "rhythm", "yut", "cyber", "bam", "seongnam", "wanju", "sandwich", "nodong"];
  /* Cells sit between the roads. Each lists what it holds, in lot columns and rows. */
  const PLANS = {
    wide: {columns: [4, 3], rows: [3, 2], cells: [
      [0, 0, [{field: "industry", c: 0, r: 0}]],
      [1, 0, [{field: "vedio", c: 0, r: 0}]],
      [0, 1, [{field: "game", c: 0, r: 0}]],
      [1, 1, [{field: "team", c: 0, r: 0}]]]},
    tall: {columns: [4], rows: [3, 2, 2, 2], cells: [
      [0, 0, [{field: "industry", c: 0, r: 0}]],
      [0, 1, [{field: "team", c: 0, r: 0}, {park: [[3, 0], [3, 1]]}]],
      [0, 2, [{field: "game", c: 0, r: 0}]],
      [0, 3, [{field: "vedio", c: 0, r: 0}]]]}
  };
  /* Halls that stand right in front of another district's gate are set forward on their lots, so that
     their signs clear the gate at the usual height instead of climbing over it on a long mast. */
  const FORWARD = {yut: 8, soribit: 12};
  const TRAFFIC = ["car-white", "car-dump", "car-blue", "car-mixer", "car-taxi", "car-flatbed", "car-red", "car-bus", "car-teal", "car-dump", "car-van", "car-mixer"];
  const TREES = ["tree-round0", "tree-cherry0", "tree-round1", "tree-ginkgo0", "tree-maple0", "tree-pine0", "tree-cherry1", "tree-ginkgo1", "tree-maple1"];

  function plan(mode) {
    LOT_D = mode === "tall" ? 56 : 62;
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
        const district = DISTRICTS[item.field], rows = mode === "tall" && district.tall || district.lots;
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
        add(lot.type, x, y + 1 + (FORWARD[lot.type] || 0), {work: WORKS.indexOf(lot.type), field: lot.field});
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

    /* --- the outskirts: the street grid carries on to the edge of the picture, and the land along it is
       being built, less and less the further it lies from the town ---------------------------------- */
    const {lean} = P.view, MX = mode === "wide" ? 330 : 210, GY = mode === "wide" ? 330 : 300;
    // The ground needed so that the whole picture is covered once it is drawn slanting.
    const world = {x0: Math.floor(-MX - (cityD + GY) * lean) - 2, x1: Math.ceil(cityW + cityD * lean + MX + GY * lean) + 2, y0: -GY, y1: cityD + GY};
    const PX = ROAD + WALK * 2 + 3 * LOT_W, PY = ROAD + WALK * 2 + 2 * LOT_D, gx = [...xs], gy = [...ys];
    while (gx[0] > world.x0 - PX) gx.unshift(gx[0] - PX);
    while (gx[gx.length - 1] < world.x1 + PX) gx.push(gx[gx.length - 1] + PX);
    while (gy[0] > world.y0 - PY) gy.unshift(gy[0] - PY);
    while (gy[gy.length - 1] < world.y1 + PY) gy.push(gy[gy.length - 1] + PY);
    const ix = [gx.indexOf(xs[0]), gx.indexOf(xs[xs.length - 1])], iy = [gy.indexOf(ys[0]), gy.indexOf(ys[ys.length - 1])];
    const ring = (i, j) => Math.max(i < ix[0] ? ix[0] - i : i >= ix[1] ? i - ix[1] + 1 : 0, j < iy[0] ? iy[0] - j : j >= iy[1] ? j - iy[1] + 1 : 0);
    const edge = [], plots = [], blocks = [];
    const seen = (x, y) => { const X = MX + x + y * lean; return X > -50 && X < cityW + cityD * lean + MX * 2 + 50 && y > world.y0 - 4 && y < world.y1 + 60; };
    const put = (name, x, y, more) => { if (seen(x, y)) edge.push(Object.assign({name, x, y, z: 0, turn: 0, order: y}, more)); };
    let cranesOut = 0;
    for (let i = 0; i + 1 < gx.length; i += 1) for (let j = 0; j + 1 < gy.length; j += 1) {
      const r = ring(i, j);
      if (!r) continue;
      const x0 = gx[i] + ROAD / 2, y0 = gy[j] + ROAD / 2, w = gx[i + 1] - gx[i] - ROAD, d = gy[j + 1] - gy[j] - ROAD;
      if (!seen(x0 + w / 2, y0 + d / 2) && !seen(x0, y0 + d) && !seen(x0 + w, y0)) continue;
      blocks.push({x: x0, y: y0, w, d, ring: r});
      const nx = Math.max(1, Math.round((w - WALK * 2) / LOT_W)), ny = Math.max(1, Math.round((d - WALK * 2) / LOT_D));
      const lw = (w - WALK * 2) / nx, ld = (d - WALK * 2) / ny;
      let posted = false;  // one notice to a block
      for (let a = 0; a < nx; a += 1) for (let b = 0; b < ny; b += 1) {
        const left = x0 + WALK + a * lw, top = y0 + WALK + b * ld, x = left + lw / 2, y = top + ld / 2, s = Math.floor(hash(i * 5 + a, j * 3 + b, 17) * 1e6), k = hash(s, 1, 2);
        // Tall things in front of the town or just west of it would stand over its roads and buildings.
        const near = y > cityD && y - cityD < 130 || x < 0 && x > -150 && y > -30 && y < cityD + 30;
        let type = r === 1 ? (k < .24 ? "frame" : k < .38 ? "steel" : k < .58 ? "dig" : k < .72 ? "yard" : k < .88 ? "graded" : "green")
          : r === 2 ? (k < .07 ? "frame" : k < .3 ? "dig" : k < .42 ? "yard" : k < .7 ? "graded" : k < .82 ? "green" : "survey")
          : (k < .1 ? "dig" : k < .3 ? "graded" : k < .82 ? "survey" : "field");
        if (near && (type === "frame" || type === "steel")) type = k < .3 ? "dig" : k < .5 ? "yard" : k < .75 ? "graded" : "green";
        // Notices just behind the town would peek out between its signs.
        const quiet = y < 0 && y > -170 && x > -60 && x < cityW + 60;
        plots.push({type, x: left + 1, y: top + 1, w: lw - 2, d: ld - 2, ring: r, seed: s});
        const notice = (nx2, ny2, n) => { if (posted || quiet) return false; posted = true; put("board", nx2, ny2, {notice: n}); return true; };
        const say = hash(s, 3, 4), flags = () => { for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(r > 2 ? "stake" : "flag", x + dx * (lw / 2 - 4), y + dy * (ld / 2 - 4)); };
        if (type === "frame") {
          const f = s % 4, tall = f % 2 ? 58 : 72, cx = x + 26, cy = y - 14;
          put("frame" + f, x - 5, y - 3);
          put("mast" + tall, cx, cy, {unit: "crane" + cranesOut});
          put("jib" + (s % 16), cx, cy, {z: tall - 12, order: cy + .2, unit: "crane" + cranesOut++});
          if (!(say < .2 && notice(x - 6, y + 27, 0))) { put("cone", x - 8, y + 27); put("cone", x - 2, y + 28); }
          if (r === 1 && say > .6) crew(x + 8, y + 18, 9);
        } else if (type === "steel") {
          put("steel" + (s % 2), x - 6, y - 6);
          put("pallet", x + 25, y - 14); put("rebar", x + 18, y + 12);
          if (!(say < .16 && notice(x - 4, y + 27, 0))) put("barrels", x + 22, y + 1);
        } else if (type === "dig") {
          put("mound", x + 16, y - 14); put(say < .5 ? "mound2" : "gravel", x + 20, y + 2);
          if (say < .55) put("digger" + (s % 3), x - 6, y - 4); else put("car-dump", x - 14, y + 10, {turn: s % 2 ? 0 : 2});
          if (r === 1 && say > .45) for (let n = 0; n < 4; n += 1) put("fence", x - 30 + n * 16, y + ld / 2 - 2);
          else put("hazard", x - 22, y + 20);
        } else if (type === "yard") {
          put("pipes", x - 18, y - 14); put("pallet", x + 4, y - 16); put("pallet", x + 15, y - 16);
          put(say < .5 ? "rebar" : "barrels", x - 14, y + 4); put("gravel", x + 16, y + 4);
          if (say < .35) put("cabin", x + 2, y + 18); else if (say < .6) put("toilet", x + 22, y + 18);
          for (let n = 0; n < 4; n += 1) if (r === 1 || n % 2) put("hoard", x - 30 + n * 16, y - ld / 2 + 3);
        } else if (type === "graded") {
          flags();
          if (!(say < .3 && notice(x, y + 12, say < .05 ? 0 : 2))) put("cone", x + 10, y + 6);
          if (say > .7) put("mound2", x - 12, y - 8);
        } else if (type === "green") {
          for (let a2 = 0; a2 < 3; a2 += 1) for (let b2 = 0; b2 < 2; b2 += 1) put("sapling", x - 18 + a2 * 18, y - 10 + b2 * 20);
          if (say < .15) notice(x, y + 14, 2);
        } else if (type === "survey") {
          flags();
          if (say < .15 && notice(x, y + 10, 2)) { /* staked out and for sale */ }
          else if (say > .78) put(TREES[s % TREES.length], x + (say - .9) * 80, y - 8);
        } else if (say < .5) put(say < .25 ? "bush" : TREES[s % TREES.length], x - lw / 2 + 6, y + 4);
      }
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

    return {mode, cityW, cityD, MX, GY, world, xs, ys, statics, edge, cranes, diggers, workers, smoke, routes, districts, lots,
      ground: () => paint({cityW, cityD, world, xs, ys, gx, gy, ix, iy, districts, lots, plots, blocks})};
  }

  /* --- the ground, painted once, flat, before it is laid into the view ---------------------------- */
  function paint({cityW, cityD, world, xs, ys, gx, gy, ix, iy, districts, lots, plots, blocks}) {
    const GX = -world.x0, GY = -world.y0, W = world.x1 - world.x0, D = world.y1 - world.y0, canvas = surface(W, D), c = pen(canvas);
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
    // Open land: dry grass with bare patches, laid as one large tile so that no stretch of it is flat.
    const land = surface(96, 96), l = pen(land);
    l.fillStyle = "#b3b07f"; l.fillRect(0, 0, 96, 96);
    for (let n = 0; n < 16; n += 1) {
      const px = Math.floor(hash(n, 7, 7) * 96), py = Math.floor(hash(n, 8, 8) * 96), r = 3 + Math.floor(hash(n, 9, 9) * 7);
      l.fillStyle = n % 3 ? "#bba981" : "#a6a473";
      for (let j = -r; j <= r; j += 1) { const half = Math.round(Math.sqrt(r * r - j * j) * 1.6); l.fillRect(px - half, (py + j + 96) % 96, half * 2, 1); l.fillRect(px - half + 96, (py + j + 96) % 96, half * 2, 1); l.fillRect(px - half - 96, (py + j + 96) % 96, half * 2, 1); }
    }
    for (let n = 0; n < 700; n += 1) { l.fillStyle = ["#a29f70", "#c6c392", "#9c9a6b", "#c9b994", "#8f9562"][n % 5]; l.fillRect(Math.floor(hash(n, 1, 5) * 96), Math.floor(hash(n, 2, 5) * 96), hash(n, 3, 5) < .3 ? 2 : 1, 1); }
    c.fillStyle = c.createPattern(land, "repeat"); c.fillRect(0, 0, W, D);
    // Blocks next to the town are graded and kerbed; further out the land is only staked out.
    for (const b of blocks) {
      if (b.ring === 1) { rect("#b9b19c", b.x, b.y, b.w, b.d); rect("#c6b591", b.x + 3, b.y + 3, b.w - 6, b.d - 6); speck(b.x + 3, b.y + 3, b.w - 6, b.d - 6, ["#b8a682", "#d1c19e"], b.w * b.d / 9, 5); }
      else if (b.ring === 2) { rect("#bfae86", b.x + 2, b.y + 2, b.w - 4, b.d - 4); speck(b.x + 2, b.y + 2, b.w - 4, b.d - 4, ["#b3a27c", "#a9a675", "#c9b994"], b.w * b.d / 7, 6); }
    }
    const dashed = (x, y, w, h, tone, step = 4) => {
      for (let k = 0; k < w; k += step) { rect(tone, x + k, y, 2, 1); rect(tone, x + k, y + h - 1, 2, 1); }
      for (let k = 0; k < h; k += step) { rect(tone, x, y + k, 1, 2); rect(tone, x + w - 1, y + k, 1, 2); }
    };
    for (const p of plots) {
      const {x, y, w, d: h, seed: s} = p;
      if (p.type === "frame" || p.type === "steel") {
        rect("#c2ad86", x, y, w, h); speck(x, y, w, h, ["#b29b72", "#cdb993", "#a88f66"], w * h / 6, s);
        rect("#b3aa98", x + 8, y + 8, w - 22, h - 20);
        for (let k = 0; k < w; k += 3) { rect("#9f875f", x + k, y + h - 7, 2, 1); rect("#9f875f", x + k + 1, y + h - 4, 2, 1); }
      } else if (p.type === "dig") {
        rect("#b39468", x, y, w, h); speck(x, y, w, h, ["#a3835b", "#c2a477"], w * h / 6, s);
        rect("#8f6f4a", x + 6, y + 6, w - 24, h - 14); rect("#7a5a3c", x + 10, y + 10, w - 32, h - 22); rect("#664a31", x + 14, y + 14, w - 40, h - 30);
        speck(x + 6, y + 6, w - 24, h - 14, ["#6f5236", "#9a7a52"], 60, s + 1);
      } else if (p.type === "yard") {
        rect("#b8ae9c", x, y, w, h); speck(x, y, w, h, ["#a59c8a", "#cbc3b1", "#9b927f"], w * h / 5, s);
        for (let k = 4; k < w - 4; k += 1) { rect("#9d927c", x + k, y + h / 2 + Math.round(Math.sin(k / 9) * 3), 1, 1); rect("#9d927c", x + k, y + h / 2 + 5 + Math.round(Math.sin(k / 9) * 3), 1, 1); }
      } else if (p.type === "graded") {
        rect("#c9b089", x, y, w, h); speck(x, y, w, h, ["#bba27b", "#d6bf98"], w * h / 7, s);
        dashed(x + 2, y + 2, w - 4, h - 4, "#f4efe2");
      } else if (p.type === "green") {
        rect("#9dbb6a", x, y, w, h); speck(x, y, w, h, ["#8aab5b", "#b0cd7b", "#93b462"], w * h / 5, s);
        rect("#d8c79e", x, y + h / 2 - 1, w, 3); rect("#d8c79e", x + w / 2 - 1, y, 3, h);
        dashed(x + 1, y + 1, w - 2, h - 2, "#eef2dc", 5);
      } else if (p.type === "survey") {
        dashed(x + 3, y + 3, w - 6, h - 6, p.ring > 3 ? "#cbc79e" : "#e8e1c6", p.ring > 3 ? 6 : 4);
      } else if (p.type === "field") {
        rect("#a48b5e", x + 2, y + 2, w - 4, h - 4);
        for (let k = 4; k < h - 2; k += 4) rect("#927a50", x + 4, y + k, w - 8, 1);
      }
    }
    // Streets: the town's own run asphalt to the edge of the picture; new ones are asphalt next to the
    // town and gravel beyond, closed off where the asphalt ends.
    const near = [gx[ix[0] - 1], gy[iy[0] - 1], gx[ix[1] + 1], gy[iy[1] + 1]], gravel = "#a99a7c";
    const outer = (lines, from, to, across) => lines.forEach((at, n) => {
      if (n >= from && n <= to) return;
      if (across) { rect(gravel, at - ROAD / 2 + 2, world.y0, ROAD - 4, D); speck(at - ROAD / 2 + 2, world.y0, ROAD - 4, D, ["#988a6d", "#b8aa8c"], D * 4, at); }
      else { rect(gravel, world.x0, at - ROAD / 2 + 2, W, ROAD - 4); speck(world.x0, at - ROAD / 2 + 2, W, ROAD - 4, ["#988a6d", "#b8aa8c"], W * 4, at + 1); }
    });
    outer(gx, ix[0], ix[1], true); outer(gy, iy[0], iy[1], false);
    const fresh = "#454b55";
    for (const at of [gx[ix[0] - 1], gx[ix[1] + 1]]) { rect("#b7b09e", at - ROAD / 2 - 3, near[1], ROAD + 6, near[3] - near[1]); rect(fresh, at - ROAD / 2, near[1] - ROAD / 2, ROAD, near[3] - near[1] + ROAD); }
    for (const at of [gy[iy[0] - 1], gy[iy[1] + 1]]) { rect("#b7b09e", near[0], at - ROAD / 2 - 3, near[2] - near[0], ROAD + 6); rect(fresh, near[0] - ROAD / 2, at - ROAD / 2, near[2] - near[0] + ROAD, ROAD); }
    for (const x of [near[0], near[2]]) for (const y of [near[1], near[3]]) {
      for (let k = -10; k < 10; k += 4) { rect(k % 8 ? "#f4efe2" : "#d8443c", x + k, y + (y < 0 ? -ROAD / 2 - 2 : ROAD / 2), 4, 2); rect(k % 8 ? "#f4efe2" : "#d8443c", x + (x < 0 ? -ROAD / 2 - 2 : ROAD / 2), y + k, 2, 4); }
    }
    rect("#aaa391", -3, -3, cityW + 6, cityD + 6);
    rect("#c4bdae", -1, -1, cityW + 2, cityD + 2);
    speck(0, 0, cityW, cityD, ["#bbb4a5", "#cbc5b7"], cityW * cityD / 16, 2);
    const asphalt = "#4a505b";
    for (const x of xs) rect(asphalt, x - ROAD / 2, world.y0, ROAD, D);
    for (const y of ys) rect(asphalt, world.x0, y - ROAD / 2, W, ROAD);
    for (const x of xs) speck(x - ROAD / 2, world.y0, ROAD, D, ["#424852", "#545a65"], D * 2, x);
    for (const y of ys) speck(world.x0, y - ROAD / 2, W, ROAD, ["#424852", "#545a65"], W * 2, y + 3);
    for (const x of xs) for (let y = world.y0 + 2; y < world.y1; y += 10) if (!gy.some(line => Math.abs(line - y - 3) < ROAD / 2 + 4)) rect("#e2b33c", x - 1, y, 1, 6);
    for (const y of ys) for (let x = world.x0 + 2; x < world.x1; x += 10) if (!gx.some(line => Math.abs(line - x - 3) < ROAD / 2 + 4)) rect("#e2b33c", x, y, 6, 1);
    for (const x of xs) for (const y of ys) for (let k = -8; k < 9; k += 3) {
      rect("#e6e1d0", x + k, y - ROAD / 2 - 6, 2, 5); rect("#e6e1d0", x + k, y + ROAD / 2 + 1, 2, 5);
      rect("#e6e1d0", x - ROAD / 2 - 6, y + k, 5, 2); rect("#e6e1d0", x + ROAD / 2 + 1, y + k, 5, 2);
    }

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
