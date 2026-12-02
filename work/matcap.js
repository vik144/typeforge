// The four palette colors describe the light, body, shadow and reflected fill.
// Captures are baked once, then sampled by both the library and the glyph renderer.
const capturePresets = [
  ["lime-glass", "Lime glass", "Translucent", "glass", "ffffec b0d53a 547617 ebff8a"],
  ["mirror", "Studio silver", "Metal", "metal", "faffff a7b4c0 1a212c cfd5de"],
  ["petrol", "Petrol chrome", "Airbrush Chrome", "airbrush", "fee6ff 12bccc 19113a b944ba"],
  ["blue-glass", "Glacier glass", "Translucent", "glass", "f4ffff 4ec5ed 142c53 9cf4ff"],
  ["champagne", "Champagne gold", "Metal", "metal", "fff8dd d3b078 4b341e f0cd8d"],
  ["black-chrome", "Black chrome", "Chrome", "chrome", "edf7ff 697686 09101c 98aac2"],
  ["quartz", "Rose quartz", "Pearl", "pearl", "fffaf3 fad2d5 9b6c94 ffe3cb"],
  ["fire-opal", "Fire opal", "Opal", "opal", "fff4cf f6a184 623f7c 7fefda"],
  ["amber-glass", "Amber glass", "Translucent", "glass", "fff4cf ef9936 752c10 ffda82"],
  ["titanium", "Satin titanium", "Rough Metal", "satin", "eff3f8 969ea7 353740 c5c3bf"],
  ["copper", "Burnished copper", "Rough Metal", "satin", "ffdac3 bc734f 48251e f3bda2"],
  ["horizon", "Violet horizon", "Retro Chrome", "retro", "fff3e4 8dbff9 291438 ff78a5"],
  ["prism", "Prism crystal", "Dispersion", "prism", "fff8ff 9cd0f2 493e83 fba6bb"],
  ["aero", "Aero blue", "Fruitiger", "gel", "ffffff 35bfda 145389 b8ffed"],
  ["porcelain", "Porcelain", "Pastel", "ceramic", "fffefa ebe4dc 6f7486 f3dcd2"],
  ["orchid", "Orchid mist", "Gradient", "gradient", "ffedef e9a4da 65529d 94dbf0"],
  ["lacquer", "Cherry lacquer", "Glossy", "lacquer", "fff0de ba253b 340f29 ff6c61"],
  ["oxblood", "Oxblood resin", "Organic", "resin", "ffe2d1 994141 37191f e29376"],
  ["ultramarine", "Ultramarine", "Airbrush Chrome", "airbrush", "e3ecff 3689ff 100e4d 9255ef"],
  ["moonstone", "Moonstone", "Opal", "opal", "fff9ea b8d2f6 6e719b f2b6cf"],
].map(([id, name, cat, finish, palette]) => ({
  id, name, cat, finish, colors: palette.split(" ").map(hex => "#" + hex),
}));
const customCapture = { id: "custom-map", name: "Imported sphere", cat: "Custom", finish: "custom", colors: ["#ffffff","#eeeeee","#777777","#aaaaaa"] };
const captureSize = 192;
const captureCache = new Map();
// Procedural surface grain laid over the face in glyph space: rust patches,
// glowing lava cracks, carbon weave and the like. Scale is relative to the
// glyph height so the grain reads the same at any type size.
const surfaceTextures = {
  none: "None", brushed: "Brushed metal", scratch: "Scratched", rust: "Rust",
  lava: "Molten cracks", stone: "Cracked stone", carbon: "Carbon weave",
  grid: "Tread plate", hex: "Hex mesh", sparkle: "Glitter",
};
const fract = v => v - Math.floor(v);
function hash2(x, y) {
  return fract(Math.sin(x*127.1 + y*311.7)*43758.5453);
}
function valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx*fx*(3 - 2*fx), uy = fy*fy*(3 - 2*fy);
  return mix(mix(hash2(ix, iy), hash2(ix+1, iy), ux), mix(hash2(ix, iy+1), hash2(ix+1, iy+1), ux), uy);
}
function fbm(x, y, octaves = 4) {
  let v = 0, a = 0.5, n = 0;
  for (let i = 0; i < octaves; i++) { v += a*valueNoise(x, y); n += a; x = x*2.03 + 17.1; y = y*2.03 + 9.2; a *= 0.5; }
  return v/n;
}
function cellEdge(x, y) {
  // Distance between the two nearest jittered cell centers: small on cracks.
  const ix = Math.floor(x), iy = Math.floor(y);
  let d1 = 9, d2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i + hash2(ix+i, iy+j), cy = iy + j + hash2(iy+j+31, ix+i+7);
    const d = Math.hypot(x - cx, y - cy);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return d2 - d1;
}
const woodDark = [138, 96, 66], woodLight = [250, 226, 196];
const lavaHot = [255, 214, 92], lavaWarm = [255, 92, 12], rustDark = [74, 32, 16], rustLight = [184, 92, 38];
function applyTexture(kind, x, y, amount, out) {
  let dark = 0, light = 0, tint = null, tintMix = 0;
  switch (kind) {
    case "brushed": {
      const n = valueNoise(x*0.25, y*42) * 0.6 + valueNoise(x*0.6, y*110) * 0.4;
      dark = 0.5*(1 - n); light = 0.3*smooth(0.68, 1, n);
      break;
    }
    case "scratch": {
      const a = valueNoise(x*0.35 + y*0.9, y*26 - x*0.2), b = valueNoise(x*18 + y*0.4, y*0.3 - x*0.5);
      light = 0.9*smooth(0.88, 0.96, a) + 0.6*smooth(0.92, 0.98, b);
      dark = 0.28*(1 - fbm(x*3, y*3, 3)) + 0.25*smooth(0.9, 0.97, valueNoise(x*0.4 + 4, y*24));
      break;
    }
    case "rust": {
      const f = fbm(x*0.9, y*0.9), patch = smooth(0.42, 0.6, f), grain = fbm(x*7, y*7, 3);
      tint = [0, 1, 2].map(k => mix(rustDark[k], rustLight[k], grain));
      tintMix = patch*(0.55 + 0.45*grain);
      dark = 0.35*smooth(0.55, 0.85, valueNoise(x*14, y*14)) + 0.2*(1 - patch)*(1 - grain);
      break;
    }
    case "lava": {
      const w = fbm(x*0.5, y*0.5, 3)*2.2;
      const e = cellEdge(x*1.5 + w, y*1.5 - w*0.7);
      // Crack width breathes along its length so the seams look torn, not tiled.
      const width = 0.025 + 0.06*fbm(x*1.3 + 5, y*1.3, 2);
      const crack = 1 - smooth(width*0.4, width, e), heat = fbm(x*2.2, y*2.2, 3);
      const ember = smooth(0.62, 0.8, fbm(x*1.1 + 3, y*1.1, 3));
      tint = [0, 1, 2].map(k => mix(lavaWarm[k], lavaHot[k], crack*heat));
      tintMix = Math.max(crack, 0.55*ember);
      dark = (1 - tintMix)*(0.3 + 0.4*(1 - fbm(x*5, y*5, 3)));
      break;
    }
    case "stone": {
      const e = cellEdge(x*1.4 + 0.6*fbm(x, y, 3), y*1.4);
      const crack = 1 - smooth(0.015, 0.07, e), grain = fbm(x*9, y*9, 3);
      dark = 0.8*crack + 0.3*(1 - grain);
      light = 0.18*smooth(0.07, 0.12, e)*(1 - smooth(0.12, 0.2, e));
      break;
    }
    case "carbon": {
      const u = x*3, v = y*3, cx = Math.floor(u), cy = Math.floor(v);
      const across = (cx + cy) & 1, t = across ? fract(u) : fract(v);
      const fiber = Math.sin(Math.PI*t);
      dark = 0.55*(1 - fiber) + 0.15*across;
      light = 0.22*fiber**6;
      break;
    }
    case "grid": {
      // Diamond tread plate: raised slashes in alternating directions.
      const u = x*1.4, v = y*1.4, cx = Math.floor(u), cy = Math.floor(v);
      const fu = fract(u) - 0.5, fv = fract(v) - 0.5, dir = (cx + cy) & 1 ? 1 : -1;
      const along = (fu + dir*fv)*0.707, across = (fu - dir*fv)*0.707;
      const ridge = (1 - smooth(0.07, 0.11, Math.abs(across)))*(1 - smooth(0.26, 0.32, Math.abs(along)));
      // Lit on the upper flank, shadowed below, with a dark cast just past the ridge.
      const side = across*dir;
      light = 0.8*ridge*smooth(0.04, -0.06, side);
      dark = 0.6*ridge*smooth(-0.02, 0.08, side) + 0.35*smooth(0.1, 0.13, side)*(1 - smooth(0.13, 0.2, side))*(1 - smooth(0.24, 0.3, Math.abs(along)));
      break;
    }
    case "hex": {
      const q = x*2.4, r = y*2.4*1.1547, row = Math.floor(r), off = (row & 1)*0.5;
      const hx = fract(q + off) - 0.5, hy = fract(r) - 0.5;
      const edge = Math.max(Math.abs(hx), Math.abs(hy)*0.866 + Math.abs(hx)*0.5);
      const line = smooth(0.4, 0.47, edge);
      dark = 0.75*line; light = 0.3*(1 - line)*smooth(0.15, -0.3, hy + hx*0.3);
      break;
    }
    case "stripes": {
      // Bold painted bands across the lettering, as on retro block type.
      const w = Math.cos(TAU*y*2);
      dark = 0.72*smooth(-0.12, 0.12, w);
      break;
    }
    case "lines": {
      // Engraver's shading: fine lines that swell and thin along their run.
      const w = Math.cos(TAU*y*5), swell = 0.25 + 0.5*valueNoise(x*0.7, Math.floor(y*5 + 0.5)*1.7);
      dark = 0.7*smooth(swell - 0.25, swell + 0.25, w);
      break;
    }
    case "dots": {
      // Perforated sheet: rows of punched holes with a lit lower lip.
      const u = fract(x*3) - 0.5, v = fract(y*3) - 0.5, d = Math.hypot(u, v);
      dark = 0.85*(1 - smooth(0.2, 0.27, d));
      light = 0.35*smooth(0.24, 0.3, d)*(1 - smooth(0.3, 0.38, d))*smooth(-0.1, 0.3, v);
      break;
    }
    case "wood": {
      // Sawn planks: long wavy grain, darker growth lines and plank seams.
      const board = y*0.5, plank = Math.floor(board), py = y + 3.7*plank,
        bend = fbm(x*0.35 + plank*5, py*0.8, 3),
        ring = 0.5 + 0.5*Math.cos(TAU*(py*5 + bend*8 + 0.6*valueNoise(x*0.5, py*3))),
        fine = valueNoise(x*0.8, py*60);
      tint = [0, 1, 2].map(k => mix(woodDark[k], woodLight[k], clamp(0.3 + 0.5*ring + 0.3*fine - 0.3*hash2(plank, 7))));
      tintMix = 0.95;
      dark = 0.25*smooth(0.75, 1, ring)*fine + 0.6*smooth(0.46, 0.5, Math.abs(fract(board) - 0.5));
      light = 0.1*smooth(0.8, 1, fine)*(1 - ring);
      break;
    }
    case "sparkle": {
      // Flakes catch the light one by one: a soft dot with a tiny cross.
      const u = x*2.4, v = y*2.4, iu = Math.floor(u), iv = Math.floor(v), h = hash2(iu, iv);
      const ox = 0.3 + 0.4*hash2(iv + 3, iu), oy = 0.3 + 0.4*hash2(iu + 9, iv);
      const dx = Math.abs(fract(u) - ox), dy = Math.abs(fract(v) - oy), d = Math.hypot(dx, dy);
      const flake = smooth(0.55, 0.8, h), size = 0.6 + 0.8*hash2(h*91, 3);
      const cross = (1 - smooth(0, 0.035, dy))*(1 - smooth(0, 0.3*size, dx)) +
        (1 - smooth(0, 0.035, dx))*(1 - smooth(0, 0.3*size, dy));
      light = flake*clamp(1 - smooth(0.02, 0.1*size, d) + 0.8*cross);
      // Fine metallic grit between the flakes.
      const grit = hash2(Math.floor(x*14), Math.floor(y*14));
      light = Math.max(light, 0.35*smooth(0.9, 1, grit));
      dark = 0.3*(1 - fbm(x*6, y*6, 2)) + 0.15*(1 - grit);
    }
  }
  for (let k = 0; k < 3; k++) {
    let c = out[k];
    if (tint) c = mix(c, tint[k]*(0.45 + 0.55*c/255) + (kind === "lava" ? tint[k]*0.6 : 0), clamp(tintMix));
    c *= 1 - clamp(dark);
    c += (255 - c)*clamp(light);
    out[k] = mix(out[k], c, amount);
  }
}

// A virtual studio with a sky, a dark horizon, strip boxes and a floor
// bounce. All inputs are view-space sphere normals (+y down, +z toward us).
// Each finish mixes four palette colors: body runs shadow -> body color,
// fill adds reflected color, white adds light, and spectrum adds a hue sweep
// for iridescent and dispersive finishes.
const spectrumPhase = [0, 1/3, 2/3];
function shadeCapture(kind, colors, x, y, z, out) {
  const rx = 2*z*x, ry = 2*z*y, rz = 2*z*z - 1, r = Math.hypot(x, y);
  const fresnel = (1-z)**3;
  const spot = (cx, cy, width, height, tilt = 0) =>
    Math.exp(-(((x-cx+(y-cy)*tilt)/width)**2 + ((y-cy)/height)**2)*2);
  const box = (cx, cy, width, height, tilt = 0) => {
    const d = ((x-cx+(y-cy)*tilt)/width)**4 + ((y-cy)/height)**4;
    return 1 - smooth(0.52, 1.35, d);
  };
  const top = spot(-0.06,-0.81,0.35,0.14);
  const side = spot(-0.64,-0.45,0.18,0.29,-0.58);
  const window = 0.7*spot(0.56,-0.47,0.27,0.43,-0.52)+0.3*box(0.57,-0.49,0.16,0.26,-0.55);
  const key = clamp(0.57*z - 0.38*x - 0.57*y);
  const wrap = clamp(0.5 + 0.5*(-0.45*x - 0.6*y + 0.66*z))**0.8;
  let body = 0.45 + 0.48*key, fill = 0, white = 0, spectrum = 0, hue = 0;
  switch (kind) {
    case "metal": case "chrome": case "retro": case "satin": {
      // The horizon sits just below the view axis, so every rounded stroke
      // crosses it: bright sky above, a dark band, then the floor bounce.
      const soft = kind === "satin" ? 1 : 0;
      const t = ry + 0.12 + 0.1*rx + 0.05*Math.sin(2.2*rx + 0.6*rz);
      const sky = 1 - smooth(-0.02 - 0.18*soft, 0.03 + 0.22*soft, t);
      body = sky*(0.5 + 0.5*smooth(0.4, -0.9, t));
      fill = smooth(0.2 - 0.1*soft, 0.7, t)*(0.85 - 0.45*smooth(0.8, 1, r));
      const strip = Math.exp(-((t + 0.07)**2)/(0.0016 + 0.012*soft));
      white = 0.5*smooth(-0.3, -1.2, t) + 0.9*strip + window*0.7 + top*0.6 + side*0.7 + fresnel*0.3*sky;
      if (kind === "chrome") { body *= 0.5; fill *= 0.55; }
      if (kind === "satin") { white *= 0.75; body = 0.04 + 0.96*body + 0.018*Math.sin(ry*220 + rx*3); }
      if (kind === "retro") {
        // Sunset chrome: deep sky at the zenith, a hot line on the horizon, warm ground.
        body = sky*(0.35 + 0.65*smooth(-1.1, -0.05, t));
        fill = smooth(0.02, 0.3, t)*(1 - 0.35*smooth(0.75, 1, r));
        white = 0.75*Math.exp(-((t - 0.01)**2)/0.0012) + 0.25*smooth(-0.6, -1.3, t) + window*0.6 + side*0.55 + top*0.4;
      }
      break;
    }
    case "airbrush": {
      const horizon = ry + 0.11*rx + 0.12*Math.sin(3*rx + 0.8*rz);
      const strip = Math.exp(-((horizon + 0.12)**2)/0.003);
      // Low frequencies keep the airbrushed bands broad on narrow strokes.
      const sweep = Math.sin(rx*1.9 + rz*1.6 + 1.1*ry + 0.4);
      fill = 0.12 + 0.8*smooth(-0.75, 0.85, sweep);
      body = 0.2 + 0.78*(0.5 + 0.5*Math.cos(2.6*ry - 1.5*rx + 0.8*rz));
      white = strip*0.64 + window*0.74 + top*0.55 + side*0.65 + fresnel*0.46 + 0.36*spot(0.2,-0.6,0.24,0.16);
      break;
    }
    case "glass": case "prism": case "gel": {
      // Thick glass: a luminous core, a darker band where the path through the
      // material is longest, a bright inner lip at the rim, and light gathered
      // from the floor along the lower edge.
      const band = smooth(0.42, 0.8, r)*(1 - smooth(0.86, 0.97, r));
      body = 0.62 + 0.38*z + 0.12*key - 0.5*band*(0.55 + 0.45*smooth(-0.4, 0.6, y));
      const floor = smooth(0.05, 0.9, y)*(0.35 + 0.65*smooth(0.55, 0.98, r));
      fill = clamp(1.05*floor + 0.55*spot(0.05,0.82,0.95,0.26) + 0.35*spot(-0.8,0.2,0.25,0.7) + 0.25*fresnel);
      const lip = smooth(0.84, 0.975, r)*(1 - smooth(0.985, 1, r)*0.4);
      white = 0.62*spot(-0.34,-0.3,0.62,0.56)        // broad pale highlight
        + 0.95*spot(-0.44,-0.6,0.3,0.1,-0.5)          // window streak
        + top*0.85 + side*0.7 + window*0.45
        + lip*(0.38 + 0.4*smooth(0.2, -0.8, y));      // inner lip, brightest on top
      if (kind === "prism") {
        // Dispersion splits the rim and the thick band into a spectrum.
        spectrum = 0.4*smooth(0.5, 0.95, r) + 0.18*band;
        hue = 1.3*r + 0.35*Math.atan2(y, x)/Math.PI + 0.2*x;
        white *= 0.85;
      }
      if (kind === "gel") white += 0.42*box(-0.16,-0.48,0.43,0.1,0.39);
      break;
    }
    case "pearl": {
      // Soft nacre: diffuse form, a broad satin highlight, tinted sheen at grazing angles.
      body = 0.25 + 0.75*wrap;
      fill = smooth(0.35, 1, r)*(0.55 + 0.45*Math.sin(2.6*x - 2*y + 1.1));
      white = 0.55*spot(-0.3,-0.36,0.5,0.42) + top*0.5 + side*0.35 + fresnel*0.25;
      spectrum = 0.16*smooth(0.45, 1, r);
      hue = 0.6*x - 0.9*y + 0.8*r;
      break;
    }
    case "opal": {
      // Play of color: broad, slowly turning hue patches over a milky body.
      body = 0.35 + 0.65*wrap;
      fill = 0.5 + 0.4*Math.sin(2.1*x + 1.5*y + 2.4*z);
      spectrum = 0.34*(0.55 + 0.45*Math.sin(3.1*x - 2.3*y + 1.7*z)) * (0.4 + 0.6*smooth(0.1, 0.9, r));
      hue = 0.7*x - 0.55*y + 0.9*z;
      white = 0.5*spot(-0.3,-0.38,0.42,0.36) + top*0.55 + side*0.45 + fresnel*0.3;
      break;
    }
    case "gradient": {
      // A clean diagonal ramp between body and fill with a glossy coat.
      body = 0.3 + 0.7*wrap;
      fill = smooth(-0.85, 0.85, 0.62*x + 0.78*y);
      white = 0.42*spot(-0.32,-0.4,0.45,0.38) + top*0.6 + side*0.45 + fresnel*0.25;
      break;
    }
    case "ceramic":
      // Glazed porcelain: wrapped diffuse light, a crisp small gloss, cool floor bounce.
      body = wrap**1.7;
      fill = 0.45*smooth(0.15, 1, y)*smooth(0.4, 1, r);
      white = 0.6*spot(-0.38,-0.45,0.2,0.15) + 0.3*top + 0.3*window + fresnel*0.15;
      break;
    case "lacquer":
      // Deep pigment under a clear coat: dark falloff and sharp studio cards.
      body = 0.12 + 0.88*key**0.85;
      fill = 0.55*smooth(0.25, 1, y)*smooth(0.5, 1, r);
      white = 0.95*(top + side + window) + 0.5*Math.exp(-((ry - 0.55)**2)/0.004)*smooth(0.4, 0.9, r) + fresnel*0.3;
      break;
    case "resin":
    default:
      // Cast resin: light scatters inside, so the lower rim glows warm.
      body = 0.2 + 0.8*wrap + 0.06*Math.sin(rx*5 + 2*Math.sin(ry*4) + rz);
      fill = 0.65*smooth(0.05, 1, y)*smooth(0.3, 1, r) + 0.25*fresnel;
      white = 0.8*(top + side) + 0.35*window + fresnel*0.15;
  }
  for (let k=0;k<3;k++) {
    const base = mix(colors[2][k], colors[1][k], clamp(body));
    let c = mix(mix(base, colors[3][k], clamp(fill)), colors[0][k], clamp(white));
    if (spectrum) c = mix(c, 255*(0.58 + 0.42*Math.cos(2*Math.PI*(hue + spectrumPhase[k]))), clamp(spectrum));
    out[k] = c;
  }
}

// Extend the equator into the map corners so filtering and UV offsets never
// pick up the background surrounding a sphere.
function captureMap(mat, palette, packed) {
  const key = mat.id + (packed || palette.join(""));
  if (captureCache.has(key)) return captureCache.get(key);
  const n = captureSize, pixels = new Uint8ClampedArray(n*n*3);
  if (packed) {
    const bytes = atob(packed);
    for(let i=0;i<pixels.length;i++) pixels[i] = bytes.charCodeAt(i);
  } else {
    const colors = palette.map(rgb), out = [0,0,0];
    for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
      const x = (2*i+1)/n-1, y = (2*j+1)/n-1;
      const radius = Math.hypot(x,y), scale = Math.max(1,radius/0.9995);
      shadeCapture(mat.finish,colors,x/scale,y/scale,Math.sqrt(Math.max(0,1-(radius/scale)**2)),out);
      pixels.set(out,(j*n+i)*3);
    }
  }
  const levels = [{pixels, n}];
  while (levels.at(-1).n > 6) {
    const prev = levels.at(-1), n = prev.n/2, small = new Uint8ClampedArray(n*n*3);
    for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
      const i = (2*y*prev.n+2*x)*3;
      for(let k=0;k<3;k++) small[(y*n+x)*3+k] = 0.25*(prev.pixels[i+k]+prev.pixels[i+3+k]+prev.pixels[i+3*prev.n+k]+prev.pixels[i+3*prev.n+3+k]);
    }
    levels.push({pixels: small,n});
  }
  if(captureCache.size >= 30) captureCache.delete(captureCache.keys().next().value);
  captureCache.set(key, levels);
  return levels;
}

function sampleCapture(level, u, v, out) {
  const {pixels,n} = level;
  const px = clamp(u)*(n-1), py = clamp(v)*(n-1);
  const x = Math.floor(px), y = Math.floor(py), fx = px-x, fy = py-y;
  const i = 3*(y*n+x), right = x+1<n ? 3 : 0, down = y+1<n ? 3*n : 0;
  for(let k=0;k<3;k++) out[k]=mix(mix(pixels[i+k],pixels[i+right+k],fx),mix(pixels[i+down+k],pixels[i+down+right+k],fx),fy);
}

function captureSwatch(mat, palette = mat.colors, packed) {
  const cv = canvasOf(180,114), c = cv.getContext("2d");
  const map = captureMap(mat,palette,packed)[0], img=c.createImageData(cv.width,cv.height);
  const out=[0,0,0];
  for(let y=0;y<cv.height;y++) for(let x=0;x<cv.width;x++) {
    const u=(x-89.5)/48, v=(y-54.5)/48, radius=Math.hypot(u,v);
    const coverage=clamp((1-radius)*48+0.5), i=4*(y*cv.width+x);
    const bg=23+6*(1-y/cv.height)-9*Math.exp(-((u/0.83)**2+((v-1)/0.13)**2));
    if(coverage) sampleCapture(map,0.5+u*0.5,0.5+v*0.5,out);
    for(let k=0;k<3;k++) img.data[i+k]=mix(bg+k*1.4,out[k],coverage);
    img.data[i+3]=255;
  }
  c.putImageData(img,0,0);
  return cv.toDataURL();
}

// Exact squared Euclidean distance transform (Felzenszwalb & Huttenlocher),
// one row or column at a time.
async function readMaterialImage(file, sphere) {
  const img = new Image(), url=URL.createObjectURL(file);
  try {
    img.src=url;
    await img.decode();
    const n=captureSize, c=canvasOf(n,n).getContext("2d",{willReadFrequently:true});
    const size=Math.min(img.naturalWidth,img.naturalHeight);
    if (sphere) c.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,n,n);
    else c.drawImage(img,0,0,n,n);
    const data=c.getImageData(0,0,n,n).data, rows=[];
    for(let y=0;y<n;y++) {
      const row=[];
      for(let x=0;x<n;x++) {
        const nx=(2*x+1)/n-1, ny=(2*y+1)/n-1, r=sphere ? Math.max(1,Math.hypot(nx,ny)/0.97) : 1;
        const ix=Math.floor((1+nx/r)*n/2), iy=Math.floor((1+ny/r)*n/2);
        const i=4*(iy*n+ix); row.push(data[i],data[i+1],data[i+2]);
      }
      rows.push(String.fromCharCode(...row));
    }
    return btoa(rows.join(""));
  } finally { URL.revokeObjectURL(url); }
}
