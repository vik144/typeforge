const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const icons = {
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  material: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
  text: '<path d="M4 5h16M12 5v15M8 20h8M4 5v3m16-3v3"/>',
  layout:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 11h18M13 11v10"/>',
  scene:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="16" cy="8" r="1"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.6 2.6 0 1 1 4.1 2.3c-1.2.8-1.7 1.3-1.7 2.7M12 17h.01"/>',
  undo: '<path d="M8 5 3 10l5 5M3 10h10a6 6 0 0 1 6 6v2"/>',
  redo: '<path d="m16 5 5 5-5 5m5-5H11a6 6 0 0 0-6 6v2"/>',
  export:
    '<path d="M12 15V3m-4 4 4-4 4 4M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  frame:
    '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M8 2v4M2 8h4m12 8h4m-6 2v4"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  pointer: '<path d="m5 3 14 10-7 1-3 7z"/>',
  hand: '<path d="M7 13V7a1.5 1.5 0 0 1 3 0v5-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v8c0 4-2 7-6 7-3 0-5-2-7-5l-3-5c-.6-1.3.9-2.6 2-1.5L7 13z"/>',
  fit: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/>',
  eye: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.7 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.4"/>',
  hidden:
    '<path d="M3 3l18 18M3 12s3-6 9-6c5 0 9 5 9 6M3 12s4 6 9 6c1 0 3-.4 4-1"/>',
  sliders:
    '<path d="M4 6h6m4 0h6M4 12h10m4 0h2M4 18h2m4 0h10"/><circle cx="12" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  spark:
    '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V4H4v12h4"/>',
  trash: '<path d="M3 6h18M6 6l1 14h10l1-14M9 6V3h6v3"/>',
  up: '<path d="m5 14 7-7 7 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  folder: '<path d="M3 6h7l2 2h9v12H3z"/>',
  edit: '<path d="m4 16 12-12 4 4L8 20H4z"/>',
  save: '<path d="M3 3h15l3 3v15H3zM7 3v6h9V3M7 21v-8h10v8"/>',
  key: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 10h1m3 0h1m3 0h1m3 0h.1M7 15h10"/>',
  arrow: '<path d="m9 6 6 6-6 6"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
  reset: '<path d="M3 9a9 9 0 1 1 1 9M3 4v6h6"/>',
  orbit: '<circle cx="12" cy="12" r="2.5"/><ellipse cx="12" cy="12" rx="9.5" ry="4.2"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/>',
  shape: '<path d="M12 3 20 6v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6z"/>',
  sparkle: '<path d="M11 3.5 12.9 9l5.6 2-5.6 2L11 18.5 9.1 13 3.5 11l5.6-2zM19 3v4M17 5h4"/>',
  fork: '<circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="12" cy="19" r="2"/><path d="M6 7v1.5A3.5 3.5 0 0 0 9.5 12h5A3.5 3.5 0 0 0 18 8.5V7M12 12v5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
};
function ic(k) {
  return (
    '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' +
    (icons[k] || "") +
    "</svg>"
  );
}
function ib(id, k, title, cls = "") {
  return (
    '<button class="icon ' +
    cls +
    '" id="' +
    id +
    '" title="' +
    esc(title) +
    '" aria-label="' +
    esc(title) +
    '">' +
    ic(k) +
    "</button>"
  );
}
function uid() {
  return "l" + Math.random().toString(36).slice(2, 10);
}
function layer(text, font, mat, x, y, width, rot = 0) {
  const brush = font === "Brush",
    edge = { ...matOf("chrome"), color: brush ? "#922b74" : "#50468c", rough: 14 };
  return {
    id: uid(),
    kind: "text",
    text,
    font,
    x,
    y,
    width,
    rot,
    stack: sculpt.legacyStack(
      { depth: 30, bevelWidth: brush ? 5 : 9, profile: brush ? "round" : "chisel", backing: "stacked" },
      matOf(mat),
      edge,
    ),
    glow: 35,
    glowColor: "",
    flare: 0,
    slant: font === "Block" ? -16 : 0,
    warp: "straight",
    lift: 0,
    tiltX: 0,
    tiltY: 0,
    visible: true,
  };
}
function shapeLayer(shape, mat, x, y, width) {
  const l = layer("", "Block", mat, x, y, width);
  Object.assign(l, { kind: "shape", shape, ratio: shapeRatios[shape], round: 30, slant: 0, glow: 0 });
  l.stack = [
    sculpt.slab(0, 14, 6, "chisel", matOf(mat)),
    sculpt.slab(9, 10, 3, "round", matOf("gold")),
  ];
  return l;
}
// Rescale the slabs so the whole stack is `depth` thick.
function setDepth(l, depth) {
  const k = depth / Math.max(1e-6, sculpt.thickness(l));
  for (const s of l.stack) s.depth = Math.round(s.depth * k * 10) / 10;
}
// A badge built from a plaque, two lines of gold type, rays and a flare.
function legendSample() {
  const plate = shapeLayer("crest", "gunmetal", 600, 462, 1010),
    top = layer("KNIGHT", "Decorative", "gold", 560, 372, 700, -3),
    of = layer("of", "Brush", "gold", 968, 372, 130, -3),
    low = layer("LEGENDS", "Decorative", "gold", 600, 536, 880, -3);
  for (const l of [top, of, low]) {
    applyStyle(l, styleById["style-legend"]);
    // The badge carries its own glow and flare.
    Object.assign(l, { slant: 0, glow: 0, flare: 0 });
  }
  setDepth(of, 24);
  Object.assign(plate, { ratio: 47, round: 45, rot: -3 });
  plate.stack = [
    { ...sculpt.slab(0, 12, 7, "cove", { ...matOf("gunmetal", "#2a2422"), rough: 34, texture: "brushed", grain: 50 }) },
    sculpt.slab(9, 9, 4, "chisel", { ...matOf("gold", "#d98a2a"), rough: 20 }),
    sculpt.slab(15, 8, 3, "round", { ...matOf("onyx", "#120a08"), rough: 14 }),
  ];
  // Everything is lit warm: a cool rim or a blue room would fight the gold.
  return {
    version: 2,
    name: "Knight of Legends",
    scene: "color",
    bg: "#1a0802",
    light: { ...defaultLight, angle: -70, elevation: 50, key: 80, rim: 55, rimColor: "#ffc890" },
    camera: { yaw: -16, pitch: -10, fov: 30 },
    env: { preset: "softbox", turn: 0, level: 110, dome: 60, grade: 70, gloss: 45 },
    fx: {
      ...structuredClone(defaultFx),
      glowColor: "#ff6a10", glowAmount: 55, glowSize: 70, glowTint: 90,
      bloomAmount: 35, bloomThreshold: 70, glints: 35,
      raysAmount: 45, raysLength: 70, raysX: 640, raysY: 440, raysColor: "#ffb45a",
      flares: [{ x: 742, y: 300, r: 150, s: 0.6, color: "#ffd9a0" }],
      vignette: 65, contrast: 12,
    },
    layers: [plate, top, of, low],
    selected: top.id,
  };
}
// Clean matte lettering under a broad neutral light: no rim, glow or
// glints, a soft cast shadow, and a low camera that shows the extrusion.
const cleanSamples = {
  Pure: { width: 840, rot: -4, scene: "color", bg: "#e6ebe8" },
  Baby: { width: 800, rot: -6, scene: "spot", bg: "#1487e0" },
  Chill: { width: 860, rot: -3, scene: "spot", bg: "#2a6ff0" },
};
function cleanSample(name) {
  const o = cleanSamples[name],
    l = layer(name, "Script", "matte", 600, 440, o.width, o.rot);
  applyStyle(l, styleById["style-" + name.toLowerCase()]);
  return {
    version: 2,
    name,
    scene: o.scene,
    bg: o.bg,
    light: {
      ...defaultLight, angle: -50, elevation: 55, key: 85, fill: 70, rim: 0,
      keyColor: "#ffffff", shadow: 70, soft: 55, occlusion: 60,
    },
    camera: { yaw: -12, pitch: -22, fov: 20 },
    env: { ...defaultEnv, level: 170, grade: 25, gloss: 0 },
    fx: {
      ...structuredClone(defaultFx),
      glowAmount: 0, bloomAmount: 0, glints: 0, vignette: 0, contrast: 4, saturation: 8,
    },
    layers: [l],
    selected: l.id,
  };
}
function initial() {
  const a = layer("NOVA", "Block", "chrome", 581, 397, 901, -5),
    b = layer("Drive", "Brush", "candy", 655, 544, 581, -9);
  setDepth(a, 37);
  a.warp = "crest";
  setDepth(b, 27);
  b.glow = 42;
  return {
    version: 2,
    light: { ...defaultLight },
    camera: { ...defaultCamera },
    env: { ...defaultEnv },
    bg: "#20222b",
    fx: structuredClone(defaultFx),
    name: "Nova Drive",
    scene: "midnight",
    layers: [a, b],
    selected: a.id,
  };
}
let doc = initial(),
  panel = "materials",
  inspect = "layer",
  mode = "pointer",
  zoom = 1,
  pan = { x: 0, y: 0 },
  query = "",
  filter = "All materials",
  history = [],
  future = [],
  raf = 0,
  stored = true,
  hits = [],
  drag = null,
  baseScale = 1;
const scenes = {
  midnight: "Midnight grid",
  sunset: "Sunset grid",
  ink: "Studio black",
  paper: "Warm paper",
  color: "Solid colour",
  spot: "Colour spotlight",
  image: "Image",
  clear: "Transparent",
};
// A project script is code. One that arrives in a file runs only after the
// user allows it; the choice is remembered for that exact script.
const scriptTrust = (() => {
  try {
    return new Set(JSON.parse(localStorage.getItem("typeforge.scripts") || "[]"));
  } catch {
    return new Set();
  }
})();
const scriptAllowed = (code) => scriptTrust.has(code);
function allowScript(code, on = true) {
  if (on) scriptTrust.add(code);
  else scriptTrust.delete(code);
  try {
    localStorage.setItem("typeforge.scripts", JSON.stringify([...scriptTrust].slice(-8)));
  } catch {}
}
const current = () => doc.layers.find((x) => x.id === doc.selected);
function inRange(o, specs, message) {
  for (const [k, lo, hi] of specs)
    if (!Number.isFinite(o[k]) || o[k] < lo || o[k] > hi) throw Error(message);
}
// Version 1 projects had one material and a fixed backing per layer.
function upgrade(v) {
  for (const l of v.layers) {
    if (!l || !Object.hasOwn(bymat, l.material)) throw Error("Invalid layer");
    const preset = bymat[l.material],
      front = matOf(l.material, preset.finish && /^#[0-9a-f]{6}$/i.test(l.colors?.[1]) ? l.colors[1] : "");
    if (Object.hasOwn(grainNames, l.capture?.texture) && l.capture.texture !== "none") {
      front.texture = l.capture.texture;
      front.grain = clamp(l.capture.textureAmount || 0, 0, 100);
    }
    if (l.sphereRGB) front.sphere = l.sphereRGB;
    l.stack = sculpt.legacyStack(l, front, {
      ...matOf("chrome"),
      color: /^#[0-9a-f]{6}$/i.test(l.edgeColor) ? l.edgeColor : "#50468c",
      rough: 14,
    });
    for (const k of ["material", "colors", "capture", "maps", "sphereRGB", "reflection", "depth", "profile", "bevelWidth", "backing", "edgeColor"])
      delete l[k];
    l.kind = "text";
    if (styleById[l.style]) applyStyle(l, styleById[l.style]);
  }
  v.version = 2;
}
function validate(v) {
  if (v?.version === 1 && Array.isArray(v.layers)) upgrade(v);
  if (
    v?.version !== 2 ||
    !Array.isArray(v.layers) ||
    v.layers.length > 50 ||
    typeof v.name !== "string" ||
    !Object.hasOwn(scenes, v.scene)
  )
    throw Error("Invalid document");
  v.light = { ...defaultLight, ...v.light };
  v.camera = { ...defaultCamera, ...v.camera };
  v.env = { ...defaultEnv, ...v.env };
  v.fx = validFx(v.fx);
  inRange(v.light, [["angle", -180, 180], ["shadow", 0, 100], ["soft", 0, 100], ["occlusion", 0, 100], ["elevation", 5, 90], ["key", 0, 100], ["fill", 0, 100], ["rim", 0, 100]], "Invalid scene light");
  for (const k of ["keyColor", "rimColor"])
    if (!/^#[0-9a-f]{6}$/i.test(v.light[k])) throw Error("Invalid light colour");
  inRange(v.camera, [["yaw", -70, 70], ["pitch", -70, 70], ["fov", 10, 70]], "Invalid camera");
  inRange(v.env, [["turn", -180, 180], ["level", 0, 300], ["dome", 0, 100], ["grade", 0, 100], ["gloss", 0, 100]], "Invalid environment");
  if (!Object.hasOwn(gl.environments, v.env.preset)) throw Error("Invalid environment");
  if (!/^#[0-9a-f]{6}$/i.test(v.bg)) v.bg = "#20222b";
  if (typeof v.script !== "string" || !v.script.trim()) delete v.script;
  else if (v.script.length > 30000) throw Error("Invalid script");
  if (v.fonts == null || (typeof v.fonts === "object" && !Array.isArray(v.fonts) && !Object.keys(v.fonts).length)) delete v.fonts;
  else if (fontProblems(v.fonts).length) throw Error("Invalid font: " + fontProblems(v.fonts)[0]);
  if (v.scene !== "image") delete v.bgImage;
  else if (typeof v.bgImage !== "string" || !/^data:image\/(png|jpeg|webp);base64,/.test(v.bgImage) || v.bgImage.length > 900000)
    throw Error("Invalid background image");
  const ids = new Set();
  for (const l of v.layers) {
    if (l) {
      l.kind ??= "text";
      l.glowColor ??= "";
      for (const k of ["flare", "lift", "tiltX", "tiltY"]) l[k] ??= 0;
      if (l.grounded === true) l.grounded = true;
      else delete l.grounded;
    }
    if (
      !l ||
      typeof l.id !== "string" ||
      ids.has(l.id) ||
      !["text", "shape"].includes(l.kind) ||
      typeof l.text !== "string" ||
      l.text.length > 120 ||
      (!Object.hasOwn(fonts, l.font) && !Object.hasOwn(v.fonts || {}, l.font)) ||
      !["straight", "arch", "wave", "bend", "crest"].includes(l.warp) ||
      typeof l.visible !== "boolean" ||
      !/^(#[0-9a-f]{6})?$/i.test(l.glowColor) ||
      !Array.isArray(l.stack) ||
      !l.stack.length ||
      l.stack.length > sculpt.maxSlabs
    )
      throw Error("Invalid layer");
    if (l.kind === "shape") shapeGeometry.valid(l);
    if (!l.studs) delete l.studs;
    else {
      const st = (l.studs = { kind: l.studs.kind, inset: l.studs.inset ?? 0, gap: l.studs.gap ?? 22, size: l.studs.size ?? 9, color: l.studs.color ?? "#fff1c4" });
      if (!Object.hasOwn(gl.studKinds, st.kind) || !/^#[0-9a-f]{6}$/i.test(st.color)) throw Error("Invalid studs");
      inRange(st, [["inset", 0, 40], ["gap", 4, 80], ["size", 1, 30]], "Invalid studs");
    }
    for (const s of l.stack) {
      if (!s || !Object.hasOwn(sculpt.profiles, s.profile)) throw Error("Invalid depth stack");
      inRange(s, [["offset", -20, 60], ["depth", 0, 120], ["bevel", 0, 20]], "Invalid depth stack");
      // Stroke width and highlight cut are optional; zero means off.
      for (const k of ["ring", "cut"])
        if (!s[k]) delete s[k];
        else inRange(s, [[k, 0, 30]], "Invalid depth stack");
      if (!s.cut) delete s.cutAngle;
      else {
        s.cutAngle ??= -135;
        inRange(s, [["cutAngle", -180, 180]], "Invalid depth stack");
      }
      validMat(s.front);
      for (const k of ["bevelMat", "side"])
        if (s[k]) validMat(s[k]);
        else delete s[k];
    }
    ids.add(l.id);
    inRange(l, [
      ["x", -W, 2 * W],
      ["y", -H, 2 * H],
      ["width", 60, 1600],
      ["rot", -180, 180],
      ["glow", 0, 100],
      ["flare", 0, 100],
      ["slant", -50, 50],
      ["lift", 0, 300],
      ["tiltX", -60, 60],
      ["tiltY", -60, 60],
    ], "Invalid layer size");
  }
  if (!ids.has(v.selected)) v.selected = v.layers.at(-1)?.id || null;
  return v;
}
try {
  const raw = localStorage.getItem("typeforge.studio.v1");
  if (raw) doc = validate(JSON.parse(raw));
} catch {}
function save() {
  try {
    localStorage.setItem("typeforge.studio.v1", JSON.stringify(doc));
    stored = true;
  } catch {
    stored = false;
  }
  $("#saveStatus").textContent = stored
    ? "Saved locally"
    : "Save project to keep edits";
}
// Undo keeps whole-project snapshots, so imported font files stay out of
// them. Every font seen this session waits in fontPool, and a step back to
// a layer that used one puts it back in the project.
const fontPool = {};
function snapshot() {
  return JSON.stringify({ ...doc, fonts: undefined });
}
function ownFonts() {
  return Object.fromEntries(Object.keys(doc.fonts || {}).map((k) => [k, k + " (imported)"]));
}
// Lets the browser draw previews in an imported font; the 3D lettering does
// not depend on it.
const shownFonts = new Map();
function showFonts() {
  for (const [k, data] of Object.entries(doc.fonts || {})) {
    if (shownFonts.get(k) === data) continue;
    shownFonts.set(k, data);
    const face = new FontFace(k, "url(" + data + ")");
    face.load().then((f) => document.fonts.add(f), () => {});
  }
}
async function importFont(file) {
  const type = { ttf: "font/ttf", otf: "font/otf", woff: "font/woff" }[file.name.split(".").pop().toLowerCase()];
  if (!type) return toast("Choose a TTF, OTF or WOFF font file");
  if (file.size > 2000000) return toast("That font file is over 2 MB");
  if (Object.keys(doc.fonts || {}).length >= fontLimits.count) return toast("This project has " + fontLimits.count + " imported fonts");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  const data = "data:" + type + ";base64," + btoa(binary),
    problem = typeGeometry.checkFont(data);
  if (problem) return toast("That file " + problem);
  let base = file.name.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9 _-]/g, " ").trim().replace(/^[^A-Za-z]+/, "").slice(0, 28) || "Font",
    name = base;
  for (let n = 2; Object.hasOwn(fonts, name) || (doc.fonts?.[name] && doc.fonts[name] !== data); n++) name = base + " " + n;
  commit(() => {
    doc.fonts = { ...doc.fonts, [name]: data };
    if (current()?.kind === "text") current().font = name;
  });
  toast("Imported " + name);
}
function remember() {
  const s = snapshot();
  if (history.at(-1) !== s) {
    history.push(s);
    if (history.length > 80) history.shift();
  }
  future = [];
  histUI();
}
function histUI() {
  $("#undo").disabled = !history.length;
  $("#redo").disabled = !future.length;
}
function commit(fn) {
  remember();
  fn();
  refresh();
  save();
}
function step(reverse) {
  let from = reverse ? future : history,
    to = reverse ? history : future;
  if (!from.length) return;
  to.push(snapshot());
  Object.assign(fontPool, doc.fonts);
  const kept = doc.fonts;
  doc = JSON.parse(from.pop());
  if (kept) doc.fonts = kept;
  for (const l of doc.layers)
    if (!Object.hasOwn(fonts, l.font) && !doc.fonts?.[l.font] && fontPool[l.font])
      doc.fonts = { ...doc.fonts, [l.font]: fontPool[l.font] };
  refresh();
  save();
}
function toast(msg) {
  $(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.textContent = msg;
  document.body.append(el);
  setTimeout(() => el.remove(), 2200);
}
let adjustingSlider = false;
function redraw() {
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0;
    const cv = $("#canvas"),
      c = cv.getContext("2d");
    c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    drawArt(c, doc, false, adjustingSlider || drag?.kind === "layer" || drag?.kind === "orbit");
    if (mode === "bloom") drawSpotMarkers(c, doc);
    if (mode === "flare") drawFlareMarkers(c, doc);
  });
}
function frame() {
  const r = $("#area").getBoundingClientRect();
  baseScale = Math.min(r.width / W, r.height / H);
  const p = $("#paper");
  p.style.width = W * baseScale + "px";
  p.style.height = H * baseScale + "px";
  p.style.transform =
    "translate(" + pan.x + "px," + pan.y + "px) scale(" + zoom + ")";
  const pixelScale = Math.min(
    4.5,
    Math.max(0.25, baseScale * zoom * (window.devicePixelRatio || 1)),
  );
  const cv = $("#canvas"),
    cw = Math.round(W * pixelScale),
    ch = Math.round(H * pixelScale);
  if (cv.width !== cw || cv.height !== ch) {
    cv.width = cw;
    cv.height = ch;
    redraw();
  }
  p.style.cursor = { hand: "grab", orbit: "move", bloom: "none", flare: "crosshair" }[mode] || "default";
  if (mode !== "bloom") $("#brushCursor")?.remove();
  $("#zoomtext").textContent = Math.round(baseScale * zoom * 100) + "%";
}
function headerUI() {
  $("#proj").innerHTML = esc(doc.name) + " " + ic("down");
  $("#dim").textContent = W + " × " + H;
  $("#footerInfo").textContent = "RGB  •  " + W + " × " + H + " px";
  histUI();
}
function navUI() {
  const items = [
    ["materials", "material", "Materials"],
    ["styles", "spark", "Styles"],
    ["type", "text", "Type"],
    ["shapes", "shape", "Shapes"],
    ["layouts", "layout", "Layouts"],
    ["scenes", "scene", "Scenes"],
  ];
  $("#rail").innerHTML =
    items
      .map(
        ([k, i, n]) =>
          '<button class="nav ' +
          (k === panel ? "active" : "") +
          '" data-panel="' +
          k +
          '" title="' +
          n +
          '">' +
          ic(i) +
          n +
          "</button>",
      )
      .join("") +
    '<span class="grow"></span><button class="nav" id="railhelp">' +
    ic("help") +
    "Help</button>";
  $("#railhelp").onclick = help;
  document.querySelectorAll("[data-panel]").forEach(
    (b) =>
      (b.onclick = () => {
        panel = b.dataset.panel;
        $("#library").classList.add("open");
        $("#inspector").classList.remove("open");
        navUI();
        libraryUI();
      }),
  );
}
function head(title, icon, close) {
  return (
    '<div class="panelhead">' +
    ic(icon) +
    title +
    '<span class="grow"></span>' +
    ib(close, "close", "Close panel", "mobileonly") +
    "</div>"
  );
}
const layouts = [
  ["crest", "Arcade crest", "Flare the lettering and overlap the word tiers"],
  ["stack", "Stacked", "Center the layers in a vertical stack"],
  ["badge", "Slanted", "Overlap the layers on a rising angle"],
  ["arch", "Arched", "Curve the lettering into an arch"],
  ["wave", "Wave", "Bend each line along a wave"],
  ["stair", "Staircase", "Step successive lines to the right"],
];
function libraryUI() {
  let html = "",
    title,
    icon;
  if (panel === "materials") {
    title = "Material library";
    icon = "material";
    html =
      '<label class="search">' +
      ic("search") +
      '<input id="search" placeholder="Search materials..." aria-label="Search materials" value="' +
      esc(query) +
      '"></label><div class="libfilter"><select class="plainselect" id="category" aria-label="Filter material category">' +
      [
        "All materials",
        "Glass & gloss",
        ...new Set(mats.map(m => m.cat)),
      ]
        .map(
          (n) =>
            "<option " +
            (filter === n ? "selected" : "") +
            ">" +
            n +
            "</option>",
        )
        .join("") +
      '</select><span class="count" id="matcount"></span></div><div class="tiles" id="tiles"></div><button class="widebtn import-map" id="importMap">Import material sphere…</button><input type="file" id="sphereFile" accept="image/png,image/jpeg,image/webp" hidden>';
  } else if (panel === "styles") {
    title = "Text styles";
    icon = "spark";
    html =
      '<label class="search">' +
      ic("search") +
      '<input id="styleSearch" placeholder="Search styles..." aria-label="Search styles" value="' +
      esc(styleQuery) +
      '"></label><div class="libfilter"><select class="plainselect" id="styleCategory" aria-label="Filter style category">' +
      ["All styles", ...new Set(textStyles.map((t) => t.cat))]
        .map((n) => "<option " + (styleFilter === n ? "selected" : "") + ">" + n + "</option>")
        .join("") +
      '</select><span class="count" id="stylecount"></span></div><div class="tiles" id="styleTiles"></div>';
  } else if (panel === "layouts") {
    title = "Text layouts";
    icon = "layout";
    html = layouts
      .map(
        ([k, n, d]) =>
          '<button class="layoutbtn" data-layout="' +
          k +
          '"><strong>' +
          n +
          "</strong><span>" +
          d +
          "</span></button>",
      )
      .join("");
  } else if (panel === "shapes") {
    title = "Badge shapes";
    icon = "shape";
    html =
      '<p class="hint">Plates and badges sit behind your lettering. Add one, then send it backward in the layer list.</p><div class="tiles">' +
      Object.entries(shapeNames)
        .filter(([k]) => k !== "svg")
        .map(
          ([k, n]) =>
            '<button class="tile" data-shape="' + k + '" aria-label="Add ' + n + '"><svg class="swatch shapeicon" viewBox="-360 -260 720 520">' +
            '<path fill="#bda8ff" fill-rule="evenodd" d="' + shapeIcon(k) + '"/></svg><span class="tile-name">' + n + "</span></button>",
        )
        .join("") +
      '</div><button class="widebtn import-map" id="importSvg">Import SVG shape…</button><input type="file" id="svgFile" accept=".svg,image/svg+xml" hidden>';
  } else if (panel === "scenes") {
    title = "Scenes";
    icon = "scene";
    html = Object.entries(scenes)
      .map(
        ([k, n]) =>
          '<button class="scene ' +
          (doc.scene === k ? "active" : "") +
          '" data-scene="' +
          k +
          '"><canvas width="240" height="75" style="display:block;width:100%;height:65px;margin-bottom:7px;border-radius:4px;background:repeating-conic-gradient(#35343b 0 25%,#222127 0 50%) 0/12px 12px"></canvas>' +
          n +
          "</button>",
      )
      .join("");
  } else {
    title = "Typography";
    icon = "text";
    html =
      '<button class="widebtn" id="libAdd">' +
      ic("plus") +
      'Add text layer</button><button class="widebtn" id="libFont">' +
      ic("plus") +
      'Import font file</button><input type="file" id="libFontFile" accept=".ttf,.otf,.woff" hidden><div class="libfilter"><span class="sectioneyebrow">Typefaces</span></div>' +
      Object.entries({ ...ownFonts(), ...fonts })
        .map(
          ([k, n]) =>
            '<button class="layoutbtn" data-font="' +
            k +
            '"><strong style="font:29px \'' +
            k +
            "'\">Aa</strong><span>" +
            n +
            "</span></button>" +
            (Object.hasOwn(fonts, k) ? "" : '<button class="map-btn" data-dropfont="' + k + '">Remove ' + k + "</button>"),
        )
        .join("") +
      '<p class="hint">An imported font is stored inside the project file. Check that its licence allows that before sharing the project.</p>';
  }
  const libraryScroll = $("#library .libbody")?.scrollTop || 0;
  $("#library").innerHTML =
    head(title, icon, "libclose") + '<div class="libbody">' + html + "</div>";
  $("#libclose").onclick = () => $("#library").classList.remove("open");
  if (panel === "materials") {
    $("#importMap").onclick = () => current() ? $("#sphereFile").click() : toast("Add a layer first");
    $("#sphereFile").onchange = async e => {
      const file = e.target.files[0], target = current();
      if (!file || !target) return;
      try {
        const sphere = await readMaterialImage(file,true);
        if (doc.layers.includes(target)) commit(() => setMaterial(target, { ...matOf(customCapture.id), sphere }));
      } catch { toast("Choose a PNG, JPEG or WebP sphere image"); }
      e.target.value = "";
    };
    $("#search").oninput = (e) => {
      query = e.target.value;
      tilesUI();
    };
    $("#category").onchange = (e) => {
      filter = e.target.value;
      tilesUI();
    };
    tilesUI();
    $("#library .libbody").scrollTop = libraryScroll;
  }
  if (panel === "styles") {
    $("#styleSearch").oninput = (e) => {
      styleQuery = e.target.value;
      styleTilesUI();
    };
    $("#styleCategory").onchange = (e) => {
      styleFilter = e.target.value;
      styleTilesUI();
    };
    styleTilesUI();
    $("#library .libbody").scrollTop = libraryScroll;
  }
  document
    .querySelectorAll("[data-layout]")
    .forEach((b) => (b.onclick = () => setLayout(b.dataset.layout)));
  document.querySelectorAll("[data-scene]").forEach((b) => {
    const cv = b.querySelector("canvas");
    cv.getContext("2d").drawImage(backdrop(b.dataset.scene, doc), 0, 0, 240, 75);
    b.onclick = () => commit(() => (doc.scene = b.dataset.scene));
  });
  if ($("#libAdd")) $("#libAdd").onclick = add;
  document.querySelectorAll("[data-shape]").forEach((b) => (b.onclick = () => addShape(b.dataset.shape)));
  if ($("#importSvg")) {
    $("#importSvg").onclick = () => $("#svgFile").click();
    $("#svgFile").onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file) return;
      try {
        if (file.size > 600000) throw Error();
        addShape("svg", shapeGeometry.fromSvg(await file.text()));
      } catch {
        toast("Choose an SVG with filled shapes");
      }
    };
  }
  if ($("#libFont")) {
    $("#libFont").onclick = () => $("#libFontFile").click();
    $("#libFontFile").onchange = (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (file) importFont(file);
    };
  }
  document.querySelectorAll("[data-dropfont]").forEach(
    (b) =>
      (b.onclick = () =>
        commit(() => {
          const k = b.dataset.dropfont;
          fontPool[k] = doc.fonts[k];
          for (const l of doc.layers) if (l.font === k) l.font = "Block";
          delete doc.fonts[k];
          if (!Object.keys(doc.fonts).length) delete doc.fonts;
        })),
  );
  document.querySelectorAll("[data-font]").forEach(
    (b) =>
      (b.onclick = () => {
        if (current()?.kind !== "text") return toast("Select a text layer first");
        commit(() => (current().font = b.dataset.font));
      }),
  );
}
function tilesUI() {
  const filt = mats.filter(
    (m) =>
      (filter === "All materials" ||
        (filter === "Glass & gloss"
          ? ["Gem", "Gloss", "Glossy", "Translucent", "Dispersion", "Fruitiger"].includes(m.cat)
          : m.cat === filter)) &&
      (m.name + " " + m.cat).toLowerCase().includes(query.toLowerCase()),
  );
  $("#matcount").textContent = filt.length + " finishes";
  $("#tiles").innerHTML =
    filt
      .map(
        (m) =>
          '<button class="tile ' +
          (activeMat()?.id === m.id ? "active" : "") +
          '" data-mat="' +
          m.id +
          '" aria-label="Apply ' +
          m.name +
          '"><img class="swatch" src="' +
          swatches[m.id] +
          '" alt=""><span class="tick">' +
          ic("check") +
          '</span><span class="tile-name">' +
          m.name +
          "</span></button>",
      )
      .join("") || '<span class="empty">No matches</span>';
  document
    .querySelectorAll("[data-mat]")
    .forEach((b) => (b.onclick = () => applyMat(b.dataset.mat)));
}
let styleQuery = "", styleFilter = "All styles";
function styleTilesUI() {
  const font = (current()?.kind === "text" && current().font) || "Block";
  previewQueue = previewQueue.filter((q) => q.font === font);
  const list = textStyles.filter(
    (t) =>
      (styleFilter === "All styles" || t.cat === styleFilter) &&
      (t.name + " " + t.cat + " " + t.texture).toLowerCase().includes(styleQuery.toLowerCase()),
  );
  $("#stylecount").textContent = list.length + " styles";
  const ready = (key, url) => {
    const img = document.querySelector('[data-preview="' + CSS.escape(key) + '"]');
    if (img) img.src = url;
  };
  $("#styleTiles").innerHTML =
    list
      .map((t) => {
        const key = t.id + "|" + font,
          url = stylePreview(t, font, ready) || swatches[t.face];
        return (
          '<button class="tile ' + (current()?.style === t.id ? "active" : "") +
          '" data-style="' + t.id + '" aria-label="Apply ' + t.name + ' style"><img class="swatch" data-preview="' +
          key + '" src="' + url + '" alt=""><span class="tick">' + ic("check") +
          '</span><span class="tile-name">' + t.name + "</span></button>"
        );
      })
      .join("") || '<span class="empty">No matches</span>';
  document.querySelectorAll("[data-style]").forEach(
    (b) =>
      (b.onclick = () => {
        if (!current()) return toast("Add a text layer first");
        commit(() => {
          const style = styleById[b.dataset.style];
          applyStyle(current(), style);
          // A few styles are finished by a scene effect, such as a mirror floor.
          if (style.fx) Object.assign(doc.fx, style.fx, { fxOn: true });
        });
        if (innerWidth <= 800) $("#library").classList.remove("open");
      }),
  );
}
// The inspector edits one slab of the stack and one of its three surfaces.
let slabSel = 0,
  slotSel = "front";
// A slab reads as a line or a highlight when it is carved, and the first
// solid one is the face.
function slabName(l, i) {
  const s = l.stack[i], face = sculpt.faceIndex(l);
  return s.cut > 0 ? "Highlight" : s.ring > 0 ? (i < face ? "Inline" : i === face ? "Outline letter" : "Line " + i)
    : i === face ? "Face" : "Outline " + (i - face);
}
const slabOf = (l) => l.stack[Math.min(slabSel, l.stack.length - 1)];
function activeMat(l = current()) {
  if (!l) return null;
  const s = slabOf(l);
  return s[slotSel] || s.front;
}
function setMaterial(layer, mat) {
  delete layer.style;
  slabOf(layer)[slotSel] = mat;
}
function applyMat(k) {
  if (!current()) return toast("Add a layer first");
  commit(() => setMaterial(current(), matOf(k)));
  if (innerWidth <= 800) $("#library").classList.remove("open");
}
function shapeIcon(k) {
  const l = { shape: k, ratio: shapeRatios[k], round: 30 };
  return shapeGeometry
    .outline(l)
    .rings.map((r) => "M" + r.map((p) => Math.round(p.X / 65536) + " " + Math.round(p.Y / 65536)).join("L") + "Z")
    .join("");
}
function addShape(shape, extra) {
  if (doc.layers.length >= 50) return toast("This project has 50 layers");
  commit(() => {
    const l = shapeLayer(shape, "gunmetal", 600, 450, 760);
    if (extra) Object.assign(l, extra, { ratio: extra.svgRatio });
    // Backplates go behind the lettering.
    doc.layers.unshift(l);
    doc.selected = l.id;
    inspect = "layer";
    slabSel = 0;
    slotSel = "front";
  });
  if (innerWidth <= 800) $("#library").classList.remove("open");
}
function setLayout(k) {
  const rows = doc.layers.filter((l) => l.kind === "text");
  if (!rows.length) return toast("Add a text layer first");
  commit(() => {
    const
      n = rows.length,
      stair = k === "stair",
      badge = k === "badge" || k === "crest";
    let cursor = 0,
      previousHeight = 0;
    const placements = rows.map((l, i) => {
      l.rot = badge ? (i % 2 ? -9 : -5) : 0;
      l.warp =
        k === "crest"
          ? "crest"
          : k === "arch"
            ? "arch"
            : k === "wave"
              ? "wave"
              : "straight";
      const width = (i === 0 ? 895 : 735) * (stair ? 0.88 : 1);
      const projected = projectLayer({ ...l, width });
      const height = Number.isFinite(projected.bounds.top)
        ? projected.bounds.bottom - projected.bounds.top
        : 0;
      if (i) cursor += badge ? -Math.min(previousHeight, height) * 0.35 : 15;
      const center = cursor + height / 2;
      cursor += height;
      previousHeight = height;
      return { width, center };
    });
    const scale = Math.min(1, 705 / Math.max(1, cursor));
    rows.forEach((l, i) => {
      const u = n === 1 ? 0 : i / (n - 1) - 0.5;
      l.width = clamp(placements[i].width * scale, 60, 1600);
      l.x = 600 + u * (stair ? 245 : badge ? 95 : 0);
      l.y = 450 + (placements[i].center - cursor / 2) * scale;
    });
  });
  $("#library").classList.remove("open");
}
function layersUI() {
  const el = $("#layers");
  $("#nLayers").textContent = doc.layers.length;
  el.innerHTML =
    doc.layers
      .slice()
      .reverse()
      .map(
        (l) =>
          '<div class="layerrow ' +
          (l.id === doc.selected ? "sel " : "") +
          (l.visible ? "" : "hidden") +
          '" tabindex="0" role="button" data-layer="' +
          esc(l.id) +
          '"><span class="tmark">' + (l.kind === "shape" ? "◆" : "T") + '</span><span class="layername">' +
          esc(l.kind === "shape" ? shapeNames[l.shape] : l.text || "Empty text") +
          '</span><span class="grow"></span><i class="dotmat" style="background:linear-gradient(150deg,' +
          l.stack.map((s) => s.front.color).concat(l.stack[0].front.color).join(",") +
          ')"></i><span class="layerchip">' +
          bymat[l.stack[0].front.id].name +
          '</span><button class="icon vis" title="' +
          (l.visible ? "Hide" : "Show") +
          ' layer">' +
          ic(l.visible ? "eye" : "hidden") +
          "</button></div>",
      )
      .join("") || '<div class="empty">Add a text layer to start.</div>';
  el.querySelectorAll("[data-layer]").forEach((b) => {
    const id = b.dataset.layer;
    b.onclick = () => select(id);
    b.onkeydown = (e) => {
      if (e.target === b && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        select(id);
      }
    };
    b.ondblclick = () => focusText();
    b.querySelector(".vis").onclick = (e) => {
      e.stopPropagation();
      commit(() => {
        const l = doc.layers.find((l) => l.id === id);
        l.visible = !l.visible;
      });
    };
  });
}
function select(id) {
  if (doc.selected !== id) {
    slabSel = 0;
    slotSel = "front";
  }
  doc.selected = id;
  inspect = "layer";
  refresh();
  save();
}
function focusText() {
  inspect = "layer";
  inspectorUI();
  $("#inspector").classList.add("open");
  $("#content")?.focus();
  $("#content")?.select();
}
function options(obj, sel) {
  return Object.entries(obj)
    .map(
      ([k, v]) =>
        '<option value="' +
        k +
        '" ' +
        (k === sel ? "selected" : "") +
        ">" +
        v +
        "</option>",
    )
    .join("");
}
function sect(title, icon, body) {
  return (
    '<section class="sect"><h3>' +
    ic(icon) +
    title +
    "</h3>" +
    body +
    "</section>"
  );
}
function slider(k, name, l, min, max, unit, step = 1, unset = 0) {
  l = { [k]: l[k] ?? unset };
  return (
    '<label class="slider"><span class="slabel">' +
    name +
    '<output id="' +
    k +
    'val">' +
    l[k] +
    unit +
    '</output></span><input type="range" data-slider="' +
    k +
    '" data-unit="' +
    unit +
    '" min="' +
    min +
    '" step="' + step + '" max="' +
    max +
    '" value="' +
    l[k] +
    '" style="--pct:' +
    ((l[k] - min) / (max - min)) * 100 +
    '%" aria-label="' +
    name +
    '"></label>'
  );
}
function scoped(scope, html) {
  return html.replaceAll("data-slider=", 'data-scope="' + scope + '" data-slider=');
}
// Colour wells edit live and take one undo step per drag.
function bindColor(id, set, done) {
  const el = $("#" + id);
  if (!el) return;
  let editing = false;
  el.oninput = () => {
    if (!editing) remember();
    editing = true;
    set(el.value);
    redraw();
    save();
  };
  el.onchange = () => {
    editing = false;
    done?.();
  };
}
function inspectorUI() {
  const l = current();
  let html =
    '<div class="sect" style="padding-top:12px;padding-bottom:12px"><div class="seg"><button data-tab="layer" class="' +
    (inspect === "layer" ? "active" : "") +
    '">Layer</button><button data-tab="canvas" class="' +
    (inspect === "canvas" ? "active" : "") +
    '">Canvas</button><button data-tab="effects" class="' +
    (inspect === "effects" ? "active" : "") +
    '">Effects</button></div></div>';
  if (inspect === "effects") {
    const fx = doc.fx;
    html += sect(
      "Post effects",
      "spark",
      '<label class="check fxcheck"><input type="checkbox" id="fxOn"' +
        (fx.fxOn ? " checked" : "") +
        "> Enable glow, bloom and grading</label>",
    );
    html += sect(
      "Behind glow",
      "spark",
      slider("glowAmount", "Intensity", fx, 0, 100, "%") +
        slider("glowSize", "Spread", fx, 5, 100, " px") +
        slider("glowTint", "Tint", fx, 0, 100, "%") +
        '<label class="label">Glow color</label><div class="colorrow"><input type="color" id="glowColor" aria-label="Glow color" value="' +
        fx.glowColor +
        '"></div>',
    );
    html += sect(
      "Bloom",
      "star",
      '<div class="seg" style="margin-bottom:4px"><button data-bloomsrc="art" class="' +
        (fx.bloomSource === "art" ? "active" : "") +
        '">Lettering</button><button data-bloomsrc="all" class="' +
        (fx.bloomSource === "all" ? "active" : "") +
        '">Whole image</button></div>' +
      slider("bloomAmount", "Intensity", fx, 0, 100, "%") +
        slider("bloomThreshold", "Threshold", fx, 0, 100, "%") +
        slider("bloomRadius", "Radius", fx, 5, 100, " px") +
        slider("glints", "Sparkle glints", fx, 0, 100, "%"),
    );
    html += sect(
      "Bloom brush",
      "edit",
      '<button class="widebtn' +
        (mode === "bloom" ? " on" : "") +
        '" id="brushTool">' +
        ic("spark") +
        (mode === "bloom" ? "Painting bloom — click to stop" : "Paint bloom (B)") +
        "</button>" +
        '<p class="hint">Click or drag on the lettering. Each spot blooms the colours underneath it. ⌥-click removes a spot; [ and ] resize.</p>' +
        slider("brushSize", "Brush size", fx, 10, 300, " px") +
        slider("brushStrength", "Strength", fx, 5, 100, "%") +
        '<label class="check fxcheck"><input type="checkbox" id="brushSparkle"' +
        (fx.brushSparkle ? " checked" : "") +
        '> Star glint on click</label><label class="check fxcheck"><input type="checkbox" id="brushAuto"' +
        (fx.brushColor ? "" : " checked") +
        "> Take colour from artwork</label>" +
        (fx.brushColor
          ? '<div class="colorrow"><input type="color" id="brushColor" aria-label="Brush colour" value="' +
            fx.brushColor +
            '"></div>'
          : "") +
        '<div class="map-actions" style="margin-top:10px"><span class="mini">' +
        fx.spots.length +
        " spot" +
        (fx.spots.length === 1 ? "" : "s") +
        '</span><button class="map-btn" id="clearSpots"' +
        (fx.spots.length ? "" : " disabled") +
        ">Clear all</button></div>",
    );
    html += sect(
      "Light rays",
      "star",
      slider("raysAmount", "Intensity", fx, 0, 100, "%") +
        slider("raysLength", "Length", fx, 10, 100, "%") +
        slider("raysX", "Source X", fx, 0, W, " px") +
        slider("raysY", "Source Y", fx, 0, H, " px") +
        '<label class="label">Ray colour</label><div class="colorrow"><input type="color" id="raysColor" aria-label="Ray colour" value="' +
        fx.raysColor +
        '"></div><p class="hint">Rays stream from the source through the gaps in the lettering. With the flare tool, ⇧-click sets the source.</p>',
    );
    html += sect(
      "Lens flares",
      "spark",
      '<button class="widebtn' +
        (mode === "flare" ? " on" : "") +
        '" id="flareTool">' +
        ic("star") +
        (mode === "flare" ? "Placing flares — click to stop" : "Place flares (F)") +
        "</button>" +
        '<p class="hint">Click the artboard to add a flare, ⌥-click to remove one.</p>' +
        slider("flareSize", "Size", fx, 20, 400, " px") +
        slider("flareStrength", "Strength", fx, 5, 100, "%") +
        '<label class="label">Flare colour</label><div class="colorrow"><input type="color" id="flareColor" aria-label="Flare colour" value="' +
        fx.flareColor +
        '"></div><div class="map-actions" style="margin-top:10px"><span class="mini">' +
        fx.flares.length +
        " flare" +
        (fx.flares.length === 1 ? "" : "s") +
        '</span><button class="map-btn" id="clearFlares"' +
        (fx.flares.length ? "" : " disabled") +
        ">Clear all</button></div>",
    );
    html += sect(
      "Floor reflection",
      "layers",
      slider("reflect", "Strength", fx, 0, 100, "%") +
        slider("reflectFade", "Reach", fx, 10, 100, "%") +
        slider("reflectBlur", "Softness", fx, 0, 100, "%") +
        '<p class="hint">Mirrors the lettering in a polished floor under its lowest edge. Best on a dark background, seen from the front or a little above.</p>',
    );
    html += sect(
      "Color grade",
      "sliders",
      slider("exposure", "Exposure", fx, -50, 50, "") +
        slider("contrast", "Contrast", fx, -50, 50, "") +
        slider("saturation", "Saturation", fx, -100, 100, "") +
        slider("vignette", "Vignette", fx, 0, 100, "%"),
    );
  } else if (inspect === "canvas") {
    if (doc.script)
      html += sect(
        "Model script",
        "sliders",
        '<p class="hint">This project builds part of its 3D model with a script of ' + doc.script.split("\n").length +
          " lines. " + (scriptAllowed(doc.script) ? "It is running." : "It is not running: scripts are code, so run only ones you trust.") +
          (gl.scriptError ? " Last error: " + gl.scriptError.replace(/[<&]/g, "") : "") +
          '</p><div class="map-actions"><button class="map-btn" id="scriptRun">' +
          (scriptAllowed(doc.script) ? "Stop running" : "Run script") + '</button><button class="map-btn" id="scriptDrop">Remove script</button></div>',
      );
    html += sect(
      "Artboard",
      "frame",
      '<label class="label">Size</label><div class="field" style="display:flex;align-items:center">1200 × 900 px</div><label class="label" for="scenePick">Background</label><select class="field" id="scenePick">' +
        options(scenes, doc.scene) +
        "</select>" +
        (doc.scene === "color" || doc.scene === "spot"
          ? '<div class="colorrow"><input type="color" id="bgColor" aria-label="Background colour" value="' + doc.bg + '"></div>'
          : "") +
        '<button class="widebtn" id="bgPick" style="margin-top:10px">' +
        (doc.scene === "image" ? "Replace image…" : "Use an image…") +
        '</button><input type="file" id="bgFile" accept="image/png,image/jpeg,image/webp" hidden>',
    );
    html += sect(
      "Camera",
      "orbit",
      scoped(
        "camera",
        slider("yaw", "Orbit", doc.camera, -70, 70, "°") +
          slider("pitch", "Elevation", doc.camera, -70, 70, "°") +
          slider("fov", "Lens angle", doc.camera, 10, 70, "°"),
      ) +
        '<div class="map-actions"><button class="map-btn" id="camFront">Front view</button><button class="map-btn" id="camReset">Reset view</button></div><p class="hint">Hold ⌥ and drag the artboard to orbit, or use the orbit tool (O).</p>',
    );
    html += sect(
      "Environment",
      "material",
      '<label class="label" for="envPick">Reflected room</label><select class="field" id="envPick">' +
        options(gl.environments, doc.env.preset) +
        "</select>" +
        scoped(
          "env",
          slider("turn", "Rotate reflections", doc.env, -180, 180, "°") +
            slider("level", "Reflection strength", doc.env, 0, 300, "%") +
            slider("dome", "Face curvature", doc.env, 0, 100, "%") +
            slider("grade", "Top-to-foot gradient", doc.env, 0, 100, "%") +
            slider("gloss", "Gloss sweep", doc.env, 0, 100, "%"),
        ),
    );
    html += sect(
      "Studio lighting",
      "spark",
      scoped(
        "light",
        slider("angle", "Key light direction", doc.light, -180, 180, "°") +
          slider("elevation", "Key light height", doc.light, 5, 90, "°") +
          slider("key", "Key light", doc.light, 0, 100, "%") +
          slider("fill", "Fill light", doc.light, 0, 100, "%") +
          slider("rim", "Rim light", doc.light, 0, 100, "%") +
          slider("shadow", "Cast shadows", doc.light, 0, 100, "%") +
          slider("soft", "Shadow softness", doc.light, 0, 100, "%") +
          slider("occlusion", "Contact shading", doc.light, 0, 100, "%"),
      ) +
        '<div class="twocol"><label><span class="label">Key colour</span><span class="colorrow"><input type="color" id="keyColor" aria-label="Key light colour" value="' +
        doc.light.keyColor +
        '"></span></label><label><span class="label">Rim colour</span><span class="colorrow"><input type="color" id="rimColor" aria-label="Rim light colour" value="' +
        doc.light.rimColor +
        '"></span></label></div>',
    );
  } else if (l) {
    const slab = slabOf(l),
      at = l.stack.indexOf(slab),
      own = slotSel === "front" || !!slab[slotSel],
      mat = slab[slotSel] || slab.front,
      preset = bymat[mat.id];
    html +=
      l.kind === "shape"
        ? sect(
            "Shape",
            "shape",
            '<select id="shapePick" class="field" aria-label="Shape">' +
              options(l.shape === "svg" ? shapeNames : Object.fromEntries(Object.entries(shapeNames).filter(([k]) => k !== "svg")), l.shape) +
              "</select>" +
              slider("ratio", "Height", l, 10, 400, "%") +
              (["circle", "hexagon", "svg", "heart"].includes(l.shape) ? "" : slider("round", "Shaping", l, 0, 100, "%")) +
              '<label class="label" for="rot">Rotation °</label><input id="rot" class="field" type="number" min="-180" max="180" value="' +
              Math.round(l.rot) +
              '">',
          )
        : sect(
            "Typography",
            "text",
            '<input id="content" class="field" value="' +
              esc(l.text) +
              '" maxlength="120" aria-label="Layer text"><label class="label" for="font">Typeface</label><select id="font" class="field">' +
              options({ ...fonts, ...ownFonts() }, l.font) +
              '<option value="+">Import font file…</option>' +
              '</select><div class="twocol"><label><span class="label">Warp</span><select class="field" id="warp">' +
              options({ straight: "Straight", arch: "Arch", wave: "Wave", bend: "Bend", crest: "Crest" }, l.warp) +
              '</select></label><label><span class="label">Rotation °</span><input id="rot" class="field" type="number" min="-180" max="180" value="' +
              Math.round(l.rot) +
              '"></label></div>',
          );
    html += sect(
      "Depth stack",
      "layers",
      '<div class="stacklist">' +
        l.stack
          .map(
            (s, i) =>
              '<button class="stackrow' + (i === at ? " sel" : "") + '" data-slab="' + i + '"><i class="dotmat" style="background:' +
              s.front.color + '"></i><span>' + slabName(l, i) + '</span><span class="grow"></span><span class="mini">' +
              (s.offset ? (s.offset > 0 ? "+" : "−") + Math.abs(s.offset) + (s.offset > 0 ? " wide · " : " inset · ") : "") + s.depth + " deep</span></button>",
          )
          .join("") +
        '</div><div class="map-actions"><button class="map-btn" id="slabAdd"' +
        (l.stack.length >= sculpt.maxSlabs ? " disabled" : "") +
        '>Add outline layer</button><button class="map-btn" id="slabDel"' +
        (at ? "" : " disabled") +
        ">Remove</button></div>" +
        scoped(
          "slab",
          slider("offset", at ? "Outline width" : "Grow or shrink", slab, -20, 60, " px", 0.5) +
            slider("depth", "Extrusion", slab, 0, 120, " px", 0.5) +
            slider("bevel", "Bevel width", slab, 0, 20, " px", 0.5),
        ) +
        '<label class="label" for="profile">Bevel profile</label><select id="profile" class="field">' +
        options(sculpt.profiles, slab.profile) +
        "</select>" +
        '<label class="label" style="margin-top:12px">Line and highlight</label>' +
        scoped(
          "slab",
          slider("ring", "Stroke only", slab, 0, 30, " px", 0.5) +
            slider("cut", "Highlight sliver", slab, 0, 30, " px", 0.5) +
            slider("cutAngle", "Sliver faces", slab, -180, 180, "°", 1, -135),
        ) +
        '<p class="hint">Stroke only keeps a line along the edge: an inline when the layer sits inside the face, a hollow letter or neon tube when it is the face. A sliver keeps just the side that faces the given direction, for painted highlights.</p><div class="map-actions"><button class="map-btn" id="inlineAdd"' +
        (l.stack.length >= sculpt.maxSlabs ? " disabled" : "") +
        '>Add inline</button><button class="map-btn" id="shineAdd"' +
        (l.stack.length >= sculpt.maxSlabs ? " disabled" : "") +
        ">Add highlight</button></div>",
    );
    const st = l.studs;
    html += sect(
      "Studs",
      "star",
      '<select id="studPick" class="field" aria-label="Studs">' +
        options({ none: "None", ...gl.studKinds }, st?.kind || "none") +
        "</select>" +
        (st
          ? scoped(
              "studs",
              slider("inset", "In from the edge (0 = middle)", st, 0, 40, " px", 0.5) +
                slider("gap", "Spacing", st, 4, 80, " px", 0.5) +
                slider("size", "Size", st, 1, 30, " px", 0.5),
            ) +
            '<label class="label">Colour</label><div class="colorrow"><input type="color" id="studColor" aria-label="Stud colour" value="' + st.color + '"></div>'
          : '<p class="hint">Marquee bulbs, rivets or stitching set along the letters.</p>'),
    );
    html += sect(
      "Material — " + slabName(l, at).toLowerCase(),
      "material",
      '<div class="seg" style="margin-bottom:10px">' +
        [["front", "Front"], ["bevelMat", "Bevel"], ["side", "Side"]]
          .map(([k, n]) => '<button data-slot="' + k + '" class="' + (slotSel === k ? "active" : "") + '">' + n + "</button>")
          .join("") +
        "</div>" +
        (slotSel === "front"
          ? ""
          : '<label class="check fxcheck" style="margin:0 0 10px"><input type="checkbox" id="ownMat"' +
            (own ? " checked" : "") +
            "> Give this surface its own material</label>") +
        (own
          ? '<button id="pickMat" class="matline"><img src="' +
            swatches[mat.id] +
            '" alt=""><span><b>' +
            preset.name +
            "</b><small>" +
            preset.cat +
            '</small></span><span class="grow"></span>' +
            ic("down") +
            '</button><label class="label">Colour</label><div class="colorrow"><input type="color" id="matColor" aria-label="Material colour" value="' +
            mat.color +
            '"></div>' +
            (preset.finish
              ? ""
              : '<label class="label">Gradient to (foot)</label><div class="colorrow"><input type="color" id="matFade" aria-label="Gradient colour at the foot" value="' +
                (mat.fade || mat.color) +
                '"><button class="map-btn" id="fadeOff"' + (mat.fade ? "" : " disabled") + ">No gradient</button></div>" +
                '<label class="label">Colour ramp</label><div class="colorrow ramprow">' +
                (mat.ramp || []).map((c, i) => '<input type="color" id="ramp' + i + '" aria-label="Ramp colour ' + (i + 1) + '" value="' + c + '">').join("") +
                '<button class="map-btn" id="rampAdd"' + ((mat.ramp?.length || 0) >= 6 ? " disabled" : "") + ">" + (mat.ramp ? "+" : "Add ramp") + "</button>" +
                (mat.ramp ? '<button class="map-btn" id="rampDel">−</button>' : "") + "</div>" +
                (mat.ramp ? scoped("mat", slider("rampAngle", "Ramp direction", mat, -180, 180, "°")) : "")) +
            scoped(
              "mat",
              (preset.finish
                ? ""
                : slider("metal", "Metal", mat, 0, 100, "%") + slider("rough", "Roughness", mat, 0, 100, "%")),
            ) +
            '<label class="label" for="grainPick">Surface texture</label><select id="grainPick" class="field">' +
            options(grainNames, mat.texture) +
            "</select>" +
            (mat.texture === "none" ? "" : scoped("mat", slider("grain", "Texture strength", mat, 0, 100, "%")))
          : '<p class="hint">Matches the front material.</p>') +
        (own && mat.look
          ? '<p class="hint">This surface has a custom look' + (mat.look.glsl ? " with its own shader" : "") +
            '.</p><button class="map-btn" id="lookDrop">Remove custom look</button>'
          : ""),
    );
    html += sect(
      "Appearance",
      "sliders",
      slider("glow", "Glow", l, 0, 100, "%") +
        '<label class="label">Glow color</label><div class="colorrow"><input id="glowColor" type="color" aria-label="Glow color" value="' +
        (l.glowColor || l.stack[0].front.color) +
        '"><button class="map-btn" id="glowAuto"' + (l.glowColor ? "" : " disabled") + '>Match material</button></div>' +
        slider("flare", "Lens flare", l, 0, 100, "%"),
    );
    html += sect(
      "Transform",
      "frame",
      slider("width", "Width", l, 60, 1600, " px") +
        slider("slant", "Slant", l, -50, 50, "%") +
        slider("lift", "Lift off the surface", l, 0, 300, " px") +
        '<label class="check fxcheck" style="margin:0 0 10px" title="Ignore layers underneath: height comes from lift alone"><input type="checkbox" id="grounded"' +
        (l.grounded ? " checked" : "") + "> Stay on the board</label>" +
        slider("tiltX", "Tilt back / forward", l, -60, 60, "°") +
        slider("tiltY", "Turn left / right", l, -60, 60, "°"),
    );
  } else
    html +=
      '<div class="sect"><button class="widebtn" id="firstAdd">' +
      ic("plus") +
      "Add text layer</button></div>";
  const pos = $("#inspector .inspectbody")?.scrollTop || 0;
  $("#inspector").innerHTML =
    head("Inspector", "sliders", "inspclose") +
    '<div class="inspectbody">' +
    html +
    "</div>";
  $("#inspector .inspectbody").scrollTop = pos;
  $("#inspclose").onclick = () => $("#inspector").classList.remove("open");
  document.querySelectorAll("[data-tab]").forEach(
    (b) =>
      (b.onclick = () => {
        inspect = b.dataset.tab;
        inspectorUI();
      }),
  );
  if ($("#firstAdd")) $("#firstAdd").onclick = add;
  if (inspect === "effects") {
    bindEffects();
    return;
  }
  const states = { camera: doc.camera, env: doc.env, light: doc.light };
  if (inspect === "canvas") {
    $("#scenePick").onchange = (e) => {
      if (e.target.value === "image" && !doc.bgImage) {
        e.target.value = doc.scene;
        return $("#bgFile").click();
      }
      commit(() => (doc.scene = e.target.value));
    };
    if ($("#scriptRun")) {
      $("#scriptRun").onclick = () => {
        allowScript(doc.script, !scriptAllowed(doc.script));
        refresh();
      };
      $("#scriptDrop").onclick = () => commit(() => delete doc.script);
    }
    bindColor("bgColor", (v) => (doc.bg = v));
    bindColor("keyColor", (v) => (doc.light.keyColor = v));
    bindColor("rimColor", (v) => (doc.light.rimColor = v));
    $("#bgPick").onclick = () => $("#bgFile").click();
    $("#bgFile").onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file) return;
      try {
        const image = await readBackground(file);
        commit(() => {
          doc.bgImage = image;
          doc.scene = "image";
        });
      } catch {
        toast("Choose a PNG, JPEG or WebP image");
      }
    };
    $("#envPick").onchange = (e) => commit(() => (doc.env.preset = e.target.value));
    $("#camReset").onclick = () => commit(() => (doc.camera = { ...defaultCamera }));
    $("#camFront").onclick = () => commit(() => Object.assign(doc.camera, { yaw: 0, pitch: 0 }));
  } else if (l) {
    const slab = slabOf(l),
      at = l.stack.indexOf(slab);
    Object.assign(states, { slab, mat: slab[slotSel] || slab.front });
    document.querySelectorAll("[data-slab]").forEach(
      (b) =>
        (b.onclick = () => {
          slabSel = +b.dataset.slab;
          inspectorUI();
          if (panel === "materials") tilesUI();
        }),
    );
    document.querySelectorAll("[data-slot]").forEach(
      (b) =>
        (b.onclick = () => {
          slotSel = b.dataset.slot;
          inspectorUI();
          if (panel === "materials") tilesUI();
        }),
    );
    $("#slabAdd").onclick = () =>
      commit(() => {
        const last = l.stack.at(-1);
        delete l.style;
        l.stack.push(sculpt.slab(Math.min(60, last.offset + 5), 8, 2, "round", matOf(l.stack.length % 2 ? "gold" : "onyx")));
        slabSel = l.stack.length - 1;
        slotSel = "front";
      });
    $("#slabDel").onclick = () =>
      commit(() => {
        delete l.style;
        l.stack.splice(at, 1);
        slabSel = Math.max(0, at - 1);
      });
    $("#profile").onchange = (e) => commit(() => (slab.profile = e.target.value));
    if ($("#grounded"))
      $("#grounded").onchange = (e) =>
        commit(() => {
          if (e.target.checked) l.grounded = true;
          else delete l.grounded;
        });
    if ($("#ownMat"))
      $("#ownMat").onchange = (e) =>
        commit(() => {
          delete l.style;
          if (e.target.checked) slab[slotSel] = structuredClone(slab.front);
          else delete slab[slotSel];
        });
    bindColor("matColor", (v) => ((slab[slotSel] || slab.front).color = v), () => layersUI());
    if ($("#lookDrop")) $("#lookDrop").onclick = () => commit(() => delete (slab[slotSel] || slab.front).look);
    bindColor("matFade", (v) => ((slab[slotSel] || slab.front).fade = v), () => inspectorUI());
    if ($("#fadeOff")) $("#fadeOff").onclick = () => commit(() => delete (slab[slotSel] || slab.front).fade);
    if ($("#rampAdd")) {
      const m = slab[slotSel] || slab.front;
      $("#rampAdd").onclick = () =>
        commit(() => {
          if (m.ramp) m.ramp.push(m.ramp.at(-1));
          else Object.assign(m, { ramp: [m.color, m.fade || hexMix(m.color, "#000000", 0.5)], rampAngle: 0 });
        });
      if ($("#rampDel"))
        $("#rampDel").onclick = () =>
          commit(() => {
            if (m.ramp.length > 2) m.ramp.pop();
            else {
              delete m.ramp;
              delete m.rampAngle;
            }
          });
      (m.ramp || []).forEach((_, i) => bindColor("ramp" + i, (v) => (m.ramp[i] = v)));
    }
    const carved = (extra) =>
      commit(() => {
        delete l.style;
        const face = sculpt.faceIndex(l);
        l.stack.splice(face, 0, { ...sculpt.slab(-6, 2.5, 0, "round", matOf("matte", "#ffffff")), ...extra });
        slabSel = face;
        slotSel = "front";
      });
    $("#inlineAdd").onclick = () => carved({ ring: 3 });
    $("#shineAdd").onclick = () => carved({ offset: -5, cut: 5, cutAngle: -135 });
    $("#studPick").onchange = (e) =>
      commit(() => {
        if (e.target.value === "none") delete l.studs;
        else
          l.studs = {
            ...(e.target.value === "bulb" ? { inset: 0, gap: 24, size: 12, color: "#fff1c4" }
              : e.target.value === "rivet" ? { inset: 7, gap: 28, size: 8, color: "#e6e9ee" }
              : { inset: 7, gap: 14, size: 8, color: "#ffffff" }),
            kind: e.target.value,
          };
      });
    bindColor("studColor", (v) => (l.studs.color = v));
    if (l.studs) states.studs = l.studs;
    if ($("#grainPick"))
      $("#grainPick").onchange = (e) =>
        commit(() => {
          const m = slab[slotSel] || slab.front;
          m.texture = e.target.value;
          if (m.texture !== "none" && !m.grain) m.grain = 60;
        });
    if ($("#pickMat"))
      $("#pickMat").onclick = () => {
        panel = "materials";
        query = "";
        filter = "All materials";
        navUI();
        libraryUI();
        $("#library").classList.add("open");
        $("#inspector").classList.remove("open");
        $("#search").focus();
      };
    bindColor("glowColor", (v) => (l.glowColor = v), () => inspectorUI());
    $("#glowAuto").onclick = () => commit(() => (l.glowColor = ""));
    $("#rot").onchange = (e) =>
      commit(() => (l.rot = clamp(Number(e.target.value) || 0, -180, 180)));
    if (l.kind === "shape")
      $("#shapePick").onchange = (e) =>
        commit(() => {
          l.shape = e.target.value;
          l.ratio = shapeRatios[l.shape];
        });
    else {
      const content = $("#content");
      content.onfocus = () => (content.dataset.before = snapshot());
      content.oninput = () => {
        if (content.dataset.before) {
          remember();
          delete content.dataset.before;
        }
        l.text = content.value;
        layersUI();
        redraw();
        save();
      };
      content.onkeydown = (e) => {
        if (e.key === "Enter") content.blur();
      };
      $("#font").onchange = (e) => {
        if (e.target.value !== "+") return commit(() => (l.font = e.target.value));
        e.target.value = l.font;
        const pick = Object.assign(document.createElement("input"), { type: "file", accept: ".ttf,.otf,.woff" });
        pick.onchange = () => pick.files[0] && importFont(pick.files[0]);
        pick.click();
      };
      $("#warp").onchange = (e) => commit(() => (l.warp = e.target.value));
    }
  }
  document
    .querySelectorAll("[data-slider]")
    .forEach((b) => bindSlider(b, states[b.dataset.scope] || l));
}
// Backgrounds are stored in the project, so keep them small.
async function readBackground(file) {
  const image = await createImageBitmap(file),
    cv = canvasOf(W, H),
    c = cv.getContext("2d"),
    k = Math.max(W / image.width, H / image.height);
  c.drawImage(image, (W - image.width * k) / 2, (H - image.height * k) / 2, image.width * k, image.height * k);
  // Undo keeps whole-project snapshots, so the picture has to stay light.
  for (const q of [0.85, 0.7, 0.5, 0.32]) {
    const url = cv.toDataURL("image/jpeg", q);
    if (url.length < 400000) return url;
  }
  throw Error("Too large");
}
function setMode(m) {
  mode = m;
  toolsUI();
  if (inspect === "effects" || m === "bloom" || m === "flare") {
    inspect = "effects";
    inspectorUI();
  }
  redraw();
}
function bindEffects() {
  const fx = doc.fx;
  document.querySelectorAll("[data-slider]").forEach((b) => bindSlider(b, fx));
  for (const id of ["fxOn", "brushSparkle"])
    $("#" + id).onchange = (e) => commit(() => (fx[id] = e.target.checked));
  $("#brushAuto").onchange = (e) =>
    commit(() => (fx.brushColor = e.target.checked ? "" : "#fff1c4"));
  for (const id of ["glowColor", "brushColor", "raysColor", "flareColor"])
    bindColor(id, (v) => (fx[id] = v));
  $("#flareTool").onclick = () => setMode(mode === "flare" ? "pointer" : "flare");
  $("#clearFlares").onclick = () => commit(() => (fx.flares = []));
  $("#brushTool").onclick = () => setMode(mode === "bloom" ? "pointer" : "bloom");
  $("#clearSpots").onclick = () => commit(() => (fx.spots = []));
  document.querySelectorAll("[data-bloomsrc]").forEach(
    (b) => (b.onclick = () => commit(() => (fx.bloomSource = b.dataset.bloomsrc))),
  );
}
function bindSlider(b, state) {
  let editing = false;
  b.oninput = () => {
    if (!editing) remember();
    editing = true;
    adjustingSlider = true;
    const k = b.dataset.slider;
    state[k] = Number(b.value);
    $("#" + k + "val").textContent = b.value + b.dataset.unit;
    b.style.setProperty(
      "--pct",
      ((b.value - b.min) / (b.max - b.min)) * 100 + "%",
    );
    redraw();
    save();
  };
  b.onchange = b.onblur = () => {
    if (editing) {
      editing = false;
      adjustingSlider = false;
      redraw();
    }
  };
}

function refresh() {
  showFonts();
  headerUI();
  navUI();
  libraryUI();
  layersUI();
  inspectorUI();
  redraw();
}
function add() {
  if (doc.layers.length >= 50) return toast("This project has 50 layers");
  commit(() => {
    const l = layer("Text", "Racing", "gold", 600, 450, 440);
    doc.layers.push(l);
    doc.selected = l.id;
    inspect = "layer";
    slabSel = 0;
    slotSel = "front";
  });
  focusText();
}
function del() {
  if (current())
    commit(() => {
      const i = doc.layers.indexOf(current());
      doc.layers.splice(i, 1);
      doc.selected = doc.layers[Math.min(i, doc.layers.length - 1)]?.id || null;
    });
}
function duplicate() {
  if (!current() || doc.layers.length >= 50) return;
  commit(() => {
    const l = structuredClone(current());
    l.id = uid();
    l.x = clamp(l.x + 22, -W, W * 2);
    l.y = clamp(l.y + 22, -H, H * 2);
    doc.layers.splice(doc.layers.indexOf(current()) + 1, 0, l);
    doc.selected = l.id;
  });
}
function reorder(delta) {
  const i = doc.layers.indexOf(current()),
    j = i + delta;
  if (i < 0 || j < 0 || j >= doc.layers.length) return;
  commit(() => {
    [doc.layers[i], doc.layers[j]] = [doc.layers[j], doc.layers[i]];
  });
}
function closePop() {
  $(".pop")?.remove();
}
function menu(anchor, items) {
  closePop();
  const p = document.createElement("div");
  p.className = "pop";
  p.innerHTML = items
    .map(
      ([k, n, fn, disabled], i) =>
        '<button data-index="' +
        i +
        '" ' +
        (disabled ? "disabled" : "") +
        ">" +
        ic(k) +
        n +
        "</button>",
    )
    .join("");
  document.body.append(p);
  const rect = anchor.getBoundingClientRect();
  p.style.left = Math.min(rect.left, innerWidth - p.offsetWidth - 8) + "px";
  p.style.top =
    (rect.bottom + p.offsetHeight + 8 > innerHeight
      ? rect.top - p.offsetHeight - 3
      : rect.bottom + 3) + "px";
  p.querySelectorAll("button").forEach(
    (b) =>
      (b.onclick = () => {
        closePop();
        items[+b.dataset.index][2]();
      }),
  );
}
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".pop,#proj,#layerMore")) closePop();
});
let focusBefore;
function closeModal() {
  $("#overlay").innerHTML = "";
  focusBefore?.focus?.();
}
function modal(title, body) {
  closePop();
  focusBefore = document.activeElement;
  $("#overlay").innerHTML =
    '<div class="shade"><section role="dialog" aria-modal="true" aria-label="' +
    esc(title) +
    '" class="modal"><div class="modaltitle">' +
    title +
    '<span class="grow"></span>' +
    ib("closemodal", "close", "Close") +
    "</div>" +
    body +
    "</section></div>";
  $("#closemodal").onclick = closeModal;
  $(".shade").onclick = (e) => {
    if (e.target === e.currentTarget) closeModal();
  };
  $("#closemodal").focus();
}
function help() {
  modal(
    "Keyboard shortcuts",
    '<div class="helpgrid">' +
      [
        ["Undo", "⌘ / Ctrl Z"],
        ["Redo", "⇧ ⌘ / Ctrl Z"],
        ["Duplicate layer", "⌘ / Ctrl D"],
        ["Delete layer", "Delete"],
        ["Move layer", "Arrow keys"],
        ["Move by 10 px", "Shift + arrow"],
        ["Select / pan / orbit", "V / H / O"],
        ["Orbit the camera", "⌥ / Alt drag"],
        ["Place lens flares", "F"],
        ["Bloom brush", "B"],
        ["Brush size", "[ / ]"],
        ["Remove bloom spot", "⌥ / Alt click"],
        ["Fit artboard", "0"],
        ["Edit text", "Double-click text"],
        ["Save project file", "⌘ / Ctrl S"],
      ]
        .map(([a, b]) => "<span>" + a + "</span><kbd>" + b + "</kbd>")
        .join("") +
      "</div>",
  );
}
const repoUrl = "https://github.com/vik144/typeforge";
const remixPrompt =
  "Fork " + repoUrl + " and help me remix Typeforge, an open-source (MIT) 3D lettering studio that builds to a single offline HTML file.\n\n" +
  "1. Clone the repo. Read AGENTS.md first: it maps the source files, the build order and the rules for safe changes. AGENT-GUIDE.md documents the project format.\n" +
  "2. Make changes in work/ only. Never edit outputs/Typeforge.html by hand.\n" +
  "3. Rebuild with `python3 work/build.py` (run `npm install` in work/engine first) and check with `node work/test/gl.cjs`.\n" +
  "4. Keep older .typeforge project files opening, and only add fonts or assets you are allowed to redistribute.\n\n" +
  "My remix idea: [describe what you want to change or add]";
function remix() {
  modal(
    "Remix with AI",
    '<p class="remixlead">Typeforge is open source under the MIT license. Copy this prompt into Claude or any coding agent to fork the <a href="' +
      repoUrl + '" target="_blank" rel="noopener">GitHub repo</a> and build your own version.</p>' +
      '<label class="label" for="remixPrompt">Prompt</label><textarea id="remixPrompt" class="field remixprompt" spellcheck="false">' +
      esc(remixPrompt) +
      '</textarea><div class="remixacts"><a class="ghostlink" href="' + repoUrl + '" target="_blank" rel="noopener">' +
      ic("fork") + 'Fork on GitHub</a><button class="primary" id="copyRemix">' + ic("copy") + "Copy prompt</button></div>",
  );
  $(".modal").classList.add("wide");
  $("#copyRemix").onclick = async () => {
    const box = $("#remixPrompt");
    try {
      await navigator.clipboard.writeText(box.value);
    } catch {
      box.select();
      if (!document.execCommand("copy")) return toast("Select the prompt and copy it");
    }
    toast("Prompt copied");
  };
}
function rename() {
  modal(
    "Rename project",
    '<label class="label" for="newname">Project name</label><input id="newname" class="field" maxlength="64" value="' +
      esc(doc.name) +
      '"><button class="primary" id="dorename">Save name</button>',
  );
  $("#newname").focus();
  $("#newname").select();
  $("#dorename").onclick = () => {
    const n = $("#newname").value.trim();
    if (!n) return $("#newname").focus();
    commit(() => (doc.name = n));
    closeModal();
  };
  $("#newname").onkeydown = (e) => {
    if (e.key === "Enter") $("#dorename").click();
  };
}
async function download(blob, ext) {
  const name =
    (doc.name.replace(/[^\p{L}\p{N} _.-]/gu, "").trim() || "Typeforge") +
    "." +
    ext;
  const a = document.createElement("a"),
    url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
async function saveFile() {
  try {
    await download(
      new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }),
      "typeforge",
    );
  } catch {
    toast("Could not save the project file");
  }
}
function exportUI() {
  modal(
    "Export artwork",
    '<img class="exportprev" id="exportprev" alt="Export preview"><div class="twocol"><label><span class="label">Format</span><select id="format" class="field"><option>PNG</option><option>JPEG</option></select></label><label><span class="label">Resolution</span><select id="scale" class="field"><option value="1">1200 × 900</option><option value="2">2400 × 1800</option></select></label></div><label class="check"><input id="alpha" type="checkbox"> Transparent background</label><button class="primary" id="download">' +
      ic("export") +
      "Download image</button>",
  );
  const preview = () => {
    let p = canvasOf(360, 270),
      c = p.getContext("2d");
    if ($("#format").value === "JPEG") {
      c.fillStyle = "white";
      c.fillRect(0, 0, 360, 270);
    }
    c.scale(0.3, 0.3);
    const tmp = canvasOf(W, H);
    drawArt(tmp.getContext("2d"), doc, $("#alpha").checked);
    c.drawImage(tmp, 0, 0);
    $("#exportprev").src = p.toDataURL();
  };
  $("#alpha").checked = doc.scene === "clear";
  $("#alpha").onchange = preview;
  $("#format").onchange = () => {
    const jpg = $("#format").value === "JPEG";
    $("#alpha").disabled = jpg;
    if (jpg) $("#alpha").checked = false;
    preview();
  };
  preview();
  $("#download").onclick = () => {
    const n = +$("#scale").value,
      jpg = $("#format").value === "JPEG",
      clear = $("#alpha").checked,
      cv = canvasOf(W * n, H * n),
      c = cv.getContext("2d");
    c.scale(n, n);
    drawArt(c, doc, clear);
    if (jpg) {
      c.globalCompositeOperation = "destination-over";
      c.fillStyle = "white";
      c.fillRect(0, 0, W, H);
    }
    $("#download").disabled = true;
    cv.toBlob(
      async (b) => {
        try {
          if (!b) throw Error();
          if (await download(b, jpg ? "jpg" : "png")) {
            closeModal();
            toast("Artwork exported");
          }
        } catch {
          toast("Could not export the image");
        } finally {
          if ($("#download")) $("#download").disabled = false;
        }
      },
      jpg ? "image/jpeg" : "image/png",
      0.95,
    );
  };
}
function resetView() {
  zoom = 1;
  pan = { x: 0, y: 0 };
  frame();
}
function toolsUI() {
  $("#toolbar").innerHTML =
    ib(
      "pointer",
      "pointer",
      "Select and move text (V)",
      mode === "pointer" ? "on" : "",
    ) +
    ib("hand", "hand", "Pan (H)", mode === "hand" ? "on" : "") +
    ib("orbit", "orbit", "Orbit camera (O)", mode === "orbit" ? "on" : "") +
    ib("flareBtn", "star", "Place lens flares (F)", mode === "flare" ? "on" : "") +
    ib("bloomTool", "spark", "Bloom brush (B)", mode === "bloom" ? "on" : "") +
    '<span class="vline"></span>' +
    ib("minus", "minus", "Zoom out") +
    '<button class="zoomlevel mono" id="zoomtext" title="Fit to view"></button>' +
    ib("plus", "plus", "Zoom in") +
    '<span class="vline"></span>' +
    ib("fit", "fit", "Fit artboard (0)");
  $("#pointer").onclick = () => setMode("pointer");
  $("#hand").onclick = () => setMode("hand");
  $("#orbit").onclick = () => setMode(mode === "orbit" ? "pointer" : "orbit");
  $("#flareBtn").onclick = () => setMode(mode === "flare" ? "pointer" : "flare");
  $("#bloomTool").onclick = () => setMode(mode === "bloom" ? "pointer" : "bloom");
  $("#minus").onclick = () => {
    zoom = clamp(zoom / 1.25, 0.3, 4);
    frame();
  };
  $("#plus").onclick = () => {
    zoom = clamp(zoom * 1.25, 0.3, 4);
    frame();
  };
  $("#zoomtext").onclick = $("#fit").onclick = resetView;
  frame();
}
const hitContext = canvasOf(1, 1).getContext("2d");
function paintSpot(px, py, star) {
  const fx = doc.fx,
    s = {
      ...spotToLocal(px, py, hit(px, py)),
      r: fx.brushSize / 2,
      s: fx.brushStrength / 100,
      color: fx.brushColor,
      star,
    };
  fx.spots.push(s);
  redraw();
  return s;
}
function brushCursor(e) {
  let el = $("#brushCursor");
  if (!el) {
    el = document.createElement("div");
    el.id = "brushCursor";
    el.className = "brushcursor";
    $("#paper").append(el);
  }
  const r = $("#paper").getBoundingClientRect(),
    k = r.width / W / zoom,
    d = doc.fx.brushSize * k * zoom,
    [px, py] = point(e);
  el.style.width = el.style.height = d / zoom + "px";
  el.style.left = px * (r.width / W) / zoom + "px";
  el.style.top = py * (r.height / H) / zoom + "px";
}
function hit(px, py) {
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const l = doc.layers[i];
    if (!l.visible) continue;
    if (!hasArt(l)) continue;
    const mesh = projectLayer(l);
    if (hitContext.isPointInPath(mesh.path, px - l.x, py - l.y)) return l;
  }
  return null;
}
function point(e) {
  const r = $("#canvas").getBoundingClientRect();
  return [
    ((e.clientX - r.left) * W) / r.width,
    ((e.clientY - r.top) * H) / r.height,
  ];
}
function events() {
  $("#canvas").width = W;
  $("#canvas").height = H;
  document
    .querySelectorAll("[data-icon]")
    .forEach((el) => (el.outerHTML = ic(el.dataset.icon)));
  $("#undo").innerHTML = ic("undo");
  $("#redo").innerHTML = ic("redo");
  $("#export").innerHTML = ic("export") + "Export";
  $("#addLayer").innerHTML = ic("plus");
  $("#layerMore").innerHTML = ic("more");
  $("#mobileinsp").innerHTML = ic("sliders");
  $("#mobileinsp").onclick = () => {
    $("#inspector").classList.toggle("open");
    $("#library").classList.remove("open");
  };
  $("#undo").onclick = () => step(false);
  $("#redo").onclick = () => step(true);
  $("#addLayer").onclick = add;
  $("#helpfoot").onclick = help;
  $("#remix").innerHTML = ic("sparkle") + "<span>Remix with AI</span>";
  $("#remix").onclick = remix;
  $("#export").onclick = exportUI;
  $("#proj").onclick = (e) =>
    menu(e.currentTarget, [
      ["edit", "Rename project", rename],
      ["folder", "Open project…", () => $("#openProject").click()],
      ["save", "Save project file", saveFile],
      [
        "spark",
        "Open Crystal Rush sample",
        () => {
          commit(() => {
            doc = validate(structuredClone(crystalRushProject));
            inspect = "layer";
          });
          resetView();
        },
      ],
      [
        "shape",
        "Open Legend badge sample",
        () => {
          commit(() => {
            doc = validate(legendSample());
            inspect = "layer";
          });
          resetView();
        },
      ],
      ...Object.keys(cleanSamples).map((name) => [
        "text",
        "Open " + name + " sample",
        () => {
          commit(() => {
            doc = validate(cleanSample(name));
            inspect = "layer";
          });
          resetView();
        },
      ]),
      [
        "plus",
        "New composition",
        () => {
          commit(() => {
            doc = initial();
            doc.name = "Untitled";
            doc.layers = [layer("Type", "Racing", "chrome", 600, 450, 720)];
            doc.selected = doc.layers[0].id;
          });
          resetView();
        },
      ],
    ]);
  $("#openProject").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 1000000) throw Error();
      const p = validate(JSON.parse(await file.text()));
      if (p.script && !scriptAllowed(p.script) &&
        confirm("This project includes a model script: code that runs in this page to build its 3D model.\n\nRun it only if you trust where the file came from. Cancel opens the project without running the script."))
        allowScript(p.script);
      commit(() => (doc = p));
      resetView();
    } catch {
      toast("Choose a valid Typeforge project file");
    }
  };
  $("#layerMore").onclick = (e) => {
    let i = doc.layers.indexOf(current());
    menu(e.currentTarget, [
      ["copy", "Duplicate layer", duplicate, i < 0 || doc.layers.length >= 50],
      [
        "up",
        "Bring forward",
        () => reorder(1),
        i < 0 || i === doc.layers.length - 1,
      ],
      ["down", "Send backward", () => reorder(-1), i <= 0],
      ["trash", "Delete layer", del, i < 0],
    ]);
  };
  $("#stage").onpointerdown = (e) => {
    if (e.target.closest(".toolbar") || e.button !== 0) return;
    $("#library").classList.remove("open");
    $("#inspector").classList.remove("open");
    if (mode === "hand")
      drag = { kind: "pan", x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    else if (mode === "orbit" || (mode === "pointer" && e.altKey))
      drag = { kind: "orbit", x: e.clientX, y: e.clientY, yaw: doc.camera.yaw, pitch: doc.camera.pitch, started: false };
    else if (mode === "flare") {
      const [px, py] = point(e),
        fx = doc.fx;
      if (e.shiftKey) return commit(() => Object.assign(fx, { raysX: Math.round(clamp(px, 0, W)), raysY: Math.round(clamp(py, 0, H)), raysAmount: fx.raysAmount || 60, fxOn: true }));
      if (e.altKey) {
        let best = -1,
          dist = 40;
        fx.flares.forEach((f, i) => {
          const d = Math.hypot(f.x - px, f.y - py);
          if (d < dist) [best, dist] = [i, d];
        });
        if (best >= 0) commit(() => fx.flares.splice(best, 1));
        return;
      }
      if (fx.flares.length >= 24) return toast("Flare limit reached — clear some first");
      return commit(() => {
        fx.fxOn = true;
        fx.flares.push({ x: Math.round(px), y: Math.round(py), r: fx.flareSize, s: fx.flareStrength / 100, color: fx.flareColor });
      });
    } else if (mode === "bloom") {
      const [px, py] = point(e),
        fx = doc.fx;
      if (e.altKey) {
        let best = -1,
          dist = Infinity;
        fx.spots.forEach((s, i) => {
          const q = spotWorld(s, doc);
          const d = q ? Math.hypot(q[0] - px, q[1] - py) : Infinity;
          if (d < Math.max(12, s.r * 0.6) && d < dist) [best, dist] = [i, d];
        });
        if (best >= 0) commit(() => fx.spots.splice(best, 1));
        return;
      }
      if (fx.spots.length >= 600) return toast("Spot limit reached — clear some first");
      remember();
      if (!fx.fxOn) fx.fxOn = true;
      const first = paintSpot(px, py, fx.brushSparkle);
      drag = { kind: "brush", lx: px, ly: py, first, moved: false };
    } else {
      let l = hit(...point(e));
      if (!l) return;
      select(l.id);
      drag = {
        kind: "layer",
        id: l.id,
        x: e.clientX,
        y: e.clientY,
        px: l.x,
        py: l.y,
        top: projectLayer(l).top,
        grab: fromArtboard(viewOf(doc), ...point(e), projectLayer(l).top),
        started: false,
      };
    }
    $("#stage").setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  $("#stage").onpointermove = (e) => {
    if (mode === "bloom") brushCursor(e);
    if (drag?.kind === "brush") {
      const [px, py] = point(e),
        step = Math.max(6, doc.fx.brushSize * 0.3);
      if (Math.hypot(px - drag.lx, py - drag.ly) < step) return;
      if (!drag.moved) {
        drag.moved = true;
        drag.first.star = false;
      }
      if (doc.fx.spots.length < 600) paintSpot(px, py, false);
      drag.lx = px;
      drag.ly = py;
      return;
    }
    if (!drag) return;
    let dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (drag.kind === "pan") {
      pan = { x: drag.px + dx, y: drag.py + dy };
      frame();
    } else {
      if (!drag.started) {
        if (Math.hypot(dx, dy) < 2) return;
        remember();
        drag.started = true;
      }
      if (drag.kind === "orbit") {
        doc.camera.yaw = Math.round(clamp(drag.yaw - dx * 0.25, -70, 70));
        doc.camera.pitch = Math.round(clamp(drag.pitch + dy * 0.25, -70, 70));
        return redraw();
      }
      // Follow the pointer across the plane the layer's face lies in.
      const l = current(),
        at = fromArtboard(viewOf(doc), ...point(e), drag.top);
      l.x = clamp(drag.px + at[0] - drag.grab[0], -W, 2 * W);
      l.y = clamp(drag.py + at[1] - drag.grab[1], -H, 2 * H);
      redraw();
    }
  };
  $("#stage").onpointerleave = () => $("#brushCursor")?.remove();
  $("#stage").onpointerup = $("#stage").onpointercancel = () => {
    if (drag?.kind === "brush") {
      save();
      inspectorUI();
      redraw();
    }
    const orbited = drag?.kind === "orbit" && drag.started;
    if (drag?.started) save();
    drag = null;
    if (orbited && inspect === "canvas") inspectorUI();
    redraw();
  };
  $("#stage").ondblclick = (e) => {
    if (!e.target.closest(".toolbar") && mode === "pointer" && hit(...point(e)))
      focusText();
  };
  document.addEventListener("keydown", (e) => {
    if ($("#overlay").children.length) {
      if (e.key === "Escape") closeModal();
      if (e.key === "Tab") {
        const f = [
          ...document.querySelectorAll(
            ".modal button:not(:disabled),.modal input:not(:disabled),.modal select:not(:disabled)",
          ),
        ];
        if (
          (e.shiftKey && document.activeElement === f[0]) ||
          (!e.shiftKey && document.activeElement === f.at(-1))
        ) {
          e.preventDefault();
          (e.shiftKey ? f.at(-1) : f[0]).focus();
        }
      }
      return;
    }
    if (e.key === "Escape") {
      closePop();
      $("#library").classList.remove("open");
      $("#inspector").classList.remove("open");
      return;
    }
    if (e.target.matches("input,textarea,select")) return;
    const mod = e.metaKey || e.ctrlKey,
      k = e.key.toLowerCase();
    if (mod && ["z", "d", "s", "y"].includes(k)) {
      e.preventDefault();
      if (k === "z" || k === "y") step(k === "y" || e.shiftKey);
      if (k === "d") duplicate();
      if (k === "s") saveFile();
      return;
    }
    if (mod || e.altKey) return;
    if (k === "delete" || k === "backspace") {
      e.preventDefault();
      del();
    }
    if (k === "v" || k === "h") setMode(k === "v" ? "pointer" : "hand");
    if (k === "b") setMode(mode === "bloom" ? "pointer" : "bloom");
    if (k === "o") setMode(mode === "orbit" ? "pointer" : "orbit");
    if (k === "f") setMode(mode === "flare" ? "pointer" : "flare");
    if ((k === "[" || k === "]") && mode === "bloom") {
      doc.fx.brushSize = clamp(doc.fx.brushSize * (k === "]" ? 1.15 : 1 / 1.15), 10, 300) | 0;
      save();
      if (inspect === "effects") inspectorUI();
      $("#brushCursor")?.remove();
    }
    if (k === "0") resetView();
    if (k === "?") help();
    if (k.startsWith("arrow") && current()) {
      e.preventDefault();
      const d = e.shiftKey ? 10 : 1;
      commit(() => {
        const l = current();
        l.x = clamp(
          l.x + ({ arrowleft: -d, arrowright: d }[k] || 0),
          -W,
          W * 2,
        );
        l.y = clamp(l.y + ({ arrowup: -d, arrowdown: d }[k] || 0), -H, H * 2);
      });
    }
  });
  new ResizeObserver(frame).observe($("#area"));
}
async function start() {
  await Promise.all(
    Object.keys(fonts).map((f) => document.fonts.load("100px " + f)),
  );
  mats.forEach((m) => (swatches[m.id] = gl.swatch(matOf(m.id))));
  swatches[customCapture.id] = captureSwatch(customCapture);
  events();
  toolsUI();
  refresh();
}
const ready = start();
