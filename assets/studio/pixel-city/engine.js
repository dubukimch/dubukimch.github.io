/* Sprite stacking, done once. A model is a block of coloured voxels; its horizontal slices are stacked
   under one fixed oblique view into a single finished sprite. After that a frame only places sprites. */
(() => {
  "use strict";
  const surface = (width, height) => {
    if (typeof OffscreenCanvas === "function") return new OffscreenCanvas(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    return canvas;
  };
  // Baked pictures live in memory: they are written once, read for hit tests and copied from.
  const pen = canvas => {
    const context = canvas.getContext("2d", {willReadFrequently: true});
    context.imageSmoothingEnabled = false;
    return context;
  };
  const hash = (a, b, c) => {
    let h = Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2246822519) ^ Math.imul(c + 3266489917, 3266489917);
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };

  /* Colours are shared indices; a colour may be see-through. */
  const palette = [null], known = new Map();
  function ink(hex, alpha = 255) {
    const key = hex + alpha;
    if (known.has(key)) return known.get(key);
    palette.push({r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16), alpha});
    known.set(key, palette.length - 1);
    return palette.length - 1;
  }

  class Vox {
    constructor(w, d, h) {
      this.w = w; this.d = d; this.h = h;
      this.cells = new Uint16Array(w * d * h);
    }
    at(x, y, z) {
      return x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.d || z >= this.h ? 0 : this.cells[(z * this.d + y) * this.w + x];
    }
    put(x, y, z, colour) {
      if (x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.d && z < this.h) this.cells[(z * this.d + y) * this.w + x] = colour;
    }
    /* A solid block from a corner and a size. */
    box(x, y, z, w, d, h, colour) {
      for (let k = z; k < z + h; k += 1) for (let j = y; j < y + d; j += 1) for (let i = x; i < x + w; i += 1) this.put(i, j, k, colour);
      return this;
    }
    /* The same block, with the colour of every cell asked from a function. A zero keeps the cell. */
    paint(x, y, z, w, d, h, choose) {
      for (let k = z; k < z + h; k += 1) for (let j = y; j < y + d; j += 1) for (let i = x; i < x + w; i += 1) {
        const colour = choose(i - x, j - y, k - z);
        if (colour) this.put(i, j, k, colour);
      }
      return this;
    }
    /* The outer rings of a block. choose(along, up, side, length) colours a wall; sides run 0 south, 1 east, 2 north, 3 west. */
    walls(x, y, z, w, d, h, choose, rings = 2) {
      for (let k = 0; k < h; k += 1) for (let j = 0; j < d; j += 1) for (let i = 0; i < w; i += 1) {
        const edge = Math.min(i, j, w - 1 - i, d - 1 - j);
        // Inside the rings, jump straight across to the far wall.
        if (edge >= rings) { i = w - 1 - rings; continue; }
        let side, along, length;
        if (d - 1 - j === edge) { side = 0; along = i; length = w; }
        else if (i === edge) { side = 3; along = j; length = d; }
        else if (w - 1 - i === edge) { side = 1; along = j; length = d; }
        else { side = 2; along = i; length = w; }
        const colour = choose(along, k, side, length);
        if (colour) this.put(x + i, y + j, z + k, colour);
      }
      return this;
    }
    disc(cx, cy, radius, z, h, colour) {
      const reach = Math.ceil(radius);
      for (let j = -reach; j <= reach; j += 1) for (let i = -reach; i <= reach; i += 1) {
        if (i * i + j * j > radius * radius + .3) continue;
        for (let k = z; k < z + h; k += 1) {
          const value = typeof colour === "function" ? colour(i, j, k - z) : colour;
          if (value) this.put(Math.round(cx + i), Math.round(cy + j), k, value);
        }
      }
      return this;
    }
    ball(cx, cy, cz, radius, colour, squash = 1) {
      const reach = Math.ceil(radius), tall = Math.ceil(radius * squash);
      for (let k = -tall; k <= tall; k += 1) for (let j = -reach; j <= reach; j += 1) for (let i = -reach; i <= reach; i += 1) {
        if (i * i + j * j + (k / squash) * (k / squash) > radius * radius + .4) continue;
        const value = typeof colour === "function" ? colour(i, j, k) : colour;
        if (value) this.put(Math.round(cx + i), Math.round(cy + j), Math.round(cz + k), value);
      }
      return this;
    }
    /* A copy turned by quarter turns: 1 faces the front west, 2 north, 3 east. */
    turned(quarter) {
      if (!quarter) return this;
      const odd = quarter & 1, out = new Vox(odd ? this.d : this.w, odd ? this.w : this.d, this.h), {w, d, h} = this;
      for (let z = 0; z < h; z += 1) for (let y = 0; y < d; y += 1) for (let x = 0; x < w; x += 1) {
        const colour = this.cells[(z * d + y) * w + x];
        if (!colour) continue;
        if (quarter === 1) out.put(d - 1 - y, x, z, colour);
        else if (quarter === 2) out.put(w - 1 - x, d - 1 - y, z, colour);
        else out.put(y, w - 1 - x, z, colour);
      }
      return out;
    }
  }

  /* The one view: depth is squashed and drawn slanting, so a south wall, a west wall and the roof show.
     On tall screens the slant is zero and the city is seen from the front. */
  const view = {lean: .26, squash: .62};
  const LIGHT = [-.8, .3], SHADE = [.55, -.2];

  /* Stack a model's slices from the ground up, far edge first. Returns the sprite, where its ground
     centre sits in it, and its ground shadow as a second sprite (or under the sprite itself for movers). */
  function stack(vox, grounded = false) {
    const {w, d, cells} = vox, {lean, squash} = view;
    let h = vox.h;
    while (h > 1 && !cells.subarray((h - 1) * w * d, h * w * d).some(Boolean)) h -= 1;
    const left = 3, reach = Math.ceil(h * SHADE[0]) + 2;
    const width = left + w + Math.ceil(d * lean) + reach, height = h + Math.ceil(d * squash) + 3;
    const picture = new ImageData(width, height), shadow = new ImageData(width, height);
    const data = picture.data, dark = grounded ? picture.data : shadow.data;
    const lowest = h > 12 ? .74 : .88;
    const foot = [w, d, 0, 0];
    // The shadow first: every cell falls along the light onto the ground.
    for (let z = 0; z < h; z += 1) for (let y = 0; y < d; y += 1) for (let x = 0; x < w; x += 1) {
      if (!cells[(z * d + y) * w + x]) continue;
      if (z < 3) { if (x < foot[0]) foot[0] = x; if (y < foot[1]) foot[1] = y; if (x >= foot[2]) foot[2] = x + 1; if (y >= foot[3]) foot[3] = y + 1; }
      const gy = y + z * SHADE[1], at = ((h + Math.floor(gy * squash)) * width + left + Math.round(x + z * SHADE[0] + gy * lean)) * 4;
      if (at < 0 || at >= dark.length) continue;
      dark[at] = 24; dark[at + 1] = 30; dark[at + 2] = 46; dark[at + 3] = grounded ? 70 : 255;
    }
    for (let z = 0; z < h; z += 1) {
      const level = lowest + (1 - lowest) * (h > 1 ? Math.pow(z / (h - 1), .85) : 1);
      for (let y = 0; y < d; y += 1) {
        const row = (h + Math.floor(y * squash) - z) * width + left + Math.floor(y * lean);
        for (let x = 0; x < w; x += 1) {
          const colour = cells[(z * d + y) * w + x];
          if (!colour) continue;
          const tone = palette[colour];
          const nx = (vox.at(x + 1, y, z) ? 0 : 1) - (vox.at(x - 1, y, z) ? 0 : 1);
          const ny = (vox.at(x, y + 1, z) ? 0 : 1) - (vox.at(x, y - 1, z) ? 0 : 1);
          const roof = !vox.at(x, y, z + 1);
          let light = level;
          if (nx || ny) light *= 1 + .15 * (nx * LIGHT[0] + ny * LIGHT[1]);
          if (roof) light *= 1.09;
          const at = (row + x) * 4, r = Math.min(255, tone.r * light), g = Math.min(255, tone.g * light), b = Math.min(255, tone.b * light);
          if (tone.alpha === 255 || data[at + 3] === 0) {
            data[at] = r; data[at + 1] = g; data[at + 2] = b; data[at + 3] = Math.max(data[at + 3], tone.alpha);
          } else {
            const mix = tone.alpha / 255;
            data[at] += (r - data[at]) * mix; data[at + 1] += (g - data[at + 1]) * mix; data[at + 2] += (b - data[at + 2]) * mix;
            data[at + 3] = Math.max(data[at + 3], tone.alpha);
          }
        }
      }
    }
    if (foot[2] <= foot[0]) foot.splice(0, 4, 0, 0, w, d);
    const canvas = surface(width, height);
    pen(canvas).putImageData(picture, 0, 0);
    let shade = null;
    if (!grounded) { shade = surface(width, height); pen(shade).putImageData(shadow, 0, 0); }
    // ax, ay: where the model's ground centre falls inside the sprite.
    // The pixels are kept for hit tests, so nothing has to be read back from the canvas.
    return {canvas, shade, alpha: data, width, height, w, d, h, ax: left + w / 2 + d / 2 * lean, ay: h + d / 2 * squash, foot: [foot[0] - w / 2, foot[1] - d / 2, foot[2] - w / 2, foot[3] - d / 2]};
  }

  window.PixelCity = {surface, pen, hash, ink, Vox, stack, view};
})();
