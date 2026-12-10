/* The home page town. Everything that stands still is stacked once and laid into one picture. A frame
   copies the visible part of that picture, then draws what moves and redraws only the pieces of
   buildings that stand in front of it. Gates lead to the districts, buildings and signs to the works. */
(() => {
  "use strict";
  const P = window.PixelCity, stage = document.querySelector(".city-stage");
  if (!P || !P.plan || !stage) return;
  const canvas = stage.querySelector("canvas"), view = canvas.getContext("2d", {alpha: false});
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const workLinks = [...stage.querySelectorAll(".work")], gateLinks = [...stage.querySelectorAll(".gate")];
  const ROW = 34, NOTICE_TOP = workLinks.length * ROW, NOTICE_ROW = 26, OUTSKIRT = "#b3b07f", STEP = 1000 / 30 - 2, CELL = 48;
  const TONES = Object.fromEntries(Object.entries(P.DISTRICTS).map(([field, district]) => [field, district.tone]));
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

  let atlas = null, labels = [], notices = [], plan = null, mode = "", building = 0, ready = false;
  let composite = null, ink = null, OX = 0, OY = 0, CW = 1, CH = 1, bounds = [0, 0, 1, 1];
  let statics = [], grid = [], gridW = 1, stamp = new Uint32Array(1), stampNow = 0, works = [], gates = {};
  let cars = [], cranes = [], diggers = [], workers = [], smoke = [], intro = null;
  let pixel = 2, dpr = 1, unit = 2, W = 1, H = 1, cssW = 1, cssH = 1, mastH = 0, fitPixel = 1, minPixel = 1, maxPixel = 3, zoomed = false;
  let marks = [], framed = null;
  const legend = stage.querySelector(".city-legend");
  let camX = 0, camY = 0, hot = null, busy = false, frame = 0, last = 0, lastDraw = -1e9, clock = 0, dirty = true;
  const stats = {ms: 0, dynamic: 0, pieces: 0, statics: 0, bake: 0};
  P.stats = stats;

  /* --- pictures made from the atlas ------------------------------------------------------------- */
  let atlasData = null;
  /* A white text strip from the atlas, measured and tinted. The atlas is read back once. */
  function strip(x, y, width, height, tint) {
    const piece = P.surface(width, height), c = P.pen(piece), data = atlasData.data, stride = atlasData.width;
    let right = 1, bottom = 1;
    for (let j = 0; j < height; j += 1) for (let i = 0; i < width; i += 1) if (data[((y + j) * stride + x + i) * 4 + 3] > 8) { right = Math.max(right, i + 1); bottom = Math.max(bottom, j + 1); }
    c.drawImage(atlas, x, y, width, height, 0, 0, width, height);
    c.globalCompositeOperation = "source-in"; c.fillStyle = tint; c.fillRect(0, 0, width, height);
    return {canvas: piece, width: right, height: bottom};
  }
  /* --- awards --------------------------------------------------------------------------------------
     A work that won a prize has data-award on its link. Its sign carries a medal on a ribbon, in the
     prize's metal and without words. The grandest prize hangs a wreathed medal under a crown at the head
     of the sign, drapes a ribbon down each side and gilds the frame. */
  const RIBBON = {r: "#d8443c", d: "#a5302f", w: "#f4efe2", o: "#161a22"};
  const METALS = {
    bronze: {k: "#7a4420", m: "#b5703a", l: "#d99a5b", s: "#f6cfa3"},
    silver: {k: "#6d7884", m: "#aab4be", l: "#d5dde4", s: "#ffffff"},
    gold: {k: "#a06a12", m: "#e0a52a", l: "#f7cf4f", s: "#fff6c8"},
    grand: {k: "#a06a12", m: "#e0a52a", l: "#f7cf4f", s: "#fff6c8"}
  };
  const DISC = ["ooooooo", "okmmmmmko", "okmlllllmko", "okmlllllllmko", "okmlllslllmko", "okmlllslllmko", "okmsssssssmko", "okmlssssslmko", "okmlsslsslmko", "okmlslllslmko", "okmmlllllmmko", "okmmmmmmmko", "okkkkkkko", "ooooooo"];
  const centred = (row, width) => { const side = ".".repeat((width - row.length) / 2); return side + row + side; };
  // A medal on its ribbon, 13 wide: the ribbon is looped over the top corner of the sign.
  const MEDAL = ["ooooooooo", "orrrwrrro", "orrrwrrro", "orrrwrrro", "odrrwrrdo", "odrwrdo", "orwro", "okmko", ...DISC].map(row => centred(row, 13));
  const LEAF = {g: "#3f8f4a", G: "#8fd45a", b: "#c8f08a"};
  const CROWN = [".s...s...s.", ".l...l...l.", "ll..lll..ll", "lllllllllll", "lrlmlslmlrl", "kmmmmmmmmmk"];
  const STAR = ["....s....", "....s....", "...sss...", "sssssssss", ".sssssss.", "..sssss..", "..sssss..", ".sss.sss.", ".s.....s."];
  const BOW = ["rr.d.rr", "rrrdrrr", ".r.d.r."];
  /* The grandest prize, 27 wide and 28 tall with its middle at cx: a crown, a great medal with a star,
     a laurel wreath round both and a bow where the branches meet. */
  function crest(c, cx, top, metal) {
    const tones = {...metal, ...RIBBON, ...LEAF}, cy = top + 14, dot = (x, y, tone) => { c.fillStyle = tone; c.fillRect(Math.round(x), Math.round(y), 1, 1); };
    for (let n = 0; n < 12; n += 1) for (const side of [-1, 1]) {  // each leaf leans up its branch
      const turn = (254 - n * 13) * Math.PI / 180, at = (reach, lead) => [cx + side * Math.cos(turn - lead) * reach, cy - Math.sin(turn - lead) * reach];
      dot(...at(9.8, -.04), tones.g); dot(...at(10.7, 0), tones.g); dot(...at(11.6, .07), n % 4 === 2 ? metal.l : tones.G); dot(...at(12.5, .15), tones.G); dot(...at(13.3, .24), tones.b);
    }
    for (let y = -8; y <= 8; y += 1) for (let x = -8; x <= 8; x += 1) {
      const far = Math.hypot(x, y);
      if (far <= 8.4) dot(cx + x, cy + y, far > 7.4 ? tones.o : far > 6.3 ? tones.k : far > 5.3 || x + y > 6 ? tones.m : tones.l);
    }
    emboss(c, STAR, cx - 4, cy - 5, tones);
    emboss(c, CROWN, cx - 5, top, tones);
    emboss(c, BOW, cx - 3, cy + 9, tones);
  }
  function emboss(c, rows, x, y, tones) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i += 1) { const tone = tones[row[i]]; if (tone) { c.fillStyle = tone; c.fillRect(x + i, y + j, 1, 1); } } });
  }
  /* What a work's sign is made of, so that its outline can be tried at several heights before it is drawn. */
  function signPlan(index) {
    const name = labels[index], tier = workLinks[index].dataset.award, metal = METALS[tier] || null, grand = tier === "grand";
    const width = Math.max(48, name.width + 6), pad = grand ? 4 : metal ? 6 : 0, crest = grand ? 23 : metal ? 3 : 0, plate = name.height + 3;
    return {name, metal, grand, width, pad, crest, plate, full: width + pad * 2, board: crest + 28 + plate};
  }
  /* A work's sign: its picture, its name plate and two posts down to where it stands. */
  function sign(index, field, grounded, raise = 0) {
    const plan = signPlan(index), {name, metal, grand, width, pad, plate} = plan, tone = TONES[field], post = (grounded ? 12 : 3) + raise;
    const height = plan.board + post, piece = P.surface(plan.full, height), c = P.pen(piece);
    const bx = pad + Math.floor((width - 48) / 2), top = plan.crest, edge = grand ? "#f3c241" : tone, sparks = [];
    c.fillStyle = "#2b313b"; c.fillRect(plan.full / 2 - 11, plan.board, 2, post); c.fillRect(plan.full / 2 + 9, plan.board, 2, post);
    c.fillStyle = "#161a22"; c.fillRect(bx, top, 48, 28);
    c.fillStyle = edge; c.fillRect(bx, top, 48, 1); c.fillRect(bx, top, 1, 28); c.fillRect(bx + 47, top, 1, 28);
    c.drawImage(atlas, 64, index * ROW, 44, 24, bx + 2, top + 2, 44, 24);
    if (grand) { c.fillStyle = "#a06a12"; c.fillRect(bx + 1, top + 1, 46, 1); c.fillRect(bx + 1, top + 1, 1, 26); c.fillRect(bx + 46, top + 1, 1, 26); c.fillRect(bx + 1, top + 26, 46, 1); c.fillStyle = edge; c.fillRect(bx, top + 27, 48, 1); }
    c.fillStyle = grand ? "#6f1520" : "#0b0e14"; c.fillRect(pad, top + 28, width, plate);
    c.fillStyle = edge; c.fillRect(pad, top + 27 + plate, width, 1);
    let words = name.canvas;
    if (grand) {  // the name in gold on the prize's crimson
      words = P.surface(name.width, name.height);
      const gold = P.pen(words);
      gold.drawImage(name.canvas, 0, 0); gold.globalCompositeOperation = "source-in"; gold.fillStyle = "#ffe27a"; gold.fillRect(0, 0, name.width, name.height);
    }
    c.drawImage(words, 0, 0, name.width, name.height, pad + Math.floor((width - name.width) / 2), top + 29, name.width, name.height);
    if (grand) {
      // A ribbon tail down each side of the board, and the crest over the middle of its top edge.
      const mid = Math.floor(plan.full / 2), tail = 26 + plate;
      for (const x of [0, pad + width]) {
        const gilt = x ? 3 : 0;
        for (let k = 0; k < tail; k += 1) { c.fillStyle = k > tail - 4 ? "#a5302f" : "#d8443c"; c.fillRect(x, top + 2 + k, 4, 1); c.fillStyle = "#f3c241"; c.fillRect(x + gilt, top + 2 + k, 1, 1); }
        c.clearRect(x + 1, top + tail, 2, 2); c.clearRect(x + (x ? 1 : 2), top + tail - 1, 1, 1);
      }
      crest(c, mid, 0, metal);
      for (const x of [bx + 3, bx + 44]) { c.fillStyle = "#f7cf4f"; c.fillRect(x - 1, top - 3, 3, 1); c.fillRect(x, top - 4, 1, 3); }
      sparks.push([mid - 16, 6], [mid + 15, 10], [1, top + 12], [plan.full - 2, top + 22], [mid + 2, 11], [bx + 4, top + 6], [bx + 43, top + 23], [mid - 9, 1]);
    } else if (metal) {
      emboss(c, MEDAL, bx - 6, 0, {...metal, ...RIBBON});
      if (metal === METALS.gold) sparks.push([bx + 8, 10], [bx - 5, 19], [bx + 2, 13]);
    }
    return {canvas: piece, shade: null, width: plan.full, height, ax: plan.full / 2, ay: height, foot: null, h: 0, lamps: [bx, top], sparks, gilt: Boolean(metal)};
  }
  /* A site notice: the stacked board with its words set on the panel. */
  const boards = [];
  function board(n) {
    if (boards[n]) return boards[n];
    const base = P.sprite("board"), piece = P.surface(base.width, base.height), c = P.pen(piece), words = notices[n];
    c.drawImage(base.canvas, 0, 0);
    const panelX = Math.round(base.ax - 25), panelY = Math.round(base.ay - 30.6);
    c.drawImage(words.canvas, 0, 0, words.width, words.height, panelX + Math.floor((50 - words.width) / 2), panelY + Math.floor((24 - words.height) / 2), words.width, words.height);
    return (boards[n] = Object.assign({}, base, {canvas: piece}));
  }

  /* --- placing ---------------------------------------------------------------------------------- */
  function object(sprite, x, y, z, more) {
    const {lean, squash} = P.view, left = Math.round(OX + x + y * lean - sprite.ax), top = Math.round(OY + y * squash - z - sprite.ay);
    const foot = sprite.foot ? [x + sprite.foot[0], y + sprite.foot[1], x + sprite.foot[2], y + sprite.foot[3]] : [x - 1, y - 1, x + 1, y + 1];
    return Object.assign({sprite, x, y, z, left, top, right: left + sprite.width, bottom: top + sprite.height, foot, rank: 0, work: -1, gate: "", field: "", parent: null, child: null}, more);
  }
  function place(item) {
    const sprite = item.notice !== undefined ? board(item.notice) : P.sprite(item.name, item.turn || 0);
    const o = object(sprite, item.x, item.y, item.z || 0, {work: item.work ?? -1, gate: item.gate || "", field: item.field || item.gate || ""});
    statics.push(o);
    if (o.work >= 0) works[o.work] = o;
    if (o.gate) gates[o.gate] = o;
  }
  /* Signs go up front to back. One that would cover a sign or a gate already up is raised on a taller
     mast until it clears, so every work's name stays readable. */
  function raiseSigns() {
    const taken = Object.values(gates).map(o => { const r = gatePanel(o); return {left: r[0] - 2, top: r[1] - 2, right: r[0] + r[2] + 2, bottom: r[1] + r[3] + 2}; });
    const order = works.filter(Boolean).sort((a, b) => b.y - a.y || a.x - b.x);
    for (const o of order) {
      const [dx, dy, z] = o.sprite.sign || [0, 0, o.sprite.h];
      // Try heights with the sign's outline only; the picture is made once, at the height chosen.
      const outline = signPlan(o.work), width = outline.full, base = outline.board + (z === 0 ? 12 : 3);
      let raise = 0, shift = 0;
      search: for (raise = 0; raise <= 96; raise += 3) for (shift of [0, -8, 8, -16, 16]) {
        const probe = object({width, height: base + raise, ax: width / 2, ay: base + raise, foot: null}, o.x + dx + shift, o.y + dy, z);
        probe.bottom = probe.top + outline.board;  // the board, not its mast
        if (!taken.some(r => r.left < probe.right - 2 && probe.left < r.right - 2 && r.top < probe.bottom - 2 && probe.top < r.bottom - 2)) break search;
      }
      if (raise > 96) { raise = 96; shift = 0; }
      const made = object(sign(o.work, o.field, z === 0, raise), o.x + dx + shift, o.y + dy, z, {work: o.work, field: o.field, parent: o});
      // Only the board itself has to stay clear; its mast may pass behind other signs.
      taken.push({left: made.left, top: made.top, right: made.right, bottom: made.top + outline.board});
      o.child = made; statics.push(made);
    }
  }
  /* Where the district name sits on a gate, as [left, top, width, height] in picture pixels. */
  function gatePanel(o) {
    const {lean, squash} = P.view;
    return [o.left + 7 + Math.floor(4 * lean), o.top + o.sprite.h + Math.floor(4 * squash) - 27, 56, 13];
  }

  /* Which of two things is nearer the viewer: 1 when b is (draw b later), -1 when a is. The view
     looks north and, when it slants, a little east, so the south and the west stand in front. */
  function after(a, b) {
    if (b.parent === a) return 1;
    if (a.parent === b) return -1;
    const A = (a.parent || a).foot, B = (b.parent || b).foot, lean = P.view.lean > 0;
    const bSouth = B[1] >= A[3] - .5, aSouth = A[1] >= B[3] - .5;
    if (bSouth && !aSouth) return 1;
    if (aSouth && !bSouth) return -1;
    if (lean && B[2] <= A[0] + .5) return 1;
    if (lean && A[2] <= B[0] + .5) return -1;
    return a.y + (a.parent ? .1 : 0) <= b.y + (b.parent ? .1 : 0) ? 1 : -1;
  }
  const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  function arrange() {
    const n = statics.length, before = Array.from({length: n}, () => []), state = new Uint8Array(n), order = [];
    for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) {
      if (!overlap(statics[i], statics[j])) continue;
      if (after(statics[i], statics[j]) > 0) before[j].push(i); else before[i].push(j);
    }
    const visit = i => {
      if (state[i]) return;
      state[i] = 1;
      for (const j of before[i]) visit(j);
      order.push(statics[i]);
    };
    // Visit back to front so that unrelated things keep a natural order.
    [...statics.keys()].sort((i, j) => statics[i].y - statics[j].y || statics[i].x - statics[j].x).forEach(visit);
    statics = order;
    statics.forEach((o, rank) => { o.rank = rank; });
    gridW = Math.ceil(CW / CELL);
    grid = Array.from({length: gridW * Math.ceil(CH / CELL)}, () => []);
    stamp = new Uint32Array(n);
    for (const o of statics) for (let gy = Math.max(0, o.top / CELL | 0); gy <= Math.min(CH - 1, o.bottom) / CELL; gy += 1) for (let gx = Math.max(0, o.left / CELL | 0); gx <= Math.min(CW - 1, o.right) / CELL; gx += 1) grid[gy * gridW + gx].push(o);
  }
  /* Still things overlapping a rectangle, in drawing order. */
  function near(left, top, right, bottom, out) {
    out.length = 0; stampNow += 1;
    for (let gy = Math.max(0, top / CELL | 0); gy <= Math.min(CH - 1, bottom) / CELL; gy += 1) for (let gx = Math.max(0, left / CELL | 0); gx <= Math.min(CW - 1, right) / CELL; gx += 1) {
      for (const o of grid[gy * gridW + gx]) {
        if (stamp[o.rank] === stampNow || o.right <= left || o.left >= right || o.bottom <= top || o.top >= bottom) continue;
        stamp[o.rank] = stampNow; out.push(o);
      }
    }
    return out.sort((a, b) => a.rank - b.rank);
  }

  /* --- building the town, a few milliseconds a frame ----------------------------------------------- */
  async function build(next) {
    const token = ++building;
    mode = next; ready = false; intro = null; hot = null; zoomed = false;
    stage.classList.remove("live");
    P.view.lean = mode === "wide" ? .26 : 0;
    P.resetSprites(); boards.length = 0;
    plan = P.plan(mode);
    const {lean, squash} = P.view;
    const {world} = plan;
    OX = plan.MX; OY = plan.GY * squash;
    CW = Math.ceil(plan.cityW + plan.cityD * lean + plan.MX * 2); CH = Math.floor((plan.cityD + plan.GY * 2) * squash);
    // Until the signs are up, a guess at the town's extent.
    bounds = [OX + 8, OY - 92, OX + plan.cityW + plan.cityD * lean - 8, OY + plan.cityD * squash + 4]; marks = [];
    composite = P.surface(CW, CH); ink = P.pen(composite);
    ink.fillStyle = OUTSKIRT; ink.fillRect(0, 0, CW, CH);
    ink.setTransform(1, 0, lean, squash, OX + world.x0 + world.y0 * lean, OY + world.y0 * squash); ink.drawImage(plan.ground(), 0, 0); ink.setTransform(1, 0, 0, 1, 0, 0);
    statics = []; works = []; gates = {}; cars = []; cranes = []; diggers = []; workers = []; smoke = [];
    fit(); centre(); dirty = true; wake();
    const started = performance.now();
    let slice = performance.now();
    const pause = async () => {
      if (token !== building) return false;
      if (performance.now() - slice < 12) return true;
      await nextFrame();
      slice = performance.now();
      return token === building;
    };
    for (const item of plan.statics) { if (!await pause()) return; place(item); }
    for (const type of new Set(plan.routes.flatMap(route => route.cars))) for (let turn = 0; turn < 4; turn += 1) { if (!await pause()) return; P.sprite(type, turn, true); }
    for (let step = 0; step < 16; step += 1) { if (!await pause()) return; P.sprite("jib" + step); }
    for (let pose = 0; pose < 3; pose += 1) { if (!await pause()) return; P.sprite("digger" + pose); }
    if (!await pause()) return;
    raiseSigns();
    // Fit the view to what has to be seen: every gate, work and sign, by their drawn pixels.
    marks = [...Object.values(gates), ...works.flatMap(o => [o, o.child])].map(tight);
    bounds = [Math.min(...marks.map(r => r[0])), Math.min(...marks.map(r => r[1])), Math.max(...marks.map(r => r[2])), Math.max(...marks.map(r => r[3]))];
    fit(); centre();
    arrange();
    // The outskirts go into the picture before the town: nothing there stands in front of it.
    const edge = [], cut = new Set(), cityFront = OY + plan.cityD * squash, cityRight = OX + plan.cityW + plan.cityD * lean;
    for (const item of plan.edge) {
      if (!await pause()) return;
      const o = object(item.notice !== undefined ? board(item.notice) : P.sprite(item.name, item.turn), item.x, item.y, item.z, {order: item.order, unit: item.unit});
      if (o.right <= 0 || o.left >= CW || o.bottom <= 0 || o.top >= CH) continue;
      const south = o.y > plan.cityD - 4 && o.top < cityFront + 2 && o.right > OX && o.left < cityRight;
      const east = o.x > plan.cityW && o.y > -4 && o.y < plan.cityD + 4 && o.left < OX + plan.cityW + o.y * lean + 2 && o.top < cityFront;
      if (south || east || o.y > -2 && near(o.left, o.top, o.right, o.bottom, front).length) { if (o.unit) cut.add(o.unit); continue; }
      edge.push(o);
    }
    const laid = edge.filter(o => !cut.has(o.unit)).sort((a, b) => a.order - b.order || a.x - b.x);
    ink.globalAlpha = .27;
    for (const o of laid) if (o.sprite.shade) ink.drawImage(o.sprite.shade, o.left, o.top);
    ink.globalAlpha = 1;
    for (const o of laid) { if (!await pause()) return; ink.drawImage(o.sprite.canvas, o.left, o.top); }
    stats.edge = laid.length;
    stats.bake = Math.round(performance.now() - started); stats.statics = statics.length;
    ink.globalAlpha = .27;
    for (const o of statics) if (o.sprite.shade) ink.drawImage(o.sprite.shade, o.left, o.top);
    ink.globalAlpha = 1;
    setupMotion();
    ready = true;
    stage.classList.add("live");
    placeLinks();
    if (still.matches) { for (const o of statics) ink.drawImage(o.sprite.canvas, o.left, o.top); }
    else intro = {start: performance.now(), next: 0, each: Math.min(4, 1500 / statics.length), drop: 260};
    dirty = true; wake();
  }

  function setupMotion() {
    cranes = plan.cranes.map(crane => ({...crane, step: crane.from, mast: object(P.sprite("mast" + crane.tall), crane.x, crane.y, 0)}));
    diggers = plan.diggers.map(digger => ({...digger, pose: 0}));
    workers = plan.workers.map(walker => ({...walker, x: walker.a[0], y: walker.a[1]}));
    smoke = plan.smoke.map(source => ({...source, puffs: [], wait: 0}));
    cars = [];
    for (const route of plan.routes) {
      const points = route.points, lengths = points.map((point, n) => { const next = points[(n + 1) % points.length]; return Math.abs(next[0] - point[0]) + Math.abs(next[1] - point[1]); });
      route.total = lengths.reduce((a, b) => a + b, 0); route.lengths = lengths;
      route.cars.forEach((type, n) => cars.push({route, type, s: route.total * n / route.cars.length + 17, speed: 20 + (cars.length * 7) % 9, v: 0, wait: 0, x: 0, y: 0, dir: 0}));
    }
    moveCars(0);
  }

  /* --- moving things ------------------------------------------------------------------------------ */
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  function position(car) {
    const {points, lengths, total} = car.route;
    let s = ((car.s % total) + total) % total, n = 0;
    while (s > lengths[n]) { s -= lengths[n]; n += 1; }
    const from = points[n], to = points[(n + 1) % points.length], dx = Math.sign(to[0] - from[0]), dy = Math.sign(to[1] - from[1]);
    car.x = from[0] + dx * s; car.y = from[1] + dy * s;
    car.dir = dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3;
  }
  function moveCars(dt) {
    for (const car of cars) position(car);
    for (const car of cars) {
      const [dx, dy] = DIRS[car.dir], ax = car.x + dx * 12, ay = car.y + dy * 12;
      const blocked = cars.some(other => other !== car && Math.abs(other.x - ax) < 7 && Math.abs(other.y - ay) < 7);
      car.wait = blocked ? car.wait + dt : 0;
      const goal = blocked && car.wait < 1.4 ? 0 : car.speed;
      car.v += clamp(goal - car.v, -60 * dt, 30 * dt);
      car.s += car.v * dt;
    }
    for (const car of cars) position(car);
  }
  function advance(dt) {
    clock += dt;
    moveCars(dt);
    for (const crane of cranes) crane.step = Math.round(crane.from + crane.span * (.5 - .5 * Math.cos(clock * .32 + crane.phase)));
    for (const digger of diggers) digger.pose = [0, 1, 2, 1][Math.floor(clock * 2.4 + digger.phase) % 4];
    for (const walker of workers) {
      const u = .5 - .5 * Math.cos(clock * walker.speed / 14 + walker.phase);
      walker.x = walker.a[0] + (walker.b[0] - walker.a[0]) * u; walker.y = walker.a[1] + (walker.b[1] - walker.a[1]) * u;
    }
    for (const source of smoke) {
      source.wait -= dt;
      if (source.wait <= 0) { source.wait = .4; source.puffs.push({x: source.x, y: source.y, z: source.z, age: 0}); }
      for (const puff of source.puffs) { puff.age += dt; puff.z += (9 - puff.age * 1.4) * dt; puff.x += (4 + puff.age * 3) * dt; }
      while (source.puffs.length && source.puffs[0].age > 3.2) source.puffs.shift();
    }
  }

  /* --- drawing -------------------------------------------------------------------------------------- */
  const front = [];
  /* Draw a sprite, then the parts of still things in front of it that fall inside its rectangle. */
  function moving(sprite, x, y, z, foot) {
    const {lean, squash} = P.view, left = Math.round(OX + x + y * lean - sprite.ax), top = Math.round(OY + y * squash - z - sprite.ay);
    const right = left + sprite.width, bottom = top + sprite.height, cx = Math.round(camX), cy = Math.round(camY);
    if (right < cx || left > cx + W || bottom < cy || top > cy + H) return;
    view.drawImage(sprite.canvas, left - cx, top - cy);
    redraw({foot, y, parent: null}, left, top, right, bottom, cx, cy);
    stats.dynamic += 1;
  }
  function redraw(thing, left, top, right, bottom, cx, cy, fromRank = -1) {
    for (const o of near(left, top, right, bottom, front)) {
      if (fromRank >= 0 ? o.rank <= fromRank : after(thing, o) < 0) continue;
      const l = Math.max(left, o.left), t = Math.max(top, o.top), w = Math.min(right, o.right) - l, h = Math.min(bottom, o.bottom) - t;
      if (w > 0 && h > 0) { view.drawImage(o.sprite.canvas, l - o.left, t - o.top, w, h, l - cx, t - cy, w, h); stats.pieces += 1; }
    }
  }
  function outline(sprite) {
    if (sprite.outline) return sprite.outline;
    const piece = P.surface(sprite.width + 2, sprite.height + 2), c = P.pen(piece);
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) c.drawImage(sprite.canvas, dx, dy);
    c.globalCompositeOperation = "source-in"; c.fillStyle = "#fff6c8"; c.fillRect(0, 0, piece.width, piece.height);
    return (sprite.outline = piece);
  }
  function highlight(cx, cy) {
    const parts = hot.child ? [hot, hot.child] : [hot];
    for (const o of parts) view.drawImage(outline(o.sprite), o.left - 1 - cx, o.top - 1 - cy);
    for (const o of parts) view.drawImage(o.sprite.canvas, o.left - cx, o.top - cy);
    view.globalCompositeOperation = "lighter"; view.globalAlpha = .16;
    for (const o of parts) view.drawImage(o.sprite.canvas, o.left - cx, o.top - cy);
    view.globalCompositeOperation = "source-over"; view.globalAlpha = 1;
    for (const o of parts) redraw(o, o.left, o.top, o.right, o.bottom, cx, cy, Math.max(...parts.map(part => part.rank)));
  }
  function render(now) {
    const started = performance.now(), cx = Math.round(camX), cy = Math.round(camY), {lean, squash} = P.view;
    stats.dynamic = 0; stats.pieces = 0;
    view.setTransform(1, 0, 0, 1, 0, 0); view.globalAlpha = 1;
    if (cx < 0 || cy < 0 || cx + W > CW || cy + H > CH) { view.fillStyle = OUTSKIRT; view.fillRect(0, 0, W, H); }
    const sx = Math.max(0, cx), sy = Math.max(0, cy), sw = Math.min(CW, cx + W) - sx, sh = Math.min(CH, cy + H) - sy;
    if (sw > 0 && sh > 0) view.drawImage(composite, sx, sy, sw, sh, sx - cx, sy - cy, sw, sh);
    if (intro) {
      // Buildings land one after another, back to front; each is laid into the picture once it has landed.
      const t = now - intro.start;
      while (intro.next < statics.length && t >= intro.next * intro.each + intro.drop) { const o = statics[intro.next++]; ink.drawImage(o.sprite.canvas, o.left, o.top); }
      for (let n = intro.next; n < statics.length && n * intro.each <= t; n += 1) {
        const o = statics[n], k = 1 - (t - n * intro.each) / intro.drop;
        view.drawImage(o.sprite.canvas, o.left - cx, Math.round(o.top - 14 * k * k) - cy);
      }
      if (intro.next >= statics.length) { intro = null; placeLinks(); }
    }
    if (!ready || intro) { finish(started); return; }
    if (hot) highlight(cx, cy);
    const list = [];
    for (const car of cars) list.push([car.y, P.sprite(car.type, car.dir, true), car.x, car.y, 0]);
    for (const crane of cranes) list.push([crane.y + .2, P.sprite("jib" + (((crane.step % 16) + 16) % 16)), crane.x, crane.y, crane.tall - 12, crane.mast.foot]);
    for (const digger of diggers) list.push([digger.y, P.sprite("digger" + digger.pose), digger.x, digger.y, 0]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [, sprite, x, y, z, foot] of list) {
      moving(sprite, x, y, z, foot || [x + sprite.foot[0], y + sprite.foot[1], x + sprite.foot[2], y + sprite.foot[3]]);
    }
    const step = Math.floor(clock * 4) % 2;
    for (const walker of workers) {
      const x = Math.round(OX + walker.x + walker.y * lean) - cx, y = Math.round(OY + walker.y * squash) - cy;
      if (x < -2 || y < -8 || x > W + 2 || y > H + 2) continue;
      view.fillStyle = "#2f3440"; view.fillRect(x - 1 + step, y - 2, 1, 2); view.fillRect(x, y - 2, 1, 2 - step);
      view.fillStyle = "#ee8a33"; view.fillRect(x - 1, y - 4, 2, 2);
      view.fillStyle = "#e8c39a"; view.fillRect(x - 1, y - 5, 2, 1);
      view.fillStyle = "#f3c241"; view.fillRect(x - 1, y - 6, 2, 1);
      redraw({foot: [walker.x - .5, walker.y - .5, walker.x + .5, walker.y + .5], y: walker.y, parent: null}, x + cx - 1, y + cy - 6, x + cx + 1, y + cy, cx, cy);
    }
    view.fillStyle = "#e9e6de";
    for (const source of smoke) for (const puff of source.puffs) {
      const size = Math.round(2 + puff.age * 1.6), x = Math.round(OX + puff.x + puff.y * lean) - cx, y = Math.round(OY + puff.y * squash - puff.z) - cy;
      view.globalAlpha = Math.max(0, .75 - puff.age / 4.3);
      view.fillRect(x - (size >> 1), y - (size >> 1), size, size);
    }
    view.globalAlpha = 1;
    // Beacons on the cranes and corner lamps on the signs.
    const blink = Math.floor(clock * 1.6) % 2;
    for (const crane of cranes) if (blink) { view.fillStyle = "#ff5a4a"; view.fillRect(Math.round(OX + crane.x + crane.y * lean) - cx, Math.round(OY + crane.y * squash - crane.tall - 14) - cy, 1, 1); }
    for (const o of works) if (o && o.child) {
      const s = o.child, bx = s.left + s.sprite.lamps[0] - cx, top = s.top + s.sprite.lamps[1] - cy;
      view.fillStyle = (blink + o.work) % 2 ? "#fff3a8" : s.sprite.gilt ? "#f3c241" : TONES[o.field];
      view.fillRect(bx, top, 2, 2); view.fillRect(bx + 46, top, 2, 2);
      // A prize glints: each spark opens into a small cross and closes again, one after another.
      s.sprite.sparks.forEach(([dx, dy], n) => {
        const t = (clock * 1.5 + n * .83 + o.work * .37) % 2.6, x = s.left + dx - cx, y = s.top + dy - cy;
        if (t > 1) return;
        view.fillStyle = "#fffbe6"; view.fillRect(x, y, 1, 1);
        if (t > .25 && t < .75) { view.fillStyle = "#ffe27a"; view.fillRect(x - 1, y, 3, 1); view.fillRect(x, y - 1, 1, 3); view.fillStyle = "#fffbe6"; view.fillRect(x, y, 1, 1); }
      });
    }
    finish(started);
  }
  function finish(started) { stats.ms += (performance.now() - started - stats.ms) * .1; }

  function tick(now) {
    frame = 0;
    if (document.hidden || !composite) return;
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
    last = now;
    const alive = ready && !intro && !still.matches;
    if (alive) advance(dt);
    if (dirty || intro || (alive && now - lastDraw >= STEP)) { dirty = false; lastDraw = now; render(now); }
    if (alive || intro || !ready) frame = requestAnimationFrame(tick);
  }
  function wake() { if (!frame && !document.hidden) { last = 0; frame = requestAnimationFrame(tick); } }
  const touch = () => { dirty = true; wake(); };

  /* --- the view ------------------------------------------------------------------------------------- */
  const mastHeight = () => document.querySelector(".mast")?.offsetHeight || 0;
  const pickMode = () => stage.clientWidth >= (stage.clientHeight - mastHeight()) * .95 ? "wide" : "tall";
  /* The drawn part of a still thing, as [left, top, right, bottom] in picture pixels. */
  function tight(o) {
    const s = o.sprite;
    if (!s.box) {
      let data = s.alpha;
      if (!data) { const c = P.surface(s.width, s.height).getContext("2d", {willReadFrequently: true}); c.drawImage(s.canvas, 0, 0); data = c.getImageData(0, 0, s.width, s.height).data; }
      const box = [s.width, s.height, 0, 0];
      for (let y = 0; y < s.height; y += 1) for (let x = 0; x < s.width; x += 1) if (data[(y * s.width + x) * 4 + 3] > 60) {
        if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x >= box[2]) box[2] = x + 1; if (y >= box[3]) box[3] = y + 1;
      }
      s.box = box[2] > box[0] ? box : [0, 0, s.width, s.height];
    }
    return [o.left + s.box[0], o.top + s.box[1], o.left + s.box[2], o.top + s.box[3]];
  }
  /* Keep the view inside the picture; the strip under the menu bar may run past its top. */
  function inside(x, y, w, h, top) {
    return [CW >= w ? clamp(x, 0, CW - w) : (CW - w) / 2, CH + top >= h ? clamp(y, -top, CH - h) : (CH - h - top) / 2];
  }
  /* Where the view sits at a scale so that every gate, work and sign shows whole, clear of the menu bar
     and of the key; null when they cannot all be seen at that scale. */
  function framing(p, key) {
    const u = p / dpr, w = Math.ceil(cssW / u), h = Math.ceil(cssH / u), top = mastH / u, pad = 2 / u;
    const [l, t, r, b] = bounds, tall = b - t, room = h - top - 2 * pad;
    if (r - l + 2 * pad > cssW / u || tall > room) return null;
    const x = (l + r) / 2 - cssW / u / 2, above = key.top / u - pad - top - pad;
    const tries = tall <= above ? [[top + pad + (above - tall) / 2, false]]
      : [.5, 0, 1].flatMap(at => [[top + pad + (room - tall) * at, false], [top + pad + (room - tall) * at, true]]);
    for (const [y, east] of tries) {
      const [cx, cy] = inside(x, t - y, w, h, top);
      if (l - cx < pad * .5 || r - cx > cssW / u - pad * .5 || t - cy < top + pad * .5 || b - cy > cssH / u - pad * .5) continue;
      const kx = (east ? cssW - key.margin - key.width : key.margin) / u, ky = key.top / u, kw = key.width / u, kh = key.height / u;
      if (marks.some(m => m[0] - cx < kx + kw + 1 && kx - 1 < m[2] - cx && m[1] - cy < ky + kh + 1 && ky - 1 < m[3] - cy)) continue;
      return {pixel: p, x: cx, y: cy, east};
    }
    return null;
  }
  function fit() {
    cssW = stage.clientWidth; cssH = stage.clientHeight; dpr = window.devicePixelRatio || 1; mastH = mastHeight();
    // The furthest the view may zoom out: the picture still covers the whole screen.
    minPixel = 1;
    while (minPixel < 40 && (Math.ceil(cssW * dpr / minPixel) > CW || Math.ceil(cssH * dpr / minPixel) - mastH * dpr / minPixel > CH)) minPixel += 1;
    const east = legend.classList.contains("east"), width = legend.offsetWidth;
    const key = {width, height: legend.offsetHeight, top: legend.offsetTop, margin: east ? cssW - legend.offsetLeft - width : legend.offsetLeft};
    framed = null;
    for (let p = Math.max(minPixel, Math.ceil(dpr * 12)); p >= minPixel && !framed; p -= 1) framed = framing(p, key);
    fitPixel = framed ? framed.pixel : minPixel;
    maxPixel = fitPixel * 3;
    pixel = zoomed ? clamp(pixel, minPixel, maxPixel) : fitPixel;
    zoomed = pixel !== fitPixel;
    unit = pixel / dpr; W = Math.ceil(cssW / unit); H = Math.ceil(cssH / unit);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    canvas.style.width = W * unit + "px"; canvas.style.height = H * unit + "px";
    view.imageSmoothingEnabled = false;
    stage.style.setProperty("--u", String(unit));
  }
  function centre() {
    if (framed && pixel === framed.pixel) { camX = framed.x; camY = framed.y; legend.classList.toggle("east", framed.east); }
    else { camX = (bounds[0] + bounds[2]) / 2 - W / 2; camY = (bounds[1] + bounds[3]) / 2 - (mastH / unit + (H - mastH / unit) / 2); }
    hold();
  }
  function hold() { [camX, camY] = inside(camX, camY, W, H, mastH / unit); }
  function zoom(step, clientX, clientY) {
    const box = stage.getBoundingClientRect(), px = (clientX ?? box.left + cssW / 2) - box.left, py = (clientY ?? box.top + cssH / 2) - box.top;
    const gx = px / unit + camX, gy = py / unit + camY, old = pixel;
    pixel = clamp(pixel + step, minPixel, maxPixel);
    if (pixel === old) return;
    zoomed = true; fit();
    camX = gx - px / unit; camY = gy - py / unit;
    if (!zoomed) centre(); else hold();
    placeLinks(); touch();
  }
  /* The links ride over their buildings, signs and gates. They carry keyboard focus and the tooltips. */
  function placeLinks() {
    if (!ready) return;
    const cx = camX, cy = camY;
    const put = (link, left, top, width, height) => {
      const where = `translate(${((left - cx) * unit).toFixed(1)}px,${((top - cy) * unit).toFixed(1)}px)`;
      if (link.dataset.at !== where) { link.dataset.at = where; link.style.transform = where; }
      link.style.width = (width * unit).toFixed(1) + "px"; link.style.height = (height * unit).toFixed(1) + "px";
      const low = (top - cy) * unit < mastH + 150, east = (left - cx) * unit > cssW - 200, west = (left + width - cx) * unit < 200;
      link.classList.toggle("low", low); link.classList.toggle("east", east && !west); link.classList.toggle("west", west);
    };
    workLinks.forEach((link, index) => {
      const o = works[index];
      if (!o) return;
      const a = tight(o), s = tight(o.child), left = Math.min(a[0], s[0]), top = Math.min(a[1], s[1]);
      put(link, left, top, Math.max(a[2], s[2]) - left, Math.max(a[3], s[3]) - top);
    });
    gateLinks.forEach(link => {
      const o = gates[link.dataset.field];
      if (!o) return;
      const [x, y, w, h] = gatePanel(o);
      put(link, x, y, w, h);
    });
  }

  /* --- input ---------------------------------------------------------------------------------------- */
  function groupAt(clientX, clientY) {
    if (!ready || intro) return null;
    const box = stage.getBoundingClientRect(), px = Math.floor((clientX - box.left) / unit + camX), py = Math.floor((clientY - box.top) / unit + camY);
    const list = near(px, py, px + 1, py + 1, []);
    for (let n = list.length - 1; n >= 0; n -= 1) {
      const o = list[n], sprite = o.sprite;
      if (!sprite.alpha) { const reader = P.surface(sprite.width, sprite.height), c = reader.getContext("2d", {willReadFrequently: true}); c.drawImage(sprite.canvas, 0, 0); sprite.alpha = c.getImageData(0, 0, sprite.width, sprite.height).data; }
      if (sprite.alpha[((py - o.top) * sprite.width + px - o.left) * 4 + 3] < 60) continue;
      if (o.work >= 0 || o.gate) return o.parent || o;
      return null;
    }
    return null;
  }
  const linkOf = o => o.gate ? gateLinks.find(link => link.dataset.field === o.gate) : workLinks[o.work];
  function setHot(o) {
    if (hot === o) return;
    if (hot) linkOf(hot).classList.remove("hot");
    hot = o;
    if (hot) linkOf(hot).classList.add("hot");
    canvas.classList.toggle("enter", Boolean(o));
    touch();
  }
  /* Leave for a district or a work. The transition, when the page has one, starts from the place pressed. */
  function go(o) {
    if (busy) return;
    busy = true;
    const link = linkOf(o), box = stage.getBoundingClientRect(), parts = o.child ? [o, o.child] : [o];
    const left = Math.min(...parts.map(p => p.left)), right = Math.max(...parts.map(p => p.right)), top = Math.min(...parts.map(p => p.top)), bottom = Math.max(...parts.map(p => p.bottom));
    const x = box.left + ((left + right) / 2 - camX) * unit, y = box.top + ((top + bottom) / 2 - camY) * unit;
    stage.classList.add("leaving");
    if (window.CityWarp && typeof window.CityWarp.go === "function") window.CityWarp.go(link.href, {x, y, color: TONES[o.field]});
    else location.assign(link.href);
  }
  const pointers = new Map();
  let drag = null, pinch = null;
  stage.addEventListener("pointerdown", event => {
    if (busy || event.pointerType === "mouse" && event.button !== 0) return;
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size === 1) drag = {id: event.pointerId, x: event.clientX, y: event.clientY, camX, camY, moved: false};
    else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      drag = null; pinch = {span: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]};
    }
  });
  window.addEventListener("pointermove", event => {
    if (busy) return;
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()], span = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      camX -= (mid[0] - pinch.mid[0]) / unit; camY -= (mid[1] - pinch.mid[1]) / unit; pinch.mid = mid; hold(); placeLinks(); touch();
      if (span > pinch.span * (pixel + 1) / pixel) { zoom(1, mid[0], mid[1]); pinch.span = span; }
      else if (span < pinch.span * (pixel - 1) / pixel) { zoom(-1, mid[0], mid[1]); pinch.span = span; }
      return;
    }
    if (drag && drag.id === event.pointerId) {
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6) { drag.moved = true; stage.classList.add("panning"); setHot(null); }
      if (drag.moved) { camX = drag.camX - (event.clientX - drag.x) / unit; camY = drag.camY - (event.clientY - drag.y) / unit; hold(); placeLinks(); touch(); }
      return;
    }
    if (event.pointerType === "mouse" && stage.contains(event.target) && !event.target.closest(".city-legend")) setHot(groupAt(event.clientX, event.clientY));
  });
  const release = event => {
    const was = drag;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!was || was.id !== event.pointerId) return;
    drag = null; stage.classList.remove("panning");
    if (!was.moved && event.type === "pointerup" && !busy) { const o = groupAt(event.clientX, event.clientY); if (o) go(o); }
  };
  window.addEventListener("pointerup", release); window.addEventListener("pointercancel", release);
  stage.addEventListener("pointerleave", event => { if (event.pointerType === "mouse") setHot(null); });
  stage.addEventListener("wheel", event => {
    if (!ready) return;
    event.preventDefault();
    if (Math.abs(event.deltaY) > 2) zoom(event.deltaY < 0 ? 1 : -1, event.clientX, event.clientY);
  }, {passive: false});
  // Keyboard focus shows the same highlight and brings the place into view.
  [...workLinks, ...gateLinks].forEach(link => {
    link.addEventListener("focus", () => {
      const o = link.classList.contains("gate") ? gates[link.dataset.field] : works[workLinks.indexOf(link)];
      if (!o) return;
      const r = link.getBoundingClientRect(), box = stage.getBoundingClientRect();
      if (r.left < box.left || r.right > box.right || r.top < box.top + mastH || r.bottom > box.bottom) {
        camX = (o.left + o.right) / 2 - W / 2; camY = (o.top + o.bottom) / 2 - (mastH / unit + (H - mastH / unit) / 2); hold(); placeLinks();
      }
      setHot(o);
    });
    link.addEventListener("blur", () => setHot(null));
    link.addEventListener("click", () => { busy = true; });
  });
  window.addEventListener("pageshow", () => { busy = false; stage.classList.remove("leaving"); touch(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) touch(); });
  still.addEventListener("change", touch);
  new ResizeObserver(() => {
    if (!mode) return;
    const next = pickMode();
    if (next !== mode) { build(next); return; }
    fit(); if (!zoomed) centre(); else hold();
    placeLinks(); touch();
  }).observe(stage);

  P.debug = {
    groupAt, works: () => works, gates: () => gates,
    centreOf(o) {
      const box = stage.getBoundingClientRect();
      return [box.left + ((o.left + o.right) / 2 - camX) * unit, box.top + ((o.top + o.bottom) / 2 - camY) * unit];
    },
    rectOf(o) {
      const box = stage.getBoundingClientRect();
      return [box.left + (o.left - camX) * unit, box.top + (o.top - camY) * unit, (o.right - o.left) * unit, (o.bottom - o.top) * unit];
    },
    state: () => ({ready, intro: Boolean(intro), mode, pixel, fitPixel, minPixel, maxPixel, unit, W, H, camX, camY, CW, CH, bounds, east: legend.classList.contains("east"), edge: stats.edge})
  };

  async function start() {
    atlas = new Image();
    atlas.src = stage.dataset.atlas;
    await atlas.decode();
    const reader = document.createElement("canvas");
    reader.width = atlas.naturalWidth; reader.height = atlas.naturalHeight;
    const readPen = reader.getContext("2d", {willReadFrequently: true});
    readPen.drawImage(atlas, 0, 0);
    atlasData = readPen.getImageData(0, 0, reader.width, reader.height);
    labels = workLinks.map((link, index) => strip(112, index * ROW, 144, 24, "#fff6dc"));
    notices = [0, 1, 2].map(n => strip(0, NOTICE_TOP + n * NOTICE_ROW, 60, 24, "#273042"));
    await build(pickMode());
  }
  // If the town cannot be built, the plain directory of links stays.
  start().catch(error => { document.documentElement.classList.remove("scripted"); console.error(error); });
})();
