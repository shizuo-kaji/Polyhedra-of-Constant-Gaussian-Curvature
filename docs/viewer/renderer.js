/* Polygon boundaries and all measurements refer to the paper's original vertices.
   Rendering triangles are private, including for nonconvex faces. */
(function (global) {
  "use strict";

  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const add = (a, b) => a.map((x, i) => x + b[i]);
  const scale = (a, c) => a.map(x => x * c);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => Math.hypot(a[0], a[1], a[2]);
  const unit = a => { const n = norm(a) || 1; return a.map(x => x / n); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];

  function faceNormal(vertices, face) {
    const origin = vertices[face[0]], area = [0, 0, 0];
    for (let j = 1; j < face.length - 1; j++) {
      const wedge = cross(sub(vertices[face[j]], origin), sub(vertices[face[j + 1]], origin));
      for (let i = 0; i < 3; i++) area[i] += wedge[i];
    }
    return unit(area);
  }

  function triangulate(vertices, face, normal) {
    if (face.length === 3) return [face];
    const origin = vertices[face[0]], e = unit(sub(vertices[face[1]], origin)), f = cross(normal, e);
    const xy = face.map(id => { const v = sub(vertices[id], origin); return [dot(v, e), dot(v, f)]; });
    const eps = 1e-12 * Math.max(...xy.map(v => dot2(v, v)));
    const loop = face.map((_, i) => i), triangles = [];
    while (loop.length > 3) {
      let found = false;
      for (let j = 0; j < loop.length; j++) {
        const i0 = loop[(j + loop.length - 1) % loop.length], i1 = loop[j], i2 = loop[(j + 1) % loop.length];
        const a = xy[i0], b = xy[i1], c = xy[i2];
        if (orient(a, b, c) <= eps) continue;
        const blocked = loop.some(i => i !== i0 && i !== i1 && i !== i2 &&
          orient(a, b, xy[i]) >= -eps && orient(b, c, xy[i]) >= -eps && orient(c, a, xy[i]) >= -eps);
        if (blocked) continue;
        triangles.push([face[i0], face[i1], face[i2]]);
        loop.splice(j, 1); found = true; break;
      }
      if (!found) throw new Error("Could not triangulate face " + face.map(i => i + 1).join("–"));
    }
    triangles.push(loop.map(i => face[i]));
    return triangles;
  }

  function boundaryEdges(mesh) {
    const edges = new Map();
    mesh.faces.forEach((face, faceId) => face.forEach((v, i) => {
      const w = face[(i + 1) % face.length], a = Math.min(v, w), b = Math.max(v, w), key = a + "," + b;
      if (!edges.has(key)) edges.set(key, {a, b, faces: []});
      edges.get(key).faces.push(faceId);
    }));
    return [...edges.values()].sort((a, b) => a.a - b.a || a.b - b.b);
  }

  function cornerRadians(mesh, faceId, i) {
    const face = mesh.faces[faceId], verts = mesh.vertices, pos = verts[face[i]];
    const incoming = sub(pos, verts[face[(i + face.length - 1) % face.length]]);
    const outgoing = sub(verts[face[(i + 1) % face.length]], pos);
    const normal = faceNormal(verts, face);
    return Math.PI - Math.atan2(dot(normal, cross(incoming, outgoing)), dot(incoming, outgoing));
  }

  function nearestOnSegment(a, b, x, y) {
    const dx = b[0] - a[0], dy = b[1] - a[1], length = dx * dx + dy * dy;
    const t = length ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / length, 0, 1) : 0;
    const px = a[0] + t * dx, py = a[1] + t * dy;
    return {x: px, y: py, z: a[2] + t * (b[2] - a[2]), distance: Math.hypot(px - x, py - y)};
  }

  function boundaryInfo(mesh) {
    const edges = boundaryEdges(mesh);
    const boundary = edges.filter(e => e.faces.length === 1);
    const boundaryVertices = new Set();
    const adj = new Map();
    for (const {a, b} of boundary) {
      boundaryVertices.add(a); boundaryVertices.add(b);
      if (!adj.has(a)) adj.set(a, []);
      if (!adj.has(b)) adj.set(b, []);
      adj.get(a).push(b); adj.get(b).push(a);
    }
    const seen = new Set();
    let rimCount = 0;
    for (const start of adj.keys()) {
      if (seen.has(start)) continue;
      rimCount++;
      const stack = [start];
      while (stack.length) {
        const u = stack.pop();
        if (seen.has(u)) continue;
        seen.add(u);
        for (const w of adj.get(u)) if (!seen.has(w)) stack.push(w);
      }
    }
    return {edges, boundary, boundaryVertices, rimCount};
  }

  // Order incident corners cyclically along the abstract vertex link (cycle for interior, path for boundary).
  function orderedCorners(corners) {
    if (corners.length <= 2) return corners;
    const byNeighbor = new Map();
    corners.forEach((c, idx) => {
      for (const nb of [c.prev, c.next]) {
        if (!byNeighbor.has(nb)) byNeighbor.set(nb, []);
        byNeighbor.get(nb).push(idx);
      }
    });
    // Start at an endpoint (degree 1 neighbor) if boundary, else corner 0
    let startIdx = 0;
    for (const list of byNeighbor.values()) {
      if (list.length === 1) { startIdx = list[0]; break; }
    }
    const ordered = [corners[startIdx]];
    const used = new Set([startIdx]);
    let cur = corners[startIdx];
    let stepNb = (byNeighbor.get(cur.prev)?.length === 1) ? cur.next : cur.prev;
    if ((byNeighbor.get(stepNb) || []).every(i => used.has(i))) {
      stepNb = stepNb === cur.next ? cur.prev : cur.next;
    }
    while (ordered.length < corners.length) {
      const nextIdx = (byNeighbor.get(stepNb) || []).find(i => !used.has(i));
      if (nextIdx === undefined) break;
      used.add(nextIdx);
      cur = corners[nextIdx];
      ordered.push(cur);
      stepNb = cur.prev === stepNb ? cur.next : cur.prev;
    }
    for (let i = 0; i < corners.length; i++) if (!used.has(i)) ordered.push(corners[i]);
    return ordered;
  }

  // Check geometric local injectivity of the vertex star at v using great-circle arcs on the unit sphere S^2.
  function vertexLinkData(mesh, vertex, faceTriangles) {
    const tris = faceTriangles || mesh.faces.map((f, i) => triangulate(mesh.vertices, f, faceNormal(mesh.vertices, f)));
    const origin = mesh.vertices[vertex];
    const arcs = [];
    const rays = new Map();
    const getRay = u => {
      if (!rays.has(u)) rays.set(u, unit(sub(mesh.vertices[u], origin)));
      return rays.get(u);
    };
    tris.forEach((ft, fId) => {
      for (const [t0, t1, t2] of ft) {
        if (t0 === vertex) arcs.push({a: t1, b: t2, face: fId});
        else if (t1 === vertex) arcs.push({a: t2, b: t0, face: fId});
        else if (t2 === vertex) arcs.push({a: t0, b: t1, face: fId});
      }
    });
    for (const arc of arcs) { getRay(arc.a); getRay(arc.b); }

    let locallyInjective = true;
    for (let i = 0; i < arcs.length && locallyInjective; i++) {
      const {a: a1, b: b1} = arcs[i];
      const A = getRay(a1), B = getRay(b1);
      const rawN1 = cross(A, B), ln1 = norm(rawN1);
      if (ln1 < 1e-11) { locallyInjective = false; break; }
      const n1 = scale(rawN1, 1 / ln1);
      for (let j = i + 1; j < arcs.length; j++) {
        const {a: a2, b: b2} = arcs[j];
        const C = getRay(a2), D = getRay(b2);
        const rawN2 = cross(C, D), ln2 = norm(rawN2);
        if (ln2 < 1e-11) { locallyInjective = false; break; }
        const n2 = scale(rawN2, 1 / ln2);
        const sA = a1 === a2 || a1 === b2, sB = b1 === a2 || b1 === b2;
        if (sA && sB) { locallyInjective = false; break; }
        if (sA || sB) {
          const shared = sA ? a1 : b1;
          const o1 = a1 === shared ? b1 : a1;
          const o2 = a2 === shared ? b2 : a2;
          if (norm(cross(n1, n2)) < 1e-9) {
            const rc = getRay(shared);
            const u1 = sub(getRay(o1), scale(rc, dot(getRay(o1), rc)));
            const u2 = sub(getRay(o2), scale(rc, dot(getRay(o2), rc)));
            if (dot(u1, u2) > 0) { locallyInjective = false; break; }
          }
          continue;
        }
        const line = cross(n1, n2), ln = norm(line);
        if (ln < 1e-9) {
          for (const P of [A, B]) {
            if (dot(cross(C, P), n2) >= -1e-10 && dot(cross(P, D), n2) >= -1e-10 && dot(add(C, D), P) > 0) {
              locallyInjective = false; break;
            }
          }
          for (const P of [C, D]) {
            if (dot(cross(A, P), n1) >= -1e-10 && dot(cross(P, B), n1) >= -1e-10 && dot(add(A, B), P) > 0) {
              locallyInjective = false; break;
            }
          }
          if (!locallyInjective) break;
          continue;
        }
        const cand = scale(line, 1 / ln);
        for (const P of [cand, scale(cand, -1)]) {
          const in1 = dot(cross(A, P), n1) >= -1e-10 && dot(cross(P, B), n1) >= -1e-10 && dot(add(A, B), P) > 0;
          const in2 = dot(cross(C, P), n2) >= -1e-10 && dot(cross(P, D), n2) >= -1e-10 && dot(add(C, D), P) > 0;
          if (in1 && in2) { locallyInjective = false; break; }
        }
        if (!locallyInjective) break;
      }
    }

    // Build 2D tangent-chart projection of the link rays for visual inspection
    let meanDir = [0, 0, 0];
    for (const r of rays.values()) meanDir = add(meanDir, r);
    const axis = norm(meanDir) > 0.15 ? unit(meanDir) : (Math.abs(origin[2]) > 0.1 ? unit(origin) : [0, 0, 1]);
    const ref = Math.abs(axis[2]) < 0.85 ? [0, 0, 1] : [1, 0, 0];
    const e1 = unit(cross(ref, axis));
    const e2 = cross(axis, e1);
    const projectedRays = new Map();
    for (const [u, r] of rays.entries()) {
      // Stereographic projection from -axis so even wide >180° cones project cleanly without blowup!
      const denom = Math.max(0.22, 1 + dot(r, axis));
      projectedRays.set(u, [dot(r, e1) / denom, dot(r, e2) / denom]);
    }
    const segments2d = arcs.map(arc => ({
      a: arc.a, b: arc.b, face: arc.face,
      p1: projectedRays.get(arc.a), p2: projectedRays.get(arc.b)
    }));
    return {locallyInjective, segments2d};
  }

  function vertexStar(mesh, vertex, boundaryVertices, faceTriangles) {
    const bset = boundaryVertices || boundaryInfo(mesh).boundaryVertices;
    const rawCorners = [];
    let angleSumRad = 0;
    mesh.faces.forEach((face, faceId) => {
      const i = face.indexOf(vertex);
      if (i < 0) return;
      const rad = cornerRadians(mesh, faceId, i);
      angleSumRad += rad;
      rawCorners.push({
        face: faceId, corner: i,
        prev: face[(i + face.length - 1) % face.length],
        next: face[(i + 1) % face.length],
        angleRad: rad, angleDeg: (rad * 180) / Math.PI
      });
    });
    const corners = orderedCorners(rawCorners);
    const isBoundary = bset.has(vertex);
    const curvatureRad = (isBoundary ? Math.PI : 2 * Math.PI) - angleSumRad;
    const link = vertexLinkData(mesh, vertex, faceTriangles);
    return {
      vertex, isBoundary, corners,
      angleSumRad, angleSumDeg: (angleSumRad * 180) / Math.PI,
      curvatureRad, curvatureDeg: (curvatureRad * 180) / Math.PI,
      locallyInjective: link.locallyInjective,
      linkSegments2d: link.segments2d
    };
  }

  function curvatureSummary(mesh) {
    const info = boundaryInfo(mesh);
    const n = mesh.vertices.length;
    const sums = new Array(n).fill(0);
    mesh.faces.forEach((face, faceId) => face.forEach((v, j) => {
      sums[v] += cornerRadians(mesh, faceId, j);
    }));
    const interior = [], boundary = [], all = new Array(n);
    for (let v = 0; v < n; v++) {
      const isB = info.boundaryVertices.has(v);
      const val = (isB ? Math.PI : 2 * Math.PI) - sums[v];
      all[v] = {value: val, isBoundary: isB, angleSum: sums[v]};
      (isB ? boundary : interior).push({vertex: v, value: val});
    }
    const chi = n - info.edges.length + mesh.faces.length;
    const totalSum = all.reduce((acc, x) => acc + x.value, 0);
    return {
      ...info, chi, all, interior, boundary, totalSum,
      gbError: Math.abs(totalSum - 2 * Math.PI * chi)
    };
  }

  // Exact pairwise non-shared triangle-triangle self-intersection segments in normalised space.
  function computeSelfIntersections(points, faceTriangles) {
    const flat = [];
    faceTriangles.forEach((tris, faceId) => {
      for (const [a, b, c] of tris) {
        const p0 = points[a], p1 = points[b], p2 = points[c];
        const rawN = cross(sub(p1, p0), sub(p2, p0));
        const len = norm(rawN);
        if (len < 1e-12) continue;
        flat.push({
          faceId, ids: [a, b, c], pts: [p0, p1, p2],
          normal: scale(rawN, 1 / len),
          min: [Math.min(p0[0], p1[0], p2[0]), Math.min(p0[1], p1[1], p2[1]), Math.min(p0[2], p1[2], p2[2])],
          max: [Math.max(p0[0], p1[0], p2[0]), Math.max(p0[1], p1[1], p2[1]), Math.max(p0[2], p1[2], p2[2])]
        });
      }
    });
    const tol = 1e-7;
    const insideTri = (pt, tri, normal) => {
      for (let i = 0; i < 3; i++) {
        const e = sub(tri[(i + 1) % 3], tri[i]);
        if (dot(cross(e, sub(pt, tri[i])), normal) < -tol * norm(e)) return false;
      }
      return true;
    };
    const onShared = (pt, sharedIds) => {
      if (sharedIds.length === 0) return false;
      if (sharedIds.length === 1) return norm(sub(pt, points[sharedIds[0]])) <= 25 * tol;
      if (sharedIds.length === 2) {
        const a = points[sharedIds[0]], b = points[sharedIds[1]];
        const e = sub(b, a), d2 = dot(e, e) || 1;
        const t = clamp(dot(sub(pt, a), e) / d2, 0, 1);
        return norm(sub(pt, add(a, scale(e, t)))) <= 25 * tol;
      }
      return true;
    };

    const segments = [];
    for (let i = 0; i < flat.length; i++) {
      const ti = flat[i];
      for (let j = i + 1; j < flat.length; j++) {
        const tj = flat[j];
        if (ti.faceId === tj.faceId) continue;
        if (ti.max[0] + tol < tj.min[0] || tj.max[0] + tol < ti.min[0] ||
            ti.max[1] + tol < tj.min[1] || tj.max[1] + tol < ti.min[1] ||
            ti.max[2] + tol < tj.min[2] || tj.max[2] + tol < ti.min[2]) continue;
        const shared = ti.ids.filter(id => tj.ids.includes(id));
        if (shared.length >= 2) {
          // Check coplanar overlap only when normals are parallel? Skip ordinary shared edges.
          if (norm(cross(ti.normal, tj.normal)) > 1e-6) continue;
        }
        const da = ti.pts.map(p => dot(sub(p, tj.pts[0]), tj.normal));
        const db = tj.pts.map(p => dot(sub(p, ti.pts[0]), ti.normal));
        if ((da[0] > tol && da[1] > tol && da[2] > tol) || (da[0] < -tol && da[1] < -tol && da[2] < -tol) ||
            (db[0] > tol && db[1] > tol && db[2] > tol) || (db[0] < -tol && db[1] < -tol && db[2] < -tol)) continue;
        if (norm(cross(ti.normal, tj.normal)) < 1e-6) continue;

        const hits = [];
        for (const [pts, otherPts, dists, otherN] of [[ti.pts, tj.pts, da, tj.normal], [tj.pts, ti.pts, db, ti.normal]]) {
          for (let k = 0; k < 3; k++) {
            const kn = (k + 1) % 3;
            if (Math.abs(dists[k]) <= tol && insideTri(pts[k], otherPts, otherN)) hits.push(pts[k]);
            if ((dists[k] < -tol && dists[kn] > tol) || (dists[kn] < -tol && dists[k] > tol)) {
              const t = dists[k] / (dists[k] - dists[kn]);
              const p = add(pts[k], scale(sub(pts[kn], pts[k]), t));
              if (insideTri(p, otherPts, otherN)) hits.push(p);
            }
          }
        }
        // Deduplicate hit points and check if segment extends off the shared simplex
        const uniq = [];
        for (const h of hits) {
          if (!uniq.some(u => norm(sub(h, u)) < 20 * tol)) uniq.push(h);
        }
        if (uniq.length >= 2) {
          let bestPair = [uniq[0], uniq[1]], bestLen = norm(sub(uniq[1], uniq[0]));
          for (let a = 0; a < uniq.length; a++) {
            for (let b = a + 1; b < uniq.length; b++) {
              const l = norm(sub(uniq[b], uniq[a]));
              if (l > bestLen) { bestLen = l; bestPair = [uniq[a], uniq[b]]; }
            }
          }
          if (bestLen > 30 * tol && (!onShared(bestPair[0], shared) || !onShared(bestPair[1], shared))) {
            segments.push({a: bestPair[0], b: bestPair[1], faces: [ti.faceId, tj.faceId]});
          }
        }
      }
    }
    return segments;
  }

  // Palette for polygon-degree and structural/symmetry colouring
  function faceBaseColor(mesh, faceId, colorMode) {
    if (colorMode === "polygon") {
      const sides = mesh.faces[faceId].length;
      if (sides === 3) return [163, 211, 198]; // sage triangle
      if (sides === 4) return [236, 206, 141]; // warm yellow/amber trapezoid/rectangle (Figure 2!)
      if (sides === 5) return [145, 197, 224]; // cyan pentagon (Figure 2!)
      return [194, 182, 220];                  // soft lavender >= 6-gon base/cap
    }
    if (colorMode === "piece") {
      // Group faces into structural blocks (e.g. C_3 groups of 5 triangles in Möbius bands as in Figure 9!)
      const nF = mesh.faces.length;
      if (nF === 15 || nF === 16 || nF === 30) {
        // Möbius band (15), capped RP^2 (16), or doubled Klein bottle (30)
        if (faceId === 15 && nF === 16) return [238, 196, 132];
        const sector = Math.floor((faceId % 15) / 5);
        const bandShift = faceId >= 15 ? 18 : 0;
        return [
          [156 + bandShift, 210 - bandShift, 189],
          [152 + bandShift, 194, 224 - bandShift],
          [228, 185 + bandShift, 152]
        ][sector];
      }
      const palette = [
        [164, 210, 196], [150, 196, 222], [234, 203, 144],
        [196, 183, 219], [225, 174, 157], [178, 214, 166]
      ];
      const sides = mesh.faces[faceId].length;
      const bucket = sides >= 6 ? 3 : (sides === 5 ? 1 : (sides === 4 ? 2 : (Math.floor(faceId / 5) % 6)));
      return palette[bucket];
    }
    return [172, 212, 204];
  }

  // Clip triangle [P0, P1, P2] (in model normalised coords) against z <= zLimit
  function clipTriangleZ(p0, p1, p2, zLimit) {
    const pts = [p0, p1, p2];
    const d = [p0[2] - zLimit, p1[2] - zLimit, p2[2] - zLimit];
    const eps = 1e-7;
    if (d[0] <= eps && d[1] <= eps && d[2] <= eps) return {tris: [[p0, p1, p2]], seg: null};
    if (d[0] > eps && d[1] > eps && d[2] > eps) return {tris: [], seg: null};

    const out = [];
    const planePts = [];
    for (let i = 0; i < 3; i++) {
      const cur = pts[i], nxt = pts[(i + 1) % 3];
      const dc = d[i], dn = d[(i + 1) % 3];
      const curIn = dc <= eps, nxtIn = dn <= eps;
      if (curIn) out.push(cur);
      if (Math.abs(dc) <= eps) planePts.push(cur);
      if ((dc < -eps && dn > eps) || (dc > eps && dn < -eps)) {
        const t = dc / (dc - dn);
        const inter = [cur[0] + t * (nxt[0] - cur[0]), cur[1] + t * (nxt[1] - cur[1]), zLimit];
        out.push(inter);
        planePts.push(inter);
      }
    }
    const tris = [];
    if (out.length === 3) tris.push([out[0], out[1], out[2]]);
    else if (out.length === 4) tris.push([out[0], out[1], out[2]], [out[0], out[2], out[3]]);

    let seg = null;
    if (planePts.length >= 2) {
      const pA = planePts[0], pB = planePts[planePts.length - 1];
      if (Math.hypot(pA[0] - pB[0], pA[1] - pB[1]) > 1e-5) seg = [pA, pB];
    }
    return {tris, seg};
  }

  class MeshViewer {
    static edges(mesh) { return boundaryEdges(mesh).map(({a, b}) => [a, b]); }
    static edgeLength(mesh, a, b) { return Math.hypot(...sub(mesh.vertices[a], mesh.vertices[b])); }
    static cornerAngle(mesh, face, corner) { return (cornerRadians(mesh, face, corner) * 180) / Math.PI; }
    static boundaryInfo(mesh) { return boundaryInfo(mesh); }
    static vertexStar(mesh, v, bset, tris) { return vertexStar(mesh, v, bset, tris); }
    static curvatureSummary(mesh) { return curvatureSummary(mesh); }
    static triangulateFace(vertices, face) { return triangulate(vertices, face, faceNormal(vertices, face)); }

    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.context = canvas.getContext("2d");
      if (!this.context) throw new Error("Canvas 2D is unavailable");
      this.onPick = options.onPick || (() => {});
      this.onSliceChange = options.onSliceChange || (() => {});
      this.mode = "none"; this.showEdges = true; this.showVertices = true; this.revealChanges = false;
      this.showDefectStatus = false; this.vertexStatuses = null;
      this.xray = false; this.colorMode = "uniform";
      this.showIntersections = true;
      this.sliceEnabled = false; this.sliceLevel = 0.0;
      this.spinning = false; this.spinFrame = 0; this.lastSpinTs = 0;
      this.pointers = new Map(); this.listeners = []; this.frame = 0;
      this.pickTolerance = 0.004;
      canvas.style.touchAction = "none";
      const listen = (target, event, fn, opts) => {
        target.addEventListener(event, fn, opts);
        this.listeners.push(() => target.removeEventListener(event, fn, opts));
      };
      listen(canvas, "pointerdown", e => this.down(e));
      listen(canvas, "pointermove", e => this.move(e));
      listen(canvas, "pointerup", e => this.up(e, true));
      listen(canvas, "pointercancel", e => this.up(e, false));
      listen(canvas, "lostpointercapture", e => this.up(e, false));
      listen(canvas, "wheel", e => {
        e.preventDefault();
        this.zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -160, 160) * 0.0018));
      }, {passive: false});
      listen(canvas, "keydown", e => {
        const dy = {ArrowUp: 0.12, ArrowDown: -0.12}[e.key];
        const dx = {ArrowLeft: -0.12, ArrowRight: 0.12}[e.key];
        if (dx || dy) this.orbit(dx || 0, dy || 0);
        else if (e.key === "+" || e.key === "=") this.zoom(1.15);
        else if (e.key === "-" || e.key === "_") this.zoom(1 / 1.15);
        else if (e.key === "Home") this.reset();
        else return;
        e.preventDefault();
      });
      if (typeof ResizeObserver !== "undefined") {
        this.observer = new ResizeObserver(() => this.schedule());
        this.observer.observe(canvas);
      } else listen(global, "resize", () => this.schedule());
      this.reset();
    }

    destroy() {
      this.setSpin(false);
      this.observer?.disconnect(); this.listeners.forEach(remove => remove());
      if (this.frame) cancelAnimationFrame(this.frame);
    }

    setModel(mesh, changes = {}, options = {}) {
      const bounds = [0, 1, 2].map(k => {
        const c = mesh.vertices.map(v => v[k]); return (Math.min(...c) + Math.max(...c)) / 2;
      });
      const centred = mesh.vertices.map(v => sub(v, bounds));
      const radius = Math.max(...centred.map(v => Math.hypot(...v))) || 1;
      this.points = centred.map(v => v.map(x => x / radius));
      const zs = this.points.map(p => p[2]);
      this.zMin = Math.min(...zs);
      this.zMax = Math.max(...zs);
      this.model = mesh;
      this.normals = mesh.faces.map(f => faceNormal(mesh.vertices, f));
      this.triangles = mesh.faces.map((face, i) => triangulate(mesh.vertices, face, this.normals[i]));
      const info = boundaryInfo(mesh);
      this.edges = info.edges;
      this.boundaryVertices = info.boundaryVertices;
      this.incident = mesh.vertices.map(() => []);
      mesh.faces.forEach((f, i) => f.forEach(v => this.incident[v].push(i)));
      this.selfIntersections = computeSelfIntersections(this.points, this.triangles);
      this.changeFaces = new Set(changes?.faces || []);
      this.changeVertices = new Set(changes?.vertices || []);
      this.vertexStatuses = changes?.vertexStatuses || null;
      this.selection = null;
      this.measurementLabel = null;
      if (!options.preserveView) this.reset();
      this.schedule();
    }

    reset() { this.yaw = -0.63; this.pitch = 0.53; this.magnification = 1; this.schedule(); }
    setTopView() { this.yaw = 0; this.pitch = 1.565; this.schedule(); }
    zoom(factor) { if (factor > 0) this.magnification = clamp(this.magnification * factor, 0.3, 5); this.schedule(); }
    orbit(dx, dy) { this.yaw += dx; this.pitch = clamp(this.pitch + dy, -1.565, 1.565); this.schedule(); }
    setWireframe(on) { this.showEdges = !!on; this.schedule(); }
    setVertices(on) { this.showVertices = !!on; this.schedule(); }
    setRevealChanges(on) { this.revealChanges = !!on; this.schedule(); }
    setDefectStatus(on) { this.showDefectStatus = !!on; this.schedule(); }
    setXray(on) { this.xray = !!on; this.schedule(); }
    setColorMode(mode) { this.colorMode = mode || "uniform"; this.schedule(); }
    setShowIntersections(on) { this.showIntersections = !!on; this.schedule(); }
    setSlice(enabled, level = this.sliceLevel) {
      this.sliceEnabled = !!enabled;
      this.sliceLevel = clamp(Number(level) || 0, -0.98, 0.98);
      this.schedule();
    }
    setSpin(on) {
      const next = !!on;
      if (next === this.spinning) return;
      this.spinning = next;
      if (!next && this.spinFrame) {
        cancelAnimationFrame(this.spinFrame);
        this.spinFrame = 0;
        return;
      }
      if (next) {
        this.lastSpinTs = performance.now();
        const tick = ts => {
          if (!this.spinning) return;
          const dt = Math.min(0.05, (ts - this.lastSpinTs) / 1000);
          this.lastSpinTs = ts;
          if (this.pointers.size === 0) {
            this.yaw += dt * 0.45;
            this.render();
          }
          this.spinFrame = requestAnimationFrame(tick);
        };
        this.spinFrame = requestAnimationFrame(tick);
      }
    }
    setPickMode(mode) { this.mode = mode; }
    setSelection(selection) { this.selection = selection; this.measurementLabel = null; this.schedule(); }
    setMeasurementLabel(text) {
      this.measurementLabel = text == null ? null : String(text);
      this.schedule();
    }
    schedule() {
      if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.render(); });
    }

    down(e) {
      if (e.button !== 0 && e.pointerType !== "touch") return;
      this.canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, {x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY});
      if (this.pointers.size === 1) this.dragged = false;
      else this.dragged = true;
    }
    move(e) {
      const p = this.pointers.get(e.pointerId); if (!p) return;
      if (this.pointers.size === 2) {
        const other = [...this.pointers.values()].find(v => v !== p);
        const d0 = Math.hypot(p.x - other.x, p.y - other.y);
        const d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (d0 > 1 && d1 > 1) this.zoom(d1 / d0);
      } else if (this.pointers.size === 1) {
        if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > 4) this.dragged = true;
        if (this.dragged) this.orbit((e.clientX - p.x) * 0.009, (e.clientY - p.y) * 0.009);
      }
      p.x = e.clientX; p.y = e.clientY;
    }
    up(e, pick) {
      if (!this.pointers.delete(e.pointerId)) return;
      if (pick && !this.dragged && this.mode !== "none") this.selectAt(e.clientX, e.clientY);
    }

    prepareFrame() {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      const dpi = Math.min(global.devicePixelRatio || 1, 1.6, 1400 / Math.max(rect.width, rect.height));
      const width = Math.max(1, Math.round(rect.width * dpi)), height = Math.max(1, Math.round(rect.height * dpi));
      this.dpi = width / rect.width;
      if (!this.image || width !== this.width || height !== this.height) {
        this.canvas.width = width; this.canvas.height = height;
        this.width = width; this.height = height;
        this.image = this.context.createImageData(width, height);
        this.pixels = new Uint32Array(this.image.data.buffer);
        this.depth = new Float32Array(width * height);
        this.faceAt = new Int32Array(width * height);
      }
      this.scale = Math.min(width, height) * 0.44 * this.magnification;
      this.cy = Math.cos(this.yaw); this.sy = Math.sin(this.yaw);
      this.cp = Math.cos(this.pitch); this.sp = Math.sin(this.pitch);
      this.pixels.fill(0); this.depth.fill(-Infinity); this.faceAt.fill(-1);
      return true;
    }
    rotate(v) {
      const q = this.sy * v[0] + this.cy * v[1];
      return [this.cy * v[0] - this.sy * v[1], this.cp * v[2] - this.sp * q, this.sp * v[2] + this.cp * q];
    }
    project(v) {
      const [x, y, z] = this.rotate(v);
      return [this.width / 2 + this.scale * x, this.height / 2 - this.scale * y, z];
    }

    render() {
      if (!this.model || !this.prepareFrame()) return;
      const projected = this.points.map(p => this.project(p));
      this.projected = projected;
      this.revealing = this.revealChanges && (this.changeFaces.size > 0 || this.changeVertices.size > 0);
      const starFaces = this.selection?.kind === "vertex" ? new Set(this.incident[this.selection.vertex] || []) : null;

      const zLimit = this.sliceEnabled
        ? this.zMin + 0.5 * (this.sliceLevel + 1) * (this.zMax - this.zMin)
        : Infinity;
      const sliceSegments = [];
      const drawList = [];

      this.triangles.forEach((triangles, face) => {
        const changed = this.changeFaces.has(face);
        const inStar = starFaces?.has(face);
        if (this.revealing && !changed && !inStar) return;
        const normal = this.rotate(this.normals[face]), sign = normal[2] >= 0 ? 1 : -1;
        const shade = 0.58 + 0.34 * Math.max(0, sign * (-0.37 * normal[0] + 0.65 * normal[1] + 0.66 * normal[2])) + 0.08 * Math.abs(normal[2]);
        const base = inStar ? [242, 205, 134] : (changed ? [245, 178, 111] : faceBaseColor(this.model, face, this.colorMode));
        const col = base.map(v => Math.round(v * shade));
        const alpha = this.xray ? (inStar || changed ? 0.78 : 0.46) : 1.0;

        for (const [i, j, k] of triangles) {
          if (!this.sliceEnabled) {
            const pa = projected[i], pb = projected[j], pc = projected[k];
            drawList.push({pa, pb, pc, face, col, alpha, zMean: (pa[2] + pb[2] + pc[2]) / 3});
          } else {
            const clipped = clipTriangleZ(this.points[i], this.points[j], this.points[k], zLimit);
            if (clipped.seg) sliceSegments.push({a: clipped.seg[0], b: clipped.seg[1], face});
            for (const [q0, q1, q2] of clipped.tris) {
              const pa = this.project(q0), pb = this.project(q1), pc = this.project(q2);
              drawList.push({pa, pb, pc, face, col, alpha, zMean: (pa[2] + pb[2] + pc[2]) / 3});
            }
          }
        }
      });

      if (this.xray) {
        drawList.sort((a, b) => a.zMean - b.zMean);
        for (const t of drawList) this.fillTriangleAlpha(t.pa, t.pb, t.pc, t.face, t.col, t.alpha);
      } else {
        for (const t of drawList) {
          const packed = (255 << 24) | (t.col[2] << 16) | (t.col[1] << 8) | t.col[0];
          this.fillTriangle(t.pa, t.pb, t.pc, t.face, packed);
        }
      }

      const clipEdgeZ = (pA, pB) => {
        if (!this.sliceEnabled) return [this.project(pA), this.project(pB)];
        const dA = pA[2] - zLimit, dB = pB[2] - zLimit;
        if (dA > 1e-6 && dB > 1e-6) return null;
        let qA = pA, qB = pB;
        if (dA > 1e-6) {
          const t = dA / (dA - dB);
          qA = [pA[0] + t * (pB[0] - pA[0]), pA[1] + t * (pB[1] - pA[1]), zLimit];
        } else if (dB > 1e-6) {
          const t = dA / (dA - dB);
          qB = [pA[0] + t * (pB[0] - pA[0]), pA[1] + t * (pB[1] - pA[1]), zLimit];
        }
        return [this.project(qA), this.project(qB)];
      };

      if (this.revealing && this.showEdges) for (const {a, b, faces} of this.edges) {
        if (!faces.some(id => this.changeFaces.has(id) || starFaces?.has(id))) {
          const seg = clipEdgeZ(this.points[a], this.points[b]);
          if (seg) this.drawSegment(seg[0], seg[1], faces, [65, 90, 91], 0.62 * this.dpi, 0.31);
        }
      }
      if (this.showEdges) for (const {a, b, faces} of this.edges) {
        const isRim = faces.length === 1;
        if (this.revealing && !isRim && !faces.some(id => this.changeFaces.has(id) || starFaces?.has(id))) continue;
        const seg = clipEdgeZ(this.points[a], this.points[b]);
        if (!seg) continue;
        const col = isRim ? [35, 91, 142] : [44, 75, 77];
        const width = (isRim ? 1.45 : 0.70) * this.dpi;
        this.drawSegment(seg[0], seg[1], faces, col, width, this.xray ? 0.78 : 1);
      }

      // Draw exact self-intersection seam curves on immersed & singular models
      if (this.showIntersections && this.selfIntersections?.length) {
        for (const {a, b, faces} of this.selfIntersections) {
          const seg = clipEdgeZ(a, b);
          if (seg) this.drawSegment(seg[0], seg[1], faces, [176, 36, 108], 1.55 * this.dpi, 0.95);
        }
      }

      // Draw live horizontal cross-section contour curves on the slice plane
      if (this.sliceEnabled && sliceSegments.length) {
        for (const {a, b, face} of sliceSegments) {
          this.drawSegment(this.project(a), this.project(b), [face], [196, 54, 28], 1.85 * this.dpi, 1.0);
        }
      }

      if (this.showVertices || this.changeVertices.size || this.boundaryVertices?.size || this.showDefectStatus) this.projected.forEach((p, i) => {
        if (this.sliceEnabled && this.points[i][2] > zLimit + 1e-6) return;
        const marked = this.changeVertices.has(i);
        const isRim = this.boundaryVertices?.has(i);
        if (this.revealing && !marked && !isRim && !this.incident[i].some(id => this.changeFaces.has(id) || starFaces?.has(id))) return;
        let col = [51, 82, 81], rad = 1.65;
        if (this.showDefectStatus && this.vertexStatuses) {
          const st = this.vertexStatuses[i];
          if (st === "boundary") { col = [35, 91, 142]; rad = 2.7; }
          else if (st === "target") { col = [24, 116, 80]; rad = 2.6; }
          else if (st === "pending") { col = [198, 92, 32]; rad = 3.1; }
        } else if (marked) {
          col = [174, 75, 32]; rad = 3.0;
        } else if (isRim) {
          col = [35, 91, 142]; rad = 2.45;
        }
        if (this.showVertices || marked || isRim || this.showDefectStatus) this.drawSegment(p, p, this.incident[i], col, rad * this.dpi);
      });

      this.context.putImageData(this.image, 0, 0);
      if (this.sliceEnabled && sliceSegments.length) this.drawSliceInset(sliceSegments);
      if (this.selection) this.drawSelection(zLimit);
    }

    // Crisp 2D plan inset of the live horizontal section z = z_slice (matching Figure 3b & Appendix B!)
    drawSliceInset(sliceSegments) {
      const ctx = this.context;
      const u = this.dpi;
      const box = Math.min(Math.round(132 * u), Math.floor(Math.min(this.width, this.height) * 0.34));
      if (box < 64) return;
      const pad = Math.round(12 * u);
      const x0 = this.width - box - pad;
      const y0 = this.height - box - Math.round(28 * u);

      ctx.save();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x0, y0, box, box, 6 * u);
      else ctx.rect(x0, y0, box, box);
      ctx.fillStyle = "rgba(255, 253, 246, 0.92)";
      ctx.fill();
      ctx.lineWidth = u;
      ctx.strokeStyle = "#c5d0c7";
      ctx.stroke();

      ctx.font = `600 ${Math.round(10 * u)}px system-ui, sans-serif`;
      ctx.fillStyle = "#52665e";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`2D section (z = ${this.sliceLevel >= 0 ? "+" : "−"}${Math.abs(this.sliceLevel).toFixed(2)})`, x0 + 7 * u, y0 + 5 * u);

      const cx = x0 + box / 2, cy = y0 + box / 2 + 5 * u;
      const sc = box * 0.39;
      ctx.strokeStyle = "#c4361c";
      ctx.lineWidth = 1.65 * u;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const {a, b} of sliceSegments) {
        ctx.moveTo(cx + sc * a[0], cy - sc * a[1]);
        ctx.lineTo(cx + sc * b[0], cy - sc * b[1]);
      }
      ctx.stroke();
      ctx.restore();
    }

    fillTriangle(a, b, c, face, color) {
      const area = orient(a, b, c);
      if (Math.abs(area) < 1e-8) return;
      const xmin = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
      const xmax = Math.min(this.width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const ymin = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
      const ymax = Math.min(this.height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      const px = xmin + 0.5, py = ymin + 0.5;
      const sx = (b[1] - c[1]) / area, sy = (c[0] - b[0]) / area;
      const tx = (c[1] - a[1]) / area, ty = (a[0] - c[0]) / area;
      let s0 = ((px - c[0]) * (b[1] - c[1]) + (py - c[1]) * (c[0] - b[0])) / area;
      let t0 = ((px - c[0]) * (c[1] - a[1]) + (py - c[1]) * (a[0] - c[0])) / area;
      const dzA = a[2] - c[2], dzB = b[2] - c[2];
      for (let y = ymin; y <= ymax; y++, s0 += sy, t0 += ty) {
        let s = s0, t = t0, index = y * this.width + xmin;
        for (let x = xmin; x <= xmax; x++, s += sx, t += tx, index++) {
          if (s < -1e-9 || t < -1e-9 || s + t > 1 + 1e-9) continue;
          const z = c[2] + s * dzA + t * dzB;
          if (z > this.depth[index]) {
            this.depth[index] = z; this.faceAt[index] = face; this.pixels[index] = color;
          }
        }
      }
    }

    fillTriangleAlpha(a, b, c, face, col, alpha) {
      const area = orient(a, b, c);
      if (Math.abs(area) < 1e-8) return;
      const xmin = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
      const xmax = Math.min(this.width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const ymin = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
      const ymax = Math.min(this.height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      const px = xmin + 0.5, py = ymin + 0.5;
      const sx = (b[1] - c[1]) / area, sy = (c[0] - b[0]) / area;
      const tx = (c[1] - a[1]) / area, ty = (a[0] - c[0]) / area;
      let s0 = ((px - c[0]) * (b[1] - c[1]) + (py - c[1]) * (c[0] - b[0])) / area;
      let t0 = ((px - c[0]) * (c[1] - a[1]) + (py - c[1]) * (a[0] - c[0])) / area;
      const dzA = a[2] - c[2], dzB = b[2] - c[2];
      const data = this.image.data;
      const r = col[0], g = col[1], bl = col[2];
      for (let y = ymin; y <= ymax; y++, s0 += sy, t0 += ty) {
        let s = s0, t = t0, index = y * this.width + xmin;
        for (let x = xmin; x <= xmax; x++, s += sx, t += tx, index++) {
          if (s < -1e-9 || t < -1e-9 || s + t > 1 + 1e-9) continue;
          const z = c[2] + s * dzA + t * dzB;
          if (z > this.depth[index]) {
            this.depth[index] = z; this.faceAt[index] = face;
          }
          const p = 4 * index;
          const dstA = data[p + 3] / 255;
          const outA = alpha + dstA * (1 - alpha);
          data[p] = (r * alpha + data[p] * dstA * (1 - alpha)) / outA;
          data[p + 1] = (g * alpha + data[p + 1] * dstA * (1 - alpha)) / outA;
          data[p + 2] = (bl * alpha + data[p + 2] * dstA * (1 - alpha)) / outA;
          data[p + 3] = 255 * outA;
        }
      }
    }

    drawSegment(a, b, incident, color, radius, opacity = 1) {
      const dx = b[0] - a[0], dy = b[1] - a[1], d2 = dx * dx + dy * dy;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
      const reach = Math.ceil(radius + 0.5);
      const horiz = Math.abs(dx) >= Math.abs(dy);
      const major = horiz ? 0 : 1, minor = 1 - major;
      const start = Math.max(0, Math.floor(Math.min(a[major], b[major])) - reach);
      const end = Math.min((horiz ? this.width : this.height) - 1, Math.ceil(Math.max(a[major], b[major])) + reach);
      const skipDepth = this.xray;
      for (let u = start; u <= end; u++) {
        const param = a[major] === b[major] ? 0 : clamp((u + 0.5 - a[major]) / (b[major] - a[major]), 0, 1);
        const mid = a[minor] + param * (b[minor] - a[minor]);
        const span = steps === 1 ? reach : Math.ceil(1.42 * (radius + 0.5));
        const lo = Math.max(0, Math.floor(mid) - span), hi = Math.min((horiz ? this.height : this.width) - 1, Math.ceil(mid) + span);
        for (let v = lo; v <= hi; v++) {
          const x = horiz ? u : v, y = horiz ? v : u;
          const t = d2 ? clamp(((x + 0.5 - a[0]) * dx + (y + 0.5 - a[1]) * dy) / d2, 0, 1) : 0;
          const ex = x + 0.5 - a[0] - t * dx, ey = y + 0.5 - a[1] - t * dy;
          const cover = opacity * clamp(radius + 0.5 - Math.sqrt(ex * ex + ey * ey), 0, 1);
          if (!cover) continue;
          const i = y * this.width + x, z = a[2] + t * (b[2] - a[2]);
          if (!skipDepth && z < this.depth[i] - this.pickTolerance && !incident.includes(this.faceAt[i])) continue;
          const p = 4 * i, data = this.image.data, alpha = data[p + 3] / 255, out = cover + alpha * (1 - cover);
          for (let j = 0; j < 3; j++) data[p + j] = (color[j] * cover + data[p + j] * alpha * (1 - cover)) / out;
          data[p + 3] = 255 * out;
        }
      }
    }

    selectAt(clientX, clientY) {
      if (this.frame || !this.projected) this.render();
      if (!this.projected) return;
      const r = this.canvas.getBoundingClientRect(), x = (clientX - r.left) * this.dpi, y = (clientY - r.top) * this.dpi;
      const at = (px, py) => clamp(Math.floor(py), 0, this.height - 1) * this.width + clamp(Math.floor(px), 0, this.width - 1);
      const zLimit = this.sliceEnabled ? this.zMin + 0.5 * (this.sliceLevel + 1) * (this.zMax - this.zMin) : Infinity;
      let selected = null;
      if (this.mode === "edge") {
        const tolerance = 11 * this.dpi;
        let best = tolerance, bestPriority = -1;
        for (const {a, b, faces} of this.edges) {
          if (this.sliceEnabled && this.points[a][2] > zLimit && this.points[b][2] > zLimit) continue;
          const p = nearestOnSegment(this.projected[a], this.projected[b], x, y), i = at(p.x, p.y);
          if (p.distance > tolerance || (!this.xray && p.z < this.depth[i] - this.pickTolerance && !faces.includes(this.faceAt[i]))) continue;
          const priority = Number(this.revealing && faces.some(id => this.changeFaces.has(id)));
          if (priority < bestPriority || (priority === bestPriority && p.distance > best)) continue;
          best = p.distance; bestPriority = priority; selected = {kind: "edge", a, b};
        }
      } else if (this.mode === "angle") {
        const faceId = this.faceAt[at(x, y)];
        if (faceId >= 0) {
          const face = this.model.faces[faceId];
          let dist = Infinity, corner = 0;
          face.forEach((id, j) => {
            const p = this.projected[id], d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
            if (d < dist) { dist = d; corner = j; }
          });
          selected = {kind: "angle", face: faceId, corner};
        }
      } else if (this.mode === "vertex") {
        const tolerance = 16 * this.dpi;
        let best = tolerance, bestPriority = -1;
        this.projected.forEach((p, id) => {
          if (this.sliceEnabled && this.points[id][2] > zLimit + 1e-5) return;
          const d = Math.hypot(p[0] - x, p[1] - y);
          if (d > tolerance) return;
          const idx = at(p[0], p[1]);
          if (!this.xray && p[2] < this.depth[idx] - this.pickTolerance && !this.incident[id].includes(this.faceAt[idx])) return;
          const priority = Number(this.revealing && (this.changeVertices.has(id) || this.boundaryVertices?.has(id)));
          if (priority < bestPriority || (priority === bestPriority && d > best)) return;
          best = d; bestPriority = priority; selected = {kind: "vertex", vertex: id};
        });
      }
      if (selected) { this.setSelection(selected); this.onPick(selected); }
    }

    drawSelection(zLimit = Infinity) {
      const ctx = this.context, sel = this.selection;
      const stroke = (points, colour, lineWidth) => {
        ctx.strokeStyle = colour; ctx.lineWidth = lineWidth * this.dpi; ctx.beginPath();
        points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
      };
      if (sel.kind === "vertex" && this.projected[sel.vertex]) {
        if (this.sliceEnabled && this.points[sel.vertex][2] > zLimit + 1e-4) return;
        const cur = sel.vertex, centre = this.points[cur], pCur = this.projected[cur];
        const incFaces = this.incident[cur] || [];
        const arcs = [], spoken = new Set(), rimSegments = [];
        for (const fId of incFaces) {
          const face = this.model.faces[fId], j = face.indexOf(cur);
          if (j < 0) continue;
          const prev = face[(j + face.length - 1) % face.length], next = face[(j + 1) % face.length];
          for (const nb of [prev, next]) {
            if (!spoken.has(nb)) { spoken.add(nb); rimSegments.push([pCur, this.projected[nb]]); }
          }
          const toPrev = sub(this.points[prev], centre), toNext = sub(this.points[next], centre);
          const radius = Math.min(Math.hypot(...toPrev), Math.hypot(...toNext)) * 0.24;
          const u = unit(toPrev), v = cross(u, this.normals[fId]);
          const theta = cornerRadians(this.model, fId, j);
          const arcPts = [];
          for (let k = 0; k <= 24; k++) {
            const t = (theta * k) / 24;
            arcPts.push(this.project(centre.map((x, i) => x + radius * (Math.cos(t) * u[i] + Math.sin(t) * v[i]))));
          }
          arcs.push(arcPts);
        }
        ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
        for (const seg of rimSegments) { stroke(seg, "rgba(255,255,255,.78)", 3.4); stroke(seg, "#ac4926", 1.65); }
        for (const arcPts of arcs) stroke(arcPts, "#ac4926", 1.6);
        ctx.beginPath(); ctx.arc(pCur[0], pCur[1], 4.5 * this.dpi, 0, 2 * Math.PI);
        ctx.fillStyle = "#fff7e9"; ctx.fill(); ctx.lineWidth = 2 * this.dpi; ctx.strokeStyle = "#a34122"; ctx.stroke();
        if (this.measurementLabel) this.drawCallout(pCur, this.measurementLabel);
        ctx.restore();
        return;
      }
      let path, arc = [];
      if (sel.kind === "edge" && this.projected[sel.a] && this.projected[sel.b]) {
        path = [this.projected[sel.a], this.projected[sel.b]];
      } else if (sel.kind === "angle") {
        const face = this.model.faces[sel.face];
        if (!face || !Number.isInteger(sel.corner) || sel.corner < 0 || sel.corner >= face.length) return;
        const j = sel.corner, prev = face[(j + face.length - 1) % face.length], cur = face[j], next = face[(j + 1) % face.length];
        path = [this.projected[prev], this.projected[cur], this.projected[next]];
        const centre = this.points[cur], toPrev = sub(this.points[prev], centre), toNext = sub(this.points[next], centre);
        const radius = Math.min(Math.hypot(...toPrev), Math.hypot(...toNext)) * 0.27;
        const u = unit(toPrev), v = cross(u, this.normals[sel.face]);
        const theta = cornerRadians(this.model, sel.face, j);
        for (let k = 0; k <= 32; k++) {
          const t = (theta * k) / 32;
          arc.push(this.project(centre.map((x, i) => x + radius * (Math.cos(t) * u[i] + Math.sin(t) * v[i]))));
        }
      } else return;
      ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
      stroke(path, "rgba(255,255,255,.85)", 4); stroke(path, "#ac4926", 2);
      if (arc.length) stroke(arc, "#ac4926", 2);
      for (const [x, y] of path) {
        ctx.beginPath(); ctx.arc(x, y, 3.2 * this.dpi, 0, 2 * Math.PI);
        ctx.fillStyle = "#fff7e9"; ctx.fill(); ctx.lineWidth = 1.5 * this.dpi; ctx.strokeStyle = "#a34122"; ctx.stroke();
      }
      if (this.measurementLabel) {
        const anchor = sel.kind === "angle" ? path[1] : [
          (path[0][0] + path[1][0]) / 2, (path[0][1] + path[1][1]) / 2
        ];
        this.drawCallout(anchor, this.measurementLabel);
      }
      ctx.restore();
    }

    drawCallout(anchor, text) {
      const ctx = this.context, unitPx = this.dpi, margin = 5 * unitPx;
      const h = Math.min(24 * unitPx, this.height - 2 * margin);
      ctx.font = "600 " + (12 * unitPx) + "px system-ui, sans-serif";
      const w = Math.min(ctx.measureText(text).width + 16 * unitPx, this.width - 2 * margin);
      if (w <= 0 || h <= 0) return;
      const x = clamp(anchor[0], margin, this.width - margin);
      const y = clamp(anchor[1], margin, this.height - margin);
      let chosen = null, best = Infinity;
      for (const gap of [12 * unitPx, 29 * unitPx]) {
        for (const left of [x + gap, x - gap - w]) for (const top of [y - gap - h, y + gap]) {
          const l = clamp(left, margin, this.width - margin - w);
          const minTop = l + w > this.width - 196 * unitPx ? Math.min(50 * unitPx, Math.max(margin, this.height - margin - h)) : margin;
          const t = clamp(top, minTop, this.height - margin - h);
          let covered = 0;
          for (const sx of [.1, .35, .65, .9]) for (const sy of [.15, .5, .85]) {
            const row = Math.floor(t + sy * h), col = Math.floor(l + sx * w);
            if (this.faceAt[row * this.width + col] >= 0) covered++;
          }
          const px = clamp(x, l, l + w), py = clamp(y, t, t + h);
          const distance = Math.hypot(px - x, py - y);
          const toolbarOverlap = (l + w > this.width - 196 * unitPx && t < 50 * unitPx) ? 40 : 0;
          const score = covered + toolbarOverlap + distance / (20 * unitPx) + (distance < 4 * unitPx ? 20 : 0);
          if (score < best) { best = score; chosen = {l, t, px, py}; }
        }
      }
      const {l, t, px, py} = chosen;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(px, py);
      ctx.lineWidth = unitPx; ctx.strokeStyle = "#924322"; ctx.stroke();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(l, t, w, h, Math.min(4 * unitPx, h / 2, w / 2));
      else ctx.rect(l, t, w, h);
      ctx.fillStyle = "#fffaf2"; ctx.fill(); ctx.strokeStyle = "#b27d61"; ctx.stroke();
      ctx.fillStyle = "#382d27"; ctx.textBaseline = "middle"; ctx.textAlign = "center";
      ctx.fillText(text, l + w / 2, t + h / 2, Math.max(1, w - 9 * unitPx));
    }
  }
  global.MeshViewer = MeshViewer;
})(typeof window === "undefined" ? globalThis : window);
