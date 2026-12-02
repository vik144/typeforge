// Refine the interior diagonals of a constrained polygon triangulation.
// Boundary edges (including holes) have no reverse half-edge and stay fixed.
// This keeps narrow bevel strips connected across their width on curved letters.
function refineBand(coords, indices) {
  const count = coords.length / 2,
    edges = new Map(),
    next = (i) => (i % 3 === 2 ? i - 2 : i + 1),
    prev = (i) => (i % 3 === 0 ? i + 2 : i - 1);
  const edgeKey = (i) => indices[i] * count + indices[next(i)];
  for (let i = 0; i < indices.length; i++) edges.set(edgeKey(i), i);
  const pending = Array.from(edges.values());
  function turn(a, b, c) {
    return (
      (coords[2 * b] - coords[2 * a]) *
        (coords[2 * c + 1] - coords[2 * a + 1]) -
      (coords[2 * b + 1] - coords[2 * a + 1]) * (coords[2 * c] - coords[2 * a])
    );
  }
  let limit = indices.length * 32;
  while (pending.length && limit-- > 0) {
    const i = pending.pop(),
      j = edges.get(indices[next(i)] * count + indices[i]);
    if (j === undefined) continue;
    const a = indices[i],
      b = indices[next(i)],
      c = indices[prev(i)],
      d = indices[prev(j)];
    if (c === d || turn(c, d, b) <= 1e-9 || turn(d, c, a) <= 1e-9) continue;
    const ax = coords[2 * a] - coords[2 * d],
      ay = coords[2 * a + 1] - coords[2 * d + 1],
      bx = coords[2 * b] - coords[2 * d],
      by = coords[2 * b + 1] - coords[2 * d + 1],
      cx = coords[2 * c] - coords[2 * d],
      cy = coords[2 * c + 1] - coords[2 * d + 1];
    const circle =
      (ax * ax + ay * ay) * (bx * cy - cx * by) -
      (bx * bx + by * by) * (ax * cy - cx * ay) +
      (cx * cx + cy * cy) * (ax * by - bx * ay);
    if (circle <= 1e-7) continue;
    const affected = [i, next(i), prev(i), j, next(j), prev(j)];
    for (const e of affected) edges.delete(edgeKey(e));
    indices[i] = c;
    indices[next(i)] = d;
    indices[prev(i)] = b;
    indices[j] = d;
    indices[next(j)] = c;
    indices[prev(j)] = a;
    for (const e of affected) {
      edges.set(edgeKey(e), e);
      pending.push(e);
    }
  }
  return indices;
}
function simplifySection(rings, tolerance) {
  const tol2 = tolerance * tolerance;
  return rings.map((points) => {
    if (points.length < 5) return points;
    const pts = points.concat(points[0]),
      n = points.length,
      keep = new Uint8Array(n + 1);
    let split = 1,
      far = 0;
    for (let i = 1; i < n; i++) {
      const q = (pts[i].X - pts[0].X) ** 2 + (pts[i].Y - pts[0].Y) ** 2;
      if (q > far) {
        far = q;
        split = i;
      }
    }
    keep[0] = keep[split] = keep[n] = 1;
    const stack = [
      [0, split],
      [split, n],
    ];
    while (stack.length) {
      const [start, end] = stack.pop(),
        a = pts[start],
        b = pts[end],
        dx = b.X - a.X,
        dy = b.Y - a.Y,
        len = dx * dx + dy * dy;
      let error = tol2,
        index = -1;
      for (let i = start + 1; i < end; i++) {
        const x = pts[i].X - a.X,
          y = pts[i].Y - a.Y,
          t = clamp((x * dx + y * dy) / (len || 1)),
          e = (x - t * dx) ** 2 + (y - t * dy) ** 2;
        if (e > error) {
          index = i;
          error = e;
        }
      }
      if (index > 0) {
        keep[index] = 1;
        stack.push([start, index], [index, end]);
      }
    }
    const ring = points.filter((p, i) => keep[i]);
    return ring.length >= 3 ? ring : points;
  });
}

// A tessellator can collapse a collinear cap edge across several contour
// vertices. Split its incident triangle at the matching wall endpoints to
// eliminate T-junctions without moving the boundary or changing the surface.
function stitchCollinearEdges(triangles, count) {
  for (let pass = 0; pass < 3; pass++) {
    const boundary = new Map();
    for (let index = 0; index < triangles.length; index++) {
      const t = triangles[index];
      for (const [a, b, c] of [
        [t.a, t.b, t.c],
        [t.b, t.c, t.a],
        [t.c, t.a, t.b],
      ]) {
        const k = Math.min(a.id, b.id) * count + Math.max(a.id, b.id);
        if (boundary.has(k)) boundary.delete(k);
        else boundary.set(k, { a, b, c, index });
      }
    }
    if (!boundary.size) return;
    const candidates = new Map();
    for (const { a, b } of boundary.values()) {
      candidates.set(a.id, a);
      candidates.set(b.id, b);
    }
    const changed = new Set();
    for (const { a, b, c, index } of boundary.values()) {
      if (changed.has(index)) continue;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        dz = b.z - a.z,
        len = dx * dx + dy * dy + dz * dz;
      if (!len) continue;
      const cuts = [];
      for (const q of candidates.values()) {
        if (q.id === a.id || q.id === b.id || q.id === c.id) continue;
        const x = q.x - a.x,
          y = q.y - a.y,
          z = q.z - a.z,
          t = (x * dx + y * dy + z * dz) / len;
        if (
          t < 1e-9 ||
          t > 1 - 1e-9 ||
          (x - t * dx) ** 2 + (y - t * dy) ** 2 + (z - t * dz) ** 2 > 1e-15
        )
          continue;
        cuts.push({
          t,
          p: {
            ...q,
            nx: mix(a.nx, b.nx, t),
            ny: mix(a.ny, b.ny, t),
            nz: mix(a.nz, b.nz, t),
          },
        });
      }
      if (!cuts.length) continue;
      cuts.sort((p, q) => p.t - q.t);
      let start = a;
      const role = triangles[index].role;
      for (const { p } of cuts) {
        triangles.push({ a: start, b: p, c, role });
        start = p;
      }
      triangles[index] = { a: start, b, c, role };
      changed.add(index);
    }
    if (!changed.size) {
      // Two section rings can touch along a projected line at a tight serif.
      // Its triangular vertical return has zero XY area, so 2D tessellation
      // omits it even though it encloses a finite area in three dimensions.
      const next = new Map([...boundary.values()].map((e) => [e.a.id, e]));
      for (const e of boundary.values()) {
        const f = next.get(e.b.id),
          g = f && next.get(f.b.id);
        if (!g || g.b.id !== e.a.id || e.a.id > f.a.id || e.a.id > g.a.id)
          continue;
        const a = e.a,
          b = g.a,
          c = f.a,
          ux = b.x - a.x,
          uy = b.y - a.y,
          uz = b.z - a.z,
          vx = c.x - a.x,
          vy = c.y - a.y,
          vz = c.z - a.z;
        let nx = uy * vz - uz * vy,
          ny = uz * vx - ux * vz,
          nz = ux * vy - uy * vx;
        const length = Math.hypot(nx, ny, nz);
        if (length < 1e-10 || Math.abs(nz) > 1e-8 * length) continue;
        nx /= length;
        ny /= length;
        nz /= length;
        triangles.push({
          a: { ...a, nx, ny, nz },
          b: { ...b, nx, ny, nz },
          c: { ...c, nx, ny, nz },
          role: triangles[e.index].role,
        });
      }
      return;
    }
  }
}
