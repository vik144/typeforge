# Typeforge for agents

How a language model recreates a lettering design in Typeforge: what the engine
is, the project format, the tools, the method, and what to do when the engine
cannot yet make the effect.

## The loop

1. Look at the reference image and break it down (see "Reading a reference").
2. Write a compact project as JSON.
3. Render it beside the reference and look at the result:

   ```bash
   node script/forge.cjs render my.json out.png --ref reference.png --scale 0.6
   ```

4. Name the largest visible difference, change the fields that own it, render
   again. Three to six passes is normal. Fix in this order: layout and
   proportions, then silhouette (font, outlines, depth), then colour, then
   light, then effects.
5. When it matches, write the file the app opens:
   `node script/forge.cjs expand my.json "outputs/Name.typeforge"`.

Each call takes about ten seconds. Problems come back as a list of messages
that name the field and the allowed values, so read them instead of guessing.

## Tools

| Command | Result |
| --- | --- |
| `node script/forge.cjs describe` | Every font, material, style, texture, shape, scene, range and default, read from the live engine. Run it first; it is always current, this guide may not be. |
| `node script/forge.cjs check p.json` | `{ ok, problems }` without rendering. |
| `node script/forge.cjs render p.json out.png` | PNG plus each layer's bounding box on the artboard. `--ref image` puts the reference on the left. `--scale 0.25–2`. `--transparent` drops the backdrop. |
| `node script/forge.cjs expand p.json out.typeforge` | The full project file. |
| `node script/forge.cjs bench [sample …] [--update]` | Re-renders the kept references under `benchmark/` and reports which renders changed, the gaps by class and the primitives most samples want. |
| `--script model.js` on `check`, `render`, `expand` | Uses that file as the project's model script. |

Build first if the engine sources changed: `python3 work/build.py`.

The same functions are on `window.typeforge` in the running app, for an agent
driving a browser: `describe()`, `check(p)`, `expand(p)`, `getDoc()`,
`setDoc(p)`, `update(fn)`, `render({ project, scale, transparent })`,
`compare(referenceDataUrl, options)`. `setDoc` and `update` change what the
user sees and are one undo step each. `render` and `compare` return
`{ png, width, height, layers }` where `png` is a data URL.

## The model

- The artboard is 1200 × 900, origin top left. A layer's `x`, `y` is its
  centre; `width` is the width of the lettering face.
- A layer is one line of text or one shape. Two lines are two layers.
- `layers[0]` is at the back. A layer that overlaps an earlier one stands on
  top of it in depth, so order is also height. `"grounded": true` on a layer
  switches that off: it stays on the board and its height is its own stack
  plus `lift`. Use it for flat artwork whose lines overlap.
- Each layer is a **stack** of up to 6 **slabs**, front to back. A slab is the
  outline grown outward by `offset`, extruded by `depth`, with a `bevel` on its
  front edge shaped by `profile`. Slab 0 is the letter face. Later slabs with
  larger offsets are the outlines and backing plates seen around it.
- Offsets, depths and bevels are in type units, so they scale with `width`.
  The same numbers give the same look at any size.
- Each slab has up to three surfaces: `front` (the face), `bevelMat` (the
  bevel) and `side` (the extruded wall). The last two default to `front`.
- A material is a preset plus a colour: `"gold"`, `"matte #ffab1a"`, or
  `{ "id": "candy", "color": "#ff3d8e", "rough": 20, "texture": "sparkle", "grain": 60 }`.
  The preset decides the kind of surface (metal, clear coat, glass, emissive,
  matte); `color`, `fade`, `metal`, `rough`, `texture` and `grain` adjust it.
- The scene has one camera (`yaw`, `pitch`, `fov`), one key light with fill and
  rim (`light`), a reflected room (`env`) and post effects (`fx`).

## Compact project

Anything left out takes a default. Ids are made up for you.

```json
{
  "name": "Sticker title",
  "scene": "spot", "bg": "#6f8fe6",
  "camera": { "yaw": 0, "pitch": -15, "fov": 18 },
  "light": { "angle": -70, "elevation": 62, "key": 85, "fill": 75, "rim": 0 },
  "env": { "level": 170, "grade": 85, "gloss": 0 },
  "fx": { "glowAmount": 0, "bloomAmount": 0, "glints": 0, "vignette": 0 },
  "layers": [
    { "text": "SUPER", "font": "RoundDisplay", "x": 600, "y": 380, "width": 700, "rot": -3,
      "stack": [
        { "offset": 0, "depth": 30, "bevel": 4, "profile": "round",
          "front": "matte #ffab1a", "bevelMat": "matte #ffd75a", "side": "matte #6a22c4" },
        { "offset": 16, "depth": 6, "bevel": 2, "front": "matte #8f3de8" },
        { "offset": 30, "depth": 5, "bevel": 2, "front": "matte #ffffff" }
      ] }
  ]
}
```

Layer fields: `text`, `font`, `x`, `y`, `width`, `rot`, `slant` (shear),
`warp` (`straight`, `arch`, `bend`, `wave`, `crest`), `tiltX`, `tiltY`, `lift`
(raise off the board), `grounded`, `glow`, `glowColor`, `flare`, `visible`,
`stack`, `studs`.

Slab fields beyond `offset`, `depth`, `bevel`, `profile` and the three
surfaces: `ring` keeps only a stroke that wide along the slab's edge, and
`cut` with `cutAngle` keeps only the sliver that faces that direction. See
"Lines, highlights and studs".

Shortcuts:

- `"style": "style-legend"` with no `stack` builds the whole stack from a
  built-in style. Start from a style when one is close, then render, run
  `expand`, and edit the stack it produced.
- A shape layer has `"shape"` (`plate`, `crest`, `shield`, `banner`, `circle`,
  `ring`, `hexagon`, `star`, `burst`) with `ratio` (height as % of width) and
  `round`.
- **Any other shape**: give `"svg": "<svg viewBox='0 0 100 80'><path d='…'/></svg>"`
  on a layer with no `text`. Filled paths become an outline that takes a stack
  like lettering does. Use this for crowns, hearts, stars, speech bubbles,
  custom backplates and ornaments. Strokes are ignored; draw filled shapes.

## Your own fonts

When none of the nine built-in faces has the right structure, bring the font.
A project carries up to six of its own under `fonts`, and a layer names one
in `font`:

```json
{
  "fonts": { "Slab": "fonts/AlfaSlabOne-Regular.ttf" },
  "layers": [ { "text": "BARE", "font": "Slab", "width": 600 } ]
}
```

With `script/forge.cjs` the value is a file path relative to the project
file (TTF, OTF or WOFF, about 2 MB at most; not WOFF2). `expand` writes the
font into the `.typeforge` file as a data URL, which is also the form
`window.typeforge` takes. In the app, Type → Import font file does the same.
Names start with a letter and may not reuse a built-in name.

The font travels inside the project, so use one whose licence allows
embedding (the SIL Open Font License does) and keep its licence text beside
it. Characters the font lacks fall back to a system font.

## Lines, highlights and studs

These come from hand-lettering and layer-style technique: an inline, a
painted shine, a hollow neon tube, a row of marquee bulbs.

- **Hollow letters and tubes.** `"ring": 6` on the face slab leaves a stroke
  6 wide around the outline and nothing inside. With a `neon` front and a
  `round` bevel it is a bent glass tube.
- **Inline.** A thin slab *before* the face with a negative offset and a
  ring: `{ "offset": -6, "ring": 3, "depth": 2.5, "bevel": 0, "front": "matte #ffffff" }`.
  It sits on the face, 6 in from the edge. The first slab that has neither
  `ring` nor `cut` is the face.
- **Painted highlight.** The same, with `cut` in place of `ring`:
  `{ "offset": -4, "cut": 3, "cutAngle": -135, "depth": 1.5, "bevel": 0, "front": "matte #ffffff" }`
  keeps only the slivers that face the upper left. `cutAngle` uses the same
  degrees as `light.angle` (−90 up, −135 upper left, 0 right). Thin strokes
  want a small `cut` (2–3); block letters take 4–6.
- **Channel letter.** A raised rim is a ring slab first, then the face:
  `[{ "ring": 4.5, "depth": 13 }, { "depth": 6 }]`. The face then sits 13 lower.
- **Studs.** `"studs": { "kind": "bulb", "inset": 0, "gap": 24, "size": 12, "color": "#fff1c4" }`
  on a layer sets parts along the letters, on the face: `bulb` (lit, blooms),
  `rivet` (polished dome), `stitch` (thread dashes). `inset` is the distance
  in from the edge; `0` runs them along the middle of the strokes.
- **Colour ramp.** A material takes `"ramp": ["#ff2d95", "#7a3cff", "#22c6ff"]`
  (two to six colours, evenly spaced) and `"rampAngle"` (0 top to foot, 90
  left to right). It replaces `color` and `fade`: rainbows, three-stop
  gradients, a gradient across a word.
- **Patterns.** Textures `stripes`, `lines` (engraver's shading), `dots`
  (perforated) and `wood` (planks) join the grains. A pattern that must
  follow the lettering (a fading dot screen, ruling on the walls) is a `look`.
- **Mirror floor.** `fx.reflect` (0–100) mirrors the lettering under its
  lowest edge; `reflectFade` is its reach and `reflectBlur` its softness.
  Use a dark scene and a camera from the front or a little above
  (`pitch` 0 to 10).
- **Shapes.** `scroll` (ribbon with folded tails), `arrow`, `drop`, `heart`
  and `play` (rounded tile with a triangle cut out) join the badge shapes.

- **Painting on glass.** On a glass material a `look` paints with density:
  where it darkens `col` the surface absorbs the view behind it, and `glow`
  shows at full strength. `look.glass` runs to 1.3 for a nearly clear body,
  and a layer made only of glass at 1 or more casts no shadow. `style-droplet`
  paints a water drop this way; `style-coin` paints a coin face from `p`.
  Both are drawn for one shape (`drop`, `circle`) and fall back to a plain
  stack on anything else.

The Effects styles are worked examples of all of these. Start from one
(`"style": "style-broadway"`), `expand` it and edit the stack: `tropical`,
`varsity`, `glacier`, `sporty`, `timber`, `broadway`, `noodle`, `retro`,
`tube`, `thunder`, `sale`, `fashion`, `halftone`, `signpaint`, `lollipop`,
`gloss`, `engraved`, `droplet`, `coin`, `jelly`.

## Custom looks: write the material

When no preset gives the surface, write it. Any standard material takes a
`look`, and a project can name its own materials once under `materials`:

```json
"materials": {
  "sun": { "id": "matte", "color": "#ffd23a", "fade": "#ff8a12",
    "look": { "coat": 0.3, "glsl": [
      "float cap = smoothstep( 0.45, 0.95, p.y ) * facing;",
      "col = mix( col, vec3( 1.0 ), 0.22 * cap );"
    ] } }
},
"layers": [ { "text": "SUPER", "stack": [ { "front": "sun" } ] } ]
```

`look` fields: `coat` (clear coat, 0–1), `irid` (foil rainbow, 0–1), `glass`
(see-through, 0–1), `emit` (gives off light, 0–4) with `emitColor`, `sheen`
(0–1) with `sheenColor`, `reflect` (how strongly the room shows, 0–4), and
`glsl`.

`glsl` is the body of this fragment-shader function, as a string or an array
of lines:

```glsl
void look(inout vec3 col, inout vec3 glow, vec2 p, float facing, vec3 pos)
```

- `col` the surface colour in linear RGB, after `color` and `fade`. Change it.
  Lighting, reflections and `env.grade` are applied to the result.
- `glow` light the surface gives off; starts at zero. Add to it for lit
  windows, hot cracks, LED dots.
- `p` position across the line, −1 to 1: `p.x` left to right, `p.y` foot to top.
- `facing` 1 on the flat face, falling to 0 on bevels and walls. Multiply by
  it to keep an effect off the sides.
- `pos` the point in type units (capitals are about 160 tall; `pos.z` is
  depth). Use it for patterns that should keep their size: stripes, dots,
  halftone, wood rings.
- helpers: `hash(vec2)`, `noise(vec2)`, `fbm(vec2)`, all 0 to 1.

`check` compiles the snippet and reports errors with your own line numbers. A
look that fails to compile renders as the plain material. Ideas: stripes
(`step(0.5, fract(pos.y / 20.0))`), a hard two-tone split at a height, a
highlight sweep, halftone dots, speckle from `hash`, marble from `fbm`.

## Model script: build it in three.js

When the stack of slabs cannot make the form, model it. A project `script` is
JavaScript, the body of `function (s, THREE)`, run before every draw. Keep it
in its own file and pass `--script model.js` to `render` and `expand`.

```js
const t = s.layers.title;                         // by layer id
const gold = s.material({ id: "matte", color: "#ffd83a", fade: "#ff9412" });
const ball = new THREE.Mesh(s.tone(new THREE.SphereGeometry(17, 24, 16)), gold);
ball.position.copy(s.at(340, 260, 58 * t.scale)); // artboard x, y, height
ball.castShadow = true;
s.root.add(ball);
```

The stage `s`:

- `s.layers[id]` for each visible layer:
  - `.mesh` the layer's `THREE.Mesh` (hide it with `.visible = false` to
    replace it with your own);
  - `.shapes()` its outline as `THREE.Shape[]` in type units, y up, for
    `ExtrudeGeometry` with your own bevel, `LatheGeometry`, `ShapeGeometry`;
    add the result under a group that copies `.mesh.matrix`;
  - `.editable()` a private copy of the geometry to deform vertex by vertex;
  - `.setMaterial(slab, "front" | "bevel" | "side", material)`;
  - `.scale` artboard pixels per type unit, `.layer` the layer record.
- `s.root` the group to add objects to. `s.scene`, `s.camera`, `s.lights`
  (`key`, `fill`, `rim`, `kick`) are there to read or adjust.
- `s.material(record)` an engine material from a project material record,
  looks and gradients included. Any three.js material also works.
- `s.tone(geometry)` gives your geometry what `fade` and `p` in looks read.
- `s.at(x, y, z)` artboard pixels and height above the board to a position.
  The board is z = 0, +z toward the viewer; a layer's top is its stack depth
  times `.scale`, plus what it stands on.
- `s.doc`, `s.W`, `s.H`, `THREE` (core plus `SVGLoader`).

Rules: everything the script adds or changes lasts one frame, so build it
fresh each run and keep no state. Errors come back as `scriptError` from
`render`. What the script adds is drawn, lit and shadowed, but the 2D passes
do not know about it: no layer `glow`, no contact shadow, no click selection
in the editor, no box in `layers`. Keep the lettering itself as layers where
you can, so it stays editable, and script the parts layers cannot make.

Scripts are code. The command-line tool and `window.typeforge` run a project's
script because the caller supplied it. The app asks before running a script
that arrives in an opened file, and the Canvas inspector can stop or remove it.

## Reading a reference

Answer these before writing JSON.

1. **Lines and layout.** How many lines, where each sits on a 1200 × 900
   board, how wide, how rotated, arched or straight. Use the `layers` boxes
   that `render` returns to correct position and size numerically.
2. **Typeface.** Pick the closest of the nine fonts by structure: heavy rounded
   sans (`RoundDisplay`, `Bubble`), wide block (`Block`), italic speed
   (`Racing`), tall narrow (`Condensed`), serif capitals (`Decorative`), scripts
   (`Brush`, `Script`, `Swash`). If none is close, find an openly licensed
   font with the right structure and import it; see "Your own fonts".
3. **Rings, outside in.** Walk from the outer edge of the logo to the letter
   face and list every colour band. Each band is a slab: its `offset` is how far
   it sits outside the letter, and bands share one silhouette when their offsets
   are large enough to merge neighbouring letters (about 14 and up).
4. **Depth.** Is there a visible extruded wall, in which direction, how deep,
   what colour? Wall colour is the slab's `side`. Direction comes from the
   camera: negative `pitch` looks up from below and shows walls under the
   letters; `yaw` shows them to one side. Low `fov` (15–20) flattens it toward
   a poster; high `fov` exaggerates perspective.
5. **Surface.** Flat cartoon colour is `matte` with `env.gloss` 0. A glossy
   highlight band is `candy` or `ivory` (clear coat). Mirror metal is `chrome`
   or `gold` with low `rough`. Glow from within is `neon`. Rainbow sheen is
   `holo` or `aurora`. Grain is a `texture`.
6. **Light.** Where is the brightest edge (that is `light.angle`, degrees,
   with −90 straight up and −135 upper left), how hard are shadows (`shadow`,
   `soft`), is there a coloured back edge (`rim`, `rimColor`).
7. **Atmosphere.** Outer glow (`fx.glowAmount`, `glowColor`), bloom on
   highlights, sparkles (`fx.flares`: `{ x, y, r, s, color }`), light rays,
   vignette. Flat mobile-game art usually wants all of these at 0.

## Recipes

**Sticker or mobile-game title** (flat colour, thick outlines, one shared
backing, deep walls under the letters). Build it in three tiers, each tier one
layer per line with the same text, font, `x`, `width` and `rot`:

1. ring layers first: two flat slabs, white at offset about 34 and the outer
   colour at about 40, each 4 deep;
2. plate layers next: one flat slab at offset about 23 in the backing colour.
   Putting every plate above every ring is what removes the white seam
   between lines;
3. face layers last: one slab, `depth` 50–60, `side` in the dark wall colour,
   `bevelMat` a lighter tint, a `fade` on the front. A face `offset` of 3–5
   makes the typeface bolder.

Set `"grounded": true` on every ring, plate and face layer, and `"lift": 3`
on the plates so they clear the rings. Lines can then overlap without one
climbing onto the other.

Then `matte` everywhere, `env.gloss` 0, `env.level` about 170, `light.rim` 0,
`fill` 70+, all `fx` amounts 0. The wall under the letters is `depth` seen by
the camera: `camera.pitch` −25 to −30 with `fov` about 16 shows a wall about a
fifth of the letter height. A tall face drifts up the picture away from its
plate, so give face layers a larger `y` than their rings and plates (about 25
to 35 more) and use the returned `layers` boxes to centre each face inside its
plate. Ornaments (crown, star) are `svg` layers built the same way, last in
the list and not grounded, so they sit on top of the lettering; small details
such as gems are a further `svg` layer on top.

**Gradient faces.** Give a material a `fade` colour: the surface runs from
`color` at the top of the lettering to `fade` at its foot. Short form
`"matte #ffd84a #ff8a1a"`, long form `{ "id": "matte", "color": "#ffd84a", "fade": "#ff8a1a" }`.
It works on `front`, `bevelMat` and `side`, on every preset except the
Illustrated ones. The gradient spans the whole line, not each letter.

**Lighter top, richer foot.** `env.grade` (0–100) shades every surface from
light at the top of the lettering to saturated at the bottom, on top of any
gradient. Lower it (20–40) when faces already carry a `fade`.

**Chrome or gold badge.** Start from `style-legend`, `style-crystal` or
`style-marquee`; put a `crest` or `shield` shape first in `layers`; keep
`env.preset` `softbox`, `gloss` 45–65; warm metals want a warm `rimColor`.

**Neon tube.** `style-tube`, or a face slab with `ring` 5–7, `neon` front and
a round bevel; layer `glow` 70+.

**Neon.** `neon` front, dark `onyx` backing slab, `scene` `ink` or `midnight`,
layer `glow` 60+, `fx.bloomAmount` 40+.

**Clean matte 3D.** Start from `style-pure`, `style-baby` or `style-chill`.

## Things that go wrong

- Letters fuse into a blob: the face `offset` or `bevel` is too large for the
  font, or `width` is too small for a long word.
- The face floats off its backing: the face layer is tall and the camera is
  steep. Reduce the face `depth` or bring `pitch` toward 0.
- Colours look washed or grey: the preset is a metal reflecting the room. Use
  `matte` or a gloss preset, or lower `env.level`.
- An unwanted white stripe on faces: lower `env.gloss`.
- Everything is tinted pink or purple: `light.rim` with the default violet
  `rimColor`, or `fx.glowAmount` with the default glow colour.
- A layer jumps up the picture after a small move: its box began to overlap
  an earlier layer, so it now stands on top of it and the camera sees it
  higher. Watch `top` in the returned boxes; set `grounded` on flat artwork,
  or move the lines apart.
- Two grounded layers flicker or show through each other: their tops are at
  the same height. Give one a small `lift`.
- A later layer hides an earlier one's outline: move the outline into a back
  layer (the sticker recipe).

## When the engine cannot do it

Say what is missing rather than faking it badly. Sort every remaining
difference into one class before touching the engine:

- `tuning` the fields exist and their values are off;
- `composition` existing slabs, looks or the model script can make it,
  arranged differently;
- `missing-primitive` nothing in `describe` can make it;
- `renderer-defect` the engine should do it and does it wrongly.

Only the last two are engine work, and a missing primitive is only worth
adding as the smallest general tool that more than one design would use.
Record the attempt as a sample in `benchmark/` (`benchmark/README.md` has the
layout and the `gaps.json` format) so the gap counts toward what gets built
next.

Known limits, found by recreating real designs:

| Wanted | Today | Where it would go |
| --- | --- | --- |
| Gradient stops at uneven positions, or a hard edge inside one | evenly spaced `ramp`, or a `look` | the ramp in the shader patch in `work/gl.js` `material()` |
| A typeface outside the nine | import it: project `fonts` (see "Your own fonts") | to make one built in: drop a `.ttf` in `work/fonts/`, add it to `fonts` in `work/render.js`, add its licence to `work/licenses/` |
| Multi-colour artwork, true 3D ornaments (crowns, gems, balls) | model them in the script | — |
| A pattern or finish no preset has | write a `look` | — |
| Per-letter colour, size or rotation | one layer per letter | — |
| Letter spacing (tracking) | spaces between letters, or one layer per letter | `outline()` in `work/geometry.js` |
| Inner shadows, drop shadow offsets | cast shadows from the light only; a dark `cut` slab reads as an inner shadow | post effects in `work/fx.js` |
| Studs on a slab other than the face, or a custom stud shape | model them in the script | `studs()` in `work/gl.js` |
| A warp other than the five | — | `map()` in `work/geometry.js` `outline()` |

Source map for extending the engine:

- `work/geometry.js` text to outlines, warps. `work/shapes.js` shape outlines, SVG import.
- `work/sculpt.js` slabs, bevel profiles, mesh building.
- `work/materials.js` presets and material validation. `work/matcap.js` illustrated finishes.
- `work/gl.js` GPU materials, environments, lighting. `work/surface.js` camera, layer placement, `drawArt`.
- `work/fx.js` glow, bloom, flares, rays, grade. `work/styles.js` one-click styles.
- Looks and the script hook live in `work/gl.js` (`checkLook`, `material`, `runScript`).
- `work/ui.js` the editor and `validate()`. `work/agent.js` the agent API and its readable checks.
- `work/build.py` bundles everything into `outputs/Typeforge.html`. `node work/test/gl.cjs` is the smoke test.

Before and after an engine change run `node script/forge.cjs bench`. A sample
reported `changed` that you did not mean to change is a regression; accept
intended changes with `--update`.

When you add a capability, add its field to `validate()` and to `expand()` and
`describe()` in `work/agent.js`, so the next agent can find and use it, then
add a row or a recipe here.
