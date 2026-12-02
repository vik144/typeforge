const W = 1200,
  H = 900,
  TAU = Math.PI * 2,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  mix = (a, b, t) => a + (b - a) * t;
const canvasOf = (w, h) =>
  Object.assign(document.createElement("canvas"), {
    width: Math.ceil(w),
    height: Math.ceil(h),
  });
const fonts = {
  Racing: "Racing Sans One",
  Brush: "Yellowtail",
  Block: "Bungee",
  Condensed: "Barlow Condensed",
  RoundDisplay: "Lilita One",
  Decorative: "Cinzel Decorative Black",
  Script: "Pacifico",
  Swash: "Lobster",
  Bubble: "Fredoka One",
};
// A project may carry up to six fonts of its own under "fonts", by name.
const fontLimits = { count: 6, chars: 2800000, name: /^[A-Za-z][A-Za-z0-9 _-]{0,31}$/, data: /^data:[a-z0-9/.+-]*;base64,[A-Za-z0-9+/=]+$/ };
// Every problem with a project's "fonts", in words an author can act on.
function fontProblems(map) {
  if (map == null) return [];
  if (typeof map !== "object" || Array.isArray(map)) return ['fonts: an object of { "Name": "data:font/ttf;base64,…" }'];
  const out = [], names = Object.keys(map);
  if (names.length > fontLimits.count) out.push("fonts: at most " + fontLimits.count);
  for (const k of names) {
    const d = map[k], where = 'fonts["' + k + '"]: ';
    if (!fontLimits.name.test(k)) out.push(where + "name must start with a letter and use letters, digits, spaces, - or _ (at most 32)");
    else if (Object.hasOwn(fonts, k)) out.push(where + "that name is a built-in font; pick another");
    if (typeof d !== "string" || !fontLimits.data.test(d)) out.push(where + "must be the font file as a base64 data URL");
    else if (d.length > fontLimits.chars) out.push(where + "font file is too large (about 2 MB at most)");
    else {
      const p = typeGeometry.checkFont(d);
      if (p) out.push(where + p);
    }
  }
  return out;
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function col(a, b, t) {
  return a.map((v, i) => mix(v, b[i], t));
}
function ramp(cols, t) {
  let s = clamp(t) * (cols.length - 1),
    i = Math.min(cols.length - 2, Math.floor(s));
  return col(cols[i], cols[i + 1], s - i);
}
function grad(c, x, y, x2, y2, stops) {
  const g = c.createLinearGradient(x, y, x2, y2);
  stops.forEach(([t, v]) => g.addColorStop(t, v));
  return g;
}
const swatches = {};
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function star(c, x, y, r, color = "#fff5ff", a = 1, halo = "#ffceff66") {
  c.save();
  c.translate(x, y);
  c.globalAlpha = a;
  let g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, color);
  g.addColorStop(0.15, halo);
  g.addColorStop(1, "#bd6cff00");
  c.fillStyle = g;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    let t = (i * TAU) / 8,
      s = i % 2 ? r * 0.07 : r * (i % 4 === 0 ? 1 : 0.8);
    c.lineTo(Math.cos(t) * s, Math.sin(t) * s);
  }
  c.closePath();
  c.fill();
  c.restore();
}
const sceneCache = new Map();
// Photographic and flat-colour backgrounds come from the project itself.
let photo = { src: "", canvas: null },
  spotCache = { bg: "" };
function backdrop(scene, doc) {
  if (scene === "color") {
    const cv = canvasOf(8, 8), c = cv.getContext("2d");
    c.fillStyle = doc?.bg || "#20222b";
    c.fillRect(0, 0, 8, 8);
    return cv;
  }
  if (scene === "spot") {
    // A pool of light on a coloured wall: the colour at the edges, lifted
    // toward white behind the lettering.
    const bg = doc?.bg || "#20222b";
    if (spotCache.bg !== bg) {
      const cv = canvasOf(W / 2, H / 2), c = cv.getContext("2d"),
        g = c.createRadialGradient(W / 4, H * 0.23, 0, W / 4, H * 0.23, W * 0.36),
        at = (t) => "rgb(" + col(rgb(bg), [255, 255, 255], t).map(Math.round) + ")";
      g.addColorStop(0, at(0.5));
      g.addColorStop(0.45, at(0.28));
      g.addColorStop(1, at(0));
      c.fillStyle = g;
      c.fillRect(0, 0, cv.width, cv.height);
      spotCache = { bg, cv };
    }
    return spotCache.cv;
  }
  if (scene === "image") {
    if (photo.src !== doc?.bgImage) {
      const cv = canvasOf(W, H), img = new Image();
      photo = { src: doc?.bgImage, canvas: cv };
      img.onload = () => {
        cv.getContext("2d").drawImage(img, 0, 0, W, H);
        if (typeof redraw === "function") redraw();
      };
      img.src = doc?.bgImage || "";
    }
    return photo.canvas;
  }
  if (sceneCache.has(scene)) return sceneCache.get(scene);
  const cv = canvasOf(W, H),
    c = cv.getContext("2d"),
    rand = rng(4173);
  if (scene === "clear") {
    sceneCache.set(scene, cv);
    return cv;
  }
  if (scene === "paper" || scene === "ink") {
    c.fillStyle = scene === "ink" ? "#141419" : "#eee7dd";
    c.fillRect(0, 0, W, H);
    sceneCache.set(scene, cv);
    return cv;
  }
  const hot = scene === "sunset",
    base = hot ? "#280e20" : "#0a071b";
  c.fillStyle = grad(c, 0, 0, 0, H, [
    [0, base],
    [0.48, hot ? "#641d42" : "#21103d"],
    [0.71, hot ? "#dc5b4c" : "#63215d"],
    [0.77, hot ? "#64263b" : "#2b103d"],
    [1, "#090719"],
  ]);
  c.fillRect(0, 0, W, H);
  function haze(x, y, rx, ry, color) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    let g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, "#00000000");
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  haze(735, 475, 690, 270, hot ? "#ed613f6b" : "#bf229e48");
  haze(250, 570, 490, 200, "#4224c64a");
  for (let i = 0; i < 480; i++) {
    let x = rand() * W,
      y = rand() * H * 0.72,
      r = 0.35 + rand() ** 4 * 1.8;
    c.fillStyle = "rgba(224,202,255," + (0.1 + rand() * 0.72) + ")";
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }
  if (hot) {
    c.save();
    c.beginPath();
    c.arc(600, 405, 205, 0, TAU);
    c.clip();
    c.fillStyle = grad(c, 0, 200, 0, 620, [
      [0, "#ffd296"],
      [0.5, "#ed746d"],
      [1, "#d43d9a"],
    ]);
    for (let y = 200; y < 620; y += 13)
      c.fillRect(330, y, 540, y < 400 ? 15 : 11 - (y - 400) / 38);
    c.restore();
  }
  // Folded mountain silhouettes catch the horizon light.
  for (let row = 0; row < 3; row++) {
    let baseY = 616 + row * 47,
      pts = [],
      step = 22 + row * 9;
    for (let x = -50; x < W + 60; x += step) {
      let env = Math.pow(Math.abs(x - 600) / 600, 0.85),
        y =
          baseY -
          (28 + 90 * env) *
            (Math.abs(Math.sin(x * 0.008 + row * 2)) * 0.52 + rand() * 0.48);
      pts.push([x, y]);
    }
    c.beginPath();
    c.moveTo(-50, 710);
    pts.forEach((p) => c.lineTo(...p));
    c.lineTo(W + 70, 730);
    c.closePath();
    c.fillStyle = ["#402143", "#28152f", "#170e25"][row];
    c.fill();
    for (let j = 0; j < pts.length - 1; j++) {
      const [x, y] = pts[j],
        [xx, yy] = pts[j + 1];
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(xx, yy);
      c.lineTo(x - 18 - rand() * 36, baseY + 35);
      c.fillStyle = ["#733653", "#522544", "#351b36"][row];
      c.globalAlpha = 0.3 + rand() * 0.35;
      c.fill();
      c.globalAlpha = 1;
    }
  }
  const horizon = 681;
  c.fillStyle = grad(c, 0, horizon, 0, H, [
    [0, hot ? "#762b53" : "#4d1d57"],
    [0.07, "#291137"],
    [0.42, "#1b0d2a"],
    [1, "#10091e"],
  ]);
  c.fillRect(0, horizon, W, H - horizon);
  c.save();
  c.beginPath();
  c.rect(0, horizon, W, H - horizon);
  c.clip();
  c.strokeStyle = grad(c, 0, horizon, 0, H, [
    [0, "#eb83f059"],
    [0.25, "#e043df9c"],
    [1, "#a830bfab"],
  ]);
  c.lineWidth = 1.5;
  c.beginPath();
  for (let k = -20; k <= 20; k++) {
    c.moveTo(600 + k * 7, horizon);
    c.lineTo(600 + k * 155, H + 2);
  }
  for (let i = 0; i < 14; i++) {
    let y = horizon + 3 * Math.pow(1.43, i);
    c.moveTo(0, y);
    c.lineTo(W, y);
  }
  c.stroke();
  c.restore();
  haze(600, horizon, 650, 10, "#ff77cd74");
  if (!hot) {
    const pts = [
      [221, 231],
      [977, 198],
      [609, 676],
    ];
    c.save();
    c.lineJoin = "round";
    c.shadowBlur = 20;
    c.shadowColor = "#fa3bc5";
    c.strokeStyle = "#d355c3";
    c.lineWidth = 3.2;
    c.beginPath();
    pts.forEach((p) => c.lineTo(...p));
    c.closePath();
    c.stroke();
    c.shadowBlur = 0;
    c.strokeStyle = "#ffbcec";
    c.lineWidth = 0.95;
    c.stroke();
    c.translate(2, -7);
    c.strokeStyle = "#b0a5ff78";
    c.stroke();
    c.restore();
  }
  for (const p of [
    [148, 170, 7],
    [970, 139, 6],
    [1028, 409, 7],
    [302, 98, 5],
    [103, 539, 5],
    [1074, 239, 4],
  ])
    star(c, ...p, "#ffddff", 0.8);
  let v = c.createRadialGradient(600, 430, 320, 600, 430, 730);
  v.addColorStop(0, "#00000000");
  v.addColorStop(1, "#06030f77");
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
  // Fine grain keeps the airbrushed artwork and its light gradients cohesive.
  const noise = canvasOf(180, 160),
    nc = noise.getContext("2d"),
    ni = nc.createImageData(180, 160);
  for (let i = 0; i < ni.data.length; i += 4) {
    ni.data[i] = ni.data[i + 1] = ni.data[i + 2] = rand() * 255;
    ni.data[i + 3] = 12;
  }
  nc.putImageData(ni, 0, 0);
  c.fillStyle = c.createPattern(noise, "repeat");
  c.fillRect(0, 0, W, H);
  sceneCache.set(scene, cv);
  return cv;
}
