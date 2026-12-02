// Builds gauge.json: a bevelled chrome instrument cluster made only of SVG
// outlines, slab stacks and material looks.  node gauge.cjs > gauge.json
const ell = (cx, cy, rx, ry) =>
  `M${cx - rx},${cy} a${rx},${ry} 0 1,0 ${2 * rx},0 a${rx},${ry} 0 1,0 ${-2 * rx},0 Z`;
const svg = (d, w, h) => `<svg viewBox='0 0 ${w} ${h}'><path fill-rule='evenodd' d='${d}'/></svg>`;
const disc = (r) => svg(ell(r, r, r, r), 2 * r, 2 * r);
const annulus = (ro, ri, k = 1) =>
  svg(ell(ro, ro * k, ro, ro * k) + " " + ell(ro, ro * k, ri, ri * k), 2 * ro, 2 * ro * k);

// Shared dial code: polar coordinates and a 270 degree sweep, t = 0..1 clockwise from lower left.
const polar = [
  "float r = length( p ); float a = atan( p.y, p.x );",
  "float aa = a < -1.5708 ? a + 6.2832 : a;",
  "float t = ( 3.927 - aa ) / 4.7124;",
  "float sweep = step( 0.0, t ) * step( t, 1.0 );",
  "col = mix( vec3( 0.002, 0.004, 0.009 ), vec3( 0.012, 0.024, 0.045 ), smoothstep( 1.0, 0.0, r ) );",
  "col += vec3( 0.03, 0.045, 0.07 ) * smoothstep( 0.25, 1.0, p.y ) * smoothstep( 1.0, 0.55, r );",
];

// Uneven satin: cloudy wear plus fine pitting, kept the same size on every part.
const wear = [
  "float w = fbm( pos.xy / 60.0 ) * 0.7 + fbm( pos.xy / 9.0 ) * 0.3;",
  "col *= 0.84 + 0.36 * w;",
  "col = mix( col, col * vec3( 0.88, 0.95, 1.08 ), 0.5 );",
];

const materials = {
  bezel: { id: "steel", color: "#aab6cc", rough: 40, texture: "brushed", grain: 55, look: { glsl: wear } },
  trim: { id: "steel", color: "#d5deec", rough: 20, look: { glsl: wear } },
  lip: { id: "onyx", color: "#0c1018", rough: 18 },
  body: { id: "gunmetal", color: "#66738c", fade: "#39445a", rough: 48, texture: "brushed", grain: 40, look: { glsl: wear } },
  speedo: { id: "onyx", color: "#04070c", rough: 42, look: { coat: 0, reflect: 0.3, glsl: [
    ...polar,
    "float minor = smoothstep( 0.007, 0.002, abs( fract( t * 50.0 + 0.5 ) - 0.5 ) / 50.0 * 4.7124 * r ) * step( 0.71, r ) * step( r, 0.76 );",
    "float major = smoothstep( 0.010, 0.004, abs( fract( t * 10.0 + 0.5 ) - 0.5 ) / 10.0 * 4.7124 * r ) * step( 0.68, r ) * step( r, 0.77 );",
    "glow += vec3( 0.45, 0.72, 1.0 ) * ( minor * 0.45 + major ) * sweep;",
    "float band = smoothstep( 0.80, 0.81, r ) * smoothstep( 0.87, 0.86, r );",
    "glow += vec3( 0.08, 0.22, 0.45 ) * band * sweep * 0.5;",
    "glow += vec3( 0.15, 1.0, 0.32 ) * band * smoothstep( 0.38, 0.75, t ) * step( t, 0.75 ) * 1.6;",
    "float na = 3.927 - 0.75 * 4.7124; vec2 nd = vec2( cos( na ), sin( na ) );",
    "float along = dot( p, nd ); float perp = abs( p.x * nd.y - p.y * nd.x );",
    "glow += vec3( 0.25, 0.45, 1.0 ) * smoothstep( 0.016, 0.004, perp ) * smoothstep( 0.30, 0.50, along ) * step( along, 0.78 ) * 1.6;",
    "float h = 0.05 + 0.22 * hash( vec2( floor( p.x * 42.0 ), 3.0 ) );",
    "float bar = step( abs( fract( p.x * 42.0 ) - 0.5 ), 0.17 ) * step( -0.72, p.y ) * step( p.y, -0.72 + h * 0.7 ) * step( abs( p.x - 0.05 ), 0.38 );",
    "glow += vec3( 0.12, 0.55, 1.0 ) * bar * 0.9;",
    "float ring = smoothstep( 0.012, 0.0, abs( r - 0.895 ) );",
    "glow += vec3( 0.1, 0.5, 1.0 ) * ring * 0.5;",
  ] } },
  temp: { id: "onyx", color: "#04070c", rough: 42, look: { coat: 0, reflect: 0.3, glsl: [
    ...polar,
    "float cx = -0.02 - p.y * p.y * 0.22;",
    "float column = step( abs( p.x - cx ), 0.13 ) * step( abs( p.y ), 0.70 );",
    "float seg = step( abs( fract( p.y * 9.0 ) - 0.5 ), 0.30 );",
    "float lit = step( abs( floor( p.y * 9.0 ) ), 0.5 );",
    "glow += mix( vec3( 0.05, 0.14, 0.2 ), vec3( 0.2, 1.0, 0.5 ) * 1.6, lit ) * seg * column;",
    "glow += vec3( 0.1, 0.5, 1.0 ) * smoothstep( 0.014, 0.0, abs( r - 0.88 ) ) * 0.4;",
  ] } },
  energy: { id: "onyx", color: "#04070c", rough: 42, look: { coat: 0, reflect: 0.3, glsl: [
    ...polar,
    "float cx = 0.02 + p.y * p.y * 0.22;",
    "float column = step( abs( p.x - cx ), 0.13 ) * step( abs( p.y ), 0.70 );",
    "float seg = step( abs( fract( p.y * 9.0 ) - 0.5 ), 0.30 );",
    "float lit = step( p.y, 0.33 );",
    "glow += mix( vec3( 0.04, 0.10, 0.2 ), vec3( 0.15, 0.6, 1.0 ) * 1.4, lit ) * seg * column;",
    "glow += vec3( 0.1, 0.5, 1.0 ) * smoothstep( 0.014, 0.0, abs( r - 0.88 ) ) * 0.4;",
  ] } },
  core: { id: "sapphire", color: "#0b2f8a", look: { coat: 1, glsl: [
    "float r = length( p );",
    "col = mix( vec3( 0.02, 0.2, 0.75 ), vec3( 0.0, 0.02, 0.12 ), smoothstep( 0.1, 1.0, r ) );",
    "glow += vec3( 0.1, 0.45, 1.0 ) * smoothstep( 0.9, 0.0, r ) * 0.9;",
    "glow += vec3( 0.2, 0.7, 1.0 ) * smoothstep( 0.03, 0.0, abs( r - 0.9 ) ) * 0.8;",
  ] } },
};

// One instrument: a glass screen sunk inside a three-band bevelled bezel.
const gauge = (id, x, y, ro, ri, lift, depth, screen) => [
  { id: id + "-screen", svg: disc(100), x, y, width: 2 * (ri + 6), grounded: true, lift,
    stack: [{ offset: 0, depth: 2, bevel: 0, front: screen }] },
  { id: id + "-bezel", svg: annulus(100, (100 * ri) / ro), x, y, width: 2 * ro, grounded: true, lift,
    stack: [
      { offset: 0, depth, bevel: 13, profile: "round", front: "bezel", bevelMat: "bezel", side: "lip" },
      { offset: 7, depth: depth * 0.5, bevel: 3, profile: "chisel", front: "lip" },
      { offset: 15, depth: depth * 0.35, bevel: 7, profile: "round", front: "trim" },
      { offset: 30, depth: 6, bevel: 5, profile: "chisel", front: "body" },
      { offset: 36, depth: 3, bevel: 3, profile: "round", front: "lip" },
    ] },
];
const hud = (id, text, x, y, width, color, lift, glow = 55) => ({
  id, text, font: "Condensed", x, y, width, grounded: true, lift, glow, glowColor: color,
  stack: [{ offset: 0, depth: 1, bevel: 0, front: { id: "neon", color } }],
});

const wing = "M0 190 L62 88 L190 0 L270 0 L270 380 L190 380 L62 292 Z";
const wingR = "M270 190 L208 88 L80 0 L0 0 L0 380 L80 380 L208 292 Z";
const yoke = "M0 0 L740 0 L730 80 Q570 130 505 250 Q370 330 235 250 Q170 130 10 80 Z";
const chev = "M0 20 L20 0 L29 0 L9 20 L29 40 L20 40 Z M21 20 L41 0 L50 0 L30 20 L50 40 L41 40 Z";
const chevR = "M50 20 L30 0 L21 0 L41 20 L21 40 L30 40 Z M29 20 L9 0 L0 0 L20 20 L0 40 L9 40 Z";
const plate = (id, d, w, h, x, y, width, lift) => ({
  id, svg: svg(d, w, h), x, y, width, grounded: true, lift,
  stack: [
    { offset: 0, depth: 12, bevel: 9, profile: "chisel", front: "body" },
    { offset: 6, depth: 5, bevel: 4, profile: "round", front: "trim" },
    { offset: 12, depth: 3, bevel: 3, profile: "round", front: "lip" },
  ] });
const mark = (id, d, x, y) => ({
  id, svg: svg(d, 50, 40), x, y, width: 60, grounded: true, lift: 22, glow: 45, glowColor: "#58b8ff",
  stack: [{ offset: 0, depth: 1, bevel: 0, front: { id: "neon", color: "#6fc4ff" } }] });
const drop =
  "M50 0 C62 30 92 52 92 86 C92 112 73 130 50 130 C27 130 8 112 8 86 C8 52 38 30 50 0 Z " +
  "M50 52 C42 68 30 78 30 92 C30 104 39 112 50 112 C61 112 70 104 70 92 C70 78 58 68 50 52 Z";

const project = {
  name: "Chrome gauge",
  scene: "spot", bg: "#18233a",
  camera: { yaw: 0, pitch: 7, fov: 20 },
  light: { angle: -100, elevation: 58, key: 90, fill: 50, rim: 45, rimColor: "#6fb6ff", keyColor: "#f4f8ff",
    shadow: 70, soft: 45, occlusion: 70 },
  env: { preset: "softbox", level: 150, grade: 25, gloss: 40 },
  fx: { glowAmount: 30, glowSize: 60, glowColor: "#2f7dff", glowTint: 60, bloomAmount: 55, bloomThreshold: 62,
    bloomRadius: 40, glints: 0, vignette: 45, contrast: 12, saturation: 10 },
  materials,
  layers: [
    plate("yoke", yoke, 740, 300, 600, 668, 720, 0),
    plate("wing-left", wing, 270, 380, 165, 405, 270, 3),
    plate("wing-right", wingR, 270, 380, 1035, 405, 270, 3),
    mark("back", chev, 84, 405),
    mark("next", chevR, 1116, 405),
    ...gauge("temp", 335, 405, 190, 160, 30, 22, "temp"),
    ...gauge("energy", 865, 405, 190, 160, 30, 22, "energy"),
    hud("temp-label", "TEMP", 250, 388, 70, "#56f0b0", 33, 40),
    hud("temp-value", "OK", 250, 432, 62, "#56f0b0", 33),
    hud("energy-label", "ENERGY", 952, 388, 92, "#58b8ff", 33, 40),
    hud("energy-value", "71%", 952, 434, 80, "#58b8ff", 33),
    { id: "pod-core", svg: svg(ell(100, 72, 100, 72), 200, 144), x: 600, y: 742, width: 176, grounded: true, lift: 30,
      glow: 80, glowColor: "#2f8dff", stack: [{ offset: 0, depth: 2, bevel: 0, front: "core" }] },
    { id: "pod-bezel", svg: annulus(100, 80, 0.74), x: 600, y: 742, width: 220, grounded: true, lift: 30,
      stack: [
        { offset: 0, depth: 20, bevel: 12, profile: "round", front: { id: "sapphire", color: "#3558a8", rough: 42, look: { glsl: wear } }, side: "lip" },
        { offset: 9, depth: 10, bevel: 6, profile: "round", front: "trim" },
      ] },
    { id: "pod-mark", svg: svg(drop, 100, 130), x: 600, y: 738, width: 60, grounded: true, lift: 34, glow: 70,
      glowColor: "#7fe0ff", stack: [{ offset: 0, depth: 3, bevel: 1, front: { id: "neon", color: "#7fe6ff" } }] },
    ...gauge("speedo", 600, 385, 240, 204, 72, 26, "speedo"),
    hud("warn", "WARNING!", 600, 268, 96, "#ff4a3d", 75, 45),
    hud("slow", "SLOW DOWN", 600, 300, 132, "#ff4a3d", 75, 45),
    hud("speed", "75", 600, 382, 132, "#4dff7a", 75, 70),
    hud("unit", "MPH", 600, 466, 100, "#4dff7a", 75, 55),
  ],
};
process.stdout.write(JSON.stringify(project, null, 1));
