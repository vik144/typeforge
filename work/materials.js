// Physically based presets rendered on the GPU, alongside the illustrated
// matcap finishes from matcap.js. A material on a layer is a small record:
//   { id, color, metal, rough, texture, grain, fade }
// `fade` is optional: a second colour the surface runs to at its foot.
// `ramp` is optional: two to six colours spread across the lettering at
// `rampAngle` (0 top to foot, 90 left to right), in place of colour and fade.
// `look` is optional: a custom finish, { coat, irid, glass, emit, emitColor,
// sheen, sheenColor, reflect, glsl }.
// The preset supplies everything else (clear coat, iridescence, glass, glow).
const pbrPresets = [
  // id, name, category, colour, metal, rough, extras
  ["gold", "Polished gold", "Metal", "#ffc24d", 100, 16, {}],
  ["rose-gold", "Rose gold", "Metal", "#f2a58c", 100, 20, {}],
  ["chrome", "Mirror chrome", "Metal", "#f1f4f8", 100, 4, {}],
  ["steel", "Brushed steel", "Metal", "#b4bcc6", 100, 36, { texture: "brushed", grain: 55 }],
  ["bronze", "Antique bronze", "Metal", "#b07a45", 100, 42, {}],
  ["gunmetal", "Gunmetal", "Metal", "#59616d", 100, 30, {}],
  ["onyx", "Black chrome", "Metal", "#23262d", 100, 10, { coat: 1 }],
  ["anodized", "Anodized violet", "Metal", "#7d5cff", 100, 28, {}],
  ["holo", "Holographic foil", "Holographic", "#f4f4ff", 100, 14, { irid: 1 }],
  ["aurora", "Aurora chrome", "Holographic", "#9fe8ff", 100, 8, { irid: 0.7 }],
  ["pearl", "Pearl", "Holographic", "#f6f0ea", 0, 22, { irid: 0.55, coat: 1 }],
  ["candy", "Candy lacquer", "Gloss", "#ff3d8e", 0, 24, { coat: 1 }],
  ["ruby", "Ruby enamel", "Gloss", "#d3122f", 20, 16, { coat: 1 }],
  ["amethyst", "Amethyst enamel", "Gloss", "#8d3fe0", 20, 16, { coat: 1 }],
  ["sapphire", "Sapphire paint", "Gloss", "#1b5cff", 55, 30, { coat: 1 }],
  ["emerald", "Emerald paint", "Gloss", "#0f9d58", 55, 30, { coat: 1 }],
  ["ivory", "Ivory ceramic", "Gloss", "#f3ede2", 0, 14, { coat: 0.6 }],
  ["glass", "Clear glass", "Glass", "#dff4ff", 0, 3, { glass: 0.72 }],
  ["smoke", "Smoked glass", "Glass", "#4b5568", 0, 4, { glass: 0.5 }],
  ["neon", "Neon tube", "Light", "#39f5ff", 0, 40, { emit: 1.6 }],
  ["lava", "Molten core", "Light", "#ff7a1a", 0, 60, { emit: 1.1, texture: "lava", grain: 80 }],
  ["matte", "Matte plastic", "Matte", "#e9e6f2", 0, 62, {}],
  ["rubber", "Soft rubber", "Matte", "#2b2c33", 0, 88, {}],
  ["wood", "Stained wood", "Matte", "#8a5a34", 0, 58, { texture: "brushed", grain: 70 }],
].map(([id, name, cat, color, metal, rough, extra]) => ({
  id, name, cat, color, metal, rough, texture: "none", grain: 0, coat: 0, irid: 0,
  glass: 0, emit: 0, ...extra,
}));
const mats = [
  ...pbrPresets,
  ...capturePresets.map((m) => ({ ...m, cat: "Illustrated", color: m.colors[1] })),
];
const bymat = Object.fromEntries([...mats, { ...customCapture, color: "#eeeeee" }].map((m) => [m.id, m]));
const grainNames = {
  none: "None", brushed: "Brushed", scratch: "Scratched", stone: "Stone", rust: "Rust",
  lava: "Lava cracks", carbon: "Carbon weave", grid: "Grid", hex: "Hex plate",
  sparkle: "Sparkle", facets: "Cut gem facets",
  stripes: "Stripes", lines: "Engraved lines", dots: "Perforated dots", wood: "Wood planks",
};
function matOf(id, color) {
  const p = bymat[id];
  return {
    id, color: color || p.color, metal: p.metal ?? 0, rough: p.rough ?? 0,
    texture: p.texture || "none", grain: p.grain || 0,
  };
}
// A look is a custom finish written for one surface: it overrides what the
// preset decides and may add a GLSL snippet (see gl.js).
const lookRanges = { coat: [0, 1], irid: [0, 1], glass: [0, 1.3], emit: [0, 4], sheen: [0, 1], reflect: [0, 4] };
function validLook(k) {
  if (typeof k !== "object" || Array.isArray(k)) throw Error("Invalid material look");
  for (const [key, v] of Object.entries(k)) {
    const r = lookRanges[key];
    if (r ? !Number.isFinite(v) || v < r[0] || v > r[1]
      : key === "glsl" ? typeof v !== "string" || v.length > 8000
      : !["emitColor", "sheenColor"].includes(key) || !/^#[0-9a-f]{6}$/i.test(v))
      throw Error("Invalid material look");
  }
}
function validMat(m) {
  if (
    !m || !Object.hasOwn(bymat, m.id) || !/^#[0-9a-f]{6}$/i.test(m.color) ||
    !Object.hasOwn(grainNames, m.texture) ||
    ["metal", "rough", "grain"].some((k) => !Number.isFinite(m[k]) || m[k] < 0 || m[k] > 100)
  )
    throw Error("Invalid material");
  if (m.look && !bymat[m.id].finish) validLook(m.look);
  else delete m.look;
  if (!m.fade) delete m.fade;
  else if (!/^#[0-9a-f]{6}$/i.test(m.fade)) throw Error("Invalid material");
  // A ramp is two to six colours spread evenly across the lettering.
  if (!m.ramp || bymat[m.id].finish) {
    delete m.ramp;
    delete m.rampAngle;
  } else if (
    !Array.isArray(m.ramp) || m.ramp.length < 2 || m.ramp.length > 6 || m.ramp.some((c) => !/^#[0-9a-f]{6}$/i.test(c)) ||
    !Number.isFinite((m.rampAngle ??= 0)) || Math.abs(m.rampAngle) > 180
  )
    throw Error("Invalid material");
  if (m.id === customCapture.id) {
    if (typeof m.sphere !== "string" || m.sphere.length !== captureSize ** 2 * 4 || /[^A-Za-z0-9+/]/.test(m.sphere))
      throw Error("Invalid imported sphere");
  } else delete m.sphere;
  return m;
}
// Matcap finishes are drawn from four stops; rebuild them around a new body
// colour so a recoloured finish keeps its light and shadow relationship.
function matPalette(m) {
  const p = bymat[m.id];
  if (m.color.toLowerCase() === p.colors[1].toLowerCase()) return p.colors;
  const c = rgb(m.color),
    hex = (v) => "#" + v.map((x) => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, "0")).join("");
  return [
    hex(c.map((v) => mix(v, 255, 0.82))),
    m.color,
    hex(c.map((v) => v * 0.24)),
    hex(c.map((v) => mix(v, 255, 0.45))),
  ];
}
const hexMix = (a, b, t) => {
  const x = rgb(a), y = rgb(b);
  return "#" + x.map((v, i) => Math.round(mix(v, y[i], t)).toString(16).padStart(2, "0")).join("");
};
