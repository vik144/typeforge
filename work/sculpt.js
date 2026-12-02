// Build the face profile and backing from sections of the same compound outline.
// Integer contour booleans preserve counters and allow narrow strokes to meet
// or disappear as each level of the bevel moves inward.
const sculpt = (() => {
  const cache = new WeakMap(),
    unit = 65536;
  // A layer is a stack of slabs, front to back. Each slab is the outline
  // grown by `offset`, extruded by `depth` and bevelled on its front edge.
  // Offsets and bevels are in type units (scaled with the font size).
  // Two optional fields carve the section before it is extruded:
  //   ring      keep only a stroke this wide along the edge (0 = solid), for
  //             inlines, hollow outline letters and neon tubes;
  //   cut       remove a copy of the section moved this far away from
  //             cutAngle, leaving slivers on the side that faces it, for
  //             painted highlights and block shadows.
  const profiles = {
    chisel: "Chiseled",
    round: "Rounded",
    pillow: "Pillow",
    cove: "Cove",
    step: "Stepped",
  };
  const maxSlabs = 6;
  function slab(offset, depth, bevel, profile, front) {
    return { offset, depth, bevel, profile, front };
  }
  // The stack that the old plain / rim / stepped backings produced.
  function legacyStack(l, front, edge) {
    const d = l.depth ?? 30,
      b = l.bevelWidth ?? 8,
      p = l.profile ?? "chisel",
      backing = l.backing ?? "rim";
    const part = (k) => Math.round(d * k * 10) / 10;
    if (backing === "plain" || !d) return [slab(0, d, b, p, front)];
    if (backing === "rim")
      return [slab(0, part(0.57), b, p, front), slab(4, part(0.43), 1.5, "round", edge)];
    return [
      slab(0, part(0.57), b, p, front),
      slab(7, part(0.24), 1.5, "round", edge),
      slab(11.5, part(0.19), 3, "chisel", structuredClone(edge)),
    ];
  }
  const thickness = (l) => l.stack.reduce((sum, s) => sum + s.depth, 0);
  // Offsetting dominates the build, so each contour remembers its offsets:
  // changing one slab or one depth then reuses everything else.
  const offsets = new WeakMap();
  function offset(rings, d, tolerance) {
    if (!d) return rings;
    let known = offsets.get(rings);
    if (!known) offsets.set(rings, (known = new Map()));
    if (!known.has(d)) {
      if (known.size >= 48) known.delete(known.keys().next().value);
      known.set(d, grow(rings, d, tolerance));
    }
    return known.get(d);
  }
  function grow(rings, d, tolerance) {
    const op = new ClipperLib.ClipperOffset(2.5, unit * 0.035);
    op.AddPaths(
      rings,
      ClipperLib.JoinType.jtRound,
      ClipperLib.EndType.etClosedPolygon,
    );
    const out = [];
    op.Execute(out, d * unit);
    return simplifySection(out, tolerance);
  }
  function difference(outer, inner) {
    const op = new ClipperLib.Clipper();
    op.AddPaths(outer, ClipperLib.PolyType.ptSubject, true);
    if (inner.length) op.AddPaths(inner, ClipperLib.PolyType.ptClip, true);
    const tree = new ClipperLib.PolyTree();
    op.Execute(
      ClipperLib.ClipType.ctDifference,
      tree,
      ClipperLib.PolyFillType.pftNonZero,
      ClipperLib.PolyFillType.pftNonZero,
    );
    return tree;
  }
  function subtract(outer, inner) {
    if (!inner.length) return outer;
    const op = new ClipperLib.Clipper(), out = [];
    op.AddPaths(outer, ClipperLib.PolyType.ptSubject, true);
    op.AddPaths(inner, ClipperLib.PolyType.ptClip, true);
    op.Execute(
      ClipperLib.ClipType.ctDifference,
      out,
      ClipperLib.PolyFillType.pftNonZero,
      ClipperLib.PolyFillType.pftNonZero,
    );
    return out;
  }
  // The section a slab extrudes: the outline grown by its offset, then
  // reduced to a stroke and cut by a shifted copy where it asks for them.
  function carve(rings, s, size, tolerance) {
    const grown = (d) => (d ? offset(rings, size * d, tolerance) : rings);
    let out = grown(s.offset);
    if (s.ring > 0) out = subtract(out, grown(s.offset - s.ring));
    if (s.cut > 0) {
      const a = ((s.cutAngle ?? -135) * Math.PI) / 180,
        dx = Math.round(-Math.cos(a) * s.cut * size * unit),
        dy = Math.round(-Math.sin(a) * s.cut * size * unit);
      out = subtract(out, grown(s.offset).map((r) => r.map((p) => ({ X: p.X + dx, Y: p.Y + dy }))));
    }
    return out;
  }
  const key = (p) => p.X + "," + p.Y;
  function boundary(rings, z, tilt) {
    const map = new Map();
    for (const r of rings)
      for (let i = 0; i < r.length; i++) {
        const a = r[(i + r.length - 1) % r.length],
          b = r[i],
          c = r[(i + 1) % r.length];
        const la = Math.hypot(b.X - a.X, b.Y - a.Y) || 1,
          lb = Math.hypot(c.X - b.X, c.Y - b.Y) || 1;
        const ax = (b.Y - a.Y) / la,
          ay = (a.X - b.X) / la,
          bx = (c.Y - b.Y) / lb,
          by = (b.X - c.X) / lb;
        map.set(key(b), { z, tilt, ax, ay, bx, by });
      }
    return map;
  }
  function mesh(shape, l) {
    const code = JSON.stringify(
      l.stack.map((s) => [s.offset, s.depth, s.bevel, s.profile, s.ring || 0, s.cut || 0, s.cut ? s.cutAngle ?? -135 : 0]),
    );
    let made = cache.get(shape);
    if (!made) cache.set(shape, (made = new Map()));
    if (made.has(code)) return made.get(code);
    const triangles = [],
      depth = thickness(l),
      size = shape.size / 224;
    const tolerance = unit * Math.min(0.065, shape.faceWidth / 12000),
      rings = (shape.simple ??= simplifySection(shape.rings, tolerance));
    const positions = new Map();
    function vert(p, z, nx, ny, nz) {
      const code = p.X + "," + p.Y + "," + z;
      if (!positions.has(code)) positions.set(code, positions.size);
      return {
        x: p.X / unit,
        y: p.Y / unit,
        z,
        nx,
        ny,
        nz,
        id: positions.get(code),
      };
    }
    function emit(a, b, c, role) {
      triangles.push({ a, b, c, role });
    }
    function cap(
      tree,
      outer,
      inner,
      depth,
      role,
      flat = false,
      reverse = false,
    ) {
      const visit = (node) => {
        const points = [],
          coords = [],
          holes = [];
        for (const ring of [node, ...node.Childs()]) {
          if (ring !== node) holes.push(points.length);
          for (const p of ring.Contour()) {
            points.push(p);
            coords.push(p.X / unit, p.Y / unit);
          }
        }
        const ids = earcut(coords, holes);
        if (!flat) refineBand(coords, ids);
        const levels = points.map(
          (p) => inner?.get(key(p)) || outer?.get(key(p)),
        );
        for (let j = 0; j < ids.length; j += 3) {
          const ia = ids[j],
            ib = ids[j + 1],
            ic = ids[j + 2],
            a = points[ia],
            b = points[ib],
            c = points[ic];
          const za = levels[ia]?.z ?? depth,
            zb = levels[ib]?.z ?? depth,
            zc = levels[ic]?.z ?? depth;
          const ex = (b.X - a.X) / unit,
            ey = (b.Y - a.Y) / unit,
            fx = (c.X - a.X) / unit,
            fy = (c.Y - a.Y) / unit;
          const nx = ey * (zc - za) - (zb - za) * fy,
            ny = (zb - za) * fx - ex * (zc - za),
            nz = ex * fy - ey * fx;
          if (Math.abs(nz) < 1e-11) continue;
          function vertex(i) {
            const p = points[i],
              q = levels[i];
            if (flat || !q) return vert(p, depth, 0, 0, reverse ? -1 : 1);

            let x = (q.ax + q.bx) * 0.5,
              y = (q.ay + q.by) * 0.5;
            if (q.ax * q.bx + q.ay * q.by < 0.93) {
              if (nx * q.ax + ny * q.ay > nx * q.bx + ny * q.by) {
                x = q.ax;
                y = q.ay;
              } else {
                x = q.bx;
                y = q.by;
              }
            }
            const scale = Math.sin(q.tilt) / (Math.hypot(x, y) || 1);
            return vert(p, q.z, x * scale, y * scale, Math.cos(q.tilt));
          }
          const v0 = vertex(ia),
            v1 = vertex(ib),
            v2 = vertex(ic);
          if (reverse) emit(v0, v2, v1, role);
          else emit(v0, v1, v2, role);
        }
        for (const hole of node.Childs())
          for (const child of hole.Childs()) visit(child);
      };
      tree.Childs().forEach(visit);
    }
    function section(rings, top, bottom, b, h, form, role, bevelRole, wallRole) {
      if (!rings.length) return;
      const shoulder = top - h,
        wall = boundary(rings, shoulder, Math.PI / 2);
      if (bottom < shoulder) {
        for (const loop of rings)
          for (let i = 0; i < loop.length; i++) {
            const p = loop[i],
              q = loop[(i + 1) % loop.length],
              start = wall.get(key(p)),
              end = wall.get(key(q));
            function normal(n, side) {
              let x = n.ax + n.bx,
                y = n.ay + n.by;
              if (n.ax * n.bx + n.ay * n.by < 0.93) {
                x = side ? n.bx : n.ax;
                y = side ? n.by : n.ay;
              }
              const d = Math.hypot(x, y) || 1;
              return [x / d, y / d, 0];
            }
            const na = normal(start, true),
              nb = normal(end, false);
            const a = vert(p, shoulder, ...na),
              c = vert(q, shoulder, ...nb),
              bb = vert(p, bottom, ...na),
              dd = vert(q, bottom, ...nb);
            emit(c, a, bb, wallRole);
            emit(c, bb, dd, wallRole);
          }
      }
      if (top > bottom)
        cap(difference(rings, []), null, null, bottom, wallRole, true, true);
      if (!h || !b) {
        cap(difference(rings, []), null, null, top, role, true);
        return;
      }
      let last = rings;
      // Each profile is a run of [inset, rise, tilt] rings from the shoulder
      // to the face; tilt is the surface normal's angle away from the face.
      const quarter = (n, f) =>
        Array.from({ length: n + 1 }, (_, i) => f(((i / n) * Math.PI) / 2));
      const steps =
        form === "chisel"
          ? [
              // One broad plane with narrow polishing breaks at its edges.
              [0, 0, 1.2],
              [0.065, 0.13, 0.88],
              [0.48, 0.55, 0.73],
              [0.94, 0.97, 0.65],
              [1, 1, 0.16],
            ]
          : form === "step"
            ? [
                [0, 0, 1.25],
                [0.14, 0.46, 0.75],
                [0.5, 0.52, 0.5],
                [0.64, 0.95, 0.7],
                [1, 1, 0.1],
              ]
            : form === "cove"
              ? quarter(6, (a) => [
                  Math.sin(a),
                  1 - Math.cos(a),
                  Math.atan2(h * Math.sin(a), b * Math.cos(a)),
                ])
              : quarter(role === 0 ? 8 : 4, (a) => [
                  1 - Math.cos(a),
                  Math.sin(a),
                  Math.atan2(h * Math.cos(a), b * Math.sin(a)),
                ]);
      const segments = steps.length - 1;
      let outer = boundary(last, shoulder, steps[0][2]);
      for (let i = 1; i <= segments && last.length; i++) {
        const [inset, rise, tilt] = steps[i];
        const next = offset(rings, -b * inset, tolerance),
          inner = boundary(
            next,
            i === segments ? top : shoulder + h * rise,
            tilt,
          );
        cap(difference(last, next), outer, inner, shoulder, bevelRole);
        last = next;
        outer = inner;
      }
      cap(difference(last, []), null, null, top, role, true);
    }
    const lift = { pillow: 0.98, round: 0.73, cove: 0.7, step: 0.8 };
    let top = 0;
    if (shape.faces.length)
      l.stack.forEach((s, k) => {
        const bottom = top - s.depth;
        if (k && s.depth <= 0) return;
        const b = Math.min(
            size * s.bevel * (s.profile === "pillow" ? 2.5 : 1),
            shape.faceHeight * 0.28,
          ),
          h = Math.min(b * (lift[s.profile] ?? 0.76), s.depth * 0.84);
        section(
          carve(rings, s, size, tolerance),
          top,
          bottom,
          b,
          h,
          s.profile,
          k * 3,
          k * 3 + 1,
          k * 3 + 2,
        );
        top = bottom;
      });
    if (depth > 0) stitchCollinearEdges(triangles, positions.size);
    triangles.sort((a, b) => a.role - b.role);
    const mesh = { code, triangles, depth, positionCount: positions.size };
    if (made.size >= 4) made.delete(made.keys().next().value);
    made.set(code, mesh);
    return mesh;
  }
  // Flat arrays for the GPU: +y up, one draw group per material role
  // (slab × front / bevel / side), wound to face along the vertex normals.
  function buffers(mesh) {
    if (mesh.buffers) return mesh.buffers;
    const n = mesh.triangles.length,
      position = new Float32Array(n * 9),
      normal = new Float32Array(n * 9),
      uv = new Float32Array(n * 6),
      tone = new Float32Array(n * 6),
      groups = [];
    // Place within the outline: x from -1 at the left to +1 at the right,
    // y from +1 at the top to -1 at the foot, for the poster-style gradient
    // and gloss the renderer lays across the whole word.
    let lo = Infinity, hi = -Infinity, left = Infinity, right = -Infinity;
    for (const t of mesh.triangles)
      for (const p of [t.a, t.b, t.c]) {
        lo = Math.min(lo, p.y);
        hi = Math.max(hi, p.y);
        left = Math.min(left, p.x);
        right = Math.max(right, p.x);
      }
    const mid = (lo + hi) / 2, half = Math.max(1e-6, (hi - lo) / 2),
      centre = (left + right) / 2, reach = Math.max(1e-6, (right - left) / 2);
    mesh.triangles.forEach((t, i) => {
      let { a, b, c } = t;
      const ux = b.x - a.x, uy = a.y - b.y, uz = b.z - a.z,
        vx = c.x - a.x, vy = a.y - c.y, vz = c.z - a.z;
      const facing =
        (uy * vz - uz * vy) * (a.nx + b.nx + c.nx) -
        (uz * vx - ux * vz) * (a.ny + b.ny + c.ny) +
        (ux * vy - uy * vx) * (a.nz + b.nz + c.nz);
      if (facing < 0) [b, c] = [c, b];
      const side = t.role % 3 === 2;
      [a, b, c].forEach((p, j) => {
        const o = i * 9 + j * 3;
        tone.set([(p.x - centre) / reach, (mid - p.y) / half], i * 6 + j * 2);
        position.set([p.x, -p.y, p.z], o);
        normal.set([p.nx, -p.ny, p.nz], o);
        uv.set(
          side ? [(p.x + p.y) / 180, p.z / 180] : [p.x / 180, -p.y / 180],
          i * 6 + j * 2,
        );
      });
      const last = groups.at(-1);
      if (last?.role === t.role) last.count += 3;
      else groups.push({ role: t.role, start: i * 3, count: 3 });
    });
    return (mesh.buffers = { position, normal, uv, tone, groups });
  }
  // The slab the lettering face belongs to: the first one that is not a line.
  const faceIndex = (l) => Math.max(0, l.stack.findIndex((s) => !(s.ring > 0) && !(s.cut > 0)));
  return { mesh, buffers, legacyStack, thickness, slab, profiles, maxSlabs, carve: (shape, s) => {
    const tolerance = unit * Math.min(0.065, shape.faceWidth / 12000),
      rings = (shape.simple ??= simplifySection(shape.rings, tolerance));
    return carve(rings, s, shape.size / 224, tolerance);
  }, faceIndex, unit };
})();
