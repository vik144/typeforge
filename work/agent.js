// The agent surface: everything a script or a language model needs to drive
// the engine without touching the interface. It is exposed as
// `window.typeforge` in the built app and used headless by script/forge.cjs.
//
//   describe()            what the engine can do: every enum, range and preset
//   expand(project)       fill a compact project out to a full document
//   check(project)        problems as readable messages, nothing applied
//   getDoc() / setDoc(p)  read or replace the open project (undoable)
//   render(options)       a PNG data URL of any project, with layer bounds
//   compare(ref, options) the reference and the render side by side
//
// Agents write a compact project: ids, defaults and material detail may be
// left out and a material can be "gold", "matte #ffffff" or, as a gradient
// from top to foot, "matte #ffd84a #ff8a1a". See
// AGENT-GUIDE.md for the format and the method.
const typeforge = (() => {
  const hex = /^#[0-9a-f]{6}$/i;
  const layerRanges = {
    x: [-W, 2 * W], y: [-H, 2 * H], width: [60, 1600], rot: [-180, 180], glow: [0, 100],
    flare: [0, 100], slant: [-50, 50], lift: [0, 300], tiltX: [-60, 60], tiltY: [-60, 60],
  };
  const slabRanges = { offset: [-20, 60], depth: [0, 120], bevel: [0, 20] };
  const carveRanges = { ring: [0, 30], cut: [0, 30], cutAngle: [-180, 180] };
  const studRanges = { inset: [0, 40], gap: [4, 80], size: [1, 30] };
  const lightRanges = {
    angle: [-180, 180], shadow: [0, 100], soft: [0, 100], occlusion: [0, 100],
    elevation: [5, 90], key: [0, 100], fill: [0, 100], rim: [0, 100],
  };
  const cameraRanges = { yaw: [-70, 70], pitch: [-70, 70], fov: [10, 70] };
  const envRanges = { turn: [-180, 180], level: [0, 300], dome: [0, 100], grade: [0, 100], gloss: [0, 100] };
  const warps = ["straight", "arch", "wave", "bend", "crest"];

  function describe() {
    return {
      api: 1,
      artboard: { width: W, height: H, origin: "top left, y down; layer x/y is the layer centre" },
      layerOrder: "layers[0] is at the back; a layer that overlaps an earlier one stands on top of it, unless it has grounded: true, which keeps it on the board at its own lift",
      fonts,
      fontImport: 'Project "fonts": { "Name": "data:font/ttf;base64,…" } adds up to ' + fontLimits.count + ' typefaces of your own (TTF, OTF or WOFF, about 2 MB each); a layer uses one with "font": "Name". With script/forge.cjs give a file path instead of the data, relative to the project file: "fonts": { "Slab": "fonts/Slab.ttf" }. The font is stored inside the project, so check its licence allows embedding.',
      warps,
      scenes,
      environments: gl.environments,
      profiles: sculpt.profiles,
      maxSlabs: sculpt.maxSlabs,
      maxLayers: 50,
      textures: grainNames,
      gradient: 'material "fade" (#rrggbb): the surface runs from "color" at the top of the lettering to "fade" at its foot. Short form: "matte #ffd84a #ff8a1a". Not on Illustrated materials.',
      ramp: 'material "ramp": two to six #rrggbb colours spread evenly across the lettering, with "rampAngle" in degrees (0 top to foot, 90 left to right, -90 right to left). Use it for rainbows, three-colour gradients and gradients across a word. It replaces color and fade.',
      carve: 'slab "ring" keeps only a stroke that wide along the slab\'s edge (hollow letters, neon tubes, inlines). Slab "cut" with "cutAngle" keeps only the sliver of the slab that faces that direction (-135 upper left), for painted highlights. An inline or highlight is a thin slab placed before the face in the stack with a negative offset: { "offset": -6, "ring": 3, "depth": 2.5, "bevel": 0, "front": "matte #ffffff" }.',
      studs: { about: 'layer "studs": parts set along the letters, on the face. "inset" is the distance in from the edge; 0 runs them along the middle of the strokes.', kinds: gl.studKinds, ranges: studRanges, example: { kind: "bulb", inset: 0, gap: 24, size: 11, color: "#fff1c4" } },
      reflection: 'fx "reflect" (0-100) mirrors the lettering in a polished floor under its lowest edge; "reflectFade" is how far it reaches, "reflectBlur" how soft it is.',
      shapes: shapeNames,
      materials: mats.map((m) => ({
        id: m.id, name: m.name, category: m.cat, color: m.color, metal: m.metal ?? 0, rough: m.rough ?? 0,
        ...(m.coat ? { clearCoat: m.coat } : {}), ...(m.irid ? { iridescent: m.irid } : {}),
        ...(m.glass ? { glass: m.glass } : {}), ...(m.emit ? { emits: m.emit } : {}),
      })),
      styles: textStyles.map((s) => ({ id: s.id, name: s.name, category: s.cat })),
      look: {
        about: 'A custom finish on any standard material: "look": { ... }. Define shared ones once under the project\'s "materials": { "name": { "id": "matte", "color": "#...", "look": { ... } } } and use "name" wherever a material goes.',
        ranges: lookRanges, colors: ["emitColor", "sheenColor"],
        glsl: "Body of: void look(inout vec3 col, inout vec3 glow, vec2 p, float facing, vec3 pos). col = surface colour (linear RGB), glow = emitted light, p = -1..1 across the line (x left to right, y foot to top), facing = 1 on faces and 0 on walls, pos = position in type units (capital letters are about 160 tall, z is depth). Helpers: hash(vec2), noise(vec2), fbm(vec2).",
      },
      script: "Project \"script\": JavaScript (string or array of lines), the body of function (s, THREE). Runs before each draw to model the scene with three.js. See AGENT-GUIDE.md, \"Model script\".",
      ranges: { layer: layerRanges, slab: { ...slabRanges, ...carveRanges }, material: { metal: [0, 100], rough: [0, 100], grain: [0, 100] },
        shape: { ratio: [10, 400], round: [0, 100] }, light: lightRanges, camera: cameraRanges, env: envRanges, fx: fxRanges },
      defaults: { light: defaultLight, camera: defaultCamera, env: defaultEnv, fx: defaultFx },
    };
  }

  // "gold", "matte #ffffff" or a partial record → a full material.
  // ...or the name of one the project defines under "materials".
  function material(m, where, problems, own = {}) {
    if (typeof m === "string") {
      const [id, color, fade] = m.trim().split(/\s+/);
      m = { id, ...(color ? { color } : {}), ...(fade ? { fade } : {}) };
    }
    if (m && Object.hasOwn(own, m.id)) {
      const base = typeof own[m.id] === "string" ? { id: own[m.id] } : own[m.id];
      m = { ...structuredClone(base), ...m, id: base?.id };
    }
    if (!m || !Object.hasOwn(bymat, m.id) || m.id === customCapture.id) {
      problems.push(where + ': unknown material "' + (m?.id ?? m) + '". Use one of: ' + mats.map((x) => x.id).join(", "));
      return matOf("matte");
    }
    const out = { ...matOf(m.id, hex.test(m.color || "") ? m.color : ""), ...m };
    if (m.color && !hex.test(m.color)) problems.push(where + ".color: use #rrggbb, got " + JSON.stringify(m.color));
    if (out.fade && !hex.test(out.fade)) problems.push(where + ".fade: use #rrggbb, got " + JSON.stringify(out.fade));
    if (out.ramp) {
      if (bymat[m.id].finish) problems.push(where + ".ramp: illustrated finishes (" + m.id + ") do not take a ramp");
      else if (!Array.isArray(out.ramp) || out.ramp.length < 2 || out.ramp.length > 6 || out.ramp.some((c) => !hex.test(c)))
        problems.push(where + ".ramp: an array of two to six #rrggbb colours");
      out.rampAngle ??= 0;
      ranges(out, { rampAngle: [-180, 180] }, where, problems);
    }
    if (out.fade && bymat[m.id].finish) problems.push(where + ".fade: illustrated finishes (" + m.id + ") do not take a gradient; use a standard preset such as matte or candy");
    if (!Object.hasOwn(grainNames, out.texture))
      problems.push(where + '.texture: unknown "' + out.texture + '". Use one of: ' + Object.keys(grainNames).join(", "));
    ranges(out, { metal: [0, 100], rough: [0, 100], grain: [0, 100] }, where, problems);
    if (out.look) {
      if (bymat[m.id].finish) problems.push(where + ".look: illustrated finishes (" + m.id + ") do not take a look");
      else if (typeof out.look !== "object") problems.push(where + ".look: must be an object");
      else {
        for (const [k, v] of Object.entries(out.look)) {
          if (lookRanges[k]) ranges(out.look, { [k]: lookRanges[k] }, where + ".look", problems);
          else if (k === "glsl") {
            if (Array.isArray(v)) out.look.glsl = v.join("\n");
            const code = out.look.glsl;
            if (typeof code !== "string" || code.length > 8000) problems.push(where + ".look.glsl: a string (or array of lines) of at most 8000 characters");
            else {
              const error = gl.checkLook(code);
              if (error) problems.push(where + ".look.glsl does not compile: " + error);
            }
          } else if (["emitColor", "sheenColor"].includes(k)) {
            if (!hex.test(v)) problems.push(where + ".look." + k + ": use #rrggbb");
          } else problems.push(where + '.look: unknown "' + k + '". Use: ' + [...Object.keys(lookRanges), "emitColor", "sheenColor", "glsl"].join(", "));
        }
      }
    }
    return out;
  }
  function ranges(o, spec, where, problems) {
    for (const [k, [lo, hi]] of Object.entries(spec))
      if (!Number.isFinite(o[k]) || o[k] < lo || o[k] > hi)
        problems.push(where + "." + k + ": must be a number from " + lo + " to " + hi + ", got " + JSON.stringify(o[k]));
  }
  function oneOf(v, list, where, problems) {
    if (!list.includes(v)) problems.push(where + ': unknown "' + v + '". Use one of: ' + list.join(", "));
  }

  // Fill a compact project out to a full version 2 document, collecting
  // every problem rather than stopping at the first.
  function expand(input, problems = []) {
    const v = structuredClone(input ?? {});
    if (v.version === 1) return v;
    v.version = 2;
    v.name = typeof v.name === "string" ? v.name : "Untitled";
    v.scene ??= "color";
    v.bg ??= "#20222b";
    oneOf(v.scene, Object.keys(scenes), "scene", problems);
    if (!hex.test(v.bg)) problems.push("bg: use #rrggbb, got " + JSON.stringify(v.bg));
    v.light = { ...defaultLight, ...v.light };
    v.camera = { ...defaultCamera, ...v.camera };
    v.env = { ...defaultEnv, ...v.env };
    v.fx = { ...structuredClone(defaultFx), ...v.fx };
    const own = v.materials && typeof v.materials === "object" ? v.materials : {};
    delete v.materials;
    if (Array.isArray(v.script)) v.script = v.script.join("\n");
    if (v.script !== undefined && typeof v.script !== "string") problems.push("script: a string or an array of lines of JavaScript");
    else if (v.script) {
      if (v.script.length > 30000) problems.push("script: at most 30000 characters");
      try {
        new Function("s", "THREE", v.script);
      } catch (e) {
        problems.push("script does not parse: " + e.message);
      }
    }
    ranges(v.light, lightRanges, "light", problems);
    ranges(v.camera, cameraRanges, "camera", problems);
    ranges(v.env, envRanges, "env", problems);
    ranges(v.fx, fxRanges, "fx", problems);
    oneOf(v.env.preset, Object.keys(gl.environments), "env.preset", problems);
    if (!Array.isArray(v.layers)) {
      problems.push("layers: must be an array");
      v.layers = [];
    }
    if (v.layers.length > 50) problems.push("layers: at most 50");
    problems.push(...fontProblems(v.fonts));
    const ownFonts = v.fonts && typeof v.fonts === "object" ? Object.keys(v.fonts) : [];
    const seen = new Set();
    v.layers = v.layers.map((src, i) => {
      const where = "layers[" + i + "]";
      if (!src || typeof src !== "object") {
        problems.push(where + ": must be an object");
        return layer("?", "Block", "matte", W / 2, H / 2, 400);
      }
      const shape = src.kind === "shape" || (!("text" in src) && (src.shape || src.svg));
      const l = { id: "", kind: shape ? "shape" : "text", text: "", font: "Block", x: W / 2, y: H / 2, width: 600, rot: 0,
        glow: 0, glowColor: "", flare: 0, slant: 0, warp: "straight", lift: 0, tiltX: 0, tiltY: 0, visible: true, ...src };
      if (!l.id || seen.has(l.id)) l.id = "l" + i + "-" + (l.text || l.shape || "layer").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
      while (seen.has(l.id)) l.id += "x";
      seen.add(l.id);
      if (typeof l.text !== "string" || l.text.length > 120) problems.push(where + ".text: a string of at most 120 characters (one line per layer)");
      if (!shape && /\n/.test(l.text)) problems.push(where + ".text: one line per layer; split lines into separate layers");
      oneOf(l.font, [...Object.keys(fonts), ...ownFonts], where + ".font", problems);
      oneOf(l.warp, warps, where + ".warp", problems);
      ranges(l, layerRanges, where, problems);
      if ("grounded" in l && typeof l.grounded !== "boolean") problems.push(where + ".grounded: true or false");
      if (l.glowColor && !hex.test(l.glowColor)) problems.push(where + ".glowColor: use #rrggbb or an empty string");
      if (shape) {
        if (typeof l.svg === "string") {
          // An SVG drawn by the agent becomes an extrudable outline.
          try {
            const drawn = shapeGeometry.fromSvg(l.svg);
            Object.assign(l, { shape: "svg", points: drawn.points, svgRatio: drawn.svgRatio });
            l.ratio ??= drawn.svgRatio;
          } catch (e) {
            problems.push(where + ".svg: " + e.message + " (use filled paths, not strokes)");
          }
        }
        delete l.svg;
        l.shape ??= "plate";
        oneOf(l.shape, Object.keys(shapeNames), where + ".shape", problems);
        l.ratio ??= shapeRatios[l.shape] ?? 100;
        l.round ??= 30;
        ranges(l, { ratio: [10, 400], round: [0, 100] }, where, problems);
      }
      // A named style builds the stack when none is given.
      if (!l.stack && l.style) {
        if (!styleById[l.style]) problems.push(where + '.style: unknown "' + l.style + '"');
        else {
          const keep = { font: l.font, slant: l.slant, glow: src.glow, flare: src.flare, glowColor: src.glowColor };
          l.stack = layer("", l.font, "matte", 0, 0, 600).stack;
          applyStyle(l, styleById[l.style]);
          if ("font" in src) l.font = keep.font;
          if ("slant" in src) l.slant = keep.slant;
          for (const k of ["glow", "flare", "glowColor"]) if (keep[k] !== undefined) l[k] = keep[k];
        }
      }
      if (src.studs !== undefined) l.studs = src.studs;
      if (l.studs) {
        if (typeof l.studs === "string") l.studs = { kind: l.studs };
        l.studs = { kind: "bulb", inset: 0, gap: 22, size: 10, color: "#fff1c4", ...l.studs };
        oneOf(l.studs.kind, Object.keys(gl.studKinds), where + ".studs.kind", problems);
        ranges(l.studs, studRanges, where + ".studs", problems);
        if (!hex.test(l.studs.color)) problems.push(where + ".studs.color: use #rrggbb");
      }
      if (!Array.isArray(l.stack) || !l.stack.length) {
        if (l.stack !== undefined) problems.push(where + ".stack: must be a non-empty array of slabs");
        l.stack = [sculpt.slab(0, 20, 6, "round", "matte")];
      }
      if (l.stack.length > sculpt.maxSlabs) problems.push(where + ".stack: at most " + sculpt.maxSlabs + " slabs");
      l.stack = l.stack.map((s, j) => {
        const at = where + ".stack[" + j + "]";
        const slab = { offset: j ? 5 * j : 0, depth: 12, bevel: 3, profile: "round", ...s };
        oneOf(slab.profile, Object.keys(sculpt.profiles), at + ".profile", problems);
        ranges(slab, slabRanges, at, problems);
        if (slab.cut && slab.cutAngle === undefined) slab.cutAngle = -135;
        ranges(slab, Object.fromEntries(Object.entries(carveRanges).filter(([k]) => slab[k] !== undefined)), at, problems);
        slab.front = material(slab.front ?? "matte", at + ".front", problems, own);
        for (const k of ["bevelMat", "side"])
          if (slab[k]) slab[k] = material(slab[k], at + "." + k, problems, own);
          else delete slab[k];
        return slab;
      });
      return l;
    });
    if (!seen.has(v.selected)) v.selected = v.layers.at(-1)?.id ?? null;
    return v;
  }

  // The strict validator has the last word; expand() only explains.
  function prepare(input) {
    const problems = [], full = expand(input, problems);
    if (problems.length) return { ok: false, problems };
    try {
      return { ok: true, problems, doc: validate(full) };
    } catch (e) {
      return { ok: false, problems: [e.message] };
    }
  }
  function check(input) {
    const { ok, problems } = prepare(input);
    return { ok, problems };
  }
  // A project handed to this API is run by whoever called it, script included.
  function need(input) {
    const r = prepare(input);
    if (!r.ok) throw Error("Invalid project:\n- " + r.problems.join("\n- "));
    if (r.doc.script) allowScript(r.doc.script);
    return r.doc;
  }

  const image = (src) =>
    new Promise((done, fail) => {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => fail(Error("Could not read the image"));
      img.src = src;
    });
  // Where each layer lands on the artboard, for layout feedback.
  function layout(d) {
    return d.layers.filter(hasArt).map((l) => {
      const b = projectLayer(l, d).bounds, r = Math.round;
      return { id: l.id, label: l.kind === "text" ? l.text : l.shape,
        left: r(l.x + b.left), top: r(l.y + b.top), right: r(l.x + b.right), bottom: r(l.y + b.bottom) };
    });
  }
  async function paint(d, { scale = 1, transparent = false } = {}) {
    await ready;
    if (d.scene === "image" && d.bgImage) {
      // The photo backdrop loads on its own; wait for it before drawing.
      backdrop("image", d);
      await image(d.bgImage).catch(() => {});
      await new Promise((r) => setTimeout(r, 0));
    }
    scale = clamp(+scale || 1, 0.25, 2);
    const cv = canvasOf(W * scale, H * scale), c = cv.getContext("2d");
    c.scale(scale, scale);
    drawArt(c, d, transparent || d.scene === "clear");
    return cv;
  }
  // render({ project, scale, transparent }) → { png, width, height, layers }.
  // Without a project it draws the one that is open.
  async function render(o = {}) {
    const d = o.project ? need(o.project) : doc, cv = await paint(d, o);
    return { png: cv.toDataURL("image/png"), width: cv.width, height: cv.height, layers: layout(d), ...(gl.scriptError ? { scriptError: gl.scriptError } : {}) };
  }
  // The reference on the left, the render on the right, at the same height,
  // so one look shows what still differs.
  async function compare(reference, o = {}) {
    const d = o.project ? need(o.project) : doc,
      art = await paint(d, o),
      ref = await image(reference),
      h = art.height, w = Math.round((ref.width / ref.height) * h), gap = 12,
      cv = canvasOf(w + gap + art.width, h + 28), c = cv.getContext("2d");
    c.fillStyle = "#111114";
    c.fillRect(0, 0, cv.width, cv.height);
    c.drawImage(ref, 0, 28, w, h);
    c.drawImage(art, w + gap, 28);
    c.fillStyle = "#ffffff";
    c.font = "600 15px sans-serif";
    c.fillText("REFERENCE", 8, 19);
    c.fillText("TYPEFORGE", w + gap + 8, 19);
    return { png: cv.toDataURL("image/png"), width: cv.width, height: cv.height, layers: layout(d), ...(gl.scriptError ? { scriptError: gl.scriptError } : {}) };
  }

  return {
    api: 1,
    get ready() { return ready; },
    describe, expand, check, render, compare,
    getDoc: () => structuredClone(doc),
    // Replaces the open project as one undoable step.
    setDoc(input) {
      const next = need(input);
      commit(() => {
        doc = next;
      });
      return layout(doc);
    },
    // Change the open project in place: update(d => { d.layers[0].rot = -6 }).
    update(fn) {
      const draft = structuredClone(doc);
      fn(draft);
      return this.setDoc(draft);
    },
  };
})();
window.typeforge = typeforge;
