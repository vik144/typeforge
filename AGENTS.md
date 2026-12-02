# AGENTS.md

How the Typeforge repository is laid out, and how to change it without
breaking it. If you only want to make artwork with the engine, read
[AGENT-GUIDE.md](AGENT-GUIDE.md) instead.

## Layout

```
work/                 engine and editor sources (edit these)
  index.tmpl          HTML shell and all CSS; __FONTS__ and __APP__ are filled by build.py
  render.js           shared constants (1200×900 artboard) and canvas helpers; loaded first
  matcap.js           illustrated matcap finishes and their baked sphere captures
  materials.js        PBR material presets: { id, color, metal, rough, texture, grain, fade, ramp }
  geometry.js         font loading and glyph outlines, in the layer's font units
  triangulation.js    refines face triangulations so narrow bevel strips stay connected
  sculpt.js           bevel profiles and slab outlines via integer contour booleans (Clipper)
  shapes.js           badge, plate and SVG-import outlines; same record as a line of type
  surface.js          scene setup: camera, lights, board coordinates
  gl.js               three.js GPU renderer for the lit layers and cast shadow
  fx.js               2D post effects: glow, bloom, colour grade, vignette
  styles.js           one-click text styles (recipes for the depth stack)
  ui.js               the editor interface, undo, save and load (the largest file)
  agent.js            window.typeforge: describe, check, expand, render, compare
  build.py            concatenates everything into outputs/Typeforge.html
  engine/             npm deps + three-entry.js → three.bundle.js (esbuild, committed)
  fonts/, licenses/   the nine built-in OFL fonts and every third-party license text
  examples/           the sample project baked into the build
  test/gl.cjs         headless smoke test (Playwright)
  before-*.html       frozen older builds, kept for visual comparison
script/
  forge.cjs           headless CLI around window.typeforge (describe/check/render/expand/bench)
  build_and_run.sh    build, then open the app
outputs/              the built app and Vik's own example projects and renders
.claude/skills/       a skill that teaches an agent the recreate-a-design loop
```

## How the build works

There is no bundler for the app itself. `work/build.py` reads the files in a
fixed order and joins them into one `<script>` in a single HTML file. Every
file shares one global scope, so:

- Load order matters. It is the list in `build.py`; a file can only use
  names defined by files before it at load time. Add a new file to that list.
- Top-level names must stay unique across all files. Most modules wrap
  themselves in an IIFE (`const gl = (() => { … })()`); follow that.
- Fonts in `work/fonts/*.ttf` are inlined as base64 `@font-face` rules and the
  file stem is the font's name in projects. Add the font's license to
  `work/licenses/` too.
- Only three.js is prebundled. Rebuild it with `npm run three` in
  `work/engine` if you upgrade it.

After any source change, run `python3 work/build.py`. `outputs/Typeforge.html`
is a build output, so never edit it by hand, and commit it alongside the
sources so the prebuilt copy stays current.

## Rules for safe changes

- **Project files are a public format.** `.typeforge` files saved by older
  builds must still open. When adding a field, give it a default in the
  loader/`expand` path instead of requiring it; when renaming, migrate the old
  name. `work/test/gl.cjs` loads `work/test/crystal-rush-v1.typeforge` to
  check this.
- **Keep `agent.js` describe() truthful.** It is generated from the live
  engine tables (fonts, materials, styles, ranges). New enums or presets should
  appear there automatically. If you add one by hand somewhere else, it will
  be invisible to agents.
- **Geometry is in font units** and independent of materials, pixels and
  placement. Keep material changes out of geometry cache keys and geometry
  changes in them.
- **Assets must be redistributable.** Only add fonts, images and libraries
  whose licenses allow it, with the license text alongside. Do not commit
  reference images by other artists.

## Checks

```bash
python3 work/build.py
cd work/test && npm install && node gl.cjs        # renderer smoke test
node script/forge.cjs check work/examples/crystal-rush.typeforge
```

`node script/forge.cjs bench` re-renders reference samples kept in a local
`benchmark/` folder (`benchmark/<name>/reference.png`, `project.json`,
`gaps.json`). That folder is gitignored because the references are other
artists' work; create your own to use it.
