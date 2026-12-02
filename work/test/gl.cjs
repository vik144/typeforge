// Smoke test for the GPU renderer: node work/test/gl.cjs
// Loads the built app, checks that scenes render, that old projects migrate,
// that the depth stack and shapes build, and that exports keep their alpha.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright-core");
const file = "file://" + path.resolve(__dirname, "../../outputs/Typeforge.html");
setTimeout(() => { console.error("Timed out"); process.exit(2); }, 90000).unref();
(async () => {
  const b = await chromium.launch({ headless: true, args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(file);
    await p.waitForSelector("#content", { timeout: 30000 });
    const stats = (transparent) => p.evaluate((transparent) => {
      const cv = canvasOf(W, H), c = cv.getContext("2d"), t0 = performance.now();
      drawArt(c, doc, transparent);
      const ms = performance.now() - t0, d = c.getImageData(0, 0, W, H).data;
      let covered = 0, lit = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200) covered++; if (d[i] + d[i + 1] + d[i + 2] > 380) lit++; }
      return { ms, covered: covered / (W * H), lit: lit / (W * H), corner: d[3] };
    }, transparent);

    // The default scene draws lit lettering on an opaque backdrop.
    let s = await stats(false);
    assert.equal(s.corner, 255);
    assert.ok(s.lit > 0.03, "lettering is lit: " + s.lit);

    // A transparent export keeps a clear corner and solid lettering.
    s = await stats(true);
    assert.equal(s.corner, 0);
    assert.ok(s.covered > 0.08 && s.covered < 0.8, "lettering coverage " + s.covered);

    // Version 1 projects load with a migrated depth stack.
    const sample = await p.evaluate((v1) => {
      const v = validate(v1);
      return { version: v.version, stacks: v.layers.map((l) => l.stack.length), mats: v.layers.map((l) => l.stack[0].front.id) };
    }, JSON.parse(fs.readFileSync(path.join(__dirname, "crystal-rush-v1.typeforge"), "utf8")));
    assert.equal(sample.version, 2);
    assert.ok(sample.stacks.every((n) => n >= 1 && n <= 3));

    // Each slab owns three material roles; outlines grow the silhouette.
    const solid = await p.evaluate(() => {
      const l = layer("Ag", "Block", "gold", 600, 450, 600);
      const roles = (x) => [...new Set(sculpt.mesh(typeGeometry.outline(x), x).triangles.map((t) => t.role))].sort((a, b) => a - b);
      const before = roles(l), w1 = projectLayer(l).bounds;
      l.stack.push(sculpt.slab(30, 6, 2, "cove", matOf("holo")));
      const after = roles(l), w2 = projectLayer(l).bounds;
      return { before, after, grew: w2.right - w2.left - (w1.right - w1.left) };
    });
    assert.deepEqual(solid.before, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    assert.deepEqual(solid.after.slice(-3), [9, 10, 11]);
    assert.ok(solid.grew > 10);

    // Every profile, shape and material builds and renders without error.
    const all = await p.evaluate(() => {
      const out = [];
      for (const profile of Object.keys(sculpt.profiles)) {
        const l = layer("R8", "Racing", "chrome", 600, 450, 500);
        l.stack[0].profile = profile;
        out.push(sculpt.mesh(typeGeometry.outline(l), l).triangles.length > 100);
      }
      for (const k of Object.keys(shapeNames)) {
        if (k === "svg") continue;
        const l = shapeLayer(k, "gunmetal", 600, 450, 700);
        out.push(sculpt.mesh(shapeGeometry.outline(l), l).triangles.length > 20);
      }
      // The clean samples load in their own typefaces on both colour backdrops.
      for (const name of Object.keys(cleanSamples)) {
        const d = validate(cleanSample(name));
        out.push(d.layers[0].font !== "Block" && d.light.soft === 55);
        drawArt(canvasOf(W, H).getContext("2d"), d);
      }
      doc = validate(legendSample());
      doc.layers.forEach((l, i) => (l.stack[0].front = matOf(mats[(i * 7) % mats.length].id)));
      drawArt(canvasOf(W, H).getContext("2d"), doc);
      return out;
    });
    assert.ok(all.every(Boolean), "all profiles and shapes build");

    // Orbiting the camera moves the projected silhouette and hit testing follows.
    const orbit = await p.evaluate(() => {
      doc = validate(legendSample());
      const l = doc.layers[1], a = projectLayer(l).bounds.left;
      doc.camera.yaw = 30;
      const m = projectLayer(l), b = m.bounds.left, [x, y] = m.face(0, 0);
      return { moved: Math.abs(a - b), hit: hit(x, y)?.id === l.id || hit(x + 12, y)?.id === l.id };
    });
    assert.ok(orbit.moved > 5 && orbit.hit);

    // The agent surface fills in a compact project, explains mistakes by
    // field, turns an SVG into a shape and renders with layer bounds.
    const agent = await p.evaluate(async () => {
      const compact = { layers: [
        { text: "Hi", font: "Bubble", stack: [{ depth: 20, front: "matte #ffd84a #ff7a1a", side: "candy" }] },
        { svg: "<svg viewBox='0 0 10 10'><path d='M0 10 L5 0 L10 10 Z'/></svg>", width: 200, stack: [{ front: "gold" }] },
        { text: "Styled", style: "style-chill" },
      ] };
      const full = typeforge.expand(compact), shot = await typeforge.render({ project: compact, scale: 0.25 });
      return {
        ok: typeforge.check(compact).ok,
        side: full.layers[0].stack[0].side.id, fade: full.layers[0].stack[0].front.fade, shape: full.layers[1].shape, styled: full.layers[2].stack.length,
        png: shot.png.startsWith("data:image/png"), boxes: shot.layers.length, wide: shot.layers[0].right > shot.layers[0].left,
        bad: typeforge.check({ layers: [{ text: "A", font: "Nope", stack: [{ depth: 999, front: "gould" }] }] }).problems,
        ranges: Object.keys(typeforge.describe().ranges),
      };
    });
    assert.deepEqual([agent.ok, agent.side, agent.shape, agent.styled, agent.png, agent.boxes, agent.wide], [true, "candy", "svg", 3, true, 3, true]);
    assert.equal(agent.fade, "#ff7a1a");
    assert.equal(agent.bad.length, 3);
    assert.ok(agent.bad[0].includes("layers[0].font") && agent.bad[0].includes("Bubble"));

    // A grounded layer keeps its height when it overlaps an earlier one.
    const ground = await p.evaluate(() => {
      const a = layer("AA", "Block", "gold", 600, 450, 600), b = layer("AA", "Block", "gold", 600, 460, 600);
      const d = validate({ ...initial(), layers: [a, b], selected: a.id });
      const stood = standing(d).get(b.id), alone = standing(d).get(a.id);
      b.grounded = true;
      return { stood, alone, grounded: standing(validate(d)).get(b.id), kept: d.layers[1].grounded };
    });
    assert.ok(ground.stood > ground.alone + 10 && ground.kept === true);
    assert.equal(ground.grounded, ground.alone);

    // A custom look compiles its shader and changes the picture; a broken
    // one is explained and falls back to the plain surface.
    const looks = await p.evaluate(async () => {
      const make = (glsl) => ({ scene: "ink", fx: { fxOn: false }, materials: { mine: { id: "matte", color: "#808080", look: { glsl } } },
        layers: [{ text: "H", font: "Block", width: 700, stack: [{ depth: 4, bevel: 0, front: "mine" }] }] });
      const middle = async (project) => {
        const img = new Image();
        img.src = (await typeforge.render({ project, scale: 0.25 })).png;
        await img.decode();
        const c = canvasOf(img.width, img.height).getContext("2d");
        c.drawImage(img, 0, 0);
        const d = c.getImageData(0, 0, img.width, img.height).data;
        let r = 0, g = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) { r += d[i]; g += d[i + 1]; n++; }
        return [r / n, g / n];
      };
      const red = await middle(make("col = vec3( 1.0, 0.0, 0.0 ); glow = vec3( 0.4, 0.0, 0.0 );"));
      return { red, bad: typeforge.check(make("col = nope;")).problems, kept: typeforge.expand(make("col *= 1.0;")).layers[0].stack[0].front.look.glsl };
    });
    assert.ok(looks.red[0] > 150 && looks.red[1] < 60, "look recolours the face: " + looks.red);
    assert.ok(looks.bad.length === 1 && /look\.glsl does not compile: line 1/.test(looks.bad[0]), looks.bad[0]);
    assert.equal(looks.kept, "col *= 1.0;");

    // A project script models with three.js, but one from a file only runs
    // once it has been allowed; its errors are reported, not thrown.
    const scripted = await p.evaluate(async () => {
      const script = "window.ran = (window.ran || 0) + 1; const m = new THREE.Mesh(new THREE.SphereGeometry(150, 16, 12), s.material({ id: 'matte', color: '#ff0000' })); m.position.copy(s.at(1000, 150, 100)); s.root.add(m); window.shapes = s.layers[Object.keys(s.layers)[0]].shapes().length;";
      const d = validate({ ...initial(), script });
      window.ran = 0;
      const draw = () => drawArt(canvasOf(W / 4, H / 4).getContext("2d"), d);
      draw();
      const blocked = window.ran;
      allowScript(script);
      draw();
      const ran = window.ran;
      allowScript(script, false);
      const out = await typeforge.render({ project: { script: ["s.missing.call();"], layers: [{ text: "A" }] }, scale: 0.25 });
      return { blocked, ran, shapes: window.shapes, error: out.scriptError, parse: typeforge.check({ script: "((", layers: [] }).problems[0] };
    });
    assert.deepEqual([scripted.blocked, scripted.ran], [0, 1]);
    assert.ok(scripted.shapes >= 1 && /undefined/.test(scripted.error) && /script does not parse/.test(scripted.parse), JSON.stringify(scripted));

    // Carved slabs, studs, colour ramps and the mirror floor each change the
    // picture; every effect style and new texture builds and validates.
    const carved = await p.evaluate(async () => {
      const pixels = async (project, pick) => {
        const img = new Image();
        img.src = (await typeforge.render({ project: { scene: "ink", camera: { yaw: 0, pitch: 0, fov: 20 }, ...project, fx: { fxOn: false, ...project.fx } }, scale: 0.25 })).png;
        await img.decode();
        const c = canvasOf(img.width, img.height).getContext("2d");
        c.drawImage(img, 0, 0);
        return pick(c.getImageData(0, 0, img.width, img.height).data, img.width, img.height);
      };
      const lit = (d) => { let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n; };
      const word = (slab, extra) => ({ layers: [{ text: "HO", font: "Block", width: 800, ...extra, stack: [{ depth: 6, bevel: 0, front: "matte #ffffff", ...slab }] }] });
      const solid = await pixels(word({}), lit), hollow = await pixels(word({ ring: 5 }), lit), sliver = await pixels(word({ cut: 5 }), lit);
      const plain = await pixels(word({ front: "matte #202020" }), lit),
        bulbs = await pixels(word({ front: "matte #202020" }, { studs: { kind: "bulb", gap: 24, size: 12 } }), lit);
      const ends = await pixels(word({ front: { id: "matte", ramp: ["#ff0000", "#0000ff"], rampAngle: 90 } }), (d, w, h) => {
        const sum = (x0, x1) => { let r = 0, b = 0; for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) { r += d[(y * w + x) * 4]; b += d[(y * w + x) * 4 + 2]; } return r - b; };
        return [sum(0, w >> 1), sum(w >> 1, w)];
      });
      const lower = (d, w, h) => { let n = 0; for (let i = Math.round(h * 0.72) * w * 4; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 150) n++; return n; };
      const quiet = { fxOn: true, glowAmount: 0, bloomAmount: 0, glints: 0, vignette: 0 },
        floor = await pixels({ ...word({}, { y: 380 }), fx: quiet }, lower),
        mirrored = await pixels({ ...word({}, { y: 380 }), fx: { ...quiet, reflect: 90 } }, lower);
      const styles = textStyles.filter((t) => t.cat === "Effects").map((t) => {
        const l = layer("Ag", "Block", "gold", 600, 450, 600);
        applyStyle(l, t);
        validate({ ...initial(), layers: [l], selected: l.id });
        return sculpt.mesh(typeGeometry.outline(l), l).triangles.length > 100;
      });
      const d = validate({ ...initial(), layers: ["stripes", "lines", "dots", "wood"].map((texture, i) => {
        const l = layer("A", "Block", "matte", 200 + i * 250, 450, 200);
        Object.assign(l.stack[0].front, { texture, grain: 80 });
        return l;
      }) });
      drawArt(canvasOf(W / 4, H / 4).getContext("2d"), d);
      return {
        solid, hollow, sliver, plain, bulbs, ends, floor, mirrored, styles,
        names: [{ ring: 3 }, { cut: 3 }, {}].map((x, i, all) => slabName({ stack: all.map((y) => ({ ...y })) }, i)),
        dropped: validate({ ...initial(), layers: [{ ...layer("A", "Block", "gold", 600, 450, 300), studs: null }] }).layers[0].studs,
        bad: typeforge.check({ layers: [{ text: "A", studs: { kind: "nail" }, stack: [{ ring: 99, front: { id: "matte", ramp: ["#fff"] } }] }] }).problems.length,
      };
    });
    assert.ok(carved.hollow > 50 && carved.hollow < carved.solid * 0.7, "a ring keeps only the stroke: " + [carved.hollow, carved.solid]);
    assert.ok(carved.sliver > 20 && carved.sliver < carved.solid * 0.5, "a cut keeps only a sliver: " + [carved.sliver, carved.solid]);
    assert.ok(carved.bulbs > carved.plain + 30, "bulbs light up: " + [carved.plain, carved.bulbs]);
    assert.ok(carved.ends[0] > 0 && carved.ends[1] < 0, "a ramp runs red to blue: " + carved.ends);
    assert.ok(carved.mirrored > carved.floor + 100, "the floor mirrors the lettering: " + [carved.floor, carved.mirrored]);
    assert.ok(carved.styles.length >= 20 && carved.styles.every(Boolean), "effect styles build");
    assert.deepEqual(carved.names, ["Inline", "Highlight", "Face"]);
    assert.equal(carved.dropped, undefined);
    assert.equal(carved.bad, 3);

    s = await stats(false);
    console.log("render", Math.round(s.ms) + " ms");
    assert.deepEqual(errors, []);
    console.log("ok");
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
