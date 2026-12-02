// Post effects run after the lit layers are composed. Everything here is in
// artboard units (W×H) except the final composites, which use device pixels.
//
//   backdrop → shadow field → behind glow → lettering → bloom → painted
//   bloom spots → colour grade
//
// Bloom is a soft-knee bright pass blurred over three mip levels, so tight
// cores and wide haze come from the same light. Painted spots raise the
// bright-pass locally (they bloom what is really there, in its own colour)
// and add a modelled lens response: a hot core, a long-tailed halo and,
// optionally, a four-point glint.
const defaultFx = {
  fxOn: true,
  glowAmount: 55,
  glowSize: 45,
  glowTint: 35,
  glowColor: "#ff5ad9",
  bloomAmount: 40,
  bloomThreshold: 68,
  bloomRadius: 45,
  bloomSource: "art",
  exposure: 0,
  contrast: 8,
  saturation: 12,
  vignette: 15,
  brushSize: 70,
  brushStrength: 65,
  brushColor: "",
  brushSparkle: true,
  spots: [],
  glints: 45,
  raysAmount: 0,
  raysLength: 55,
  raysX: 600,
  raysY: 450,
  raysColor: "#ffd9a0",
  flareSize: 160,
  flareStrength: 70,
  flareColor: "#ffe2b0",
  flares: [],
  reflect: 0,
  reflectFade: 55,
  reflectBlur: 15,
};
const fxRanges = {
  glowAmount: [0, 100],
  glowSize: [5, 100],
  glowTint: [0, 100],
  bloomAmount: [0, 100],
  bloomThreshold: [0, 100],
  bloomRadius: [5, 100],
  exposure: [-50, 50],
  contrast: [-50, 50],
  saturation: [-100, 100],
  vignette: [0, 100],
  brushSize: [10, 300],
  brushStrength: [5, 100],
  glints: [0, 100],
  raysAmount: [0, 100],
  raysLength: [10, 100],
  raysX: [0, W],
  raysY: [0, H],
  flareSize: [20, 400],
  flareStrength: [5, 100],
  reflect: [0, 100],
  reflectFade: [10, 100],
  reflectBlur: [0, 100],
};
function validFx(fx) {
  fx = { ...defaultFx, ...fx };
  for (const [k, [lo, hi]] of Object.entries(fxRanges))
    if (!Number.isFinite(fx[k]) || fx[k] < lo || fx[k] > hi)
      throw Error("Invalid effect setting");
  if (!["art", "all"].includes(fx.bloomSource)) throw Error("Invalid bloom source");
  if (typeof fx.fxOn !== "boolean" || typeof fx.brushSparkle !== "boolean")
    throw Error("Invalid effect toggle");
  for (const k of ["glowColor", "brushColor"])
    if (!/^(#[0-9a-f]{6})?$/i.test(fx[k])) throw Error("Invalid effect color");
  for (const k of ["raysColor", "flareColor"])
    if (!/^#[0-9a-f]{6}$/i.test(fx[k])) throw Error("Invalid effect color");
  if (!Array.isArray(fx.flares) || fx.flares.length > 24) throw Error("Invalid flares");
  fx.flares = fx.flares.map((f) => {
    const o = { x: f?.x, y: f?.y, r: f?.r, s: f?.s, color: f?.color };
    if (
      ![o.x, o.y, o.r, o.s].every(Number.isFinite) ||
      Math.abs(o.x) > 3 * W || Math.abs(o.y) > 3 * H ||
      o.r < 20 || o.r > 400 || o.s < 0 || o.s > 1 ||
      !/^#[0-9a-f]{6}$/i.test(o.color)
    )
      throw Error("Invalid flare");
    return o;
  });
  if (!/^#/.test(fx.glowColor)) throw Error("Invalid glow color");
  if (!Array.isArray(fx.spots) || fx.spots.length > 600)
    throw Error("Invalid bloom spots");
  fx.spots = fx.spots.map((s) => {
    const o = {
      layer: typeof s?.layer === "string" ? s.layer : null,
      x: s?.x,
      y: s?.y,
      r: s?.r,
      s: s?.s,
      color: s?.color || "",
      star: !!s?.star,
    };
    if (
      ![o.x, o.y, o.r, o.s].every(Number.isFinite) ||
      Math.abs(o.x) > 3 * W ||
      Math.abs(o.y) > 3 * H ||
      o.r < 1 ||
      o.r > 400 ||
      o.s < 0 ||
      o.s > 1 ||
      !/^(#[0-9a-f]{6})?$/i.test(o.color)
    )
      throw Error("Invalid bloom spot");
    return o;
  });
  return fx;
}
// Spots follow the layer they were painted on: stored on its face, in
// artboard pixels before the layer is turned, so they ride along when the
// layer or the camera moves.
function spotToLocal(px, py, l) {
  if (!l) return { layer: null, x: px, y: py };
  const k = projectLayer(l).scale,
    [x, y] = toFace(l, px, py);
  return { layer: l.id, x: x * k, y: y * k };
}
function spotWorld(s, doc) {
  const l = s.layer && doc.layers.find((x) => x.id === s.layer);
  if (s.layer && (!l || !hasArt(l))) return null;
  if (!l) return [s.x, s.y];
  const mesh = projectLayer(l, doc);
  return mesh.face(s.x / mesh.scale, s.y / mesh.scale);
}
const fxCanvases = new Map();
function fxCanvas(name, w, h) {
  let cv = fxCanvases.get(name);
  if (!cv || cv.width !== Math.ceil(w) || cv.height !== Math.ceil(h)) {
    cv = canvasOf(w, h);
    fxCanvases.set(name, cv);
  }
  const ctx = cv.getContext("2d", { willReadFrequently: !/^(glow$|grade|gpu)/.test(name) });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.filter = "none";
  ctx.clearRect(0, 0, cv.width, cv.height);
  return [cv, ctx];
}
// Three box passes approximate a Gaussian of the given sigma (artboard px).
// Works on premultiplied floats so transparent edges never darken.
let blurA, blurB;
function boxPass(src, dst, w, h, r, horizontal) {
  const inv = 1 / (2 * r + 1),
    n = horizontal ? w : h,
    lines = horizontal ? h : w,
    step = horizontal ? 4 : 4 * w,
    last = (n - 1) * step;
  for (let line = 0; line < lines; line++) {
    const base = horizontal ? line * w * 4 : line * 4;
    let a0 = 0,
      a1 = 0,
      a2 = 0,
      a3 = 0;
    for (let k = -r; k <= r; k++) {
      const j = base + (k < 0 ? 0 : k > n - 1 ? last : k * step);
      a0 += src[j];
      a1 += src[j + 1];
      a2 += src[j + 2];
      a3 += src[j + 3];
    }
    for (let i = 0, o = base; i < n; i++, o += step) {
      dst[o] = a0 * inv;
      dst[o + 1] = a1 * inv;
      dst[o + 2] = a2 * inv;
      dst[o + 3] = a3 * inv;
      const add = base + (i + r + 1 > n - 1 ? last : (i + r + 1) * step),
        sub = base + (i - r < 0 ? 0 : (i - r) * step);
      a0 += src[add] - src[sub];
      a1 += src[add + 1] - src[sub + 1];
      a2 += src[add + 2] - src[sub + 2];
      a3 += src[add + 3] - src[sub + 3];
    }
  }
}
// Accelerated canvases are shrunk on the GPU first, so reading pixels back
// only transfers the small copy.
function shrink(name, src, div) {
  const [cv, ctx] = fxCanvas(name, W / div, H / div);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, cv.width, cv.height);
  return cv;
}
function blurred(name, src, div, sigma) {
  const [cv, ctx] = fxCanvas(name, W / div, H / div);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, cv.width, cv.height);
  const s = sigma / div,
    r = Math.round(Math.sqrt(s * s + 0.25) - 0.5);
  if (r < 1) return cv;
  const w = cv.width,
    h = cv.height,
    img = ctx.getImageData(0, 0, w, h),
    d = img.data,
    n = w * h * 4;
  if (!blurA || blurA.length < n) {
    blurA = new Float32Array(n);
    blurB = new Float32Array(n);
  }
  const a = blurA.subarray(0, n),
    b = blurB.subarray(0, n);
  for (let i = 0; i < n; i += 4) {
    const al = d[i + 3] / 255;
    a[i] = d[i] * al;
    a[i + 1] = d[i + 1] * al;
    a[i + 2] = d[i + 2] * al;
    a[i + 3] = d[i + 3];
  }
  for (let pass = 0; pass < 3; pass++) {
    boxPass(a, b, w, h, r, true);
    boxPass(b, a, w, h, r, false);
  }
  for (let i = 0; i < n; i += 4) {
    const al = a[i + 3],
      k = al > 0.01 ? 255 / al : 0;
    d[i] = a[i] * k;
    d[i + 1] = a[i + 1] * k;
    d[i + 2] = a[i + 2] * k;
    d[i + 3] = al;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}
function hexRgb(h) {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
}
// Light behind the lettering: the letters' own colours, scattered wide and
// pulled toward the glow colour, kept out of the faces themselves.
let glowCache = { key: "" },
  artCache = { key: "" };
// Quarter-resolution copy of the lettering and its coverage, reused by the
// glow and by lettering-only bloom while the layers are unchanged.
function artSmall(art, key) {
  if (artCache.key === key) return artCache;
  const cv = (artCache.cv ||= canvasOf(W / 4, H / 4)),
    ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(shrink("gpuArt", art, 4), 0, 0);
  const d = ctx.getImageData(0, 0, cv.width, cv.height).data,
    alpha = new Float32Array(cv.width * cv.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = d[i * 4 + 3] / 255;
  Object.assign(artCache, { key, cv, alpha });
  return artCache;
}
function behindGlow(c, fx, art, base) {
  const amount = fx.glowAmount / 100;
  if (!amount) return;
  const size = fx.glowSize,
    key = JSON.stringify([base, size, fx.glowTint, fx.glowColor]);
  if (glowCache.key === key) return compositeGlow(c, glowCache.cv, amount);
  const [small, sc] = fxCanvas("glowSrc", W / 4, H / 4);
  sc.imageSmoothingQuality = "high";
  sc.drawImage(artSmall(art, base).cv, 0, 0);
  // Flatten the art toward a solid silhouette so dark faces still emit.
  sc.globalCompositeOperation = "source-atop";
  sc.globalAlpha = 0.45;
  sc.fillStyle = fx.glowColor;
  sc.fillRect(0, 0, small.width, small.height);
  sc.globalAlpha = 1;
  sc.globalCompositeOperation = "source-over";
  const near = blurred("glowNear", small, 4, size * 0.35),
    far = blurred("glowFar", small, 8, size * 1.3);
  const glow = (glowCache.cv ||= canvasOf(W / 2, H / 2)),
    gc = glow.getContext("2d");
  gc.globalCompositeOperation = "source-over";
  gc.clearRect(0, 0, glow.width, glow.height);
  gc.imageSmoothingQuality = "high";
  gc.globalCompositeOperation = "lighter";
  gc.globalAlpha = 0.9;
  gc.drawImage(near, 0, 0, glow.width, glow.height);
  gc.globalAlpha = 1;
  gc.drawImage(far, 0, 0, glow.width, glow.height);
  gc.drawImage(far, 0, 0, glow.width, glow.height);
  if (fx.glowTint) {
    gc.globalCompositeOperation = "source-atop";
    gc.globalAlpha = fx.glowTint / 100;
    gc.fillStyle = fx.glowColor;
    gc.fillRect(0, 0, glow.width, glow.height);
  }
  // A half-resolution cut leaves a faint rim of light on the letter edges.
  gc.globalCompositeOperation = "destination-out";
  gc.globalAlpha = 1;
  gc.drawImage(art, 0, 0, glow.width, glow.height);
  glowCache.key = key;
  compositeGlow(c, glow, amount);
}
// Added light only shows on a dark backdrop; on paper it burns to a white
// blob. The brighter the backdrop, the more the glow is laid over it as a
// wash of its own colour instead.
function compositeGlow(c, full, amount) {
  const cw = c.canvas.width,
    ch = c.canvas.height,
    [probe, pc] = fxCanvas("glowProbe", 4, 4);
  pc.imageSmoothingEnabled = true;
  pc.drawImage(c.canvas, 0, 0, 4, 4);
  const d = pc.getImageData(0, 0, 4, 4).data;
  let lum = 0;
  for (let i = 0; i < d.length; i += 4)
    lum += ((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) * d[i + 3]) / 65025 / 16;
  const wash = smooth(0.3, 0.75, lum);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  if (wash) {
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = Math.min(1, amount * 1.1) * wash;
    c.drawImage(full, 0, 0, cw, ch);
  }
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = Math.min(1, amount * 1.1) * (1 - wash);
  c.drawImage(full, 0, 0, cw, ch);
  if (amount > 0.9) {
    c.globalAlpha = (amount - 0.9) * 5 * (1 - wash);
    c.drawImage(full, 0, 0, cw, ch);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
}
// Soft-knee bright pass with the painted spot mask, at quarter resolution.
function brightPass(c, fx, spots, coverage) {
  const div = 4,
    [cv, ctx] = fxCanvas("bright", W / div, H / div);
  ctx.drawImage(shrink("gpuScene", c.canvas, div), 0, 0);
  const w = cv.width,
    h = cv.height,
    img = ctx.getImageData(0, 0, w, h),
    d = img.data,
    original = spots.length ? new Uint8ClampedArray(d) : null;
  const mask = new Float32Array(w * h);
  for (const { x, y, r, s } of spots) {
    const cx = x / div,
      cy = y / div,
      rr = r / div,
      reach = Math.ceil(rr * 1.6);
    for (let yy = Math.max(0, Math.floor(cy - reach)); yy < Math.min(h, cy + reach); yy++)
      for (let xx = Math.max(0, Math.floor(cx - reach)); xx < Math.min(w, cx + reach); xx++) {
        const q = ((xx - cx) ** 2 + (yy - cy) ** 2) / (rr * rr);
        mask[yy * w + xx] += s * Math.exp(-q * 2.2);
      }
  }
  const th = fx.bloomThreshold / 100,
    knee = Math.max(0.04, th * 0.5),
    global = (fx.bloomAmount / 100) * 1.6;
  for (let i = 0, p = 0; p < w * h; p++, i += 4) {
    const a = d[i + 3] / 255,
      lum = (Math.max(d[i], d[i + 1], d[i + 2]) / 255) * a;
    let soft = clamp(lum - th + knee, 0, 2 * knee);
    soft = (soft * soft) / (4 * knee);
    let weight = (global * Math.max(soft, lum - th)) / Math.max(lum, 1e-4);
    if (coverage) weight *= coverage[p];
    // Spots bloom anything lit, not only what clears the global threshold.
    const m = Math.min(2.5, mask[p]);
    if (m) weight += m * 2.2 * smooth(0.12, 0.75, lum);
    d[i] *= weight;
    d[i + 1] *= weight;
    d[i + 2] *= weight;
  }
  ctx.putImageData(img, 0, 0);
  return { cv, w, h, div, original };
}
function sampleColor(bright, x, y) {
  // Average the source around the spot, then lift it to a light colour.
  const { w, h, div } = bright,
    d = bright.original,
    cx = Math.round(x / div),
    cy = Math.round(y / div);
  let r = 0,
    g = 0,
    b = 0,
    n = 0;
  for (let yy = cy - 2; yy <= cy + 2; yy++)
    for (let xx = cx - 2; xx <= cx + 2; xx++) {
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const i = (yy * w + xx) * 4;
      r += d[i];
      g += d[i + 1];
      b += d[i + 2];
      n++;
    }
  if (!n) return [255, 230, 190];
  const v = [r / n, g / n, b / n],
    max = Math.max(1, ...v);
  return v.map((k) => Math.round(mix(k, (k / max) * 255, 0.85)));
}
function lensSpot(c, x, y, r, s, rgb, star) {
  const [R, G, B] = rgb,
    hot = rgb.map((k) => Math.round(mix(k, 255, 0.7)));
  c.save();
  c.globalCompositeOperation = "lighter";
  // Long-tailed halo: a sum of Gaussians approximating a lens PSF.
  let g = c.createRadialGradient(x, y, 0, x, y, r * 1.5);
  const tail = [
    [0, 0.42],
    [0.08, 0.3],
    [0.22, 0.16],
    [0.45, 0.065],
    [0.7, 0.022],
    [1, 0],
  ];
  for (const [t, a] of tail)
    g.addColorStop(t, "rgba(" + R + "," + G + "," + B + "," + a * s + ")");
  c.fillStyle = g;
  c.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
  // Hot core.
  const core = r * 0.22;
  g = c.createRadialGradient(x, y, 0, x, y, core);
  g.addColorStop(0, "rgba(255,255,255," + 0.9 * s + ")");
  g.addColorStop(0.35, "rgba(" + hot + "," + 0.55 * s + ")");
  g.addColorStop(1, "rgba(" + hot + ",0)");
  c.fillStyle = g;
  c.fillRect(x - core, y - core, core * 2, core * 2);
  if (star) {
    const ray = (len, thick, angle, a) => {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(1, thick);
      const sg = c.createRadialGradient(0, 0, 0, 0, 0, len);
      sg.addColorStop(0, "rgba(255,255,255," + a + ")");
      sg.addColorStop(0.18, "rgba(" + hot + "," + a * 0.55 + ")");
      sg.addColorStop(0.55, "rgba(" + R + "," + G + "," + B + "," + a * 0.12 + ")");
      sg.addColorStop(1, "rgba(" + R + "," + G + "," + B + ",0)");
      c.fillStyle = sg;
      c.fillRect(-len, -len, len * 2, len * 2);
      c.restore();
    };
    ray(r * 1.25, 0.035, 0, 0.95 * s);
    ray(r * 1.25, 0.035, Math.PI / 2, 0.95 * s);
    ray(r * 0.55, 0.05, Math.PI / 4, 0.5 * s);
    ray(r * 0.55, 0.05, -Math.PI / 4, 0.5 * s);
  }
  c.restore();
}
// Identifies the lettering sheet without serialising imported texture maps.
function artKey(doc, cw, ch) {
  return JSON.stringify([cw, ch, doc.light, doc.camera, doc.env, doc.layers], (k, v) =>
    k === "sphere" ? v.length + v.slice(-64) : v,
  );
}
// Light from a source behind the lettering, streaked outward: a glow with
// the letters cut out of it, smeared along lines through the source.
function lightRays(c, fx, art) {
  const w = Math.ceil(W / 3),
    h = Math.ceil(H / 3),
    x = fx.raysX / 3,
    y = fx.raysY / 3,
    [mask, m] = fxCanvas("gpuRaysMask", w, h),
    [sum, a] = fxCanvas("gpuRaysSum", w, h);
  const g = m.createRadialGradient(x, y, 0, x, y, w * (0.22 + 0.4 * (fx.raysLength / 100)));
  g.addColorStop(0, fx.raysColor);
  g.addColorStop(0.3, fx.raysColor + "a0");
  g.addColorStop(1, fx.raysColor + "00");
  m.fillStyle = g;
  m.fillRect(0, 0, w, h);
  if (art) {
    m.globalCompositeOperation = "destination-out";
    m.drawImage(art, 0, 0, w, h);
  }
  a.globalCompositeOperation = "lighter";
  const n = 40,
    reach = 0.3 + 1.9 * (fx.raysLength / 100);
  for (let i = 0; i < n; i++) {
    const s = 1 + (reach * i) / n;
    a.globalAlpha = ((1 - i / n) * 3.4 * (fx.raysAmount / 100)) / n;
    a.setTransform(s, 0, 0, s, x - x * s, y - y * s);
    a.drawImage(mask, 0, 0);
  }
  c.save();
  c.globalCompositeOperation = "lighter";
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  c.drawImage(sum, 0, 0, c.canvas.width, c.canvas.height);
  c.restore();
}
// Small star glints on the hottest points of the lettering, the way a
// retoucher dots a poster: found on a coarse copy, the brightest first,
// spaced so they never cluster.
const isMatte = (l) => {
  const m = l.stack[0].front, p = bymat[m.id];
  return !p.finish && !p.coat && !p.emit && m.metal < 50 && m.rough >= 50;
};
function glints(c, fx, art, doc) {
  const step = 8,
    w = Math.ceil(W / step),
    h = Math.ceil(H / step),
    [scan, g] = fxCanvas("glintScan", w, h);
  g.drawImage(c.canvas, 0, 0, w, h);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(art, 0, 0, w, h);
  // Matte lettering has no hot spots to catch; a bright flat face is not one.
  g.globalCompositeOperation = "destination-out";
  for (const l of doc.layers) {
    if (!hasArt(l) || !isMatte(l)) continue;
    g.setTransform(1 / step, 0, 0, 1 / step, l.x / step, l.y / step);
    g.fill(projectLayer(l, doc).path);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const d = g.getImageData(0, 0, w, h).data,
    lum = (i) => (d[i + 3] > 200 ? Math.min(d[i], d[i + 1], d[i + 2]) * 0.5 + (d[i] + d[i + 1] + d[i + 2]) / 6 : 0),
    found = [];
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4,
        v = lum(i);
      if (v < 205) continue;
      if (v >= lum(i - 4) && v > lum(i + 4) && v >= lum(i - w * 4) && v > lum(i + w * 4))
        found.push({ x, y, v, i });
    }
  found.sort((a, b) => b.v - a.v || a.i - b.i);
  const picked = [],
    limit = Math.round(3 + (fx.glints / 100) * 13),
    apart = 11 - (fx.glints / 100) * 4;
  for (const f of found) {
    if (picked.length >= limit) break;
    if (picked.every((p) => Math.hypot(p.x - f.x, p.y - f.y) > apart)) picked.push(f);
  }
  picked.forEach((f, k) => {
    const size = (20 + 0.5 * fx.glints) * (k % 3 ? 0.62 : 1);
    lensSpot(
      c, (f.x + 0.5) * step, (f.y + 0.5) * step, size, 0.34 + 0.3 * (fx.glints / 100),
      [0, 1, 2].map((j) => Math.round(mix(d[f.i + j], 255, 0.55))), true,
    );
  });
}
function drawFlareMarkers(c, doc) {
  c.save();
  c.lineWidth = 1.2;
  c.strokeStyle = "rgba(255,255,255,0.6)";
  for (const f of doc.fx?.flares || []) {
    c.beginPath();
    c.arc(f.x, f.y, 9, 0, TAU);
    c.moveTo(f.x - 14, f.y);
    c.lineTo(f.x + 14, f.y);
    c.moveTo(f.x, f.y - 14);
    c.lineTo(f.x, f.y + 14);
    c.stroke();
  }
  if (doc.fx?.raysAmount) {
    c.setLineDash([4, 4]);
    c.beginPath();
    c.arc(doc.fx.raysX, doc.fx.raysY, 16, 0, TAU);
    c.stroke();
  }
  c.restore();
}
function postFx(c, doc, art, transparent) {
  const fx = doc.fx;
  if (!fx?.fxOn) return;
  const cw = c.canvas.width,
    ch = c.canvas.height,
    sx = cw / W,
    sy = ch / H;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  const key = art && artKey(doc, cw, ch);
  if (art) behindGlow(c, fx, art, key);
  if (fx.raysAmount) lightRays(c, fx, art);
  const spots = fx.spots
    .map((s) => {
      const p = spotWorld(s, doc);
      return p && { ...s, x: p[0], y: p[1] };
    })
    .filter(Boolean);
  if (fx.bloomAmount || spots.length) {
    // Spot colours come from the composed image before it blooms.
    // Lettering-only bloom ignores bright backdrops such as paper.
    const coverage =
      fx.bloomSource === "art"
        ? art
          ? artSmall(art, key).alpha
          : new Float32Array(Math.ceil(W / 4) * Math.ceil(H / 4))
        : null;
    const bright = brightPass(c, fx, spots, coverage);
    const r = fx.bloomRadius;
    const levels = [
      [blurred("bloom1", bright.cv, 4, r * 0.12), 0.75],
      [blurred("bloom2", bright.cv, 8, r * 0.45), 0.7],
      [blurred("bloom3", bright.cv, 16, r * 1.4), 0.85],
    ];
    // Screened, not added: bloom brightens toward white without clipping
    // what is already bright, so highlights keep their colour.
    c.globalCompositeOperation = "screen";
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    for (const [cv, a] of levels) {
      c.globalAlpha = a;
      c.drawImage(cv, 0, 0, cw, ch);
    }
    c.globalAlpha = 1;
    if (spots.length) {
      c.setTransform(sx, 0, 0, sy, 0, 0);
      // Brush strokes overlap, so halo strength is normalised by local density.
      for (const s of spots) {
        let crowd = 0;
        for (const o of spots)
          crowd += Math.exp(-((o.x - s.x) ** 2 + (o.y - s.y) ** 2) / (s.r * s.r * 0.5));
        const rgb = s.color ? hexRgb(s.color) : sampleColor(bright, s.x, s.y);
        lensSpot(c, s.x, s.y, s.r, s.s / Math.sqrt(crowd), rgb, s.star);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
  }
  if (fx.glints && art) {
    c.setTransform(sx, 0, 0, sy, 0, 0);
    glints(c, fx, art, doc);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  if (fx.flares.length) {
    c.setTransform(sx, 0, 0, sy, 0, 0);
    for (const f of fx.flares) lensFlare(c, f.x, f.y, f.r, f.color, f.s);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  const vignette = !transparent && doc.scene !== "clear" ? fx.vignette : 0;
  if (fx.exposure || fx.contrast || fx.saturation || vignette)
    colorGrade(c, fx, vignette);
  if ((transparent || doc.scene === "clear") && art) glowAlpha(c, art);
  c.restore();
}
// Light added over a clear background ends up as a dim colour at high
// opacity, which reads as a dark smudge on anything but black. Re-express
// it as a bright colour at low opacity: identical over black, and a real
// glow over any other background. Lettering keeps its own opacity.
function glowAlpha(c, art) {
  const w = c.canvas.width,
    h = c.canvas.height,
    image = c.getImageData(0, 0, w, h),
    d = image.data,
    solid = art.getContext("2d").getImageData(0, 0, w, h).data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (!a || solid[i + 3] >= a) continue;
    // Straight colour times alpha is the light actually emitted.
    const peak = (Math.max(d[i], d[i + 1], d[i + 2]) * a) / 255,
      next = Math.max(solid[i + 3], peak, 1);
    if (next >= a) continue;
    const k = a / next;
    d[i] = Math.min(255, d[i] * k);
    d[i + 1] = Math.min(255, d[i + 1] * k);
    d[i + 2] = Math.min(255, d[i + 2] * k);
    d[i + 3] = next;
  }
  c.putImageData(image, 0, 0);
}
// Exposure, contrast, saturation and vignette in one GPU pass. Falls back to
// canvas filters where WebGL is unavailable.
let gradeGL;
function gradeProgram() {
  if (gradeGL !== undefined) return gradeGL;
  gradeGL = null;
  const cv = document.createElement("canvas"),
    gl = cv.getContext("webgl", { premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sh = (type, src) => {
    const o = gl.createShader(type);
    gl.shaderSource(o, src);
    gl.compileShader(o);
    return o;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0,1);}"));
  gl.attachShader(
    prog,
    sh(
      gl.FRAGMENT_SHADER,
      "precision highp float;uniform sampler2D t;uniform vec4 g;uniform vec2 res;varying vec2 uv;" +
        "void main(){vec4 c=texture2D(t,uv);vec3 v=c.rgb*(1.+g.x);v=(v-.5)*(1.+g.y)+.5;" +
        "float l=dot(v,vec3(.2126,.7152,.0722));v=mix(vec3(l),v,1.+g.z);" +
        "vec2 q=(uv-.5)*res;float r0=.3*min(res.x,res.y),r1=.55*length(res);" +
        "float k=clamp((length(q)-r0)/(r1-r0),0.,1.)*g.w*.85;v=mix(v,vec3(.016,.008,.04),k);" +
        "gl_FragColor=vec4(clamp(v,0.,1.),c.a);}",
    ),
  );
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
    [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  gradeGL = {
    cv,
    gl,
    g: gl.getUniformLocation(prog, "g"),
    res: gl.getUniformLocation(prog, "res"),
    max: gl.getParameter(gl.MAX_TEXTURE_SIZE),
  };
  return gradeGL;
}
function colorGrade(c, fx, vignette) {
  const cw = c.canvas.width,
    ch = c.canvas.height,
    p = gradeProgram();
  c.globalCompositeOperation = "copy";
  c.globalAlpha = 1;
  if (p && !p.gl.isContextLost() && cw <= p.max && ch <= p.max) {
    const { gl } = p;
    if (p.cv.width !== cw || p.cv.height !== ch) {
      p.cv.width = cw;
      p.cv.height = ch;
    }
    gl.viewport(0, 0, cw, ch);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas);
    gl.uniform4f(p.g, fx.exposure / 100, fx.contrast / 100, fx.saturation / 100, vignette / 100);
    gl.uniform2f(p.res, cw, ch);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    c.drawImage(p.cv, 0, 0);
  } else {
    const [copy, cc] = fxCanvas("grade", cw, ch);
    cc.drawImage(c.canvas, 0, 0);
    c.filter = [
      "brightness(" + (1 + fx.exposure / 100) + ")",
      "contrast(" + (1 + fx.contrast / 100) + ")",
      "saturate(" + (1 + fx.saturation / 100) + ")",
    ].join(" ");
    c.drawImage(copy, 0, 0);
    c.filter = "none";
    if (vignette) {
      c.globalCompositeOperation = "source-over";
      const v = c.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.hypot(cw, ch) * 0.55);
      v.addColorStop(0, "rgba(4,2,10,0)");
      v.addColorStop(1, "rgba(4,2,10," + (vignette / 100) * 0.85 + ")");
      c.fillStyle = v;
      c.fillRect(0, 0, cw, ch);
    }
  }
  c.globalCompositeOperation = "source-over";
}
// Editor-only markers for painted spots while the bloom brush is active.
function drawSpotMarkers(c, doc) {
  c.save();
  c.lineWidth = 1.2;
  for (const s of doc.fx?.spots || []) {
    const p = spotWorld(s, doc);
    if (!p) continue;
    c.strokeStyle = "rgba(255,255,255,0.55)";
    c.setLineDash([4, 4]);
    c.beginPath();
    c.arc(p[0], p[1], s.r * 0.5, 0, TAU);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "rgba(255,255,255,0.8)";
    c.beginPath();
    c.arc(p[0], p[1], 2, 0, TAU);
    c.fill();
  }
  c.restore();
}
