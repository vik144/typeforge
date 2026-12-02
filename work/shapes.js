// Badge and backplate outlines. A shape layer produces the same outline
// record as a line of type, so it takes the same depth stack and materials.
const shapeNames = {
  shield: "Shield", crest: "Plaque", plate: "Plate", banner: "Ribbon", circle: "Disc",
  ring: "Ring", hexagon: "Hexagon", star: "Star", burst: "Seal", scroll: "Scroll ribbon",
  arrow: "Arrow", drop: "Water drop", heart: "Heart", play: "Play button", svg: "Imported SVG",
};
const shapeRatios = {
  shield: 115, crest: 52, plate: 38, banner: 26, circle: 100, ring: 100, hexagon: 87,
  star: 95, burst: 100, scroll: 24, arrow: 60, drop: 135, heart: 90, play: 105, svg: 100,
};
const shapeGeometry = (() => {
  const cache = new Map(),
    width = 600;
  const area = (p) => p.reduce((s, a, i) => s + a.x * p[(i + 1) % p.length].y - p[(i + 1) % p.length].x * a.y, 0);
  const wound = (p, sign) => (area(p) * sign < 0 ? p.reverse() : p);
  const ellipse = (rx, ry, n = 72) =>
    Array.from({ length: n }, (_, i) => ({ x: rx * Math.cos((i / n) * TAU), y: ry * Math.sin((i / n) * TAU) }));
  const spikes = (rx, ry, n, inner) =>
    Array.from({ length: n * 2 }, (_, i) => {
      const a = (i / (n * 2)) * TAU - Math.PI / 2, k = i % 2 ? inner : 1;
      return { x: rx * k * Math.cos(a), y: ry * k * Math.sin(a) };
    });
  function loops(l, w, h) {
    const x = w / 2, y = h / 2, t = l.round / 100, pts = (list) => list.map(([a, b]) => ({ x: a * w, y: b * h }));
    const curve = (a, c, b, n = 20) =>
      Array.from({ length: n }, (_, i) => {
        const u = (i + 1) / n, v = 1 - u;
        return { x: v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], y: v * v * a[1] + 2 * v * u * c[1] + u * u * b[1] };
      });
    switch (l.shape) {
      case "circle": return [ellipse(x, y)];
      case "ring": {
        const k = 0.86 - 0.3 * t;
        return [ellipse(x, y), ellipse(x * k, y * k).reverse()];
      }
      case "hexagon": return [pts([[-0.5, 0], [-0.25, -0.5], [0.25, -0.5], [0.5, 0], [0.25, 0.5], [-0.25, 0.5]])];
      case "star": return [spikes(x, y, 5, 0.4 + 0.3 * t)];
      case "burst": return [spikes(x, y, 20, 0.86 + 0.1 * t)];
      case "banner": {
        const n = 0.03 + 0.08 * t;
        return [pts([[-0.5, -0.5], [0.5, -0.5], [0.5 - n, 0], [0.5, 0.5], [-0.5, 0.5], [-0.5 + n, 0]])];
      }
      case "scroll": {
        // A band with a tail folded behind each end, dropped a little and
        // notched, as on a sign painter's ribbon. The three pieces merge
        // into one outline.
        const drop = 0.16 + 0.2 * t, notch = 0.045, b = 0.41, f = 0.07,
          y0 = -0.5, y1 = 0.5 - drop, y2 = 0.5, top = y0 + drop, mid = (top + y2) / 2;
        return [
          pts([[-b, y0], [b, y0], [b, y1], [-b, y1]]),
          pts([[b - f, top], [0.5, top], [0.5 - notch, mid], [0.5, y2], [b - f, y2]]),
          pts([[-0.5, top], [-b + f, top], [-b + f, y2], [-0.5, y2], [-0.5 + notch, mid]]),
        ];
      }
      case "arrow": {
        const shaft = 0.2 + 0.2 * (1 - t), headAt = 0.08;
        return [pts([[-0.5, -shaft], [headAt, -shaft], [headAt, -0.5], [0.5, 0], [headAt, 0.5], [headAt, shaft], [-0.5, shaft]])];
      }
      case "drop": {
        // A round belly drawn up to a point; shaping sharpens the tip.
        const m = 1 + 2.2 * t, n = 96, raw = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          raw.push({ x: Math.sin(a) * Math.sin(a / 2) ** m, y: -Math.cos(a) });
        }
        const widest = Math.max(...raw.map((q) => Math.abs(q.x)));
        return [raw.map((q) => ({ x: (q.x / widest) * x, y: q.y * y }))];
      }
      case "heart": {
        const out = [];
        for (let i = 0; i < 90; i++) {
          const a = (i / 90) * TAU;
          out.push({ x: (x * 16 * Math.sin(a) ** 3) / 16, y: (-y * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5)) / 14.5 });
        }
        return [out];
      }
      case "play": {
        // A rounded tile with a triangle cut through it.
        const r = Math.min(x, y) * (0.3 + 0.5 * t), tile = [], k = 0.3;
        [[x - r, y - r, 0], [-x + r, y - r, 1], [-x + r, -y + r, 2], [x - r, -y + r, 3]].forEach(([cx, cy, q]) => {
          for (let i = 0; i <= 10; i++) {
            const a = ((q + i / 10) * Math.PI) / 2;
            tile.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
          }
        });
        return [tile, [{ x: -w * k * 0.6, y: -h * k }, { x: -w * k * 0.6, y: h * k }, { x: w * k * 0.8, y: 0 }]];
      }
      case "crest": {
        const e = 0.07 + 0.08 * t;
        return [[
          { x: -x, y: 0 }, { x: -x + e * w, y: -y * 0.8 },
          ...curve([-x + e * w, -y * 0.8], [0, -y * 1.2], [x - e * w, -y * 0.8]),
          { x, y: 0 }, { x: x - e * w, y: y * 0.8 },
          ...curve([x - e * w, y * 0.8], [0, y * 1.2], [-x + e * w, y * 0.8]),
        ]];
      }
      case "shield": {
        const dip = 0.06 + 0.1 * t;
        return [[
          { x: -x, y: -y },
          ...curve([-x, -y], [0, -y + dip * h * 2], [x, -y]),
          { x, y: h * 0.05 },
          ...curve([x, h * 0.05], [x, y * 0.62], [0, y]),
          ...curve([0, y], [-x, y * 0.62], [-x, h * 0.05]),
        ]];
      }
      case "svg":
        return (l.points || []).map((p) => {
          const loop = [];
          for (let i = 0; i < p.length; i += 2) loop.push({ x: p[i], y: (p[i + 1] * l.ratio) / (l.svgRatio || 100) });
          return loop;
        });
      default: {
        // Plate: a rectangle with rounded corners.
        const r = Math.min(x, y) * t, out = [];
        [[x - r, y - r, 0], [-x + r, y - r, 1], [-x + r, -y + r, 2], [x - r, -y + r, 3]].forEach(([cx, cy, q]) => {
          for (let i = 0; i <= 10; i++) {
            const a = ((q + i / 10) * Math.PI) / 2;
            out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
          }
        });
        return [out];
      }
    }
  }
  function outline(l) {
    const key = JSON.stringify([l.shape, l.ratio, l.round, l.shape === "svg" && l.points]);
    if (cache.has(key)) return cache.get(key);
    const h = (width * l.ratio) / 100,
      shape = typeGeometry.region(loops(l, width, h), width, h, 224, false);
    if (cache.size >= 32) cache.delete(cache.keys().next().value);
    cache.set(key, shape);
    return shape;
  }
  // Flatten an SVG into loops 600 units wide: outlines one way, holes the other.
  function fromSvg(text) {
    const raw = [];
    for (const path of new THREE.SVGLoader().parse(text).paths)
      for (const s of THREE.SVGLoader.createShapes(path)) {
        const { shape, holes } = s.extractPoints(10);
        raw.push(wound(shape, 1), ...holes.map((p) => wound(p, -1)));
      }
    const all = raw.flat();
    if (all.length < 3) throw Error("No filled shapes");
    const x1 = Math.min(...all.map((p) => p.x)), x2 = Math.max(...all.map((p) => p.x)),
      y1 = Math.min(...all.map((p) => p.y)), y2 = Math.max(...all.map((p) => p.y)),
      k = width / Math.max(1e-6, x2 - x1);
    const step = Math.ceil((all.length * 2) / 12000);
    return {
      svgRatio: clamp(Math.round(((y2 - y1) / Math.max(1e-6, x2 - x1)) * 100), 10, 400),
      points: raw.slice(0, 200).map((p) =>
        p.filter((_, i) => i % step === 0).flatMap((q) => [
          Math.round((q.x - (x1 + x2) / 2) * k * 10) / 10,
          Math.round((q.y - (y1 + y2) / 2) * k * 10) / 10,
        ]),
      ).filter((p) => p.length >= 6),
    };
  }
  function valid(l) {
    if (!Object.hasOwn(shapeNames, l.shape)) throw Error("Invalid shape");
    for (const [k, lo, hi] of [["ratio", 10, 400], ["round", 0, 100]])
      if (!Number.isFinite(l[k]) || l[k] < lo || l[k] > hi) throw Error("Invalid shape size");
    if (l.shape !== "svg") {
      delete l.points;
      delete l.svgRatio;
    } else if (
      !Array.isArray(l.points) || l.points.length > 200 || !Number.isFinite(l.svgRatio) ||
      l.points.reduce((n, p) => n + (Array.isArray(p) ? p.length : 1e9), 0) > 13000 ||
      l.points.some((p) => p.length < 6 || p.length % 2 || p.some((v) => !Number.isFinite(v) || Math.abs(v) > 5000))
    )
      throw Error("Invalid imported shape");
  }
  return { outline, fromSvg, valid };
})();
