// One-click text styles: a material and palette, an extruded edge, a surface
// grain, an outer glow color and lens flares, applied together to a layer.
// Palettes run light, body, shadow, reflected fill like the material presets.
// Each category is a recipe for the depth stack: the face preset and its
// roughness, the bevel profile, what the second outline is made of, and how
// far the bevel and sides drift toward the palette's light and shadow.
const styleRecipes = {
  Gold: { face: ["gold", 22], profile: "chisel", rim: ["gold", 12], lift: 0.55 },
  Chrome: { face: ["chrome", 5], profile: "step", rim: ["chrome", 8], lift: 0.7 },
  Metal: { face: ["steel", 30], profile: "chisel", rim: ["gunmetal", 26], lift: 0.5 },
  Textured: { face: ["steel", 40], profile: "chisel", rim: ["gunmetal", 30], lift: 0.45 },
  Glossy: { face: ["candy", 18], profile: "round", rim: ["chrome", 8], lift: 0.4, silver: true },
  Neon: { face: ["candy", 14], profile: "round", rim: ["neon", 40], lift: 0.5, glowRim: true },
  Fire: { face: ["bronze", 30], profile: "chisel", rim: ["lava", 60], lift: 0.5, glowRim: true },
  Ice: { face: ["aurora", 8], profile: "cove", rim: ["glass", 4], lift: 0.7 },
};
const textStyles = [
  // name, category, finish, palette, edge, glow color, options
  ["Brick", "Textured", "metal", "f4ffb0 7fb52e 23380c d9f27a", "2c3a10", "8fd23a", {texture: "stone", tex: 45}],
  ["Girls", "Glossy", "metal", "ffe6ff e04ad0 3a0838 ff9cf0", "4a0c45", "ff4fd8", {flare: 25}],
  ["Zero", "Fire", "metal", "d8c4b4 5c4436 0e0806 a07a5c", "1e0e08", "ff6a00", {texture: "lava", tex: 90, flare: 30, glow: 60}],
  ["Grid", "Textured", "metal", "e8f6ff 4f7ea8 0f1d2e a9cff0", "1a2a3b", "3f8fd8", {texture: "grid", tex: 80}],
  ["Racing", "Gold", "metal", "fff1c4 d89a3a 3d2209 ffd27a", "4a2a0c", "ffb84a", {texture: "brushed", tex: 40}],
  ["Range", "Metal", "metal", "ffeccc c4823e 2a1608 f6c890", "3a220e", "e09a50", {texture: "scratch", tex: 35}],
  ["Score", "Glossy", "metal", "e6f6ff 2d8de0 07193a 7fd0ff", "0c2550", "2fa8ff", {flare: 40, glow: 50}],
  ["Bots", "Chrome", "metal", "ffffff b9c3cc 1d232b e4e9ee", "3a4048", "dfe8f0", {}],
  ["Front", "Ice", "satin", "e9fbff 5aa9d6 0c2235 b5e8ff", "143048", "4fc6ff", {texture: "scratch", tex: 50, flare: 70, glow: 50}],
  ["Duke", "Metal", "metal", "eaffff 6aa3b0 15262d c6eef5", "1d343c", "6fd6e8", {texture: "scratch", tex: 60}],
  ["Listen", "Chrome", "metal", "ffffff c4ccd4 1e2226 f2f5f8", "2f3338", "e8f2ff", {texture: "brushed", tex: 70, flare: 40}],
  ["Turn", "Gold", "metal", "fff2c0 e0a030 4a2a06 ffd36a", "4a2a06", "ffc040", {texture: "scratch", tex: 45, flare: 30}],
  ["Boom", "Gold", "satin", "ffe1b0 cf8a3c 3e2008 ffc27a", "4a2810", "ffa850", {flare: 20}],
  ["Drone", "Fire", "metal", "fff0c0 ff7a1a 5a0e06 ffc04a", "5a1606", "ff5a1a", {flare: 50, glow: 55}],
  ["Storm", "Glossy", "lacquer", "ffe8ea d83a4a 3a0a12 ff9aa4", "4a0e18", "ff4a5a", {texture: "brushed", tex: 30}],
  ["Chrome", "Chrome", "metal", "ffffff a9b6c4 0e1218 e9eef4", "1a1e24", "cfe0f0", {}],
  ["Atom", "Neon", "metal", "eefcff 1f86f0 041038 74d4ff", "0c2a5a", "3fb7ff", {flare: 80, glow: 60}],
  ["Fires", "Fire", "satin", "ffe9b0 d06a1c 2a0d04 ffb04a", "3a1404", "ff7a1a", {texture: "rust", tex: 75, flare: 30, glow: 50}],
  ["Lord", "Textured", "metal", "f4f6f8 9ca3ab 1d2126 d8dde2", "24282e", "d8e4f0", {texture: "stone", tex: 75}],
  ["King", "Gold", "metal", "fff7c8 c9b34a 3a3208 f1e08a", "3e340a", "f0d860", {flare: 60}],
  ["Stars", "Neon", "metal", "fff0fc e040b0 2e0838 ff8ad6", "4a0c4a", "ff5ad9", {texture: "sparkle", tex: 85, glow: 55}],
  ["Corps", "Ice", "metal", "f2ffff 1ea0cc 021a26 7ae8ff", "123c52", "4fd8ff", {glow: 50}],
  ["Rings", "Textured", "metal", "fff1b8 d7a43a 3a2408 ffd977", "4a300a", "ffc84a", {texture: "hex", tex: 50}],
  ["Bronze", "Metal", "metal", "ffe6c4 c27a3a 26120a f0b47a", "3a200c", "d89050", {texture: "scratch", tex: 30}],
  ["Real", "Chrome", "metal", "fffbe8 d9cfb0 3a3428 f5e6b8", "3a3428", "fff0c8", {}],
  ["Scar", "Metal", "satin", "f0f3f6 8d959e 1b1f24 c9d0d7", "23272c", "c8d4e0", {texture: "scratch", tex: 70}],
  ["Trap", "Glossy", "lacquer", "ffd8d0 e2201f 3a0404 ff7b6a", "4a0606", "ff2a1a", {flare: 40, glow: 55}],
  ["Black", "Chrome", "chrome", "d9e2ec 3a414a 040506 8d99a8", "0b0d10", "8d99a8", {glow: 20}],
  ["Carbon", "Textured", "chrome", "dce8f5 4a6a8a 0a121c 9ab8d8", "0e1824", "5a8ac0", {texture: "carbon", tex: 75}],
  ["X-ray", "Neon", "metal", "f0ffff 08a8dc 01121e 4ee4ff", "063a52", "1fd6ff", {flare: 80, glow: 70}],
  ["Corn", "Gold", "metal", "fff4b0 f0c030 5a3a04 ffe27a", "5a3a04", "ffd040", {}],
  ["Vodka", "Chrome", "chrome", "e0f0ff 2a5ad8 06103a 8fb4ff", "0a1a5a", "4a7aff", {flare: 50}],
  ["Devil", "Glossy", "lacquer", "ffc8c0 b0101a 2a0206 ff5a4a", "3a0408", "ff1a1a", {glow: 55}],
  ["Venom", "Neon", "metal", "d8ffff 2aa6a6 042828 8ff0e8", "063232", "2ad6c8", {glow: 50, flare: 30}],
  ["Space", "Metal", "satin", "f2f6fa 7d8792 101418 c8d0d8", "181c22", "ffffff", {texture: "scratch", tex: 40, flare: 60}],
  ["Royal", "Glossy", "lacquer", "ffe0b8 c41a24 3a0408 ffb04a", "4a0a0a", "ff3a2a", {flare: 60, glow: 50}],
  ["Gold", "Gold", "metal", "fffbd0 f2c53a 5a3a06 fff09a", "5a3a06", "ffd84a", {flare: 70, glow: 50}],
  ["Crown", "Chrome", "metal", "ffffff d5dbe1 2a2f36 f2f4f6", "343a42", "ffffff", {flare: 35}],
  ["Wing", "Neon", "metal", "f0fcff 189ee8 031a40 7fe0ff", "082a5a", "2ab8ff", {flare: 40, glow: 60}],
  ["Light", "Gold", "metal", "fff0c8 bfa060 3a2c10 e8d498", "3a2c10", "f0d898", {texture: "scratch", tex: 40, flare: 50}],
  ["Simple", "Gold", "metal", "fff2b0 f0b030 6a3a08 ffd870", "6a3a08", "ffc040", {}],
  ["Drop", "Gold", "metal", "fff0b8 d9a43a 3a2204 f8d67a", "3a2406", "ffc860", {texture: "sparkle", tex: 70}],
  ["Glam", "Gold", "metal", "fff7c0 e0b030 4a3004 ffe68a", "4a3004", "ffd040", {texture: "sparkle", tex: 85, flare: 40}],
  ["Rocket", "Metal", "metal", "ffeccc b07a40 1e1006 e8bc84", "2a1a0a", "d8a060", {texture: "scratch", tex: 55}],
  ["Gear", "Textured", "metal", "f2f5f8 98a2ad 161a20 d4dbe2", "1e2228", "d4dbe2", {texture: "grid", tex: 80}],
  ["Grids", "Chrome", "metal", "ffe6e6 d2d6db 1e2228 f0b0b0", "8a0d18", "ff2a3a", {flare: 60, glow: 50}],
  ["Blink", "Fire", "metal", "fff4c0 f0a020 5a2604 ffd060", "5a2604", "ffa020", {texture: "sparkle", tex: 75, flare: 70, glow: 55}],
  ["Xeon", "Glossy", "lacquer", "e0f4ff 2a7ae0 061840 7fc8ff", "08204a", "2a8aff", {glow: 55}],
  ["Race", "Ice", "metal", "f4fcff 3a9ae6 06183a 9adcff", "0c3050", "4ab0f0", {glow: 45}],
  ["Troy", "Ice", "metal", "ffffff 9fd8ff 1a3a5a dff4ff", "1a3a5a", "9fd8ff", {flare: 30}],
].map(([name, cat, finish, palette, edge, glowColor, o]) => ({
  id: "style-" + name.toLowerCase().replace(/[^a-z]/g, ""),
  name, cat,
  finish,
  face: styleRecipes[cat].face[0],
  colors: palette.split(" ").map(h => "#" + h),
  edgeColor: "#" + edge,
  glowColor: "#" + glowColor,
  texture: o.texture || "none",
  textureAmount: o.tex || 0,
  flare: o.flare || 0,
  glow: o.glow ?? 40,
}));
// Hero styles set the whole depth stack: [offset, depth, bevel, profile,
// front, bevel surface, side], each surface as [preset, colour, roughness,
// texture, strength].
const heroStyles = [
  ["Legend", "ffb640", "gold", 45, 30, [
    [0, 20, 6, "chisel", ["gold", "ffb22e", 26, "brushed", 30], ["gold", "ffe9b0", 10], ["bronze", "7a3d12", 40]],
    [5, 9, 2, "round", ["onyx", "1a0f0a", 16]],
    [9, 8, 3, "chisel", ["gold", "d98a2a", 20]],
  ]],
  ["Crystal", "9fe8ff", "chrome", 50, 45, [
    [0, 16, 7, "chisel", ["chrome", "eef7ff", 6, "facets", 85], ["chrome", "ffffff", 4]],
    [3.5, 6, 1.5, "round", ["onyx", "14151b", 12]],
    [8, 7, 3, "round", ["gold", "ffc24d", 14]],
    [13, 7, 3, "round", ["holo", "f4f4ff", 12]],
    [17.5, 6, 2, "round", ["onyx", "14151b", 12]],
  ]],
  ["Marquee", "ffd27a", "gold", 40, 35, [
    [0, 30, 14, "round", ["gold", "e9a531", 34, "brushed", 55], ["gold", "ffd98a", 12]],
    [4, 6, 2, "round", ["onyx", "1b1c22", 14]],
  ]],
  ["Voltage", "39f5ff", "neon", 75, 0, [
    [0, 10, 5, "round", ["neon", "39f5ff", 40]],
    [5, 14, 3, "chisel", ["onyx", "15161c", 14]],
    [10, 8, 3, "round", ["anodized", "7d5cff", 26]],
  ]],
  ["Foil", "ff8be8", "holo", 45, 40, [
    [0, 20, 9, "step", ["holo", "f4f4ff", 12], ["chrome", "ffffff", 5]],
    [6, 8, 2.5, "round", ["onyx", "17181e", 12]],
    [11, 8, 3, "cove", ["aurora", "9fe8ff", 8]],
  ]],
  ["Emblem", "ffc86a", "ruby", 35, 20, [
    [0, 14, 8, "pillow", ["ruby", "c8102e", 16], null, ["onyx", "1b1c22", 14]],
    [5, 8, 3, "round", ["gold", "ffc24d", 14]],
    [9, 10, 3, "chisel", ["gunmetal", "3b414c", 30]],
  ]],
  // Clean matte lettering: a white face over flat colour, no glow or flare.
  // These also set the typeface they were drawn for.
  ["Pure", "4c93ff", "matte", 0, 0, [
    [0, 12, 7, "round", ["matte", "ffffff", 70]],
    [6, 7, 2, "round", ["matte", "0f3fe0", 40]],
    [11, 7, 2.5, "round", ["matte", "4c93ff", 40]],
    [15, 56, 2, "round", ["matte", "1238d0", 40], null, ["matte", "2450f0", 40]],
  ], "Script"],
  ["Baby", "8fd0ff", "matte", 0, 0, [
    [0, 16, 6, "round", ["matte", "ffffff", 70], null, ["matte", "cfe9ff", 50]],
    [3, 56, 2, "round", ["matte", "8fd0ff", 40], null, ["matte", "35a2f8", 35]],
  ], "Swash"],
  ["Chill", "ffc61a", "matte", 0, 0, [
    [0, 34, 5, "round", ["matte", "ffffff", 70], null, ["matte", "dfe3ec", 60]],
    [7, 10, 3, "round", ["matte", "ffc61a", 45]],
    [11, 46, 2, "round", ["matte", "f59a14", 45], null, ["matte", "f79a1c", 45]],
  ], "Bubble"],
].map(([name, glowColor, face, glow, flare, slabs, font]) => {
  const mat = (m) => m && { ...matOf(m[0], "#" + m[1]), rough: m[2], texture: m[3] || "none", grain: m[4] || 0 };
  return {
    id: "style-" + name.toLowerCase(), name, cat: font ? "Clean" : "Hero", face, texture: "none",
    glowColor: "#" + glowColor,
    build(layer) {
      layer.stack = slabs.map(([offset, depth, bevel, profile, front, bevelMat, side]) => ({
        ...sculpt.slab(offset, depth, bevel, profile, mat(front)),
        ...(bevelMat ? { bevelMat: mat(bevelMat) } : {}),
        ...(side ? { side: mat(side) } : {}),
      }));
      Object.assign(layer, { style: this.id, glowColor: this.glowColor, glow, flare });
      if (font && layer.kind === "text") Object.assign(layer, { font, slant: 0 });
    },
  };
});
// Effect styles come from lettering and layer-style tutorials: block shades,
// painted highlights, inlines, marquee bulbs, stitching, colour ramps and
// patterns. Each slab is { o: offset, d: depth, b: bevel, p: profile, ring,
// cut, cutAngle, front, bevelMat, side } and each surface is
// [preset, colour, roughness, extras].
const lin = (hex) => "vec3( " + rgb(hex).map((v) => ((v / 255) ** 2.2).toFixed(4)).join(", ") + " )";
const fxStyles = [
  // Yellow script, navy keyline, a long pink shade ruled with navy.
  { name: "Tropical", glowColor: "ff6f9c", face: "matte", font: "Brush", slabs: [
    { o: -3, d: 1.5, b: 0, cut: 2.4, front: ["matte", "fff6c2", 70] },
    { o: 0, d: 6, b: 1.5, front: ["matte", "ffd21f", 60, { fade: "#ffab1a" }] },
    { o: 4.5, d: 5, b: 0, front: ["matte", "1b2a6b", 60] },
    { o: 4.5, d: 62, b: 0, front: ["matte", "1b2a6b", 60], side: ["matte", "ff6f9c", 60, { look: { glsl:
      "float rule = step( 0.62, fract( ( pos.x - pos.y ) / 9.0 ) );\ncol = mix( col, " + lin("#1b2a6b") + ", rule * ( 1.0 - facing ) );" } }] },
  ] },
  // Team lettering: a white face inside two keylines.
  { name: "Varsity", glowColor: "2d6bff", face: "matte", slabs: [
    { o: -7, d: 2, b: 0, ring: 2.5, front: ["matte", "17306e", 60] },
    { o: 0, d: 10, b: 2, front: ["matte", "ffffff", 66] },
    { o: 6, d: 8, b: 1.5, front: ["matte", "17306e", 55] },
    { o: 11, d: 8, b: 1.5, front: ["matte", "ffffff", 66] },
    { o: 16, d: 26, b: 1.5, front: ["matte", "17306e", 55], side: ["matte", "0c1c47", 55] },
  ] },
  // A deep glossy block lit from above.
  { name: "Glacier", glowColor: "36c5ff", face: "candy", glow: 45, flare: 45, slabs: [
    { o: -4, d: 1.5, b: 0, cut: 3.5, cutAngle: -90, front: ["matte", "eaffff", 40] },
    { o: 0, d: 86, b: 7, p: "chisel", front: ["candy", "38d2ff", 16, { fade: "#0b7fe0" }], bevelMat: ["candy", "b9f3ff", 10], side: ["candy", "0a63c9", 22, { fade: "#04317a" }] },
  ] },
  // Perforated yellow vinyl, stitched, set in a brushed steel rim.
  { name: "Sporty", glowColor: "ffd23a", face: "matte", studs: { kind: "stitch", inset: 8, gap: 14, size: 9, color: "#fff6d0" }, slabs: [
    { o: 0, d: 8, b: 3, front: ["matte", "e9b61c", 58, { texture: "dots", grain: 45 }] },
    { o: 4, d: 12, b: 5, p: "chisel", front: ["steel", "d9dde2", 30, { texture: "brushed", grain: 40 }], bevelMat: ["chrome", "ffffff", 10] },
    { o: 9, d: 30, b: 2, front: ["gunmetal", "4a4f58", 30], side: ["gunmetal", "2c3038", 34] },
  ] },
  // Sawn planks behind a polished metal bevel.
  { name: "Timber", glowColor: "ffb070", face: "wood", slabs: [
    { o: -2, d: 6, b: 0, front: ["matte", "a55a2c", 66, { texture: "wood", grain: 95 }] },
    { o: 0, d: 4, b: 0, front: ["onyx", "17120f", 30] },
    { o: 4, d: 26, b: 9, p: "chisel", front: ["chrome", "e9edf2", 8], side: ["steel", "8d949d", 30] },
  ] },
  // A channel letter with a row of bulbs down each stroke.
  { name: "Broadway", glowColor: "ffb24a", face: "ruby", glow: 55, studs: { kind: "bulb", inset: 0, gap: 25, size: 13, color: "#fff0c0" }, slabs: [
    { o: 0, d: 13, b: 1.5, ring: 4.5, front: ["matte", "f6efe2", 50], side: ["matte", "d9cdb6", 55] },
    { o: 0, d: 6, b: 0, front: ["candy", "d5301f", 30, { fade: "#8f1408" }] },
    { o: 0, d: 30, b: 0, front: ["matte", "6a1408", 50], side: ["matte", "a8200f", 45, { fade: "#5a0f06" }] },
  ] },
  // A blended tube: each stroke is round, shaded from a hot core to a deep
  // edge in the soft steps a blend leaves.
  { name: "Noodle", glowColor: "ff9a1a", face: "matte", font: "Script", slabs: [
    { o: 6, d: 34, b: 9, p: "pillow", front: ["matte", "ffb21a", 60, { look: { glsl:
      "float t = floor( clamp( facing, 0.0, 1.0 ) * 9.0 + 0.5 ) / 9.0;\n" +
      "t = mix( facing, t, 0.55 );\n" +
      "vec3 tube = mix( " + lin("#c23400") + ", " + lin("#ff8608") + ", smoothstep( 0.0, 0.6, t ) );\n" +
      "tube = mix( tube, " + lin("#ffe46a") + ", smoothstep( 0.66, 0.99, t ) );\n" +
      "col = tube * mix( 0.9, 1.08, smoothstep( -1.0, 1.0, p.y ) );" } }] },
  ] },
  // Ruled poster type with an inline and a two-tone block shade.
  { name: "Retro", glowColor: "3a8fd6", face: "matte", slabs: [
    { o: -5, d: 1.5, b: 0, ring: 2.5, front: ["matte", "17314f", 60] },
    { o: 0, d: 5, b: 0, front: ["matte", "f8e9b0", 66, { look: { glsl:
      "float rule = step( 0.5, fract( pos.y / 11.0 ) );\ncol = mix( col, " + lin("#e9b23a") + ", rule * facing );" } }] },
    { o: 4, d: 4, b: 0, front: ["matte", "17314f", 60] },
    { o: 4, d: 70, b: 0, front: ["matte", "17314f", 60], side: ["matte", "3a8fd6", 55, { fade: "#1c4f8a" }] },
  ] },
  // A bent glass tube: only the outline of the letter, lit.
  { name: "Tube", glowColor: "5dff6a", face: "neon", glow: 85, slabs: [
    { o: 0, d: 9, b: 5, ring: 6.5, front: ["neon", "5dff6a", 40] },
    { o: 1.5, d: 3, b: 0, ring: 9.5, front: ["onyx", "0d130e", 30] },
  ] },
  // Eighties chrome: sky above a hard horizon, fire below, on a red block.
  { name: "Thunder", glowColor: "ff3d6e", face: "chrome", glow: 45, flare: 35, slabs: [
    { o: 0, d: 10, b: 3, p: "chisel", front: ["candy", "ffffff", 18, { look: { reflect: 0.5, glsl:
      "float h = p.y - 0.04 + 0.05 * sin( p.x * 7.0 );\n" +
      "vec3 sky = mix( " + lin("#dff6ff") + ", " + lin("#1d4fd8") + ", smoothstep( 0.0, 0.95, h ) );\n" +
      "vec3 ground = mix( " + lin("#1a0b2e") + ", " + lin("#ff8a1f") + ", smoothstep( 0.0, -0.9, h ) );\n" +
      "ground = mix( ground, " + lin("#ffe38a") + ", smoothstep( -0.75, -1.0, h ) );\n" +
      "vec3 band = h > 0.0 ? sky : ground;\n" +
      "band = mix( band, vec3( 1.0 ), exp( - pow( h / 0.03, 2.0 ) ) );\n" +
      "col = mix( col, band, facing );" } }], bevelMat: ["chrome", "ffffff", 6] },
    { o: 3, d: 5, b: 1, front: ["onyx", "12060c", 20] },
    { o: 3, d: 48, b: 0, front: ["candy", "c4122b", 30], side: ["candy", "e0203a", 30, { fade: "#5a0616" }] },
  ] },
  // Shop-window lettering: a hot gradient, a heavy keyline and a shine.
  { name: "Sale", glowColor: "ffb01f", face: "matte", slabs: [
    { o: -5, d: 1.5, b: 0, cut: 6, cutAngle: -100, front: ["matte", "fff7c9", 60] },
    { o: 0, d: 8, b: 2, front: ["matte", "ffe03a", 60, { ramp: ["#fff06a", "#ffc21a", "#ff7a12"], rampAngle: 0 }] },
    { o: 7, d: 8, b: 1, front: ["matte", "15110d", 60] },
    { o: 7, d: 34, b: 0, front: ["matte", "15110d", 60], side: ["matte", "0a0806", 70] },
  ] },
  // White letters on a block that runs through the rainbow.
  { name: "Fashion", glowColor: "ff4fb0", face: "matte", glow: 30, flare: 30, slabs: [
    { o: 0, d: 8, b: 3, front: ["ivory", "ffffff", 30] },
    { o: 6, d: 40, b: 3, front: ["candy", "ff3d8e", 26, { ramp: ["#ff3d6e", "#ff9a1f", "#ffe23a", "#3ddc6a", "#2a9bff", "#a04dff"], rampAngle: 90 }],
      side: ["candy", "ff3d8e", 30, { ramp: ["#c21d4a", "#d9700a", "#d9b91a", "#1fa648", "#1368c9", "#6d26c9"], rampAngle: 90 }] },
    { o: 9, d: 4, b: 1, front: ["matte", "ffffff", 60] },
  ] },
  // A dot screen that swells toward the foot of the letters.
  { name: "Halftone", glowColor: "ff4a6e", face: "matte", slabs: [
    { o: 0, d: 8, b: 0, front: ["matte", "fff3d6", 66, { look: { glsl:
      "vec2 cell = pos.xy / 8.5;\ncell.x += 0.5 * mod( floor( cell.y ), 2.0 );\n" +
      "float size = mix( 0.0, 0.66, smoothstep( 0.85, -0.95, p.y ) );\n" +
      "float dot = smoothstep( size, size - 0.1, length( fract( cell ) - 0.5 ) );\n" +
      "col = mix( col, " + lin("#ff3b5c") + ", dot * facing );" } }] },
    { o: 4, d: 4, b: 0, front: ["matte", "241a3a", 60] },
    { o: 4, d: 40, b: 0, front: ["matte", "241a3a", 60], side: ["matte", "ff3b5c", 55, { fade: "#7a1030" }] },
  ] },
  // One-shot enamel with a sign painter's shine and a dark block shade.
  { name: "Signpaint", glowColor: "ff5a1f", face: "matte", font: "Brush", slabs: [
    { o: -3, d: 1.5, b: 0, cut: 2.4, front: ["matte", "ffe6cf", 60] },
    { o: 0, d: 7, b: 2, front: ["matte", "ff4a14", 55, { look: { coat: 0.4 } }] },
    { o: 3, d: 54, b: 0, front: ["matte", "8a1408", 55], side: ["matte", "b8200c", 55, { fade: "#5c0c04" }] },
  ] },
  // Pink brush lettering on a deep plum shade.
  { name: "Lollipop", glowColor: "ff3d7a", face: "candy", font: "Script", slabs: [
    { o: -5, d: 1.5, b: 0, cut: 4.5, cutAngle: -120, front: ["matte", "ffe3ec", 50] },
    { o: 0, d: 10, b: 4, front: ["candy", "ff2e63", 24] },
    { o: 2, d: 58, b: 0, front: ["matte", "7a1038", 55], side: ["matte", "9c1646", 55, { fade: "#4a0822" }] },
  ] },
  // Moulded plastic through the spectrum, standing on a mirror.
  { name: "Gloss", glowColor: "b04dff", face: "candy", glow: 40, fx: { reflect: 60, reflectFade: 60, reflectBlur: 12 }, slabs: [
    { o: 3, d: 40, b: 15, p: "pillow", front: ["candy", "ff3d8e", 10, { ramp: ["#ff2d95", "#a43cff", "#2a6bff", "#1fd0e0", "#27e08a"], rampAngle: 90 }] },
    { o: 8, d: 6, b: 3, front: ["candy", "2a0a4a", 14, { ramp: ["#7a0f4a", "#4a148c", "#12307a", "#0b5e6a", "#0c6a40"], rampAngle: 90 }] },
  ] },
  // Gold shaded with an engraver's lines inside a bright inline.
  { name: "Engraved", glowColor: "ffc86a", face: "gold", glow: 35, flare: 25, font: "Decorative", slabs: [
    { o: -4, d: 2.5, b: 1, ring: 2.5, front: ["gold", "ffe2a0", 14] },
    { o: 0, d: 14, b: 2, front: ["gold", "d99a3a", 30, { texture: "lines", grain: 85 }] },
    { o: 3, d: 6, b: 1.5, front: ["onyx", "140d08", 20] },
    { o: 7, d: 10, b: 3, p: "chisel", front: ["chrome", "dfe6ee", 10] },
  ] },
  // A bead of water, painted for the drop shape: nearly clear, dark under
  // its upper lip, lit where the light gathers on the far side, with one
  // hard glint. Other outlines get a clear dome with a painted shine.
  { name: "Droplet", glowColor: "ffffff", face: "glass", shape: "drop", slabs: [
    { o: 0, d: 30, b: 14, p: "pillow", front: ["glass", "ffffff", 2, { look: { glass: 1.25, reflect: 0, coat: 0, glsl:
      "vec2 q = vec2( p.x, ( p.y + 0.26 ) * 1.35 );\n" +
      "float belly = smoothstep( 1.7, 0.8, q.y );\n" +
      "float lip = smoothstep( 0.7, 1.03, length( q - vec2( 0.2, -0.24 ) ) ) * belly;\n" +
      "float pool = smoothstep( 0.66, 1.02, length( q - vec2( -0.17, 0.2 ) ) ) * smoothstep( -0.1, 0.6, dot( q, vec2( 0.6, -0.8 ) ) );\n" +
      "float edge = 1.0 - smoothstep( 0.0, 0.9, facing );\n" +
      "vec2 h = ( q - vec2( -0.3, 0.46 ) ) * vec2( 2.4, 4.4 );\n" +
      "h = vec2( h.x * 0.92 - h.y * 0.38, h.x * 0.38 + h.y * 0.92 );\n" +
      "float shine = smoothstep( 1.0, 0.55, length( h ) );\n" +
      "float shade = clamp( 0.4 * lip + 0.2 * edge, 0.0, 0.8 ) * ( 1.0 - pool ) * smoothstep( 0.95, 1.5, length( h ) );\n" +
      "col = mix( col, vec3( 0.0 ), shade );\n" +
      "glow += vec3( 1.0, 0.86, 0.93 ) * 0.6 * pool * ( 1.0 - 0.5 * edge );\n" +
      "glow += vec3( 2.4 ) * shine;\n" +
      "glow += vec3( 0.9 ) * smoothstep( 1.0, 0.3, length( ( q - vec2( 0.36, -0.52 ) ) * 11.0 ) );" } }] },
  ], plain: [
    { o: -6, d: 1.5, b: 0, cut: 5, cutAngle: -120, front: ["matte", "ffffff", 30] },
    { o: 2, d: 30, b: 16, p: "pillow", front: ["glass", "c9f1ff", 3] },
  ] },
  // A game coin, painted: a bright rim with lit segments, a groove, a sunk
  // field and a faceted star, all in tints of the one colour, so a grey
  // makes it silver. The painting is for discs; other outlines get the gold.
  { name: "Coin", glowColor: "ffc83a", face: "gold", shape: "circle", slabs: [
    { o: 0, d: 16, b: 3.5, front: ["matte", "ffc531", 50, { look: { coat: 0.15, glsl:
      "float r = length( p ) * 1.05, a = atan( p.x, p.y ), w = fwidth( r ) * 1.2;\n" +
      "vec3 lite = mix( col, vec3( 1.0, 0.97, 0.8 ), 0.7 ), deep = pow( col, vec3( 2.2 ) ) * 0.62;\n" +
      "vec3 field = mix( col, deep, 0.22 ), paint = mix( col, lite, 0.25 );\n" +
      "float seg = fract( a / 6.2832 * 3.0 + 0.2 );\n" +
      "paint = mix( paint, lite, 0.85 * ( smoothstep( 0.0, 0.02, seg ) - smoothstep( 0.3, 0.32, seg ) ) * smoothstep( 0.8, 0.8 + w, r ) );\n" +
      "paint = mix( paint, mix( col, deep, 0.25 ), 0.8 * ( smoothstep( 0.5, 0.52, seg ) - smoothstep( 0.8, 0.82, seg ) ) * smoothstep( 0.8, 0.8 + w, r ) );\n" +
      "paint = mix( paint, field, smoothstep( 0.72 + w, 0.72, r ) );\n" +
      "paint = mix( paint, deep, smoothstep( 0.8 + w, 0.8, r ) * smoothstep( 0.74, 0.74 + w, r ) );\n" +
      "float under = length( p - vec2( 0.05, -0.06 ) ) * 1.03;\n" +
      "paint = mix( paint, mix( field, deep, 0.4 ), smoothstep( 0.72, 0.72 - w, r ) * smoothstep( 0.66, 0.66 + w, under ) );\n" +
      "float sec = 1.25664, t = mod( a + sec * 0.5, sec ) - sec * 0.5, R = 0.5;\n" +
      "vec2 inner = 0.24 * vec2( cos( sec * 0.5 ), sin( sec * 0.5 ) );\n" +
      "float edge = inner.y * R / ( inner.y * cos( abs( t ) ) + ( R - inner.x ) * sin( abs( t ) ) );\n" +
      "vec3 star = mix( deep, col, t > 0.0 ? 0.45 : 0.12 );\n" +
      "paint = mix( paint, star, smoothstep( edge + w, edge - w, r ) );\n" +
      "col = mix( col, paint, smoothstep( 0.3, 0.7, facing ) );" } }], side: ["matte", "e0931a", 55] },
    { o: 11, d: 8, b: 2, front: ["matte", "8f4208", 55] },
  ], plain: [
    { o: 0, d: 16, b: 5, p: "chisel", front: ["gold", "ffc531", 22], bevelMat: ["gold", "ffe9a0", 12], side: ["bronze", "b36a12", 40] },
    { o: 7, d: 8, b: 2, front: ["matte", "a5540e", 55] },
  ] },
  // A soft candy button, as on an app icon.
  { name: "Jelly", glowColor: "ff8fc0", face: "candy", shape: "play", slabs: [
    { o: -7, d: 1.5, b: 0, cut: 6, cutAngle: -110, front: ["matte", "ffeef6", 30] },
    { o: 0, d: 34, b: 14, p: "pillow", front: ["candy", "ff9cc6", 20, { fade: "#e85a9c" }] },
  ] },
].map(({ name, glowColor, face, glow = 0, flare = 0, font, studs, fx, slabs, shape, plain }) => {
  const mat = (m) => m && { ...matOf(m[0], "#" + m[1]), rough: m[2], ...structuredClone(m[3] || {}) };
  return {
    id: "style-" + name.toLowerCase(), name, cat: "Effects", face, texture: "none", fx, shape,
    glowColor: "#" + glowColor,
    build(layer) {
      // `plain` is the stack for outlines the painted one was not drawn for.
      layer.stack = (plain && !(layer.kind === "shape" && layer.shape === shape) ? plain : slabs).map((s) => ({
        ...sculpt.slab(s.o, s.d, s.b, s.p || "round", mat(s.front)),
        ...(s.bevelMat ? { bevelMat: mat(s.bevelMat) } : {}),
        ...(s.side ? { side: mat(s.side) } : {}),
        ...(s.ring ? { ring: s.ring } : {}),
        ...(s.cut ? { cut: s.cut, cutAngle: s.cutAngle ?? -135 } : {}),
      }));
      Object.assign(layer, { style: this.id, glowColor: this.glowColor, glow, flare });
      if (studs) layer.studs = { ...studs };
      if (font && layer.kind === "text") Object.assign(layer, { font, slant: 0 });
    },
  };
});
textStyles.unshift(...heroStyles, ...fxStyles);
const styleById = Object.fromEntries(textStyles.map(s => [s.id, s]));

function applyStyle(layer, style) {
  // A style is the whole look, so parts a previous one added go first.
  delete layer.studs;
  if (style.build) return style.build(layer);
  const r = styleRecipes[style.cat],
    [light, body, shadow, fill] = style.colors,
    brush = layer.font === "Brush",
    depth = Math.max(sculpt.thickness(layer), 30),
    part = (k) => Math.round(depth * k * 10) / 10,
    mat = ([id, rough], color, extra) => ({ ...matOf(id, color), rough, ...extra });
  // Lacquer and satin finishes keep their own sheen whatever the category.
  const face =
    style.finish === "lacquer" ? ["candy", 18] : style.finish === "satin" ? [r.face[0], 38] : style.finish === "chrome" ? ["chrome", 5] : r.face;
  layer.stack = [
    {
      ...sculpt.slab(0, part(0.56), Math.max(layer.stack[0].bevel, brush ? 5 : 8), brush ? "round" : r.profile,
        mat(face, body, style.texture === "none" ? {} : { texture: style.texture, grain: style.textureAmount })),
      bevelMat: mat(["chrome", 8], hexMix(body, light, r.lift)),
      side: mat(face, hexMix(body, shadow, 0.6)),
    },
    sculpt.slab(5, part(0.2), 1.5, "round", mat(["onyx", 14], hexMix(style.edgeColor, "#000000", 0.25))),
    {
      ...sculpt.slab(10.5, part(0.24), 3, "chisel",
        mat(r.rim, r.glowRim ? style.glowColor : r.silver ? hexMix(light, "#c9d2dc", 0.6) : hexMix(body, fill, 0.5))),
      side: mat(["chrome", 14], style.edgeColor),
    },
  ];
  Object.assign(layer, {
    style: style.id,
    glowColor: style.glowColor,
    glow: style.glow,
    flare: style.flare,
  });
}

// Thumbnails render the style name through the real engine, one per frame so
// the panel opens at once and fills in while the user browses.
const stylePreviews = new Map();
let previewQueue = [], previewTimer = 0, previewCanvas;
function stylePreview(style, font, onReady) {
  const key = style.id + "|" + font;
  if (stylePreviews.has(key)) return stylePreviews.get(key);
  if (!previewQueue.some(q => q.key === key)) previewQueue.push({key, style, font, onReady});
  if (!previewTimer) previewTimer = setTimeout(renderNextPreview, 30);
  return null;
}
function renderNextPreview() {
  previewTimer = 0;
  const job = previewQueue.shift();
  if (!job) return;
  const scale = 0.4, cw = Math.round(W*scale), ch = Math.round(H*scale);
  previewCanvas ||= canvasOf(cw, ch);
  const c = previewCanvas.getContext("2d");
  // Styles drawn for a shape show on that shape.
  const l = job.style.shape ? shapeLayer(job.style.shape, "chrome", W/2, H/2, job.style.shape === "drop" ? 360 : 500)
    : layer(job.style.name.toUpperCase(), job.font, "chrome", W/2, H/2, 1080, 0);
  applyStyle(l, job.style);
  const temp = {
    version: 2, light: {...defaultLight}, name: "", scene: "ink", selected: l.id, layers: [l],
    fx: {...defaultFx, spots: [], flares: [], glowColor: job.style.glowColor, glowAmount: 45, bloomAmount: 35},
  };
  c.setTransform(scale, 0, 0, scale, 0, 0);
  try { drawArt(c, temp, false, false); } catch { c.clearRect(0, 0, W, H); }
  const out = canvasOf(cw, Math.round(cw/1.5));
  out.getContext("2d").drawImage(previewCanvas, 0, (ch - out.height)/2, cw, out.height, 0, 0, cw, out.height);
  const url = out.toDataURL("image/jpeg", 0.86);
  stylePreviews.set(job.key, url);
  job.onReady(job.key, url);
  if (previewQueue.length) previewTimer = setTimeout(renderNextPreview, 16);
}
