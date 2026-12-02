#!/usr/bin/env node
// Headless Typeforge for agents and scripts. Runs the built app
// (outputs/Typeforge.html) in a headless browser and talks to window.typeforge.
//
//   node script/forge.cjs describe
//   node script/forge.cjs check   project.json
//   node script/forge.cjs render  project.json out.png [--ref design.png] [--scale 1] [--transparent]
//   node script/forge.cjs expand  project.json out.typeforge
//   node script/forge.cjs bench   [sample ...] [--update]
//   (render, check and expand take --script model.js to use that file as the project script)
//
// `render --ref` writes the reference and the render side by side. `expand`
// writes the full project file that the app opens. `bench` re-renders every
// sample under benchmark/ and compares it with its kept render.png; --update
// accepts the new renders. See benchmark/README.md. Everything prints JSON.
const fs = require("node:fs"), path = require("node:path");
const root = path.resolve(__dirname, "..");
const { chromium } = require(path.join(root, "work/test/node_modules/playwright-core"));

const args = process.argv.slice(2), flags = {}, rest = [];
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith("--")) rest.push(args[i]);
  else if (["--ref", "--scale", "--script"].includes(args[i])) flags[args[i].slice(2)] = args[++i];
  else flags[args[i].slice(2)] = true;
}
const [command, input, output] = rest;
const usage = () => {
  console.error(fs.readFileSync(__filename, "utf8").split("\n").slice(4, 11).map((l) => l.slice(3)).join("\n"));
  process.exit(64);
};
if (!["describe", "check", "render", "expand", "bench"].includes(command) || (!["describe", "bench"].includes(command) && !input) ||
  (["render", "expand"].includes(command) && !output)) usage();

const mime = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
const dataUrl = (file) => {
  const type = mime[path.extname(file).toLowerCase()];
  if (!type) throw Error("Reference must be a PNG, JPEG or WebP image");
  return "data:" + type + ";base64," + fs.readFileSync(file).toString("base64");
};
// A project names its own fonts by file, relative to the project file; the
// engine wants the bytes, so they are read in here.
const fontMime = { ".ttf": "font/ttf", ".otf": "font/otf", ".woff": "font/woff" };
const embedFonts = (project, dir) => {
  if (!project.fonts || typeof project.fonts !== "object") return;
  for (const [name, value] of Object.entries(project.fonts)) {
    if (typeof value !== "string" || value.startsWith("data:")) continue;
    const file = path.resolve(dir, value), type = fontMime[path.extname(file).toLowerCase()];
    if (!type) throw Error(`fonts["${name}"]: ${value} must be a .ttf, .otf or .woff file`);
    if (!fs.existsSync(file)) throw Error(`fonts["${name}"]: no file at ${file}`);
    project.fonts[name] = "data:" + type + ";base64," + fs.readFileSync(file).toString("base64");
  }
};
const print = (o) => console.log(JSON.stringify(o, null, 2));

// ---- bench: the kept references, their scenes and what still differs ----
const benchDir = path.join(root, "benchmark");
const classes = ["tuning", "composition", "missing-primitive", "renderer-defect"];
const axes = ["geometry", "materials", "lighting", "composition", "overall"];
// A pixel counts as changed when any channel moves by more than `step`; a
// sample counts as changed when more than `limit` of its pixels did.
const step = 24, limit = 0.002, benchScale = 0.5;
const pixelDiff = async ([a, b, step]) => {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const [ia, ib] = await Promise.all([load(a), load(b)]);
  if (ia.width !== ib.width || ia.height !== ib.height) return { changed: 1, sizes: [[ia.width, ia.height], [ib.width, ib.height]] };
  const data = (im) => {
    const c = Object.assign(document.createElement("canvas"), { width: im.width, height: im.height }).getContext("2d", { willReadFrequently: true });
    c.drawImage(im, 0, 0);
    return c.getImageData(0, 0, im.width, im.height).data;
  };
  const da = data(ia), db = data(ib);
  let n = 0;
  for (let i = 0; i < da.length; i += 4)
    if (Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]), Math.abs(da[i + 3] - db[i + 3])) > step) n++;
  return { changed: n / (da.length / 4) };
};
const readGaps = (dir) => {
  const file = path.join(dir, "gaps.json"), problems = [];
  if (!fs.existsSync(file)) return { record: null, problems: ["gaps.json is missing"] };
  let record;
  try { record = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return { record: null, problems: ["gaps.json: " + e.message] }; }
  for (const [k, v] of Object.entries(record.scores || {}))
    if (!axes.includes(k)) problems.push(`scores.${k}: use one of ${axes.join(", ")}`);
    else if (v !== null && !(typeof v === "number" && v >= 0 && v <= 5)) problems.push(`scores.${k}: a number from 0 to 5, or null when not judged`);
  (record.gaps || []).forEach((g, i) => {
    if (!g.what) problems.push(`gaps[${i}].what: say what differs`);
    if (!classes.includes(g.class)) problems.push(`gaps[${i}].class: use one of ${classes.join(", ")}`);
    if (g.class === "missing-primitive" && !g.primitive) problems.push(`gaps[${i}].primitive: name the reusable capability that would close it`);
  });
  return { record, problems };
};
async function bench(page, names) {
  if (!fs.existsSync(benchDir)) throw Error("No benchmark/ folder");
  const all = fs.readdirSync(benchDir).filter((n) => fs.existsSync(path.join(benchDir, n, "project.json"))).sort();
  const unknown = names.filter((n) => !all.includes(n));
  if (unknown.length) throw Error(`No such sample: ${unknown.join(", ")}. Samples: ${all.join(", ")}`);
  const png = (file) => "data:image/png;base64," + fs.readFileSync(file).toString("base64");
  const save = (file, url) => fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
  const samples = [], byClass = Object.fromEntries(classes.map((c) => [c, 0])), wanted = {};
  for (const name of names.length ? names : all) {
    const dir = path.join(benchDir, name), at = (f) => path.join(dir, f), out = { sample: name };
    samples.push(out);
    const { record, problems } = readGaps(dir);
    if (problems.length) out.gapProblems = problems;
    if (record) {
      out.scores = record.scores || {};
      out.gaps = (record.gaps || []).length;
      for (const g of record.gaps || []) {
        if (g.class in byClass) byClass[g.class]++;
        if (g.class === "missing-primitive" && g.primitive) (wanted[g.primitive] ||= []).push(name);
      }
    }
    let project;
    try { project = JSON.parse(fs.readFileSync(at("project.json"), "utf8")); } catch (e) { out.status = "failed"; out.problems = ["project.json: " + e.message]; continue; }
    if (fs.existsSync(at("model.js"))) project.script = fs.readFileSync(at("model.js"), "utf8");
    try { embedFonts(project, dir); } catch (e) { out.status = "failed"; out.problems = [e.message]; continue; }
    const checked = await page.evaluate((p) => typeforge.check(p), project);
    if (!checked.ok) { out.status = "failed"; out.problems = checked.problems; continue; }
    const options = { project, scale: benchScale };
    const shot = await page.evaluate((o) => typeforge.render(o), options);
    if (shot.scriptError) { out.status = "failed"; out.problems = ["script: " + shot.scriptError]; continue; }
    const kept = fs.existsSync(at("render.png"));
    if (kept) {
      const d = await page.evaluate(pixelDiff, [png(at("render.png")), shot.png, step]);
      out.changed = +(d.changed * 100).toFixed(3);
      if (d.changed <= limit) { out.status = "same"; fs.rmSync(at("render.new.png"), { force: true }); continue; }
      if (!flags.update) { out.status = "changed"; save(at("render.new.png"), shot.png); continue; }
    }
    out.status = kept ? "updated" : "new";
    save(at("render.png"), shot.png);
    fs.rmSync(at("render.new.png"), { force: true });
    const ref = ["reference.png", "reference.jpg", "reference.jpeg", "reference.webp"].map(at).find((f) => fs.existsSync(f));
    if (ref) save(at("compare.png"), (await page.evaluate(([r, o]) => typeforge.compare(r, o), [dataUrl(ref), options])).png);
    else out.note = "no reference image: regression check only";
  }
  const bad = samples.filter((s) => s.status === "failed" || s.status === "changed" || s.gapProblems);
  print({
    ok: !bad.length, samples, gapsByClass: byClass,
    // The primitives asked for, most samples first: what to build next.
    wantedPrimitives: Object.entries(wanted).map(([primitive, list]) => ({ primitive, samples: [...new Set(list)] })).sort((a, b) => b.samples.length - a.samples.length),
  });
  if (bad.length) process.exitCode = 1;
}

(async () => {
  const app = path.join(root, "outputs/Typeforge.html");
  if (!fs.existsSync(app)) throw Error("Build the app first: python3 work/build.py");
  const project = input && command !== "bench" && JSON.parse(fs.readFileSync(input, "utf8"));
  if (project && flags.script) project.script = fs.readFileSync(flags.script, "utf8");
  if (project) embedFonts(project, path.dirname(path.resolve(input)));
  const browser = await chromium.launch({ headless: true, args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto("file://" + app);
    await page.waitForFunction(() => window.typeforge);
    await page.evaluate(() => typeforge.ready);
    if (command === "bench") return await bench(page, rest.slice(1));
    if (command === "describe") return print(await page.evaluate(() => typeforge.describe()));
    const checked = await page.evaluate((p) => typeforge.check(p), project);
    if (!checked.ok || command === "check") {
      print(checked);
      process.exitCode = checked.ok ? 0 : 1;
      return;
    }
    if (command === "expand") {
      const full = await page.evaluate((p) => { const d = typeforge.expand(p); validate(d); return d; }, project);
      fs.writeFileSync(output, JSON.stringify(full, null, 2));
      return print({ ok: true, wrote: output });
    }
    const options = { project, scale: +flags.scale || 1, transparent: !!flags.transparent };
    const shot = flags.ref
      ? await page.evaluate(([ref, o]) => typeforge.compare(ref, o), [dataUrl(flags.ref), options])
      : await page.evaluate((o) => typeforge.render(o), options);
    fs.writeFileSync(output, Buffer.from(shot.png.split(",")[1], "base64"));
    print({ ok: !shot.scriptError, ...(shot.scriptError ? { scriptError: shot.scriptError } : {}), wrote: output, width: shot.width, height: shot.height, layers: shot.layers });
    if (shot.scriptError) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
