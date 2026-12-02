// All model coordinates are in the original layer's local font units. Geometry
// is independent of material settings, device pixels, and layer placement.
const typeGeometry = (() => {
  const loadedFonts = new Map();
  const outlines = new Map();
  const probe = canvasOf(1, 1).getContext("2d");

  // Fonts a project carries with it: { name: "data:font/ttf;base64,…" }.
  // `use` names the project being drawn; a parsed font is kept per name and
  // parsed again only when that name's data changes.
  const projectFonts = new Map();
  let active = {},
    stamps = 0;
  const parse = (data) =>
    opentype.parse(Uint8Array.from(atob(data.slice(data.indexOf(",") + 1)), (ch) => ch.charCodeAt(0)).buffer);
  function use(map) {
    active = map || {};
  }
  function projectFont(name) {
    if (!Object.hasOwn(active, name)) return null;
    let entry = projectFonts.get(name);
    if (!entry || entry.data !== active[name])
      projectFonts.set(name, (entry = { data: active[name], font: parse(active[name]), stamp: ++stamps }));
    return entry;
  }
  // Why a font file cannot be used, or "" when it can.
  const checked = new Map();
  function checkFont(data) {
    if (checked.has(data)) return checked.get(data);
    let problem = "";
    try {
      const font = parse(data);
      if (!font.charToGlyphIndex("A") && !font.charToGlyphIndex("a") && !font.charToGlyphIndex("0"))
        problem = "has no Latin letters or digits";
    } catch (e) {
      problem = "is not a font this app can read (use TTF, OTF or WOFF, not WOFF2)";
    }
    if (checked.size >= 16) checked.delete(checked.keys().next().value);
    checked.set(data, problem);
    return problem;
  }
  function fontFor(name) {
    if (!loadedFonts.has(name)) {
      const rule = [...document.styleSheets[0].cssRules].find(
        (rule) =>
          rule.style?.getPropertyValue("font-family").replace(/["']/g, "") ===
          name,
      );
      const encoded = rule.style
        .getPropertyValue("src")
        .match(/base64,([^)"']+)/)[1];
      const bytes = Uint8Array.from(atob(encoded), (ch) => ch.charCodeAt(0));
      loadedFonts.set(name, opentype.parse(bytes.buffer));
    }
    return loadedFonts.get(name);
  }

  function deviation(p, a, b) {
    const x = b.x - a.x,
      y = b.y - a.y;
    const t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1));
    return Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y);
  }
  // Quarter points also detect the inflection in a cubic whose midpoint
  // happens to lie exactly on the chord. Warp is evaluated before flattening.
  function appendCurve(loop, evaluate, start, end, a, b, tolerance, level = 0) {
    const mid = (start + end) / 2,
      m = evaluate(mid);
    const error = Math.max(
      deviation(m, a, b),
      deviation(evaluate((start + mid) / 2), a, b),
      deviation(evaluate((mid + end) / 2), a, b),
    );
    if (error <= tolerance || level >= 16) {
      loop.push(b);
      return;
    }
    appendCurve(loop, evaluate, start, mid, a, m, tolerance, level + 1);
    appendCurve(loop, evaluate, mid, end, m, b, tolerance, level + 1);
  }
  function mapPoint(a, b, t) {
    return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) };
  }
  function flatten(commands, map, tolerance) {
    const result = [];
    let loop, current, start;
    for (const cmd of commands) {
      if (cmd.type === "M") {
        current = { x: cmd.x, y: cmd.y };
        start = current;
        loop = [map(current)];
        result.push(loop);
        continue;
      }
      if (!loop) continue;
      const a = current,
        b = cmd.type === "Z" ? start : { x: cmd.x, y: cmd.y };
      const control = { x: cmd.x1, y: cmd.y1 },
        control2 = { x: cmd.x2, y: cmd.y2 };
      const evaluate = (t) => {
        const p =
          cmd.type === "Q"
            ? mapPoint(mapPoint(a, control, t), mapPoint(control, b, t), t)
            : cmd.type === "C"
              ? mapPoint(
                  mapPoint(
                    mapPoint(a, control, t),
                    mapPoint(control, control2, t),
                    t,
                  ),
                  mapPoint(
                    mapPoint(control, control2, t),
                    mapPoint(control2, b, t),
                    t,
                  ),
                  t,
                )
              : mapPoint(a, b, t);
        return map(p);
      };
      appendCurve(loop, evaluate, 0, 1, map(a), map(b), tolerance);
      current = b;
    }
    return result;
  }

  // System fallback fonts have no browser API for their Bézier paths. Shape
  // the complete run with the system, then trace its subpixel alpha isoline.
  // Contours from this branch enter the same union, warp and solid pipeline.
  function traceSystemText(text, font, size) {
    probe.font = size + "px " + font;
    const m = probe.measureText(text),
      w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
      h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    if (w <= 0 || h <= 0) return null;
    const s = Math.min(5, 4090 / w, 2040 / h),
      cv = canvasOf(w * s + 6, h * s + 6),
      c = cv.getContext("2d", { willReadFrequently: true });
    c.scale(s, s);
    c.font = probe.font;
    c.fillText(
      text,
      m.actualBoundingBoxLeft + 3 / s,
      m.actualBoundingBoxAscent + 3 / s,
    );
    const data = c.getImageData(0, 0, cv.width, cv.height).data,
      links = new Map(),
      points = new Map();
    const table = [
      [],
      [[0, 3]],
      [[1, 0]],
      [[1, 3]],
      [[2, 1]],
      [],
      [[2, 0]],
      [[2, 3]],
      [[3, 2]],
      [[0, 2]],
      [],
      [[1, 2]],
      [[3, 1]],
      [[0, 1]],
      [[3, 0]],
      [],
    ];
    for (let y = 0; y < cv.height - 1; y++)
      for (let x = 0; x < cv.width - 1; x++) {
        const i = y * cv.width + x,
          offset = i * 4 + 3,
          stride = cv.width * 4;
        const tl = data[offset],
          tr = data[offset + 4],
          bl = data[offset + stride],
          br = data[offset + stride + 4];
        const k =
          (tl >= 128 ? 1 : 0) |
          (tr >= 128 ? 2 : 0) |
          (br >= 128 ? 4 : 0) |
          (bl >= 128 ? 8 : 0);
        if (k === 0 || k === 15) continue;
        const v = [tl, tr, br, bl];
        let pairs = table[k];
        if (k === 5 || k === 10) {
          const center = v.reduce((a, b) => a + b, 0) >= 512;
          pairs =
            k === 5
              ? center
                ? [
                    [0, 1],
                    [2, 3],
                  ]
                : [
                    [0, 3],
                    [2, 1],
                  ]
              : center
                ? [
                    [3, 0],
                    [1, 2],
                  ]
                : [
                    [1, 0],
                    [3, 2],
                  ];
        }
        const edgeIds = [2 * i, 2 * (i + 1) + 1, 2 * (i + cv.width), 2 * i + 1];
        for (const [from, to] of pairs) {
          for (const e of [from, to]) {
            const key = edgeIds[e];
            if (points.has(key)) continue;
            const end = (e + 1) % 4,
              t = (127.5 - v[e]) / (v[end] - v[e]);
            const sx = x + mix([0, 1, 1, 0][e], [0, 1, 1, 0][end], t) + 0.5,
              sy = y + mix([0, 0, 1, 1][e], [0, 0, 1, 1][end], t) + 0.5;
            points.set(key, { x: (sx - 3) / s, y: (sy - 3) / s });
          }
          links.set(edgeIds[from], edgeIds[to]);
        }
      }
    const commands = [];
    while (links.size) {
      const start = links.keys().next().value;
      let key = start,
        first = true;
      while (links.has(key)) {
        commands.push({ type: first ? "M" : "L", ...points.get(key) });
        first = false;
        const next = links.get(key);
        links.delete(key);
        key = next;
      }
      commands.push({ type: "Z" });
    }
    return { commands, box: { x1: 0, y1: 0, x2: w, y2: h } };
  }

  function unit(x, y) {
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len };
  }
  function vertexNormal(prev, next, own) {
    return prev.x * next.x + prev.y * next.y > 0.91
      ? unit(prev.x + next.x, prev.y + next.y)
      : own;
  }
  function region(raw, faceWidth, faceHeight, size, brush, traced = false) {
    const precision = 65536;
    const clip = new ClipperLib.Clipper();
    clip.StrictlySimple = true;
    const paths = raw.map((loop) =>
      loop.map((p) => ({
        X: Math.round(p.x * precision),
        Y: Math.round(p.y * precision),
      })),
    );
    // Remove redundant samples along traced system letters before triangulation.
    // This tolerance stays below a tenth of a pixel at the nominal font size.
    clip.AddPaths(
      traced
        ? ClipperLib.Clipper.CleanPolygons(paths, precision * 0.035)
        : paths,
      ClipperLib.PolyType.ptSubject,
      true,
    );
    const tree = new ClipperLib.PolyTree();
    clip.Execute(
      ClipperLib.ClipType.ctUnion,
      tree,
      ClipperLib.PolyFillType.pftNonZero,
      ClipperLib.PolyFillType.pftNonZero,
    );
    const vertices = [],
      faces = [],
      edges = [],
      islands = [],
      path = new Path2D();
    const bounds = {
      left: Infinity,
      top: Infinity,
      right: -Infinity,
      bottom: -Infinity,
    };
    function group(node) {
      const coords = [],
        holes = [];
      const base = vertices.length;
      for (const ring of [node, ...node.Childs()]) {
        if (ring !== node) holes.push(coords.length / 2);
        const loop = ring
          .Contour()
          .map((p) => ({ x: p.X / precision, y: p.Y / precision }));
        const ids = [],
          normals = [];
        for (let i = 0; i < loop.length; i++) {
          const a = loop[i],
            b = loop[(i + 1) % loop.length];
          ids.push(vertices.length);
          vertices.push(a);
          coords.push(a.x, a.y);
          bounds.left = Math.min(bounds.left, a.x);
          bounds.top = Math.min(bounds.top, a.y);
          bounds.right = Math.max(bounds.right, a.x);
          bounds.bottom = Math.max(bounds.bottom, a.y);
          normals.push(unit(a.y - b.y, b.x - a.x));
          if (i === 0) path.moveTo(a.x, a.y);
          else path.lineTo(a.x, a.y);
        }
        path.closePath();
        for (let i = 0; i < loop.length; i++) {
          const j = (i + 1) % loop.length;
          edges.push({
            a: ids[i],
            b: ids[j],
            n: normals[i],
            startNormal: vertexNormal(
              normals[(i + loop.length - 1) % loop.length],
              normals[i],
              normals[i],
            ),
            endNormal: vertexNormal(normals[i], normals[j], normals[i]),
          });
        }
      }
      const indices = earcut(coords, holes, 2);
      for (const index of indices) faces.push(base + index);
      islands.push({
        holes: holes.length,
        areaError: earcut.deviation(coords, holes, 2, indices),
      });
      for (const hole of node.Childs())
        for (const island of hole.Childs()) group(island);
    }
    tree.Childs().forEach(group);
    return {
      vertices,
      faces,
      edges,
      islands,
      rings: ClipperLib.Clipper.PolyTreeToPaths(tree),
      path,
      bounds,
      faceWidth: Math.max(faceWidth, 0.001),
      faceHeight,
      size,
      bevel: size * (brush ? 0.023 : 0.038),
    };
  }
  function outline(l) {
    const own = projectFont(l.font);
    const key = JSON.stringify([l.font, l.text, l.warp, own ? own.stamp : 0]);
    if (outlines.has(key)) return outlines.get(key);
    const font = own ? own.font : fontFor(l.font),
      text = l.text || " ";
    probe.font = "224px " + l.font;
    const size =
      224 * Math.min(1, 1750 / Math.max(1, own ? font.getAdvanceWidth(text, 224) : probe.measureText(text).width));
    // Preserve complex shaping, combining marks and OS fallback selections.
    const useSystem =
      /[^\u0020-\u024f\u2000-\u206f]/u.test(text) ||
      [...text].some((ch) => !font.charToGlyphIndex(ch));
    const nativePath = useSystem
      ? null
      : font.getPath(text, 0, 0, size, { kerning: true });
    const data = nativePath
      ? { commands: nativePath.commands, box: nativePath.getBoundingBox() }
      : traceSystemText(text, l.font, size);
    let geometric;
    if (!data?.commands.length) geometric = region([], 1, 0, size, false);
    else {
      const { x1, y1, x2, y2 } = data.box,
        w = Math.max(0.001, x2 - x1),
        h = y2 - y1;
      const map = (p) => {
        const x = p.x - (x1 + x2) / 2,
          u = (2 * x) / (w + 50);
        const shift =
          l.warp === "arch"
            ? 40 * u * u
            : l.warp === "bend"
              ? -38 * u * u
              : l.warp === "wave"
                ? 25 * Math.sin(Math.PI * u)
                : 0;
        const y = p.y - (y1 + y2) / 2;
        if (l.warp === "crest") {
          // Flared uprights and a convex crown, with a taller center letter.
          const crown = Math.max(0, 1 - u * u);
          return {
            x: x * (1 - (0.14 * y) / Math.max(h, 1)),
            y: y * (1 + 0.18 * crown) - size * 0.13 * crown,
          };
        }
        return { x, y: y + shift };
      };
      geometric = region(
        flatten(data.commands, map, Math.min(0.035, w / 18000)),
        w,
        h,
        size,
        l.font === "Brush",
        useSystem,
      );
    }
    if (outlines.size >= 48) outlines.delete(outlines.keys().next().value);
    outlines.set(key, geometric);
    return geometric;
  }

  return { outline, region, use, checkFont };
})();
