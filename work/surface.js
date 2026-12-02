// Scene set-up shared by the GPU renderer and the 2D overlays. The artboard
// is the plane z = 0 in a world measured in artboard units, +y up and +z
// toward the viewer. Layers stand on that board; the camera orbits its centre
// and, seen straight on, maps the board exactly onto the W × H canvas.
const defaultCamera = { yaw: -14, pitch: -9, fov: 28 };
const defaultLight = {
  angle: -135, shadow: 72, soft: 25, occlusion: 68, elevation: 46, key: 70, fill: 40, rim: 60,
  keyColor: "#fff1dc", rimColor: "#cdb8ff",
};
const defaultEnv = { preset: "softbox", turn: 0, level: 100, dome: 60, grade: 60, gloss: 65 };
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rad = (d) => (d * Math.PI) / 180;
let viewCache = { key: "" };
function viewOf(doc) {
  const cam = { ...defaultCamera, ...doc?.camera },
    key = cam.yaw + "/" + cam.pitch + "/" + cam.fov;
  if (viewCache.key === key) return viewCache;
  const distance = H / 2 / Math.tan(rad(cam.fov) / 2),
    camera = new THREE.PerspectiveCamera(cam.fov, W / H, distance * 0.08, distance * 5),
    yaw = rad(cam.yaw),
    pitch = rad(cam.pitch);
  camera.position.set(
    distance * Math.sin(yaw) * Math.cos(pitch),
    distance * Math.sin(pitch),
    distance * Math.cos(yaw) * Math.cos(pitch),
  );
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const matrix = new THREE.Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  );
  return (viewCache = { key, camera, matrix, distance });
}
// World point to artboard pixels.
function toArtboard(view, x, y, z) {
  const e = view.matrix.elements,
    w = e[3] * x + e[7] * y + e[11] * z + e[15];
  return [
    ((e[0] * x + e[4] * y + e[8] * z + e[12]) / w * 0.5 + 0.5) * W,
    (0.5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w * 0.5) * H,
  ];
}
// Artboard pixel to the point under it on the plane z = height.
const pickRay = new THREE.Vector3();
function fromArtboard(view, px, py, height = 0) {
  const o = view.camera.position;
  pickRay.set((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(view.camera).sub(o);
  const t = (height - o.z) / pickRay.z;
  return [o.x + pickRay.x * t + W / 2, H / 2 - (o.y + pickRay.y * t)];
}
function outlineOf(l) {
  return l.kind === "shape" ? shapeGeometry.outline(l) : typeGeometry.outline(l);
}
// A layer made wholly of clear glass lets the light through: it casts no
// shadow and does not darken the board under it.
const seeThrough = (l) => l.stack.every((s) => (s.front.look?.glass ?? bymat[s.front.id].glass ?? 0) >= 1);
const hasArt = (l) => l.visible && (l.kind === "shape" || l.text.trim());
// Layers stand on the board. One that overlaps an earlier layer rests on top
// of it, so the layer order still decides what is in front.
function standing(doc) {
  typeGeometry.use(doc.fonts);
  const placed = [],
    tops = new Map();
  for (const l of doc.layers) {
    if (!hasArt(l)) continue;
    const shape = outlineOf(l),
      scale = l.width / shape.faceWidth,
      grow = Math.max(0, ...l.stack.map((s) => s.offset)) * (shape.size / 224),
      hw = (shape.faceWidth / 2 + grow) * scale,
      hh = (shape.faceHeight / 2 + grow) * scale,
      c = Math.abs(Math.cos(rad(l.rot))),
      s = Math.abs(Math.sin(rad(l.rot))),
      w = c * hw + s * hh + Math.abs(l.slant / 100) * hh,
      h = s * hw + c * hh;
    // A grounded layer keeps to the board whatever lies under it, so its
    // height is its own thickness and lift alone.
    let base = 0;
    if (!l.grounded) for (const o of placed)
      if (Math.abs(o.x - l.x) < o.w + w && Math.abs(o.y - l.y) < o.h + h)
        base = Math.max(base, o.top);
    const top = base + sculpt.thickness(l) * scale + (l.lift || 0);
    placed.push({ x: l.x, y: l.y, w, h, top });
    tops.set(l.id, top);
  }
  return tops;
}
function layerMatrix(l, scale, top) {
  const m = new THREE.Matrix4().makeTranslation(l.x - W / 2, H / 2 - l.y, top),
    t = new THREE.Matrix4();
  if (l.tiltX) m.multiply(t.makeRotationX(rad(l.tiltX)));
  if (l.tiltY) m.multiply(t.makeRotationY(rad(l.tiltY)));
  m.multiply(t.makeRotationZ(rad(-l.rot)));
  t.identity();
  t.elements[4] = -l.slant / 100;
  m.multiply(t);
  return m.multiply(t.makeScale(scale, scale, scale));
}
// The layer as the camera sees it: its silhouette path and bounds in artboard
// pixels relative to the layer position, for hit tests, glow and outlines.
function projectLayer(l, d = doc) {
  typeGeometry.use(d.fonts);
  const shape = outlineOf(l),
    solid = sculpt.mesh(shape, l),
    view = viewOf(d),
    scale = l.width / shape.faceWidth,
    top = (d.layers.some((o) => o.id === l.id) && standing(d).get(l.id)) ||
      solid.depth * scale + (l.lift || 0);
  const key = [view.key, l.x, l.y, l.width, l.rot, l.slant, l.tiltX, l.tiltY, top].join("/");
  solid.views ??= new Map();
  if (solid.views.has(key)) return solid.views.get(key);
  const world = layerMatrix(l, scale, top),
    e = new THREE.Matrix4().multiplyMatrices(view.matrix, world).elements;
  const bounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity },
    path = new Path2D(),
    positions = [],
    edges = new Map(),
    positionCount = solid.positionCount;
  function project(p) {
    let v = positions[p.id];
    if (v) return v;
    const y = -p.y,
      w = e[3] * p.x + e[7] * y + e[11] * p.z + e[15];
    v = positions[p.id] = {
      x: ((e[0] * p.x + e[4] * y + e[8] * p.z + e[12]) / w * 0.5 + 0.5) * W - l.x,
      y: (0.5 - (e[1] * p.x + e[5] * y + e[9] * p.z + e[13]) / w * 0.5) * H - l.y,
    };
    bounds.left = Math.min(bounds.left, v.x);
    bounds.right = Math.max(bounds.right, v.x);
    bounds.top = Math.min(bounds.top, v.y);
    bounds.bottom = Math.max(bounds.bottom, v.y);
    return v;
  }
  for (const t of solid.triangles) {
    const a = project(t.a),
      b = project(t.b),
      c = project(t.c);
    if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) <= 1e-9) continue;
    for (const [u, v] of [
      [t.a.id, t.b.id],
      [t.b.id, t.c.id],
      [t.c.id, t.a.id],
    ]) {
      const k = Math.min(u, v) * positionCount + Math.max(u, v),
        n = (edges.get(k) || 0) + (u < v ? 1 : -1);
      if (n) edges.set(k, n);
      else edges.delete(k);
    }
  }
  // Cancel shared triangle edges and fill only closed projected silhouettes.
  const outgoing = new Map();
  for (const [k, n] of edges) {
    let a = Math.floor(k / positionCount),
      b = k % positionCount;
    if (n < 0) [a, b] = [b, a];
    if (!outgoing.has(a)) outgoing.set(a, []);
    for (let i = 0; i < Math.abs(n); i++) outgoing.get(a).push(b);
  }
  while (outgoing.size) {
    let id = outgoing.keys().next().value;
    const first = id;
    path.moveTo(positions[id].x, positions[id].y);
    do {
      const list = outgoing.get(id);
      if (!list) break;
      const next = list.pop();
      if (!list.length) outgoing.delete(id);
      id = next;
      path.lineTo(positions[id].x, positions[id].y);
    } while (id !== first);
    path.closePath();
  }
  const value = {
    key, bounds, path, shape, solid, scale, world, top,
    triangles: solid.triangles,
    depth: solid.depth * scale,
    // A point on the face, in outline units, to artboard pixels.
    face(x, y) {
      const w = e[3] * x - e[7] * y + e[15];
      return [
        ((e[0] * x - e[4] * y + e[12]) / w * 0.5 + 0.5) * W,
        (0.5 - (e[1] * x - e[5] * y + e[13]) / w * 0.5) * H,
      ];
    },
  };
  if (solid.views.size >= 6) solid.views.delete(solid.views.keys().next().value);
  solid.views.set(key, value);
  return value;
}
// Artboard pixel to outline units on a layer's face (inverse of face()).
function toFace(l, px, py, d = doc) {
  const mesh = projectLayer(l, d),
    [ax, ay] = fromArtboard(viewOf(d), px, py, mesh.top),
    p = new THREE.Vector3(ax - W / 2, H / 2 - ay, mesh.top).applyMatrix4(
      mesh.world.clone().invert(),
    );
  return [p.x, -p.y];
}

// The point on the outline nearest to targetY along the vertical at x.
function contourTop(shape, x, targetY) {
  let nearest = Infinity, y0;
  for (const e of shape.edges) {
    const a = shape.vertices[e.a], b = shape.vertices[e.b];
    if (a.x > x === b.x > x) continue;
    const y = mix(a.y, b.y, (x - a.x) / (b.x - a.x)), d = Math.abs(y - targetY);
    if (d < nearest) { nearest = d; y0 = y; }
  }
  return nearest < shape.faceHeight * 0.3 ? { x, y: y0 } : null;
}
// A camera flare added onto the art: a hot core, a tinted halo, a long
// anamorphic streak, a short cross and faint diagonal rays. The streak stays
// horizontal on screen whatever the layer rotation.
function lensFlare(c, x, y, r, tint, strength, rot = 0) {
  const [tr, tg, tb] = rgb(tint), rgba = (a, w = 0) =>
    "rgba(" + Math.round(mix(tr, 255, w)) + "," + Math.round(mix(tg, 255, w)) + "," + Math.round(mix(tb, 255, w)) + "," + a + ")";
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = strength;
  let g = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.1);
  g.addColorStop(0, rgba(0.55, 0.6));
  g.addColorStop(0.18, rgba(0.28));
  g.addColorStop(0.5, rgba(0.08));
  g.addColorStop(1, rgba(0));
  c.fillStyle = g;
  c.beginPath(); c.arc(0, 0, r * 1.1, 0, TAU); c.fill();
  const ray = (angle, length, width, alpha) => {
    c.save();
    c.rotate(angle);
    const s = c.createLinearGradient(-length, 0, length, 0);
    s.addColorStop(0, rgba(0));
    s.addColorStop(0.42, rgba(alpha * 0.5, 0.3));
    s.addColorStop(0.5, rgba(alpha, 0.85));
    s.addColorStop(0.58, rgba(alpha * 0.5, 0.3));
    s.addColorStop(1, rgba(0));
    c.fillStyle = s;
    c.beginPath();
    c.moveTo(-length, 0); c.quadraticCurveTo(0, -width, length, 0); c.quadraticCurveTo(0, width, -length, 0);
    c.fill();
    c.restore();
  };
  const level = (-rot * Math.PI) / 180;
  ray(level, r * 3.2, r * 0.05, 0.9);
  ray(level + Math.PI / 2, r * 1.15, r * 0.045, 0.8);
  ray(level + Math.PI / 4, r * 0.55, r * 0.03, 0.45);
  ray(level - Math.PI / 4, r * 0.55, r * 0.03, 0.45);
  g = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, rgba(0.7, 0.75));
  g.addColorStop(1, rgba(0));
  c.fillStyle = g;
  c.beginPath(); c.arc(0, 0, r * 0.16, 0, TAU); c.fill();
  // A faint ring ghost sells it as optics rather than a sticker.
  c.strokeStyle = rgba(0.09, 0.2);
  c.lineWidth = r * 0.03;
  c.beginPath(); c.arc(0, 0, r * 0.62, 0, TAU); c.stroke();
  c.restore();
}
// Fill only the blurred shadow of a path, for glows and contact shading that
// sit under the lettering.
function castSilhouette(c, l, mesh, color, blur, dx = 0, dy = 0) {
  const far = 4 * W,
    k = Math.hypot(c.getTransform().a, c.getTransform().b);
  c.save();
  c.shadowColor = color;
  c.shadowBlur = blur * k;
  c.shadowOffsetX = (far + dx) * k;
  c.shadowOffsetY = dy * k;
  c.translate(l.x - far, l.y);
  c.fillStyle = "#000";
  c.fill(mesh.path);
  c.restore();
}
// The mirrored lettering fades out with distance from the line it stands on.
let mirrorBuffer;
function floorReflection(c, fx) {
  return (image, floorY) => {
    const cw = c.canvas.width, ch = c.canvas.height, k = ch / H;
    if (mirrorBuffer?.width !== cw || mirrorBuffer?.height !== ch) mirrorBuffer = canvasOf(cw, ch);
    const m = mirrorBuffer.getContext("2d");
    m.globalCompositeOperation = "source-over";
    m.clearRect(0, 0, cw, ch);
    m.filter = "blur(" + (0.6 + (fx.reflectBlur / 100) * 9) * k + "px)";
    m.imageSmoothingQuality = "high";
    m.drawImage(image, 0, 0, cw, ch);
    m.filter = "none";
    const reach = (fx.reflectFade / 100) * H * 0.6 * k, top = floorY * k - reach * 0.08,
      g = m.createLinearGradient(0, top, 0, top + reach);
    g.addColorStop(0, "rgba(0,0,0," + fx.reflect / 100 + ")");
    g.addColorStop(0.45, "rgba(0,0,0," + (fx.reflect / 100) * 0.38 + ")");
    g.addColorStop(1, "rgba(0,0,0,0)");
    m.globalCompositeOperation = "destination-in";
    m.fillStyle = g;
    m.fillRect(0, 0, cw, ch);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(mirrorBuffer, 0, 0);
    c.restore();
  };
}
let artBuffer;
function drawArt(c, doc, transparent = false, interactive = false) {
  c.clearRect(0, 0, W, H);
  typeGeometry.use(doc.fonts);
  if (!transparent) c.drawImage(backdrop(doc.scene, doc), 0, 0, W, H);
  const layers = doc.layers
    .filter(hasArt)
    .map((layer) => ({ layer, mesh: projectLayer(layer, doc) }))
    .filter((o) => o.mesh.triangles.length);
  const light = { ...defaultLight, ...doc.light },
    board = !transparent && doc.scene !== "clear";
  // Lettering renders on its own sheet so post effects can light behind it.
  const fxOn = doc.fx?.fxOn && layers.length;
  let a = c;
  if (fxOn) {
    if (artBuffer?.width !== c.canvas.width || artBuffer?.height !== c.canvas.height)
      artBuffer = canvasOf(c.canvas.width, c.canvas.height);
    a = artBuffer.getContext("2d");
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.clearRect(0, 0, artBuffer.width, artBuffer.height);
    a.setTransform(c.getTransform());
  }
  const lay = (target, blur = 0) => (image) => {
    target.save();
    target.imageSmoothingEnabled = true;
    target.imageSmoothingQuality = "high";
    if (blur) target.filter = "blur(" + blur + "px)";
    target.drawImage(image, 0, 0, W, H);
    target.restore();
  };
  if (board && light.occlusion)
    for (const { layer, mesh } of layers)
      if (!seeThrough(layer)) castSilhouette(
        c, layer, mesh,
        "rgba(0,0,0," + 0.38 * (light.occlusion / 100) + ")",
        6 + mesh.depth * 0.22,
      );
  for (const { layer: l, mesh } of layers)
    if (l.glow)
      castSilhouette(
        a, l, mesh,
        (l.glowColor || l.stack[0].front.color) + (l.glowColor ? "e0" : "9c"),
        l.glow * 0.2 * mesh.scale,
      );
  if (layers.length)
    gl.render(doc, layers, {
      width: c.canvas.width,
      height: c.canvas.height,
      interactive,
      board: board && light.shadow > 0,
      // Cast shadows soften on the way to the board, as under a wide light.
      shadow: lay(c, (light.soft / 100) * 26 * (c.canvas.width / W)),
      mirror: doc.fx?.fxOn && doc.fx.reflect ? floorReflection(c, doc.fx) : null,
      art: lay(a),
    });
  for (const { layer: l, mesh } of layers) {
    if (!l.flare) continue;
    // Lens flares sit on the upper contour, catching the key light.
    const g = mesh.shape,
      k = l.flare / 100,
      r = g.faceHeight * mesh.scale * (0.35 + 0.85 * k),
      tint = l.glowColor || l.stack[0].front.color;
    const at = (x) => contourTop(g, g.faceWidth * x, -g.faceHeight * 0.5);
    const near = (xs) => xs.map(at).find(Boolean);
    const main = near([0.24, 0.3, 0.18, 0.36, 0.12, 0.42]);
    if (main) lensFlare(a, ...mesh.face(main.x, main.y), r, tint, 0.55 + 0.45 * k);
    const second = l.flare > 45 && near([-0.31, -0.25, -0.37, -0.19]);
    if (second) lensFlare(a, ...mesh.face(second.x, second.y), r * 0.5, tint, 0.5 * k);
  }
  if (a !== c) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(artBuffer, 0, 0);
    c.restore();
  }
  if (doc.fx?.fxOn) postFx(c, doc, fxOn ? artBuffer : null, transparent);
}
