// Step-by-step 3D proof routes and live 3D/2D CCP synthesiser matching the current manuscript.
const Constructions = (() => {
  const S3 = Math.sqrt(3);
  const models = {
    windows: "embedded_orientable_g2_v16_windows",
    drilled: "embedded_orientable_g3_v32_drilled_windows",
    torus: "embedded_orientable_g1_v9_flat_torus"
  };

  const LEOPOLD_VERTICES = [
    [1, 2, 6], [-2, 6, -1], [-6, -1, 2], [6, 1, 2],
    [-1, -2, 6], [2, -6, -1], [1, -2, -6], [-2, -6, 1],
    [-6, 1, -2], [-1, 2, -6], [2, 6, 1], [6, -1, -2]
  ];
  const LEOPOLD_FACES = [
    [0, 1, 2], [10, 1, 0], [0, 2, 4], [4, 3, 0], [0, 3, 6], [0, 6, 11], [0, 7, 10], [11, 7, 0],
    [8, 2, 1], [6, 3, 1], [1, 3, 8], [1, 5, 6], [9, 5, 1], [10, 9, 1], [9, 4, 2], [2, 5, 9],
    [11, 5, 2], [8, 7, 2], [2, 7, 11], [3, 4, 5], [3, 5, 11], [10, 8, 3], [11, 10, 3], [7, 5, 4],
    [10, 7, 4], [9, 8, 4], [4, 8, 10], [7, 6, 5], [6, 7, 8], [6, 8, 9], [6, 9, 11], [9, 10, 11]
  ];

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const scale = (a, c) => [a[0] * c, a[1] * c, a[2] * c];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
  const norm = a => Math.hypot(a[0], a[1], a[2]);
  const unit = a => scale(a, 1 / norm(a));
  const cross2 = (a, b) => a[0] * b[1] - a[1] * b[0];
  const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const add2 = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const scale2 = (a, c) => [a[0] * c, a[1] * c];
  const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];

  function intermediate(name, title, vertices, faces, genus, expectedDefect, extra = {}) {
    const model = {
      name, construction: title, vertices, faces, genus,
      orientable: extra.orientable ?? true,
      ...extra
    };
    if (expectedDefect !== undefined) model.expected_defect = expectedDefect;
    return model;
  }

  function step(title, description, model, changedFaces = [], changedVertices = [], options = {}) {
    return {
      title, description, model, changedFaces, changedVertices,
      formula: options.formula || "",
      focusVertex: options.focusVertex ?? null,
      targetDefect: options.targetDefect ?? null
    };
  }

  // --- Planar polygon-with-holes triangulation (zero extra vertices) ---
  function pointInPoly2D(pt, poly) {
    let inside = false;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if (((a[1] > pt[1]) !== (b[1] > pt[1])) &&
          pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) {
        inside = !inside;
      }
    }
    return inside;
  }

  function triangulateFaceWithHoles(vertices, outerIds, holeLists) {
    if (!holeLists || !holeLists.length) return [outerIds.slice()];
    const p0 = vertices[outerIds[0]];
    let areaVec = [0, 0, 0];
    for (let j = 1; j < outerIds.length - 1; j++) {
      areaVec = add(areaVec, cross(sub(vertices[outerIds[j]], p0), sub(vertices[outerIds[j + 1]], p0)));
    }
    let normal = unit(areaVec);
    const ex = unit(sub(vertices[outerIds[1]], p0));
    let ey = cross(normal, ex);
    const allIds = [...outerIds, ...holeLists.flat()];
    const xy = new Map();
    let maxSpan = 1e-12;
    for (const id of allIds) {
      const rel = sub(vertices[id], p0);
      maxSpan = Math.max(maxSpan, norm(rel));
      xy.set(id, [dot(rel, ex), dot(rel, ey)]);
    }
    const signedArea = cyc => {
      let s = 0;
      for (let i = 0; i < cyc.length; i++) {
        s += cross2(xy.get(cyc[i]), xy.get(cyc[(i + 1) % cyc.length]));
      }
      return 0.5 * s;
    };
    if (signedArea(outerIds) < 0) {
      for (const p of xy.values()) p[1] = -p[1];
    }
    const ccwHoles = holeLists.map(h => signedArea(h) > 0 ? h.slice() : h.slice().reverse());
    const outerPoly = outerIds.map(i => xy.get(i));
    const holePolys = ccwHoles.map(h => h.map(i => xy.get(i)));
    const tol = 1e-11 * maxSpan * maxSpan;

    const directed = [], segments = [], existing = new Set();
    const edgeKey = (u, v) => u < v ? u + "," + v : v + "," + u;
    for (const cyc of [outerIds, ...ccwHoles.map(h => h.slice().reverse())]) {
      for (let i = 0; i < cyc.length; i++) {
        const u = cyc[i], v = cyc[(i + 1) % cyc.length];
        directed.push([u, v]);
        segments.push([u, v]);
        existing.add(edgeKey(u, v));
      }
    }

    function conflicts(u, v) {
      const a = xy.get(u), b = xy.get(v);
      for (const [su, sv] of segments) {
        const c = xy.get(su), d = xy.get(sv);
        if (u === su || u === sv || v === su || v === sv) {
          const shared = (u === su || u === sv) ? u : v;
          const o1 = u === shared ? v : u;
          const o2 = su === shared ? sv : su;
          const d1 = sub2(xy.get(o1), xy.get(shared)), d2 = sub2(xy.get(o2), xy.get(shared));
          if (Math.abs(cross2(d1, d2)) <= tol && dot2(d1, d2) > 0) return true;
          continue;
        }
        const ba = sub2(b, a), dc = sub2(d, c);
        const u1 = cross2(ba, sub2(c, a)), v1 = cross2(ba, sub2(d, a));
        const w1 = cross2(dc, sub2(a, c)), z1 = cross2(dc, sub2(b, c));
        const proper = ((u1 > tol && v1 < -tol) || (v1 > tol && u1 < -tol)) &&
                       ((w1 > tol && z1 < -tol) || (z1 > tol && w1 < -tol));
        if (proper) return true;
        for (const [t, p, q, r] of [[u1, c, a, b], [v1, d, a, b], [w1, a, c, d], [z1, b, c, d]]) {
          if (Math.abs(t) <= tol && dot2(sub2(p, q), sub2(p, r)) <= tol) return true;
        }
      }
      return false;
    }

    const cands = [];
    for (let i = 0; i < allIds.length; i++) {
      for (let j = i + 1; j < allIds.length; j++) {
        const u = allIds[i], v = allIds[j];
        if (!existing.has(edgeKey(u, v))) {
          const p = xy.get(u), q = xy.get(v);
          cands.push([Math.hypot(p[0] - q[0], p[1] - q[1]), u, v]);
        }
      }
    }
    cands.sort((a, b) => a[0] - b[0]);

    for (const [, u, v] of cands) {
      const a = xy.get(u), b = xy.get(v);
      const mid = [0.5 * (a[0] + b[0]), 0.5 * (a[1] + b[1])];
      if (!pointInPoly2D(mid, outerPoly)) continue;
      if (holePolys.some(hp => pointInPoly2D(mid, hp))) continue;
      if (!conflicts(u, v)) {
        segments.push([u, v]);
        directed.push([u, v], [v, u]);
      }
    }

    const outEdges = new Map();
    const dirSet = new Set();
    for (const [u, v] of directed) {
      if (!outEdges.has(u)) outEdges.set(u, []);
      outEdges.get(u).push(v);
      dirSet.add(u + ">" + v);
    }

    const triangles = [], used = new Set();
    for (const [u, v] of directed) {
      if (used.has(u + ">" + v)) continue;
      const au = xy.get(u), av = xy.get(v);
      let chosen = null;
      for (const w of outEdges.get(v) || []) {
        if (w === u || !dirSet.has(w + ">" + u)) continue;
        const aw = xy.get(w);
        if (cross2(sub2(av, au), sub2(aw, au)) <= tol) continue;
        let empty = true;
        for (const z of allIds) {
          if (z === u || z === v || z === w) continue;
          const az = xy.get(z);
          if (cross2(sub2(av, au), sub2(az, au)) >= -tol &&
              cross2(sub2(aw, av), sub2(az, av)) >= -tol &&
              cross2(sub2(au, aw), sub2(az, aw)) >= -tol) {
            empty = false; break;
          }
        }
        if (empty) { chosen = w; break; }
      }
      if (chosen == null) throw new Error("Failed to triangulate punctured face");
      used.add(u + ">" + v); used.add(v + ">" + chosen); used.add(chosen + ">" + u);
      triangles.push([u, v, chosen]);
    }
    return triangles;
  }

  // Verify simple 2D polygon without crossings
  function isSimplePolygon2D(pts) {
    const n = pts.length;
    if (n < 3) return false;
    let area2 = 0;
    for (let i = 0; i < n; i++) area2 += cross2(pts[i], pts[(i + 1) % n]);
    if (area2 <= 1e-8) return false;
    const tol = 1e-9;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      for (let j = i + 1; j < n; j++) {
        if (j === i + 1 || (i === 0 && j === n - 1)) continue;
        const c = pts[j], d = pts[(j + 1) % n];
        const ba = sub2(b, a), dc = sub2(d, c);
        const u = cross2(ba, sub2(c, a)), v = cross2(ba, sub2(d, a));
        const w = cross2(dc, sub2(a, c)), z = cross2(dc, sub2(b, c));
        if (((u > tol && v < -tol) || (v > tol && u < -tol)) &&
            ((w > tol && z < -tol) || (z > tol && w < -tol))) return false;
        for (const [t, p, q, r] of [[u, c, a, b], [v, d, a, b], [w, a, c, d], [z, b, c, d]]) {
          if (Math.abs(t) <= tol && dot2(sub2(p, q), sub2(p, r)) <= tol) return false;
        }
      }
    }
    return true;
  }

  // --- Exact Appendix A Möbius band M(p, q, h) (Equations 7–8, Lemmas 4.1 & A.1) ---
  function rot120(v) {
    return [-0.5 * v[0] - (S3 / 2) * v[1], (S3 / 2) * v[0] - 0.5 * v[1], v[2]];
  }

  function mobiusPQH(p, q, h) {
    const bases = [
      [p, q / S3, 0],
      [7, -7 / S3, 4 * h],
      [2, -10 / S3, 5 * h]
    ];
    const vertices = [];
    for (const base of bases) {
      let cur = base;
      for (let i = 0; i < 3; i++) {
        vertices.push(cur);
        cur = rot120(cur);
      }
    }
    const faces = [];
    for (let i = 0; i < 3; i++) {
      const a = j => ((j % 3) + 3) % 3;
      const b = j => 3 + (((j % 3) + 3) % 3);
      const c = 6 + i;
      faces.push(
        [b(i), a(i + 1), b(i + 1)],
        [b(i), b(i + 1), c],
        [b(i), c, a(i)],
        [a(i - 1), b(i + 1), c],
        [c, a(i), a(i - 1)]
      );
    }
    return {vertices, faces};
  }

  function bandDefectPair(p, q, h) {
    const {vertices, faces} = mobiusPQH(p, q, h);
    const sums = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const f of faces) {
      for (let j = 0; j < 3; j++) {
        const cur = f[j], prev = f[(j + 2) % 3], next = f[(j + 1) % 3];
        const u = sub(vertices[prev], vertices[cur]);
        const w = sub(vertices[next], vertices[cur]);
        sums[cur] += Math.atan2(norm(cross(u, w)), dot(u, w));
      }
    }
    return [2 * Math.PI - sums[3], 2 * Math.PI - sums[6]];
  }

  const bandCache = new Map();
  function solveAppendixABand(d, preferredH = 0.45) {
    const key = d.toFixed(12) + ":" + preferredH.toFixed(4);
    if (bandCache.has(key)) return bandCache.get(key);
    const candidates = [preferredH, 0.35, 0.25, 0.15, 0.08, 0.04].filter((v, i, a) => v > 0 && a.indexOf(v) === i);
    for (const h of candidates) {
      const theta = Math.PI / 6 - d / 2;
      const tau = S3 * Math.tan(theta);
      let p = 0.5 * (11 + 5 * tau), q = 0.5 * (1 + 3 * tau);
      const steps = Math.max(1, Math.ceil(h / 0.05));
      const eps = 1e-7;
      let err = 1;
      for (let s = 1; s <= steps; s++) {
        const hs = (h * s) / steps;
        for (let iter = 0; iter < 18; iter++) {
          const [f0, g0] = bandDefectPair(p, q, hs);
          const r0 = f0 - d, r1 = g0 - d;
          err = Math.max(Math.abs(r0), Math.abs(r1));
          if (err < 1e-13) break;
          const [fp, gp] = bandDefectPair(p + eps, q, hs);
          const [fq, gq] = bandDefectPair(p, q + eps, hs);
          const a11 = (fp - f0) / eps, a12 = (fq - f0) / eps;
          const a21 = (gp - g0) / eps, a22 = (gq - g0) / eps;
          const det = a11 * a22 - a12 * a21;
          p -= (a22 * r0 - a12 * r1) / det;
          q -= (-a21 * r0 + a11 * r1) / det;
        }
      }
      if (err < 1e-9 && Math.abs(q) < Math.min(p, 4.98)) {
        const mesh = mobiusPQH(p, q, h);
        const res = {...mesh, p, q, h, d};
        bandCache.set(key, res);
        return res;
      }
    }
    throw new Error("Could not certify M(p, q, h) inside |q| < min(p, 5) for d = " + d);
  }

  // --- Previous Möbius band parameterisation M_alt(b, z, eps) ---
  function mobiusLegacy(b, z, eps) {
    const h = Math.sqrt(z);
    const k = 1 / (b + 1);
    const bases = [
      [1, 0, 0],
      [b, -b / S3, h],
      [b / 3, -(b + eps) / S3, (1 + k * eps) * h]
    ];
    const vertices = [];
    for (const base of bases) {
      let cur = base;
      for (let i = 0; i < 3; i++) {
        vertices.push(cur);
        cur = rot120(cur);
      }
    }
    const faces = [];
    for (let i = 0; i < 3; i++) {
      const a = j => ((j % 3) + 3) % 3;
      const bi = j => 3 + (((j % 3) + 3) % 3);
      const c = 6 + i;
      faces.push(
        [bi(i), a(i + 1), bi(i + 1)],
        [bi(i), bi(i + 1), c],
        [bi(i), c, a(i)],
        [a(i - 1), bi(i + 1), c],
        [c, a(i), a(i - 1)]
      );
    }
    return {vertices, faces};
  }

  function legacyDefectPair(b, z, eps) {
    const {vertices, faces} = mobiusLegacy(b, z, eps);
    const sums = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const f of faces) {
      for (let j = 0; j < 3; j++) {
        const cur = f[j], prev = f[(j + 2) % 3], next = f[(j + 1) % 3];
        const u = sub(vertices[prev], vertices[cur]);
        const w = sub(vertices[next], vertices[cur]);
        sums[cur] += Math.atan2(norm(cross(u, w)), dot(u, w));
      }
    }
    return [2 * Math.PI - sums[3], 2 * Math.PI - sums[6]];
  }

  const legacyBandCache = new Map();
  function solveLegacyBand(d, eps = 0.01) {
    const key = d.toFixed(12) + ":" + eps.toFixed(6);
    if (legacyBandCache.has(key)) return legacyBandCache.get(key);
    const guesses = [
      [0.65, 0.35], [0.95, 0.9], [0.58, 0.03], [0.55, 0.015], [1.3, 1.8]
    ];
    const stepEps = 1e-7;
    let best = null;
    for (const [b0, z0] of guesses) {
      let b = b0, z = z0;
      for (let iter = 0; iter < 40; iter++) {
        const [f0, g0] = legacyDefectPair(b, z, eps);
        const r0 = f0 - d, r1 = g0 - d;
        const err = Math.max(Math.abs(r0), Math.abs(r1));
        if (err < 1e-13) { best = {b, z, err}; break; }
        const [fb, gb] = legacyDefectPair(b + stepEps, z, eps);
        const [fz, gz] = legacyDefectPair(b, z + stepEps, eps);
        const a11 = (fb - f0) / stepEps, a12 = (fz - f0) / stepEps;
        const a21 = (gb - g0) / stepEps, a22 = (gz - g0) / stepEps;
        const det = a11 * a22 - a12 * a21;
        if (Math.abs(det) < 1e-18) break;
        const db = (a22 * r0 - a12 * r1) / det;
        const dz = (-a21 * r0 + a11 * r1) / det;
        let alpha = 1.0;
        while (alpha > 1e-4) {
          const nb = b - alpha * db, nz = z - alpha * dz;
          if (nb > 1e-4 && nb < 1.999 && nz > 1e-7 && nz < 10) {
            const [fn, gn] = legacyDefectPair(nb, nz, eps);
            if (Math.max(Math.abs(fn - d), Math.abs(gn - d)) < err || alpha < 0.05) {
              b = nb; z = nz; break;
            }
          }
          alpha *= 0.5;
        }
      }
      if (best && best.err < 1e-11) break;
    }
    if (!best || best.err > 1e-9) {
      throw new Error("Could not solve legacy band M_alt for d = " + d);
    }
    const mesh = mobiusLegacy(best.b, best.z, eps);
    const res = {...mesh, b: best.b, z: best.z, eps, d, legacy: true};
    legacyBandCache.set(key, res);
    return res;
  }

  function getBand(d, bandModel = "current", preferredH = 0.45) {
    if (bandModel === "legacy") return solveLegacyBand(d, 0.01);
    return solveAppendixABand(d, preferredH);
  }

  function attachBandToRim(vertices, faces, rimIds, outwardNormal, band) {
    const tri = rimIds.map(i => vertices[i]);
    const mid = scale(add(add(tri[0], tri[1]), tri[2]), 1 / 3);
    const u = sub(tri[0], mid);
    const rRim = norm(u);
    const uHat = scale(u, 1 / rRim);
    const nHat = unit(outwardNormal);
    let vHat = cross(nHat, uHat);
    if (dot(sub(tri[1], mid), vHat) < 0) vHat = scale(vHat, -1);

    const b0 = band.vertices[0];
    const rBand = Math.hypot(b0[0], b0[1]);
    const eb1 = [b0[0] / rBand, b0[1] / rBand, 0];
    const eb2 = [-eb1[1], eb1[0], 0];
    const factor = rRim / rBand;

    const addedVerts = [];
    const ids = [...rimIds];
    for (let k = 3; k < 9; k++) {
      const pt = band.vertices[k];
      const cx = pt[0] * eb1[0] + pt[1] * eb1[1];
      const cy = pt[0] * eb2[0] + pt[1] * eb2[1];
      const cz = pt[2];
      const mapped = add(
        mid,
        add(
          add(scale(uHat, factor * cx), scale(vHat, factor * cy)),
          scale(nHat, factor * cz)
        )
      );
      ids.push(vertices.length);
      addedVerts.push(vertices.length);
      vertices.push(mapped);
    }
    const addedFaces = [];
    for (const f of band.faces) {
      addedFaces.push(faces.length);
      faces.push(f.map(i => ids[i]));
    }
    return {addedVerts, addedFaces};
  }

  function frustumHeight(rWide, rNarrow, kWide) {
    return (rWide - rNarrow) * Math.sqrt(3 / (4 * Math.sin(kWide / 2) ** 2) - 1);
  }

  function solveOddWindow(a) {
    const t = Math.tan(2 * a);
    const kappa = a / 2;
    const ov2 = Math.hypot(t, 1);
    function residual(q) {
      const u = t - Math.tan(2 * a - q);
      const tanAlpha = (Math.cos(kappa) - Math.cos(q)) / Math.sin(kappa);
      const H = ov2 * tanAlpha;
      const wc = [-u, 0, H], wv2 = [t - u, 1, 0];
      const omega = Math.acos(dot(wc, wv2) / (norm(wc) * norm(wv2)));
      return omega - (Math.PI / 2 + kappa);
    }
    let lo = kappa + 1e-9, hi = 4 * kappa - 1e-9;
    for (let it = 0; it < 60; it++) {
      const mid = (lo + hi) / 2;
      if (residual(mid) > 0) lo = mid; else hi = mid;
    }
    const q = (lo + hi) / 2;
    const u = t - Math.tan(2 * a - q);
    const H = ov2 * (Math.cos(kappa) - Math.cos(q)) / Math.sin(kappa);
    const b = 1 + H * Math.cos(2 * a) * Math.sin(kappa) / (Math.cos(2 * a) + Math.cos(kappa));
    return {u, H, b, t, h: H / b};
  }

  // Shared 3D prism extruder supporting ordinary windows, odd windows, and lateral pyramids (+ optional frustum)
  function extrudePrism(poly, halfHeight, aWin, dBand, winMap, pyrMap = {}, oddPars = null) {
    const n = poly.length;
    const h = halfHeight;
    const V = [];
    for (const z of [h, -h]) for (const p of poly) V.push([p[0], p[1], z]);
    const topCap = [], botCap = [], sideFaces = [];
    const attachList = [], windowMeta = [], pyramidMeta = [];

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      topCap.push(i);
      botCap.push(n + i);
      if (winMap[i]) {
        const kind = winMap[i];
        const PA = poly[i], PB = poly[j];
        const L = Math.hypot(PB[0] - PA[0], PB[1] - PA[1]);
        const ux = (PB[0] - PA[0]) / L, uy = (PB[1] - PA[1]) / L;
        const nx = -uy, ny = ux;
        if (kind === "ordinary") {
          const s = (h * Math.sin(aWin)) / L;
          const C = [0.5 * (PA[0] + PB[0]) + 0.5 * L * Math.tan(aWin) * nx, 0.5 * (PA[1] + PB[1]) + 0.5 * L * Math.tan(aWin) * ny];
          const WA = [PA[0] + s * (C[0] - PA[0]), PA[1] + s * (C[1] - PA[1])];
          const WB = [PB[0] + s * (C[0] - PB[0]), PB[1] + s * (C[1] - PB[1])];
          const ct = V.length; V.push([C[0], C[1], h]);
          const cb = V.length; V.push([C[0], C[1], -h]);
          const wa = V.length; V.push([WA[0], WA[1], 0]);
          const wb = V.length; V.push([WB[0], WB[1], 0]);
          topCap.push(ct); botCap.push(cb);
          const fStart = sideFaces.length + 2;
          sideFaces.push(
            [i, ct, cb, n + i, wa], [j, ct, cb, n + j, wb],
            [i, j, wb, wa], [n + i, n + j, wb, wa], [i, n + i, n + j, j]
          );
          windowMeta.push({edge: i, kind, apex2d: C, verts: [ct, cb, wa, wb], faces: [fStart, fStart + 1, fStart + 2, fStart + 3]});
        } else {
          const pars = oddPars || solveOddWindow(aWin);
          const mid = [0.5 * (PA[0] + PB[0]), 0.5 * (PA[1] + PB[1])];
          const uHalf = [0.5 * (PB[0] - PA[0]), 0.5 * (PB[1] - PA[1])];
          const nHalf = [-uHalf[1], uHalf[0]];
          const {t, b, u} = pars;
          const C = [mid[0] + t * nHalf[0], mid[1] + t * nHalf[1]];
          const V1 = [C[0] - (t / b) * nHalf[0] - (1 / b) * uHalf[0], C[1] - (t / b) * nHalf[1] - (1 / b) * uHalf[1]];
          const V2 = [C[0] - (t / b) * nHalf[0] + (1 / b) * uHalf[0], C[1] - (t / b) * nHalf[1] + (1 / b) * uHalf[1]];
          const W = [C[0] - (u / b) * nHalf[0], C[1] - (u / b) * nHalf[1]];
          const ct = V.length; V.push([C[0], C[1], h]);
          const cb = V.length; V.push([C[0], C[1], -h]);
          const v1 = V.length; V.push([V1[0], V1[1], 0]);
          const v2 = V.length; V.push([V2[0], V2[1], 0]);
          const wId = V.length; V.push([W[0], W[1], 0]);
          topCap.push(ct); botCap.push(cb);
          const fStart = sideFaces.length + 2;
          sideFaces.push(
            [i, n + i, n + j, j],
            [i, j, v2, v1], [n + i, n + j, v2, v1],
            [ct, i, v1], [ct, v1, wId], [ct, wId, v2], [ct, v2, j],
            [cb, v1, n + i], [cb, wId, v1], [cb, v2, wId], [cb, n + j, v2]
          );
          const fList = [];
          for (let k = 1; k < 11; k++) fList.push(fStart + k);
          windowMeta.push({edge: i, kind, apex2d: C, verts: [ct, cb, v1, v2, wId], faces: fList});
        }
      } else if (pyrMap[i] !== undefined) {
        const rFlag = pyrMap[i];
        const PA = poly[i], PB = poly[j];
        const w = Math.hypot(PB[0] - PA[0], PB[1] - PA[1]);
        const ux = (PB[0] - PA[0]) / w, uy = (PB[1] - PA[1]) / w;
        const outX = uy, outY = -ux;
        const pPyr = Math.sqrt(3 - 0.25 * w * w);
        const Q2d = [0.5 * (PA[0] + PB[0]) + pPyr * outX, 0.5 * (PA[1] + PB[1]) + pPyr * outY];
        const qId = V.length;
        V.push([Q2d[0], Q2d[1], 0]);
        const fStart = sideFaces.length + 2;
        sideFaces.push([i, j, qId], [n + j, n + i, qId], [j, n + j, qId]);
        const triIds = [i, n + i, qId];
        const triPts = triIds.map(id => V[id]);
        const midT = scale(add(add(triPts[0], triPts[1]), triPts[2]), 1 / 3);
        let nTri = unit(cross(sub(triPts[1], triPts[0]), sub(triPts[2], triPts[0])));
        if (dot(nTri, sub([PB[0], PB[1], 0], midT)) > 0) nTri = scale(nTri, -1);

        if (rFlag === 1) {
          const uT = sub(triPts[0], midT);
          const rTri = norm(uT);
          const uHat = scale(uT, 1 / rTri);
          let vHat = cross(nTri, uHat);
          if (dot(sub(triPts[1], midT), vHat) < 0) vHat = scale(vHat, -1);
          const rNarrow = 0.65 * rTri;
          const hf = frustumHeight(rTri, rNarrow, -3 * dBand);
          const nIds = [];
          for (let k = 0; k < 3; k++) {
            const ang = (2 * Math.PI * k) / 3;
            const pt = add(add(midT, scale(nTri, hf)), add(scale(uHat, rNarrow * Math.cos(ang)), scale(vHat, rNarrow * Math.sin(ang))));
            nIds.push(V.length); V.push(pt);
          }
          for (let k = 0; k < 3; k++) {
            const kn = (k + 1) % 3;
            sideFaces.push([triIds[k], triIds[kn], nIds[kn], nIds[k]]);
          }
          attachList.push({rimIds: nIds, normal: nTri, eqTri: triIds, qId, rFlag});
          pyramidMeta.push({edge: i, A: PA, B: PB, Q: Q2d, rFlag, qId, faces: [fStart, fStart + 1, fStart + 2, fStart + 3, fStart + 4, fStart + 5]});
        } else {
          attachList.push({rimIds: triIds, normal: nTri, eqTri: triIds, qId, rFlag});
          pyramidMeta.push({edge: i, A: PA, B: PB, Q: Q2d, rFlag, qId, faces: [fStart, fStart + 1, fStart + 2]});
        }
      } else {
        sideFaces.push([i, n + i, n + j, j]);
      }
    }
    return {
      vertices: V,
      faces: [topCap, [...botCap].reverse(), ...sideFaces],
      attachList, windowMeta, pyramidMeta
    };
  }

  // --- §3.1: Leopold's 12-vertex genus-3 polyhedron + parallel triangular drilling (Theorem 3.2) ---
  function buildLeopoldDrilled(g) {
    const baseVerts = LEOPOLD_VERTICES.map(v => [...v]);
    if (g === 3) {
      return intermediate(
        "embedded_orientable_g3_v12_leopold",
        "Leopold’s genus-three polyhedron",
        baseVerts, LEOPOLD_FACES.map(f => [...f]), 3, -2 * Math.PI / 3,
        {source: "§3.1 · Figure 1, Theorem 3.2"}
      );
    }
    const k = g - 3;
    const fA = LEOPOLD_FACES[0], fB = LEOPOLD_FACES[26];
    const cA = scale(add(add(baseVerts[fA[0]], baseVerts[fA[1]]), baseVerts[fA[2]]), 1 / 3);
    const cB = scale(add(add(baseVerts[fB[0]], baseVerts[fB[1]]), baseVerts[fB[2]]), 1 / 3);
    const axis = unit(sub(cB, cA));
    const uDir = unit(sub(baseVerts[fA[0]], cA));
    const wDir = cross(axis, uDir);
    const centres = k === 1
      ? [[0, 0]]
      : Array.from({length: k}, (_, m) => [0.85 * Math.cos((2 * Math.PI * m) / k), 0.85 * Math.sin((2 * Math.PI * m) / k)]);
    const holeR = k === 1 ? 1.05 : Math.min(0.42, 0.58 * 0.85 * Math.sin(Math.PI / k));
    const V = [...baseVerts];
    const holesA = [], holesB = [], walls = [], addedVerts = [];
    for (const [cx, cy] of centres) {
      const off = add(scale(uDir, cx), scale(wDir, cy));
      const idsA = [], idsB = [];
      for (let j = 0; j < 3; j++) {
        const ang = (2 * Math.PI * j) / 3;
        const rim = add(scale(uDir, holeR * Math.cos(ang)), scale(wDir, holeR * Math.sin(ang)));
        idsA.push(V.length); addedVerts.push(V.length); V.push(add(add(cA, off), rim));
      }
      for (let j = 0; j < 3; j++) {
        const ang = (2 * Math.PI * j) / 3;
        const rim = add(scale(uDir, holeR * Math.cos(ang)), scale(wDir, holeR * Math.sin(ang)));
        idsB.push(V.length); addedVerts.push(V.length); V.push(add(add(cB, off), rim));
      }
      holesA.push(idsA); holesB.push(idsB);
      for (let j = 0; j < 3; j++) {
        const jn = (j + 1) % 3;
        walls.push([idsA[j], idsA[jn], idsB[jn], idsB[j]]);
      }
    }
    const trisA = triangulateFaceWithHoles(V, fA, holesA);
    const trisB = triangulateFaceWithHoles(V, fB, holesB);
    const retained = LEOPOLD_FACES.filter((_, i) => i !== 0 && i !== 26).map(f => [...f]);
    const allFaces = [...retained, ...trisA, ...trisB, ...walls];
    const wallStart = retained.length + trisA.length + trisB.length;
    const model = intermediate(
      `embedded_orientable_g${g}_v${6 * (g - 1)}_leopold_drilling`,
      `Triangularly drilled Leopold polyhedron (g = ${g}, ${6 * (g - 1)} vertices)`,
      V, allFaces, g, -2 * Math.PI / 3,
      {
        source: "§3.1 · Lemma 3.1, Theorem 3.2 (Theorem 1.3)",
        _wallFaces: walls.map((_, i) => wallStart + i),
        _addedVerts: addedVerts,
        _holesA: holesA, _holesB: holesB,
        _baseWithoutWalls: [...retained, ...trisA, ...trisB]
      }
    );
    return model;
  }

  function leopoldDrillingPath() {
    const base = buildLeopoldDrilled(3);
    const g4 = buildLeopoldDrilled(4);
    const g5 = buildLeopoldDrilled(5);
    const markedFaces = [...g4._baseWithoutWalls, g4._holesA[0], [...g4._holesB[0]].reverse()];
    const marked = intermediate(
      "leopold_marked_triangles", "Marked parallel triangles on Leopold’s polyhedron",
      g4.vertices, markedFaces, 3, undefined, {targetDefect: -2 * Math.PI / 3}
    );
    const capIdxStart = g4._baseWithoutWalls.length;
    return {
      id: "leopold-drilling",
      group: "orientable",
      title: "§3.1 · Triangular drilling on Leopold’s polyhedron",
      reference: "§3.1 · Lemma 3.1, Theorem 3.2, Figure 1",
      summary: "Drill g − 3 parallel triangular tunnels along a threefold axis to obtain 6(g − 1) vertices for all g ≥ 3.",
      steps: [
        step(
          "Identify two invariant parallel faces",
          "Start with Leopold’s twelve-vertex embedded genus-three polyhedron. The tetrahedral rotation group T acts transitively on its vertices, giving common defect 2π(−4)/12 = −2π/3. An order-three rotation fixes no vertex or edge, so its axis pierces two parallel invariant triangles (highlighted) perpendicularly at their centroids.",
          base, [0, 26], [],
          {formula: "δ = 2πχ / |V| = 2π(−4) / 12 = −2π/3", focusVertex: 0}
        ),
        step(
          "Mark two narrow equilateral discs",
          "Triangulate each invariant face around a concentric equilateral triangle of circumradius 1.05 perpendicular to the drilling segment (inside the clear cylinder of radius > 2.06). Because the discs stay in the face planes, all six new rim vertices currently have defect 0 and the genus remains 3.",
          marked, [capIdxStart, capIdxStart + 1], g4._addedVerts,
          {formula: "k_disc = 2π/3 at each of the 6 rim vertices; δ_old = 0", focusVertex: 12, targetDefect: -2 * Math.PI / 3}
        ),
        step(
          "Insert the triangular tunnel wall (g = 4, v = 18)",
          "Remove both triangular interiors and insert the three rectangular walls of the triangular prism. Each rim vertex loses turning 2π/3 and gains 0 from the wall, so by equation (3) all 18 vertices share defect −2π/3.",
          g4, g4._wallFaces, g4._addedVerts,
          {formula: "δ_new = 0 + (0 − 2π/3) = −2π/3 · ΔV = +6, Δχ = −2", focusVertex: 12}
        ),
        step(
          "Drill multiple parallel tunnels (g = 5, v = 24)",
          "Any finite number g − 3 of disjoint parallel triangular tunnels fit inside the clear neighbourhood of the axis. Drilling two parallel tunnels yields an embedded genus-5 CCP with 24 vertices, establishing e_g ≤ 6(g − 1) for all g ≥ 3.",
          g5, g5._wallFaces, g5._addedVerts,
          {formula: "g − 3 tunnels ⇒ 12 + 6(g − 3) = 6(g − 1) vertices of defect −2π/3", focusVertex: 12}
        )
      ]
    };
  }

  // --- §3.2: Prism with windows W(a) (Lemma 3.3, Theorem 3.4, Figure 2) ---
  function standaloneWindowPiece(a) {
    const s = Math.sin(a) / 2, t = Math.tan(a), R = 1;
    const vertices = [
      [R, -1, 1], [R, -1, -1], [R - t, 0, 1], [R - t, 0, -1],
      [R - s * t, -1 + s, 0], [R - s * t, 1 - s, 0], [R, 1, 1], [R, 1, -1]
    ];
    const faces = [
      [0, 2, 3, 1, 4], [6, 2, 3, 7, 5],
      [0, 6, 5, 4], [1, 7, 5, 4]
    ];
    return intermediate("piece_window_W", "Open window annulus W(π/8)", vertices, faces, 0, undefined, {
      isPiece: true, targetDefect: -2 * a,
      pieceSummary: "2 interior waist vertices (δ = −2a), 4 base corners (k = a), 2 apices (k = 0)"
    });
  }

  function squarePrismStage(completed, windowModel) {
    const interiors = [[2, 3, 4, 5], [10, 11, 12, 13]];
    const omitted = new Set(interiors.slice(completed).flat());
    const vertices = [];
    const index = new Map();
    windowModel.vertices.forEach((point, id) => {
      if (omitted.has(id)) return;
      index.set(id, vertices.length);
      vertices.push(point);
    });
    const faces = [];
    const changedFaces = [];
    const added = new Set(completed ? interiors[completed - 1] : []);
    windowModel.faces.forEach((original, id) => {
      const face = id < 2 ? original.filter(v => !omitted.has(v)) : original;
      if (face.some(v => omitted.has(v))) return;
      if (id >= 2 && face.some(v => added.has(v))) changedFaces.push(faces.length);
      faces.push(face.map(v => index.get(v)));
    });
    const title = ["Square prism", "Single window inserted", "Two-window genus-two surface"][completed];
    const defect = [Math.PI / 2, undefined, -Math.PI / 4][completed];
    const model = completed === 2 ? windowModel : intermediate(
      "square_prism_" + completed, title, vertices, faces, completed, defect,
      {targetDefect: -Math.PI / 4}
    );
    return {model, changedFaces, changedVertices: [...added].map(v => index.get(v))};
  }

  function windowPath(windowModel) {
    const s0 = squarePrismStage(0, windowModel);
    const piece = standaloneWindowPiece(Math.PI / 8);
    const s1 = squarePrismStage(1, windowModel);
    const s2 = squarePrismStage(2, windowModel);
    return {
      id: "windows",
      group: "orientable",
      title: "§3.2 · Prism with windows W(a)",
      reference: "§3.2 · Lemma 3.3, Theorem 3.4, Figure 2",
      summary: "Insert g pinched triangular windows W(a) on alternate sides of a 2g-gonal prism (8g vertices).",
      steps: [
        step(
          "Start with a right square prism",
          "Take a right prism of half-height 1 over a square of side 2. In any right prism, the two lateral rectangles at a vertical edge contribute angle π, so every prism vertex has defect equal to the base exterior turn ε = π/2.",
          s0.model, [], [],
          {formula: "δ_prism = ε = π/2 at all 8 vertices", focusVertex: 0}
        ),
        step(
          "Inspect the open window annulus W(π/8)",
          "Shrink an isosceles opening triangle Δ (base 2, base angles a = π/8) at mid-height by s = ½ sin a. Click the blue rim vertices and interior waist vertices (v5, v6): by Lemma 3.3, the apices have turning 0, the four base corners have turning a = π/8, and the two waist vertices have defect −2a = −π/4.",
          piece, [0, 1, 2, 3], [4, 5],
          {formula: "χ = 0 · Σ k = 2(0) + 4(a) + 2(−2a) = 0", focusVertex: 4, targetDefect: -Math.PI / 4}
        ),
        step(
          "Insert the first window W(π/8)",
          "Cut matching triangular openings along one side of the prism and glue W(π/8) along the blue rims. By equation (4), each prism corner at the window side drops from ε = π/2 to ε − (π − 2a) = −π/4, matching the two apices and two waist vertices.",
          s1.model, s1.changedFaces, s1.changedVertices,
          {formula: "δ_new = ε − (π − 2a) = π/2 − 3π/4 = −π/4", focusVertex: 0, targetDefect: -Math.PI / 4}
        ),
        step(
          "Insert the opposite window",
          "Repeat on the opposite side. Every prism corner now meets one window, so all 16 vertices share defect −π/4. On a regular 2g-gon with g alternate windows, the same formula gives 8g vertices of defect −π(g − 1)/(2g) for every g ≥ 2.",
          s2.model, s2.changedFaces, s2.changedVertices,
          {formula: "All 16 vertices: δ = −π/4 · General: 8g vertices, a = π(g−1)/(4g)", focusVertex: 4}
        )
      ]
    };
  }

  // --- §3.3: Odd window W*(a) (Lemma 3.5, Figure 3) ---
  function standaloneOddWindowPiece(a) {
    const {u, b, t, h} = solveOddWindow(a);
    const vertices = [
      [0, -1, h], [0, -1, -h], [-t, 0, h], [-t, 0, -h],
      [-t + t / b, -1 / b, 0], [-t + t / b, 1 / b, 0], [0, 1, h], [0, 1, -h],
      [-t + u / b, 0, 0]
    ];
    const faces = [
      [0, 6, 5, 4], [1, 7, 5, 4],
      [2, 0, 4], [2, 4, 8], [2, 8, 5], [2, 5, 6],
      [3, 4, 1], [3, 8, 4], [3, 5, 8], [3, 7, 5]
    ];
    return intermediate("piece_odd_window_Wstar", "Open modified window W*(2π/17)", vertices, faces, 0, undefined, {
      isPiece: true, targetDefect: -2 * a,
      pieceSummary: "3 interior waist vertices (δ = −2a), 4 base corners (k = a/2), 2 apices (k = 2a)"
    });
  }

  function oddWindowPath(windowModel) {
    const a = 2 * Math.PI / 17;
    const {u, b, t, h} = solveOddWindow(a);
    const piece = standaloneOddWindowPiece(a);
    const leftHalf = 1 + 2 * Math.tan(a / 4);
    const leftPinch = h * Math.sin(a) / 2;
    const leftApex = -1 + leftHalf * Math.tan(a);
    const leftWaist = -1 + leftPinch * Math.tan(a);
    const rightApex = 1 - t;
    const rightWaist = rightApex + t / b;
    const vertices = [
      [1, -1, h], [1, -1, -h], [rightApex, 0, h], [rightApex, 0, -h],
      [rightWaist, -1 / b, 0], [rightWaist, 1 / b, 0], [1, 1, h], [1, 1, -h],
      [-1, leftHalf, h], [-1, leftHalf, -h], [leftApex, 0, h], [leftApex, 0, -h],
      [leftWaist, leftHalf - leftPinch, 0], [leftWaist, -leftHalf + leftPinch, 0],
      [-1, -leftHalf, h], [-1, -leftHalf, -h]
    ];
    const retuned = intermediate("retuned_even_window", "Retuned genus-two prism (a = 2π/17)",
      vertices, windowModel.faces, 2, undefined, {targetDefect: -2 * a});
    const waist = vertices.length;
    const sides = [
      [2, 0, 4], [2, 4, waist], [2, waist, 5], [2, 5, 6],
      [3, 4, 1], [3, waist, 4], [3, 5, waist], [3, 7, 5]
    ];
    const retained = windowModel.faces.filter((_, i) => i !== 2 && i !== 3);
    const modified = intermediate(
      "embedded_orientable_g2_v17_odd_window",
      "Genus-two surface with odd window W*",
      [...vertices, [rightApex + u / b, 0, 0]], [...retained, ...sides], 2, -2 * a,
      {source: "§3.3 · Lemma 3.5, Figure 3, Theorem 1.2(i)"}
    );
    return {
      id: "odd-window",
      group: "orientable",
      title: "§3.3 · Odd window W*(a): adding a waist vertex",
      reference: "§3.3 · Lemma 3.5, Figure 3, Theorem 1.2(i)",
      summary: "Pinch the inner vertical edge of one window into a third waist vertex to realise odd counts.",
      steps: [
        step(
          "Inspect the open odd window W*(2π/17)",
          "By Lemma 3.5, taking base angle 2a and pulling the inner vertical edge inward creates three waist vertices (v5, v6, v9), each of defect −2a. The four base corners have turning a/2 and the two apices have turning 2a. Use the Slice tool above to view the horizontal cross-sections of Figure 3(b).",
          piece, [2, 3, 4, 5, 6, 7, 8, 9], [4, 5, 8],
          {formula: "χ = 0 · Σ k = 2(2a) + 4(a/2) + 3(−2a) = 0", focusVertex: 8, targetDefect: -2 * a}
        ),
        step(
          "Begin with two ordinary windows (16 vertices)",
          "Every vertex of a right prism comes in top–bottom pairs and each ordinary window adds 4 vertices, so prisms with ordinary windows always have an even vertex count. To reach v = 17 in genus 2 we need one odd window W*(2π/17).",
          windowModel, [2, 3, 4, 5], [],
          {formula: "Target for g = 2, v = 17: δ = −2a = −4π/17", focusVertex: 4}
        ),
        step(
          "Retune the base trapezoid and height",
          "Set a = 2π/17. The left opening keeps base angle a while the right opening widens to 2a, requiring base turns π − 4a on the left and π − 9a/2 on the right (an isosceles trapezoid). At this intermediate stage the right inner edge is not yet pinched.",
          retuned, [2, 3, 4, 5], [],
          {formula: "Base turns: 2(π − 4a) + 2(π − 9a/2) = 4π − 17a = 2π", focusVertex: 2, targetDefect: -2 * a}
        ),
        step(
          "Pinch the inner edge into three waist vertices",
          "Replace the two pentagons on the right window by eight triangles through the third waist vertex v17. The right opening apex now has defect 2a − 4a = −2a, and all 17 vertices have defect −4π/17.",
          modified, sides.map((_, i) => retained.length + i), [waist],
          {formula: "All 17 vertices: δ = −4π/17 · ΔV = +5 on the odd window", focusVertex: waist}
        )
      ]
    };
  }

  // --- General §3.3 Orientable Spectrum Synthesiser (returns both 3D model & exact 2D plan!) ---
  function synthesizeOrientableSpectrum(g, v) {
    const eta = v % 2;
    const K = (v - 8 * g - eta) / 2;
    const a = (2 * Math.PI * (g - 1)) / v;
    const tau = 2 * a;
    const oddPars = eta ? solveOddWindow(a) : null;
    const h = eta ? oddPars.h : 0.75;

    if (v === 8 * g) {
      // Regular 2g-gon with alternate windows
      const nSides = 2 * g;
      const R = 1 / Math.tan(Math.PI / nSides);
      const poly = [];
      const winMap = {};
      for (let i = 0; i < nSides; i++) {
        const ang1 = -Math.PI / nSides + (2 * Math.PI * i) / nSides;
        poly.push([R * Math.cos(ang1) / Math.cos(Math.PI / nSides), R * Math.sin(ang1) / Math.cos(Math.PI / nSides)]);
        if (i % 2 === 0) winMap[i] = "ordinary";
      }
      const ex = extrudePrism(poly, 1.0, a, -2 * a, winMap, {}, null);
      const model = intermediate(
        `embedded_orientable_g${g}_v${v}_windows`,
        `Prism with ${g} windows (${v} vertices)`,
        ex.vertices, ex.faces, g, -2 * a,
        {source: "§3.2 · Lemma 3.3, Theorem 3.4, Figure 2"}
      );
      return {
        model,
        plan2d: {
          kind: "prism-plan", orientable: true, g, v, poly,
          dashedCorners: [],
          windows: ex.windowMeta.map(w => ({A: poly[w.edge], B: poly[(w.edge + 1) % poly.length], C: w.apex2d, odd: false})),
          pyramids: [],
          caption: `Regular ${2 * g}-gon prism base (Theorem 3.4): ${g} alternate windows W(${(a * 180 / Math.PI).toFixed(1)}°) shaded in blue.`
        }
      };
    }

    if (g === 2) {
      const p = Math.floor(K / 2), q = K - p;
      const phiTop = eta ? 4.5 * a : 4 * a;
      const chainLen = K <= 4 ? 0.56 : Math.min(0.56, 1.8 / Math.max(1, q));
      const topWidth = 2.0;
      let dir = Math.PI - 4 * a;
      const chainPts = [[0, 0]];
      for (let k = 0; k < q; k++) {
        dir -= tau;
        const prev = chainPts[chainPts.length - 1];
        chainPts.push([prev[0] + chainLen * Math.cos(dir), prev[1] + chainLen * Math.sin(dir)]);
      }
      dir += Math.PI - phiTop;
      const topStart = chainPts.length - 1;
      {
        const prev = chainPts[chainPts.length - 1];
        chainPts.push([prev[0] + topWidth * Math.cos(dir), prev[1] + topWidth * Math.sin(dir)]);
      }
      dir += Math.PI - phiTop;
      for (let k = 0; k < p; k++) {
        const prev = chainPts[chainPts.length - 1];
        chainPts.push([prev[0] + chainLen * Math.cos(dir), prev[1] + chainLen * Math.sin(dir)]);
        dir -= tau;
      }
      const delta = sub2(chainPts[chainPts.length - 1], chainPts[0]);
      const sin4a = Math.sin(4 * a), cos4a = Math.cos(4 * a);
      let sR = Math.max(0.8, -delta[1] / sin4a + 0.8);
      let sL = 0, baseLen = 0;
      for (let it = 0; it < 40; it++) {
        sL = sR + delta[1] / sin4a;
        baseLen = (sR + sL) * cos4a - delta[0];
        const minChainY = sR * sin4a + Math.min(...chainPts.map(pt => pt[1])) - topWidth * Math.tan(eta ? 2 * a : a);
        const botApexY = 0.5 * baseLen * Math.tan(a);
        if (baseLen >= Math.max(K >= 2 ? 4.6 : 2.6, 2.2 * h * Math.sin(a)) && minChainY > botApexY + 0.45) break;
        sR += 0.5;
      }
      const bLeft = [-0.5 * baseLen, 0], bRight = [0.5 * baseLen, 0];
      const off = [bRight[0] + sR * Math.cos(Math.PI - 4 * a), bRight[1] + sR * Math.sin(Math.PI - 4 * a)];
      const rawPoly = [bLeft, bRight, ...chainPts.map(pt => add2(off, pt))];
      const apexAux = [0, 0.5 * baseLen * Math.tan(4 * a)];
      const cx = rawPoly.reduce((s, pt) => s + pt[0], 0) / rawPoly.length;
      const cy = rawPoly.reduce((s, pt) => s + pt[1], 0) / rawPoly.length;
      const poly = rawPoly.map(pt => [pt[0] - cx, pt[1] - cy]);
      const dashed = [[poly[2], [apexAux[0] - cx, apexAux[1] - cy], poly[poly.length - 1]]];
      const winMap = {0: "ordinary", [2 + topStart]: eta ? "odd" : "ordinary"};
      const ex = extrudePrism(poly, h, a, -2 * a, winMap, {}, oddPars);
      const model = intermediate(
        `embedded_orientable_g2_v${v}_synthesized`,
        `Two-window prism over a ${poly.length}-gon (g = 2, ${v} vertices)`,
        ex.vertices, ex.faces, 2, -2 * a,
        {source: "§3.3 · Lemmas 3.5–3.6, Figure 4(a), Theorem 1.2(i)"}
      );
      return {
        model,
        plan2d: {
          kind: "prism-plan", orientable: true, g, v, poly,
          dashedCorners: dashed,
          windows: ex.windowMeta.map(w => ({A: poly[w.edge], B: poly[(w.edge + 1) % poly.length], C: w.apex2d, odd: w.kind === "odd"})),
          pyramids: [],
          caption: `To-scale prism base (cf. Figure 4(a)): isosceles triangle of base angles 4a with W(a) on the base and ${eta ? "odd window W*(a)" : "W(a)"} + K = ${K} clockwise chain turns replacing the dashed apex.`
        }
      };
    }

    // Exact Figure 4(b) match for g = 3, v = 40
    if (g === 3 && v === 40) {
      const phi = 4 * a;
      const turns = [
        Math.PI - phi, -tau, -tau, -tau, Math.PI - phi,
        Math.PI - phi, -tau, -tau, -tau, Math.PI - phi,
        Math.PI - phi, -tau, -tau, Math.PI - phi
      ];
      const headings = [0];
      for (let i = 0; i < 13; i++) headings.push(headings[i] + turns[i]);
      const dirs = headings.map(th => [Math.cos(th), Math.sin(th)]);
      const lens = [2.0, 0.55, 0, 2.89242598, 0.55, 2.0, 0.55, 0, 1.86717843, 0.55, 2.0, 0.55, 5.78485196, 0.55];
      let rx = 0, ry = 0;
      for (let i = 0; i < 14; i++) if (i !== 2 && i !== 7) { rx -= lens[i] * dirs[i][0]; ry -= lens[i] * dirs[i][1]; }
      const det = dirs[2][0] * dirs[7][1] - dirs[2][1] * dirs[7][0];
      lens[2] = (rx * dirs[7][1] - ry * dirs[7][0]) / det;
      lens[7] = (dirs[2][0] * ry - dirs[2][1] * rx) / det;
      const raw = [[0, 0]];
      for (let i = 0; i < 13; i++) raw.push(add2(raw[i], scale2(dirs[i], lens[i])));
      const cx = raw.reduce((s, p) => s + p[0], 0) / 14;
      const cy = raw.reduce((s, p) => s + p[1], 0) / 14;
      const poly = raw.map(p => [p[0] - cx, p[1] - cy]);
      const lineInt = (p1, d1, p2, d2) => {
        const dt = d1[0] * d2[1] - d1[1] * d2[0];
        const t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / dt;
        return [p1[0] + t * d1[0], p1[1] + t * d1[1]];
      };
      const dashed = [
        [poly[13], lineInt(poly[12], dirs[12], poly[2], dirs[2]), poly[2]],
        [poly[4], lineInt(poly[3], dirs[3], poly[7], dirs[7]), poly[7]],
        [poly[9], lineInt(poly[8], dirs[8], poly[12], dirs[12]), poly[12]]
      ];
      const ex = extrudePrism(poly, 0.75, a, -2 * a, {0: "ordinary", 5: "ordinary", 10: "ordinary"}, {}, null);
      const model = intermediate(
        "embedded_orientable_g3_v40_window_arcs",
        "Three window arcs on an auxiliary pentagon (Figure 4b, 40 vertices)",
        ex.vertices, ex.faces, 3, -2 * a,
        {source: "§3.3 · Lemmas 2.5, 3.6, Figure 4(b), Theorem 1.2(i)"}
      );
      return {
        model,
        plan2d: {
          kind: "prism-plan", orientable: true, g, v, poly, dashedCorners: dashed,
          windows: ex.windowMeta.map(w => ({A: poly[w.edge], B: poly[(w.edge + 1) % poly.length], C: w.apex2d, odd: false})),
          pyramids: [],
          caption: "Figure 4(b) base polygon to scale: auxiliary pentagon (turns 4π/5, −π/5, 4π/5, −π/5, 4π/5) with three replaced window arcs (n = 2 clockwise turns each)."
        }
      };
    }

    // General g >= 3: Lemma 3.6 window arcs + Lemma 2.5 circumscribed auxiliary polygon
    const phis = Array.from({length: g}, (_, idx) => (eta && idx === 0) ? 4.5 * a : 4 * a);
    const nTurns = [], psis = [];
    for (const phi of phis) {
      let ni = 0;
      while (2 * (Math.PI - phi) - ni * tau >= Math.PI - 1e-12) ni++;
      nTurns.push(ni);
      psis.push(2 * (Math.PI - phi) - ni * tau);
    }
    const remK = K - nTurns.reduce((s, x) => s + x, 0);
    const baseQ = Math.floor(Math.max(0, remK) / g), extraR = Math.max(0, remK) % g;
    const specs = [];
    for (let idx = 0; idx < g; idx++) {
      specs.push({kind: "window", odd: Boolean(eta && idx === 0), phi: phis[idx], n: nTurns[idx], turn: psis[idx]});
      // Spread surplus turns evenly so nearby windows do not pile up on a single arc.
      const cNeg = baseQ + Math.round((idx + 1) * extraR / g) - Math.round(idx * extraR / g);
      for (let m = 0; m < cNeg; m++) specs.push({kind: "chain", turn: -tau});
    }

    const ordWinLen = Math.max(2.0, 1.6 * h * Math.sin(a));
    const localArcs = specs.map(sp => {
      if (sp.kind === "chain") return {pts: [[0, 0]], turn: -tau, windows: []};
      const wLen = sp.odd ? 2.0 : ordWinLen;
      const ni = sp.n, pi = Math.floor(ni / 2), qi = ni - pi;
      // Keep the two chains together shorter than the window side, even for large n.
      const shortLen = Math.min(0.55, 1.35 / Math.max(1, ni));
      const pts = [[0, 0]];
      let dAng = 0;
      for (let m = 0; m < qi; m++) {
        dAng -= tau;
        const prev = pts[pts.length - 1];
        pts.push([prev[0] + shortLen * Math.cos(dAng), prev[1] + shortLen * Math.sin(dAng)]);
      }
      dAng += Math.PI - sp.phi;
      const wIdx = pts.length - 1;
      {
        const prev = pts[pts.length - 1];
        pts.push([prev[0] + wLen * Math.cos(dAng), prev[1] + wLen * Math.sin(dAng)]);
      }
      dAng += Math.PI - sp.phi;
      for (let m = 0; m < pi; m++) {
        const prev = pts[pts.length - 1];
        pts.push([prev[0] + shortLen * Math.cos(dAng), prev[1] + shortLen * Math.sin(dAng)]);
        dAng -= tau;
      }
      return {pts, turn: sp.turn, windows: [[wIdx, sp.odd ? "odd" : "ordinary"]]};
    });

    function joinTwo(a1, a2, bridge = 1.8) {
      const th = a1.turn, c = Math.cos(th), s = Math.sin(th);
      const end1 = a1.pts[a1.pts.length - 1];
      const start2 = [end1[0] + bridge * c, end1[1] + bridge * s];
      const pts2 = a2.pts.map(pt => [start2[0] + c * pt[0] - s * pt[1], start2[1] + s * pt[0] + c * pt[1]]);
      const off = a1.pts.length;
      return {
        pts: [...a1.pts, ...pts2],
        turn: a1.turn + a2.turn,
        windows: [...a1.windows, ...a2.windows.map(([w, knd]) => [w + off, knd])]
      };
    }

    let merged = [...localArcs];
    while (merged.some(it => it.turn <= 1e-9)) {
      for (let i = 0; i < merged.length; i++) {
        const nxt = (i + 1) % merged.length;
        if ((merged[i].turn <= 1e-9 || merged[nxt].turn <= 1e-9) && Math.abs(merged[i].turn + merged[nxt].turn) < Math.PI - 1e-9) {
          const joined = joinTwo(merged[i], merged[nxt], 1.8);
          if (nxt > i) merged = [...merged.slice(0, i), joined, ...merged.slice(nxt + 1)];
          else merged = [joined, ...merged.slice(1, i)];
          break;
        }
      }
    }

    const headingsIn = [0];
    for (let i = 0; i < merged.length - 1; i++) headingsIn.push(headingsIn[i] + merged[i].turn);
    const arcTrim = merged.map(it => {
      const pEnd = it.pts[it.pts.length - 1];
      const tInt = -pEnd[1] / Math.sin(it.turn);
      return [pEnd[0] + tInt * Math.cos(it.turn), -tInt];
    });

    let rCirc = 1.6;
    for (let attempt = 0; attempt < 40; attempt++) {
      const M = merged.length;
      const corners = [];
      for (let j = 0; j < M; j++) {
        const hIn = headingsIn[j], hOut = hIn + merged[j].turn;
        const n1 = [Math.sin(hIn), -Math.cos(hIn)], n2 = [Math.sin(hOut), -Math.cos(hOut)];
        const det = n1[0] * n2[1] - n1[1] * n2[0];
        corners.push([(rCirc * n2[1] - rCirc * n1[1]) / det, (n1[0] * rCirc - n2[0] * rCirc) / det]);
      }
      let ok = true;
      const rawPoly = [];
      const winMap = {};
      const arcSpans = [];
      for (let j = 0; j < M; j++) {
        const prev = (j - 1 + M) % M;
        const avail = Math.hypot(corners[j][0] - corners[prev][0], corners[j][1] - corners[prev][1]);
        // Both trims are signed distances along this side of the auxiliary polygon.
        const need = arcTrim[prev][1] + arcTrim[j][0] + 0.65;
        if (avail < need) { ok = false; break; }
        const hIn = headingsIn[j];
        const uIn = [Math.cos(hIn), Math.sin(hIn)], nIn = [-uIn[1], uIn[0]];
        const origin = [corners[j][0] - arcTrim[j][0] * uIn[0], corners[j][1] - arcTrim[j][0] * uIn[1]];
        const baseIdx = rawPoly.length;
        for (const pt of merged[j].pts) {
          rawPoly.push([origin[0] + pt[0] * uIn[0] + pt[1] * nIn[0], origin[1] + pt[0] * uIn[1] + pt[1] * nIn[1]]);
        }
        arcSpans.push([baseIdx, rawPoly.length - 1, corners[j]]);
        for (const [wOff, knd] of merged[j].windows) winMap[baseIdx + wOff] = knd;
      }
      if (ok && isSimplePolygon2D(rawPoly)) {
        const cx = rawPoly.reduce((s, p) => s + p[0], 0) / rawPoly.length;
        const cy = rawPoly.reduce((s, p) => s + p[1], 0) / rawPoly.length;
        const poly = rawPoly.map(p => [p[0] - cx, p[1] - cy]);
        const ex = extrudePrism(poly, h, a, -2 * a, winMap, {}, oddPars);
        const topPoly2d = ex.faces[0].map(idx => [ex.vertices[idx][0], ex.vertices[idx][1]]);
        if (isSimplePolygon2D(topPoly2d)) {
          const dashed = arcSpans
            .filter(([sIdx, eIdx]) => eIdx > sIdx)
            .map(([sIdx, eIdx, cPt]) => [poly[sIdx], [cPt[0] - cx, cPt[1] - cy], poly[eIdx]]);
          const model = intermediate(
            `embedded_orientable_g${g}_v${v}_synthesized`,
            `Corner-replacement prism with ${g} windows (g = ${g}, ${v} vertices)`,
            ex.vertices, ex.faces, g, -2 * a,
            {source: "§3.3 · Lemmas 2.5, 3.5, 3.6, Theorem 1.2(i)"}
          );
          return {
            model,
            plan2d: {
              kind: "prism-plan", orientable: true, g, v, poly, dashedCorners: dashed,
              windows: ex.windowMeta.map(w => ({A: poly[w.edge], B: poly[(w.edge + 1) % poly.length], C: w.apex2d, odd: w.kind === "odd"})),
              pyramids: [],
              caption: `To-scale ${poly.length}-gon prism base (Lemmas 2.5 & 3.6): ${g} window openings (${eta ? `${g - 1} blue W(a) and 1 violet W*(a)` : `${g} blue W(a)`}) and K = ${K} clockwise chain vertices.`
            }
          };
        }
      }
      rCirc *= 1.35;
    }
    return null;
  }

  // --- §3.3: Corner replacement & window arcs in 3D (Figure 4(c) g=3,v=25 & Figure 4(b) g=3,v=40) ---
  function cornerReplacement25Path() {
    const a = 4 * Math.PI / 25;
    const oddPars = solveOddWindow(a);
    const {h} = oddPars;
    const angs = [0, 7, 16, 25, 34, 43].map(k => (k * Math.PI) / 25);
    const dirs = angs.map(th => [Math.cos(th), Math.sin(th)]);
    const S3len = 2 + 4 * Math.cos(7 * Math.PI / 25) + 4 * Math.cos(16 * Math.PI / 25);
    const lens = [2, 2, 2, S3len, 2, 2];
    const P = [[0, 0]];
    for (let i = 0; i < 5; i++) P.push([P[i][0] + lens[i] * dirs[i][0], P[i][1] + lens[i] * dirs[i][1]]);
    const cx = P.reduce((s, p) => s + p[0], 0) / 6;
    const cy = P.reduce((s, p) => s + p[1], 0) / 6;
    const poly = P.map(p => [p[0] - cx, p[1] - cy]);

    const ex0 = extrudePrism(poly, h, a, -2 * a, {}, {}, oddPars);
    const s0 = intermediate("hex_prism_25_stage_0", "Truncated hexagonal prism base", ex0.vertices, ex0.faces, 0, undefined, {targetDefect: -2 * a});

    const ex1 = extrudePrism(poly, h, a, -2 * a, {2: "ordinary", 4: "ordinary"}, {}, oddPars);
    const s1 = intermediate("hex_prism_25_stage_2", "Two ordinary windows inserted", ex1.vertices, ex1.faces, 2, undefined, {targetDefect: -2 * a});

    const ex2 = extrudePrism(poly, h, a, -2 * a, {0: "odd", 2: "ordinary", 4: "ordinary"}, {}, oddPars);
    const s2 = intermediate(
      "embedded_orientable_g3_v25_corner_replacement",
      "Genus-three 25-vertex prism (Figure 4c)",
      ex2.vertices, ex2.faces, 3, -2 * a,
      {source: "§3.3 · Figure 4(c), Theorem 1.2(i)"}
    );
    const fig4b = synthesizeOrientableSpectrum(3, 40);

    return {
      id: "corner-replacement-25",
      group: "orientable",
      title: "§3.3 · Corner replacement & window arcs (Fig. 4)",
      reference: "§2.2 Lemma 2.5 · §3.3 Lemma 3.6, Figure 4(b–c), Theorem 1.2(i)",
      summary: "Replace corners of an auxiliary polygon by Lemma 3.6 window arcs to realise every count v ≥ 8g.",
      steps: [
        step(
          "Truncate the auxiliary triangle (Figure 4c)",
          "For g = 3, v = 25 (K = 0, η = 1), set a = 4π/25. The three window turns 18π/25, 18π/25 and 14π/25 form an auxiliary triangle. Truncating its corners gives a hexagonal prism base with turns 9π/25 at the two ordinary-window sides and 7π/25 at the odd-window side.",
          s0, [2, 4, 6], [],
          {formula: "Auxiliary turns: 18π/25 + 18π/25 + 14π/25 = 2π", focusVertex: 0, targetDefect: -2 * a}
        ),
        step(
          "Insert the two ordinary windows W(4π/25)",
          "Insert W(4π/25) on the two upper truncated sides (each adding 4 vertices). At their four base endpoints, the defect drops from 9π/25 to 9π/25 − (π − 8π/25) = −8π/25, matching their apices and waist vertices.",
          s1, ex1.windowMeta.flatMap(w => w.faces), ex1.windowMeta.flatMap(w => w.verts),
          {formula: "δ = 9π/25 − 17π/25 = −8π/25 on 16 of 20 vertices", focusVertex: 12, targetDefect: -2 * a}
        ),
        step(
          "Insert the odd window W*(4π/25) (v = 25)",
          "Insert W*(4π/25) on the bottom truncated side (length 2, adding 5 vertices). Its four base endpoints drop from 7π/25 to 7π/25 − (π − 10π/25) = −8π/25. All 12 + 4 + 4 + 5 = 25 vertices now share defect −8π/25.",
          s2, ex2.windowMeta[0].faces, ex2.windowMeta[0].verts,
          {formula: "All 25 vertices: δ = −8π/25 · Embedded genus 3", focusVertex: 24}
        ),
        step(
          "Add clockwise chain turns via window arcs (Figure 4b, v = 40)",
          "For larger vertex counts (here g = 3, v = 40, K = 8, a = π/10), Lemma 3.6 groups each window side with n = 2 clockwise turns of −2a into an arc of net turn 4π/5 < π. Replacing three corners of an auxiliary pentagon (turns 4π/5, −π/5, 4π/5, −π/5, 4π/5) yields an embedded 40-vertex genus-3 CCP of defect −π/5.",
          fig4b.model, [0, 1], [],
          {formula: "3(4π/5) + 2(−π/5) = 2π · All 40 vertices: δ = −π/5", focusVertex: 0}
        )
      ]
    };
  }

  // --- §4.1 & Appendix A: Möbius band M(p,q,h), RP^2 (9v) and Klein bottle (15v) ---
  function mobiusBandPath(bandModel = "current") {
    const isLegacy = bandModel === "legacy";
    const dRP2 = 2 * Math.PI / 9;
    const bandRP2 = getBand(dRP2, bandModel, 0.45);
    const bandFlat = getBand(0, bandModel, 0.48);
    const flatApprox = isLegacy ? solveLegacyBand(dRP2, 0.0005) : solveAppendixABand(dRP2, 0.03);

    const flatModel = intermediate(
      isLegacy ? "piece_mobius_near_singular" : "piece_mobius_near_flat",
      isLegacy ? "Near-singular band M_alt(b, z, 0.0005)" : "Near-flat band M(p, q, 0.03)",
      flatApprox.vertices, flatApprox.faces, 0, undefined,
      {orientable: false, isPiece: true, targetDefect: dRP2}
    );
    const openRP2 = intermediate(
      isLegacy ? "piece_mobius_legacy_M_2pi9" : "piece_mobius_M_2pi9",
      isLegacy ? "Alternative immersed band M_alt(2π/9)" : "Immersed open Möbius band M(2π/9)",
      bandRP2.vertices, bandRP2.faces, 0, undefined,
      {orientable: false, isPiece: true, targetDefect: dRP2}
    );
    const closedRP2 = intermediate(
      isLegacy ? "immersed_nonorientable_g1_v9_legacy_rp2" : "immersed_nonorientable_g1_v9_appendixA_rp2",
      isLegacy ? "Projective plane from legacy M_alt(2π/9)" : "Projective plane from Appendix A M(2π/9)",
      bandRP2.vertices, [...bandRP2.faces, [0, 1, 2]], 1, dRP2,
      {orientable: false, source: isLegacy ? "Previous parameterisation · M_alt(b, z, ε)" : "§4.1 Corollary 4.3 · Appendix A, Figure 9"}
    );
    const kleinVerts = [
      ...bandFlat.vertices,
      ...bandFlat.vertices.slice(3).map(([x, y, z]) => [x, y, -z])
    ];
    const kleinFaces = [
      ...bandFlat.faces,
      ...bandFlat.faces.map(f => f.map(i => i < 3 ? i : i + 6))
    ];
    const closedKlein = intermediate(
      isLegacy ? "immersed_nonorientable_g2_v15_legacy_klein" : "immersed_nonorientable_g2_v15_appendixA_klein",
      isLegacy ? "Flat Klein bottle from legacy M_alt(0)" : "Flat Klein bottle from Appendix A M(0)",
      kleinVerts, kleinFaces, 2, 0,
      {orientable: false, source: isLegacy ? "Previous parameterisation · M_alt(b, z, ε)" : "§4.1 Corollary 4.3 · Appendix A"}
    );
    const paramTag = isLegacy
      ? `b ≈ ${bandRP2.b.toFixed(4)}, z ≈ ${bandRP2.z.toFixed(4)}, ε = ${bandRP2.eps}`
      : `p ≈ ${bandRP2.p.toFixed(4)}, q ≈ ${bandRP2.q.toFixed(4)}, h = ${bandRP2.h}`;
    return {
      id: "mobius-band",
      group: "nonorientable",
      usesBand: true,
      title: "§4.1 & App. A · Möbius band: ℝP² and Klein bottle",
      reference: isLegacy
        ? "§4.1 Corollary 4.3 · Previous parameterisation M_alt(b, z, ε)"
        : "§4.1 Lemmas 4.1–4.2, Corollary 4.3 · Appendix A, Figure 9",
      summary: isLegacy
        ? "Alternative band M_alt(b, z, ε) from the earlier parameterisation (verified in scripts/verify_mobius_links.py --band legacy)."
        : "Construct the threefold-symmetric band M(p, q, h) from its flat limit h = 0, then cap or double it.",
      steps: [
        step(
          isLegacy ? "Near-singular perturbation ε → 0 (M_alt)" : "The flat limit h → 0 (Appendix A)",
          isLegacy
            ? "In the earlier parameterisation M_alt(b, z, ε), the rim A_i is fixed on the unit circle while B_0 = (b, −b/√3, √z) and C_0 is perturbed by ε > 0 from the singular edge-sharing limit ε = 0 (here ε = 0.0005)."
            : "Fix the horizontal positions of the two interior triples B_i, C_i and move the boundary triangle A_i = ρ^i(p, q/√3, 0). The view uses h = 0.03. At h = 0 all face angles lie in the plane and δ_B = π/3 − 2θ_b, δ_C = π/3 − 2θ_c can be prescribed independently (Figure 9c, Equation 9).",
          flatModel, [], [0, 1, 2],
          {
            formula: isLegacy ? "0 < b < 2, z > 0, 0 < ε/(1+b) < 2b/3" : "At h = 0: δ_B = π/3 − 2θ_b, δ_C = π/3 − 2θ_c (Eq. 9)",
            focusVertex: 3, targetDefect: dRP2
          }
        ),
        step(
          isLegacy ? "Perturbed immersed band M_alt(2π/9)" : "Raise the interior vertices: immersed M(2π/9)",
          isLegacy
            ? `With ε = 0.01 (${paramTag}), the sheets separate into a locally injective immersion. All 6 interior vertices have δ = 2π/9 and the 3 blue rim vertices have turning k = −4π/9.`
            : `Raising B_i to height 4h and C_i to 5h (${paramTag}) separates the sheets into an immersion whenever |q| < min{p, 5} (Lemma A.1, Figure 9b). Toggle "Self-intersections" or "By piece" colouring to see the three C₃-symmetric 5-triangle sectors.`,
          openRP2, [], [3, 4, 5, 6, 7, 8],
          {formula: `χ = 0 · 6d + 3k_band = 0 ⇒ k_band = −2d = −4π/9 · ${paramTag}`, focusVertex: 0, targetDefect: dRP2}
        ),
        step(
          "Cap the rim: 9-vertex projective plane (Corollary 4.3)",
          "Fill the equilateral rim A_0A_1A_2 with its flat triangle (highlighted). Since all nonboundary points of the band lie strictly above z = 0, Lemma 4.2 guarantees an immersion. The cap contributes turning 2π/3 = 3d, giving defect 3d − 2d = 2π/9 at all 9 vertices.",
          closedRP2, [15], [0, 1, 2],
          {formula: "δ_seam = k_cap + k_band = 2π/3 + (−4π/9) = 2π/9", focusVertex: 0}
        ),
        step(
          "Double M(0): 15-vertex flat Klein bottle (Corollary 4.3)",
          "Setting d = 0 gives an immersed flat band M(0) whose boundary turning also vanishes. Reflecting M(0) across the rim plane z = 0 and gluing along A_0A_1A_2 yields a flat immersed Klein bottle with 6 + 3 + 6 = 15 vertices.",
          closedKlein, bandFlat.faces.map((_, i) => 15 + i), [9, 10, 11, 12, 13, 14],
          {formula: "δ_seam = 0 + 0 = 0 at all 15 vertices · χ = 0", focusVertex: 0}
        )
      ]
    };
  }

  // --- §4.2: Convex core S_g -> N_g (9g vertices, Lemma 4.4, Theorem 4.5, Figure 5) ---
  function buildCupolaImmersion(g, bandModel = "current") {
    const x = Math.PI / g;
    const gamma = (Math.PI + x) / 3;
    const r = 1 / Math.tan(x / 2);
    const cotG = 1 / Math.tan(gamma);
    const qRad = r - cotG;
    const h = Math.sqrt(3 - cotG * cotG);
    const coreVerts = [];
    for (let j = 0; j < g; j++) {
      const th = (2 * Math.PI * j) / g;
      const c = Math.cos(th), s = Math.sin(th);
      const rot = ([px, py, pz]) => [c * px - s * py, s * px + c * py, pz];
      coreVerts.push(rot([qRad, 0, h]), rot([r, -1, 0]), rot([r, 1, 0]));
    }
    const topGon = Array.from({length: g}, (_, j) => 3 * j);
    const botGon = [];
    for (let j = 0; j < g; j++) botGon.push(3 * j + 1, 3 * j + 2);
    const baseFaces = [topGon, botGon];
    const holes = [];
    for (let j = 0; j < g; j++) {
      const k = (j + 1) % g;
      baseFaces.push([3 * j, 3 * k, 3 * k + 1, 3 * j + 2]);
      holes.push([3 * j, 3 * j + 1, 3 * j + 2]);
    }
    const dg = (2 * Math.PI * (2 - g)) / (9 * g);
    const band = getBand(dg, bandModel, 0.45);
    const centre = scale(coreVerts.reduce((acc, v) => add(acc, v), [0, 0, 0]), 1 / coreVerts.length);

    function attachCount(count) {
      const V = coreVerts.map(v => [...v]);
      const F = baseFaces.map(f => [...f]);
      const changedF = [], changedV = [];
      for (let k = 0; k < count; k++) {
        const tri = holes[k];
        const pts = tri.map(i => V[i]);
        const mid = scale(add(add(pts[0], pts[1]), pts[2]), 1 / 3);
        let n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
        if (dot(n, sub(mid, centre)) < 0) n = scale(n, -1);
        const res = attachBandToRim(V, F, tri, n, band);
        if (count === 1 || k > 0) {
          changedF.push(...res.addedFaces);
          changedV.push(...res.addedVerts);
        }
      }
      const complete = count === g;
      const model = intermediate(
        complete ? `immersed_nonorientable_g${g}_v${9 * g}_appendixA_core` : `core_S${g}_one_band`,
        complete ? `N_${g} on convex core S_${g} (${9 * g} vertices)` : `Core S_${g} with one band attached`,
        V, F, count, complete ? dg : undefined,
        {orientable: false, isPiece: !complete, targetDefect: dg, source: "§4.2 · Lemma 4.4, Theorem 4.5, Figure 5"}
      );
      return {model, changedF, changedV};
    }
    return {coreVerts, baseFaces, holes, dg, attachCount};
  }

  function convexCorePath(bandModel = "current") {
    const {coreVerts, baseFaces, holes, dg, attachCount} = buildCupolaImmersion(3, bandModel);
    const closedCore = intermediate(
      "convex_core_S3", "Convex core S₃ (triangular cupola)",
      coreVerts, [...baseFaces, ...holes], 0, 4 * Math.PI / 9,
      {orientable: true, source: "§4.2 · Lemma 4.4, Figure 5"}
    );
    const puncturedCore = intermediate(
      "piece_punctured_S3", "Punctured core S₃ (three triangular holes)",
      coreVerts, baseFaces, 0, undefined,
      {orientable: true, isPiece: true, targetDefect: dg}
    );
    const oneBand = attachCount(1);
    const allBands = attachCount(3);
    return {
      id: "convex-core",
      group: "nonorientable",
      usesBand: true,
      title: "§4.2 · Convex core S₃ and Möbius bands (N₃, 27 vertices)",
      reference: "§4.2 · Lemma 4.4, Theorem 4.5, Figure 5",
      summary: "Remove g vertex-disjoint equilateral triangles from the convex cupola S_g and glue g copies of M(d_g).",
      steps: [
        step(
          "Build the convex core S₃ (Lemma 4.4)",
          "Place a regular 3-gon above a regular 6-gon so that the lateral facets alternate between 3 equilateral triangles (highlighted) and 3 isosceles trapezoids with upper angle γ = (π + π/3)/3 = 4π/9. Every vertex has defect 4π/9, and the three triangles partition all 9 vertices.",
          closedCore, [5, 6, 7], [],
          {formula: "x = π/3 · Upper and lower angle sums after removing the triangles: (π − 2x) + 2γ = (π − x) + (π − γ)", focusVertex: 0}
        ),
        step(
          "Remove the three equilateral triangles",
          "Delete the interiors of the three highlighted triangles. Every vertex now lies on a blue triangular rim and loses interior angle π/3. By the Gauss–Bonnet theorem (χ = −1), all 9 boundary vertices share turning k_core = 2π(−1)/9 = −2π/9 = 3d₃.",
          puncturedCore, [], [0, 1, 2, 3, 4, 5, 6, 7, 8],
          {formula: "χ = −1 · k_core = −2π/9 = 3d₃ where d₃ = −2π/27", focusVertex: 0, targetDefect: dg}
        ),
        step(
          "Attach the first Möbius band M(−2π/27)",
          "Glue a scaled copy of M(−2π/27) to the first triangular rim on the exterior side of its supporting plane (Lemma 4.2). Its six interior vertices have defect d₃, and at the three seam vertices k_core + k_band = 3d₃ − 2d₃ = d₃ = −2π/27.",
          oneBand.model, oneBand.changedF, oneBand.changedV,
          {formula: "Seam defect = 3d₃ + (−2d₃) = d₃ = −2π/27", focusVertex: 0, targetDefect: dg}
        ),
        step(
          "Attach all three bands: N₃ with 27 vertices",
          "Glue copies of M(−2π/27) to the remaining two rims. Every one of the 9 + 18 = 27 vertices has defect −2π/27. For any g ≥ 3, S_g with g bands produces N_g with 9g vertices.",
          allBands.model, allBands.changedF, allBands.changedV,
          {formula: "All 27 vertices: δ = −2π/27 · General: 9g vertices on N_g", focusVertex: 12}
        )
      ]
    };
  }

  // --- §4.2: Face-interior crosscaps (Corollary 4.6, N_g with 9(g - 2) vertices for g >= 5) ---
  function buildFaceCrosscaps(g, bandModel = "current") {
    const holesCount = g - 4;
    const d = -2 * Math.PI / 9;
    const base18 = synthesizeOrientableSpectrum(2, 18).model;
    const V = base18.vertices.map(v => [...v]);
    const F = base18.faces.map(f => [...f]);
    let rectIdx = -1, bestArea = -1;
    for (let idx = 0; idx < F.length; idx++) {
      if (F[idx].length === 4) {
        const pts = F[idx].map(i => V[i]);
        const zs = pts.map(p => p[2]);
        if (Math.max(...zs) - Math.min(...zs) > 1.0) {
          const area = norm(cross(sub(pts[1], pts[0]), sub(pts[3], pts[0])));
          if (area > bestArea) { bestArea = area; rectIdx = idx; }
        }
      }
    }
    const rect = F[rectIdx];
    const ptsR = rect.map(i => V[i]);
    const cR = scale(ptsR.reduce((acc, p) => add(acc, p), [0, 0, 0]), 0.25);
    const baseCenter = scale(base18.vertices.reduce((acc, p) => add(acc, p), [0, 0, 0]), 1 / base18.vertices.length);
    const vVert = [0, 0, 1];
    let eHoriz = sub(ptsR[1], ptsR[0]);
    if (Math.abs(eHoriz[2]) > 1e-8) eHoriz = sub(ptsR[2], ptsR[1]);
    const horizSpan = norm(eHoriz);
    const vertSpan = Math.max(...ptsR.map(p => p[2])) - Math.min(...ptsR.map(p => p[2]));
    let uHoriz = scale(eHoriz, 1 / horizSpan);
    let nOut = cross(uHoriz, vVert);
    if (dot(nOut, sub(cR, baseCenter)) < 0) {
      nOut = scale(nOut, -1);
      uHoriz = scale(uHoriz, -1);
    }
    const rHole = Math.min(0.28 * vertSpan, (0.34 * horizSpan) / holesCount);
    const holeIdsList = [];
    for (let m = 0; m < holesCount; m++) {
      const xOff = holesCount === 1 ? 0 : horizSpan * (-0.34 + (0.68 * m) / (holesCount - 1));
      const cm = add(cR, scale(uHoriz, xOff));
      const hIds = [];
      for (let k = 0; k < 3; k++) {
        const ang = (2 * Math.PI * k) / 3;
        hIds.push(V.length);
        V.push(add(cm, add(scale(uHoriz, rHole * Math.cos(ang)), scale(vVert, rHole * Math.sin(ang)))));
      }
      holeIdsList.push(hIds);
    }
    const puncturedTris = triangulateFaceWithHoles(V, rect, holeIdsList);
    const kept = F.filter((_, i) => i !== rectIdx);
    const Vp = V.map(v => [...v]);
    const Fp = [...kept, ...puncturedTris];
    const punctured = intermediate(
      `piece_g2_v18_punctured_${g}`, `Punctured 18-vertex genus-two surface (${holesCount} hole${holesCount === 1 ? "" : "s"})`,
      Vp, Fp, 2, undefined, {orientable: true, isPiece: true, targetDefect: d}
    );

    const Vc = Vp.map(v => [...v]);
    const Fc = Fp.map(f => [...f]);
    const band = getBand(d, bandModel, 0.15);
    const addedFaces = [], addedVerts = [];
    for (const hIds of holeIdsList) {
      const res = attachBandToRim(Vc, Fc, hIds, nOut, band);
      addedFaces.push(...res.addedFaces);
      addedVerts.push(...hIds, ...res.addedVerts);
    }
    const closed = intermediate(
      `immersed_nonorientable_g${g}_v${9 * (g - 2)}_face_crosscap`,
      `N_${g} from face-interior crosscap${holesCount === 1 ? "" : "s"} (${9 * (g - 2)} vertices)`,
      Vc, Fc, g, d,
      {orientable: false, source: "§4.2 · Corollary 4.6 (Theorem 1.3)"}
    );
    return {
      base18, rectIdx, punctured, closed,
      puncturedFaces: puncturedTris.map((_, i) => kept.length + i),
      holeVerts: holeIdsList.flat(),
      addedFaces, addedVerts
    };
  }

  function faceCrosscapPath(bandModel = "current") {
    const d = -2 * Math.PI / 9;
    const {base18, rectIdx, punctured, closed, puncturedFaces, holeVerts, addedFaces, addedVerts} = buildFaceCrosscaps(5, bandModel);
    return {
      id: "face-crosscap",
      group: "nonorientable",
      usesBand: true,
      title: "§4.2 · Face-interior crosscap (N₅, 27 vertices)",
      reference: "§4.2 · Corollary 4.6 (Theorem 1.3)",
      summary: "Attach M(−2π/9) inside a face of an 18-vertex genus-two surface to get 9(g − 2) vertices for g ≥ 5.",
      steps: [
        step(
          "Start with an 18-vertex genus-two embedding",
          "By Theorem 1.2(i), the orientable surface of genus 2 embeds with 18 vertices (two ordinary windows and K = 1 clockwise chain vertex), giving common defect d = −2π/9. Select the flat lateral rectangle (highlighted).",
          base18, [rectIdx], [],
          {formula: "δ = 2π(−2)/18 = −2π/9 · Satisfies |V| = −9χ", focusVertex: 0}
        ),
        step(
          "Cut a small equilateral hole in the face interior",
          "Remove a small equilateral triangle from the interior of the highlighted rectangle and triangulate the punctured face without extra vertices. At each of the 3 new blue rim vertices, the punctured plane leaves angle 5π/3, so its boundary turning is π − 5π/3 = −2π/3 = 3(−2π/9).",
          punctured, puncturedFaces, holeVerts,
          {formula: "k_hole = π − 5π/3 = −2π/3 = 3d · Existing defects unchanged", focusVertex: 18, targetDefect: d}
        ),
        step(
          "Attach M(−2π/9) on the exterior side",
          "Glue a scaled copy of M(−2π/9) along the blue rim on the outside of the face. Each attachment adds 9 vertices of defect −2π/9 and lowers χ by 1, turning orientable genus 2 into non-orientable N₅ with 27 vertices. Attaching g − 4 disjoint copies gives 9(g − 2) vertices on N_g for every g ≥ 5.",
          closed, addedFaces, addedVerts,
          {formula: "δ_seam = −2π/3 + 4π/9 = −2π/9 · 18 + 9(g − 4) = 9(g − 2)", focusVertex: 18}
        )
      ]
    };
  }

  // --- §4.2 NEW: Mirror drilling on Leopold's polyhedron (Lemma 4.7, Proposition 4.8, Figure 6) ---
  function buildMirrorDrilling(g) {
    const k = (g - 6) / 2;
    const verts = LEOPOLD_VERTICES.map(v => [...v]);
    const fIdx = 0, gIdx = 15; // F = [0,1,2] (-x+y+z=7), G = [2,5,9] (x+y+z=-5)
    const faceF = LEOPOLD_FACES[fIdx], faceG = LEOPOLD_FACES[gIdx];
    const sigma = ([x, y, z]) => [x, 1 - z, 1 - y];
    const nF = [-1 / S3, 1 / S3, 1 / S3];
    const dVec = [0, -Math.SQRT1_2, -Math.SQRT1_2];
    const dDotN = dot(dVec, nF);
    const dPrime = sub(dVec, scale(nF, dDotN));
    const cVal = norm(dPrime); // 1 / sqrt(3)
    const eAxis = scale(dPrime, 1 / cVal);
    const ePerp = cross(nF, eAxis);
    const tanT = (1 + 2 * cVal) / S3;
    const v3 = verts[2]; // (-6, -1, 2)

    const holesF = [], holesG = [], tunnels = [], addedVerts = [];
    for (let m = 0; m < k; m++) {
      const tau = k === 1 ? 1.4 : 0.8 + (1.4 * m) / (k - 1);
      const centre = [v3[0] + tau, v3[1] + tau, v3[2]];
      const hTri = Math.min(0.32, 0.45 / k);
      const halfBase = hTri * tanT;
      const apex = add(centre, scale(eAxis, (2 / 3) * hTri));
      const bLeft = add(sub(centre, scale(eAxis, (1 / 3) * hTri)), scale(ePerp, halfBase));
      const bRight = sub(sub(centre, scale(eAxis, (1 / 3) * hTri)), scale(ePerp, halfBase));
      const triF = [apex, bLeft, bRight];
      const triG = triF.map(sigma);
      const idsF = [], idsG = [];
      for (const pt of triF) { idsF.push(verts.length); addedVerts.push(verts.length); verts.push(pt); }
      for (const pt of triG) { idsG.push(verts.length); addedVerts.push(verts.length); verts.push(pt); }
      holesF.push(idsF); holesG.push(idsG);
      for (let j = 0; j < 3; j++) {
        const jn = (j + 1) % 3;
        tunnels.push([idsF[j], idsF[jn], idsG[jn], idsG[j]]);
      }
    }
    const trisF = triangulateFaceWithHoles(verts, faceF, holesF);
    const trisG = triangulateFaceWithHoles(verts, faceG, holesG);
    const retained = LEOPOLD_FACES.filter((_, i) => i !== fIdx && i !== gIdx).map(f => [...f]);
    const baseFaces = [...retained, ...trisF, ...trisG];
    const allFaces = [...baseFaces, ...tunnels];
    const model = intermediate(
      `immersed_nonorientable_g${g}_v${3 * (g - 2)}_mirror_drilling`,
      `Mirror-drilled Leopold polyhedron (N_${g}, ${3 * (g - 2)} vertices)`,
      verts, allFaces, g, -2 * Math.PI / 3,
      {
        orientable: false,
        source: "§4.2 · Lemma 4.7, Proposition 4.8, Figure 6 (Theorem 1.3)",
        _baseFaces: baseFaces,
        _holesF: holesF, _holesG: holesG,
        _tunnelFaces: tunnels.map((_, i) => baseFaces.length + i),
        _addedVerts: addedVerts
      }
    );
    return model;
  }

  function mirrorDrillingPath() {
    const base = buildLeopoldDrilled(3);
    const n8 = buildMirrorDrilling(8);
    const n10 = buildMirrorDrilling(10);
    const markedFaces = [...n8._baseFaces, n8._holesF[0], n8._holesG[0]];
    const marked = intermediate(
      "leopold_mirror_marked", "Reflected isosceles openings Δ ⊂ F and σ(Δ) ⊂ G",
      n8.vertices, markedFaces, 3, undefined, {orientable: true, targetDefect: -2 * Math.PI / 3}
    );
    const capStart = n8._baseFaces.length;
    return {
      id: "mirror-drilling",
      group: "nonorientable",
      title: "§4.2 · Mirror drilling on Leopold’s polyhedron (N₈, 18 vertices)",
      reference: "§4.2 · Lemma 4.7, Proposition 4.8, Figure 6 (Theorem 1.3)",
      summary: "Drill an oblique triangular tunnel between reflected openings with reversed normals to obtain i_g ≤ 3(g − 2) for even g ≥ 8.",
      steps: [
        step(
          "Select two faces whose planes are exchanged by the reflection",
          "On Leopold’s 12-vertex genus-three polyhedron (defect −2π/3), highlight F = v₁v₂v₃ (in plane −x + y + z = 7, outward normal (−1, 1, 1)/√3) and G = v₃v₆v₁₀ (in plane x + y + z = −5, outward normal (1, 1, 1)/√3). Reflection σ(x, y, z) = (x, 1 − z, 1 − y) maps Π_F to Π_G and sends the outward normal of F to the inward normal of G.",
          base, [0, 15], [2],
          {formula: "σ(x, y, z) = (x, 1 − z, 1 − y) · Dσ(−1, 1, 1) = −(1, 1, 1)", focusVertex: 2}
        ),
        step(
          "Mark isosceles opening Δ and its mirror image σ(Δ)",
          "Near v₃ = (−6, −1, 2), points v₃ + τ(1, 1, 0) lie in F° ∩ σ(G°) off the mirror y + z = 1. Project the tunnel direction d = (0, −1, −1)/√2 onto Π_F to get c = |d′| = 1/√3, and mark an isosceles triangle Δ ⊂ F° with apex angle 2t where tan t = (1 + 2c)/√3 (Figure 6) together with σ(Δ) ⊂ G°.",
          marked, [capStart, capStart + 1], n8._addedVerts,
          {formula: "c = |d′| = 1/√3 · tan t = (1 + 2c)/√3 · cos β = −c cos t = cos(t + π/3)", focusVertex: 12, targetDefect: -2 * Math.PI / 3}
        ),
        step(
          "Drill the orientation-reversing tunnel (N₈, 18 vertices)",
          "Remove Δ and σ(Δ) and join them by three parallel-generator trapezoids. By Lemma 4.7, the apex gets defect 2t − 2(t + π/3) = −2π/3 and the four symmetric base corners get −2π/3 by the Gauss–Bonnet theorem. Because the tunnel leaves F on its inner side and meets G on its outer side (toggle X-ray or Crossings!), it adds two crosscaps: N₈ with 18 vertices.",
          n8, n8._tunnelFaces, n8._addedVerts,
          {formula: "All 18 vertices: δ = −2π/3 · Δχ = −2 (two crosscaps) ⇒ N₈", focusVertex: 12}
        ),
        step(
          "Repeat in the overlap: 3(g − 2) vertices for even g ≥ 8",
          "Drilling k = (g − 6)/2 disjoint oblique tunnels in F° ∩ σ(G°) gives N_g with 12 + 6k = 3(g − 2) vertices of defect −2π/3 for every even g ≥ 8 (shown here for k = 2: N₁₀ with 24 vertices).",
          n10, n10._tunnelFaces, n10._addedVerts,
          {formula: "k = (g − 6)/2 tunnels ⇒ 12 + 6k = 3(g − 2) vertices on N_g (even g ≥ 8)", focusVertex: 12}
        )
      ]
    };
  }

  // --- §4.3: Projective plane via stacked triangular frusta and caps (Proposition 4.9) ---
  function buildProjectiveSpectrum(v, bandModel = "current") {
    const d = (2 * Math.PI) / v;
    const q = Math.floor((v - 9) / 3);
    const r = (v - 9) % 3;
    const band = getBand(d, bandModel, 0.50);
    const rRim = Math.hypot(band.vertices[0][0], band.vertices[0][1]);
    const phi0 = Math.atan2(band.vertices[0][1], band.vertices[0][0]);
    const c0 = Math.cos(-phi0), s0 = Math.sin(-phi0);
    const V = band.vertices.map(([x, y, z]) => [
      (c0 * x - s0 * y) / rRim,
      (s0 * x + c0 * y) / rRim,
      z / rRim
    ]);
    const F = band.faces.map(f => [...f]);
    let curRim = [0, 1, 2];
    let curR = 1.0, curZ = 0.0;
    const frustumFaces = [], frustumVerts = [];
    for (let j = 1; j <= q; j++) {
      // A fixed final radius keeps the last rim distinct even in a deep stack.
      const nextR = 1 - 0.4 * j / q;
      const hf = frustumHeight(curR, nextR, (j + 2) * d);
      curZ -= hf;
      const nextRim = [];
      for (let k = 0; k < 3; k++) {
        const ang = (2 * Math.PI * k) / 3;
        nextRim.push(V.length);
        frustumVerts.push(V.length);
        V.push([nextR * Math.cos(ang), nextR * Math.sin(ang), curZ]);
      }
      for (let k = 0; k < 3; k++) {
        const kn = (k + 1) % 3;
        frustumFaces.push(F.length);
        F.push([curRim[k], curRim[kn], nextRim[kn], nextRim[k]]);
      }
      curRim = nextRim;
      curR = nextR;
    }
    const openWithFrustum = {
      vertices: V.map(p => [...p]),
      faces: F.map(f => [...f]),
      frustumFaces: [...frustumFaces],
      frustumVerts: [...frustumVerts],
      curRim: [...curRim]
    };
    const cTurn = (q + 3) * d;
    const capFaces = [], capVerts = [];
    if (r === 0) {
      capFaces.push(F.length);
      F.push([curRim[0], curRim[2], curRim[1]]);
    } else if (r === 1) {
      const apexAng = (2 * Math.PI - d) / 3;
      const lEdge = (S3 * curR / 2) / Math.sin(apexAng / 2);
      const hp = Math.sqrt(Math.max(0, lEdge * lEdge - curR * curR));
      const apex = V.length;
      capVerts.push(apex);
      V.push([0, 0, curZ - hp]);
      for (let k = 0; k < 3; k++) {
        capFaces.push(F.length);
        F.push([curRim[k], curRim[(k + 1) % 3], apex]);
      }
    } else {
      const bisect = (fn, lo, hi) => {
        for (let it = 0; it < 60; it++) {
          const m = (lo + hi) / 2;
          if (fn(m) < 0) lo = m; else hi = m;
        }
        return (lo + hi) / 2;
      };
      const alpha = bisect(al => 2 * al + Math.acos(1 - 0.5 * Math.cos(al) ** 2) - (Math.PI - cTurn), 1e-9, Math.PI / 3);
      const beta = bisect(be => be + Math.acos(0.5 * Math.cos(be)) - (Math.PI - cTurn), 1e-9, Math.PI / 3);
      const A = V[curRim[0]], B = V[curRim[1]], C = V[curRim[2]];
      const L = norm(sub(B, A));
      const AP = (L * Math.sin(beta)) / Math.sin(alpha + beta);
      const tFrac = (AP * Math.cos(alpha)) / L;
      const hCap = AP * Math.sin(alpha);
      const P = add(add(A, scale(sub(B, A), tFrac)), [0, 0, -hCap]);
      const Q = add(add(A, scale(sub(C, A), tFrac)), [0, 0, -hCap]);
      const pId = V.length; V.push(P); capVerts.push(pId);
      const qId = V.length; V.push(Q); capVerts.push(qId);
      const start = F.length;
      F.push([curRim[0], curRim[1], pId], [curRim[0], pId, qId], [curRim[0], qId, curRim[2]], [curRim[1], curRim[2], qId, pId]);
      capFaces.push(start, start + 1, start + 2, start + 3);
    }
    const closed = intermediate(
      `immersed_nonorientable_g1_v${v}_frustum_cap`,
      `Projective plane (${v} vertices, q = ${q}, r = ${r})`,
      V, F, 1, d,
      {orientable: false, source: "§4.3 · Proposition 4.9 (Theorem 1.2(ii))"}
    );
    return {band, openWithFrustum, closed, capFaces, capVerts};
  }

  function projectiveFrustaPath(bandModel = "current") {
    const b12 = buildProjectiveSpectrum(12, bandModel);
    const b13 = buildProjectiveSpectrum(13, bandModel);
    const b14 = buildProjectiveSpectrum(14, bandModel);

    const openBand12 = intermediate(
      "piece_mobius_M_2pi12", "Open Möbius band M(π/6)",
      b12.openWithFrustum.vertices.slice(0, 9), b12.openWithFrustum.faces.slice(0, 15), 0, undefined,
      {orientable: false, isPiece: true, targetDefect: Math.PI / 6}
    );
    const openFrustum12 = intermediate(
      "piece_mobius_plus_frustum", "M(π/6) extended by one triangular frustum",
      b12.openWithFrustum.vertices, b12.openWithFrustum.faces, 0, undefined,
      {orientable: false, isPiece: true, targetDefect: Math.PI / 6}
    );

    return {
      id: "projective-frusta",
      group: "nonorientable",
      usesBand: true,
      title: "§4.3 · Projective plane: stacked frusta and caps",
      reference: "§4.3 · Proposition 4.9, Theorem 1.2(ii)",
      summary: "Write v − 9 = 3q + r: stack q equilateral triangular frusta on M(2π/v) and close with an r-vertex cap.",
      steps: [
        step(
          "Start with the band M(d) (d = 2π/12)",
          "For v = 12 (q = 1, r = 0), begin with M(d) where d = π/6. Its six interior vertices have defect d and its blue equilateral rim has boundary turning −2d = −π/3.",
          openBand12, [], [0, 1, 2],
          {formula: "k_band = −2d = −π/3 · Need +3d on the adjoining rim", focusVertex: 0, targetDefect: Math.PI / 6}
        ),
        step(
          "Stack a right equilateral triangular frustum",
          "Attach a triangular frustum along its wider rim (opposite the band), adjusting its height so the wider rim has turning 3d = π/2. At the join, 3d − 2d = d = π/6. The narrower blue rim now has the opposite turning −3d = −π/2. Repeating q times adds 3q vertices and shifts rim turning to −(q+2)d.",
          openFrustum12, b12.openWithFrustum.frustumFaces, b12.openWithFrustum.frustumVerts,
          {formula: "Frustum j: k_wide = (j+2)d, k_narrow = −(j+2)d · ΔV = +3", focusVertex: 9, targetDefect: Math.PI / 6}
        ),
        step(
          "Remainder r = 0: flat triangle cap (v = 12)",
          "For r = 0, the remaining rim needs turning c = (q+3)d = 4d = 2π/3, which is the turning of a flat equilateral triangle. Capping the narrower rim gives an immersed 12-vertex projective plane of defect π/6.",
          b12.closed, b12.capFaces, [],
          {formula: "3c = 2π ⇒ flat triangle cap · All 12 vertices: δ = π/6", focusVertex: 9}
        ),
        step(
          "Remainder r = 1: right pyramid cap (v = 13)",
          "For v = 13 (q = 1, r = 1, d = 2π/13), the cap must have 1 interior vertex of defect d and rim turning c = 4d = 8π/13. A right pyramid over the narrower rim adjusts its apex defect to d, and symmetry plus the Gauss–Bonnet theorem force rim turning c.",
          b13.closed, b13.capFaces, b13.capVerts,
          {formula: "3c + d = 2π · Right pyramid apex v13 has δ = 2π/13", focusVertex: 12}
        ),
        step(
          "Remainder r = 2: two-vertex ridge cap (v = 14)",
          "For v = 14 (q = 1, r = 2, d = π/7), construct the symmetric two-vertex ridge cap with P above AB, Q above AC, three triangles and the trapezoid BCQP (Proposition 4.9). Tuning elevations α and β matches angle sum π − 4d at all three rim corners, forcing defect d at P and Q.",
          b14.closed, b14.capFaces, b14.capVerts,
          {formula: "3c + 2d = 2π · Ridge vertices v13, v14 have δ = π/7", focusVertex: 12}
        )
      ]
    };
  }

  // --- §4.3 NEW: General Non-Orientable Spectrum Synthesiser (g = 2m + b, Figures 7 & 8, Theorem 1.2(ii)) ---
  function synthesizeNonorientableSpectrum(g, v, bandModel = "current") {
    const b = g % 2 === 1 ? 1 : 2;
    const m = (g - b) / 2;
    const minV = Math.max(8 * m + 11 * b + 2, 10 * (g - 2));
    if (v < minV) return null;

    const parity = (v - 8 * m - 11 * b) % 2;
    const eta = parity === 1 && m >= 2 ? 1 : 0;
    const R = parity === 1 && m === 1 ? 1 : 0;
    const K = (v - 8 * m - 11 * b - eta - 3 * R) / 2;
    const s = (2 * Math.PI * (g - 2)) / v;
    const d = -s;
    const aWin = 0.5 * s;
    const oddPars = eta ? solveOddWindow(aWin) : null;
    const oddWidth = eta ? 2 / oddPars.h : null;

    const pyrParams = rFlag => {
      const c = Math.PI / 6 + 0.25 * (3 + rFlag) * d;
      const w = 4 * Math.sin(Math.PI / 3 - c);
      return {c, w, tA: 5 * c, tB: c + d, F: 6 * c + d};
    };

    const remWindows = [];
    for (let idx = 0; idx < m - 1; idx++) {
      const isOdd = Boolean(eta && idx === 0);
      const phi = isOdd ? 2.25 * s : 2 * s;
      let ni = 0;
      while (2 * (Math.PI - phi) - ni * s >= Math.PI - 1e-12) ni++;
      remWindows.push({
        odd: isOdd, phi, n: ni,
        psi: 2 * (Math.PI - phi) - ni * s,
        width: isOdd ? oddWidth : 2.0
      });
    }
    const nSum = remWindows.reduce((acc, w) => acc + w.n, 0);
    const pyrList = Array.from({length: b}, (_, idx) => (R && idx === 0) ? 1 : 0);

    const shortStep = Math.min(0.65, 1.35 / Math.max(1, ...remWindows.map(ws => ws.n))), bridgeStep = 1.4;
    const tokens = [];
    if (nSum > K) {
      // Special case (g, v) = (6, 40): two joined pyramid arcs have total turn -s and replace one -s corner!
      const wSp = remWindows[0];
      const p0 = pyrParams(0);
      tokens.push(["special", "pyramid", 0, p0.tA, p0.w, p0.tB, 0.8]);
      tokens.push(["special", "pyramid", 0, p0.tA, p0.w, p0.tB, 0.8]);
      tokens.push(["special", "window", wSp.odd, Math.PI - wSp.phi, wSp.width, Math.PI - wSp.phi, shortStep]);
      tokens.push(["turn", -s, 0]);
    } else {
      const remK = K - nSum;
      const posFeatures = [
        ...pyrList.map(rf => ["pyramid", rf]),
        ...remWindows.map(ws => ["window_arc", ws])
      ];
      if (posFeatures.length >= 2) {
        // Split the last gap around the path ends to avoid one long curling chain.
        // With just the base window, keep the layout of Figure 8.
        const gaps = m === 1 ? posFeatures.length - 1 : posFeatures.length;
        const baseC = Math.floor(remK / gaps), extraC = remK % gaps;
        const halfChain = m === 1 ? 0 : Math.floor(baseC / 2);
        for (let i = 0; i < halfChain; i++) tokens.push(["turn", -s, shortStep]);
        posFeatures.forEach(([fKind, fData], idxF) => {
          if (fKind === "pyramid") {
            const pp = pyrParams(fData);
            tokens.push(["special", "pyramid", fData, pp.tA, pp.w, pp.tB, remK ? shortStep : bridgeStep]);
          } else {
            const pi = Math.floor(fData.n / 2), qi = fData.n - pi;
            for (let k = 0; k < qi; k++) tokens.push(["turn", -s, shortStep]);
            tokens.push(["special", "window", fData.odd, Math.PI - fData.phi, fData.width, Math.PI - fData.phi, shortStep]);
            for (let k = 0; k < pi; k++) tokens.push(["turn", -s, shortStep]);
          }
          if (idxF < gaps) {
            const cnt = baseC + (idxF < extraC ? 1 : 0) - (idxF === gaps - 1 ? halfChain : 0);
            for (let k = 0; k < cnt; k++) tokens.push(["turn", -s, shortStep]);
          }
        });
      } else {
        const qBefore = Math.floor(remK / 2), pAfter = remK - qBefore;
        const pp = pyrParams(pyrList[0]);
        for (let k = 0; k < qBefore; k++) tokens.push(["turn", -s, shortStep]);
        tokens.push(["special", "pyramid", pyrList[0], pp.tA, pp.w, pp.tB, shortStep]);
        for (let k = 0; k < pAfter; k++) tokens.push(["turn", -s, shortStep]);
      }
    }

    let dirCur = Math.PI - 2 * s;
    const pts = [[0, 0]];
    const edgeRoles = new Map();
    const advance = len => {
      const prev = pts[pts.length - 1];
      pts.push([prev[0] + len * Math.cos(dirCur), prev[1] + len * Math.sin(dirCur)]);
    };
    tokens.forEach((tok, idxTok) => {
      const isLast = idxTok === tokens.length - 1;
      if (tok[0] === "turn") {
        dirCur += tok[1];
        if (!isLast) advance(tok[2] > 0 ? tok[2] : shortStep);
      } else {
        const [, sKind, flag, tBefore, eLen, tAfter, stepAfter] = tok;
        dirCur += tBefore;
        edgeRoles.set(pts.length - 1, [sKind, flag]);
        advance(eLen);
        dirCur += tAfter;
        if (!isLast) advance(stepAfter > 0 ? stepAfter : bridgeStep);
      }
    });

    function tryCloseApexPath(pathPts, pathRoles) {
      const delta = sub2(pathPts[pathPts.length - 1], pathPts[0]);
      const sin2s = Math.sin(2 * s), cos2s = Math.cos(2 * s);
      let sR = Math.max(1.0, -delta[1] / sin2s + 1.0);
      for (let attempt = 0; attempt < 40; attempt++) {
        const sL = sR + delta[1] / sin2s;
        const baseLen = (sR + sL) * cos2s - delta[0];
        if (sL > 0.5 && baseLen > Math.max(3.2, 2 * Math.sin(aWin))) {
          const bLeft = [-0.5 * baseLen, 0], bRight = [0.5 * baseLen, 0];
          const off = [bRight[0] + sR * Math.cos(Math.PI - 2 * s), bRight[1] + sR * Math.sin(Math.PI - 2 * s)];
          const rawPoly = [bLeft, bRight, ...pathPts.map(p => add2(off, p))];
          if (isSimplePolygon2D(rawPoly)) {
            const apexAux = [0, 0.5 * baseLen * Math.tan(2 * s)];
            const cx = rawPoly.reduce((acc, p) => acc + p[0], 0) / rawPoly.length;
            const cy = rawPoly.reduce((acc, p) => acc + p[1], 0) / rawPoly.length;
            const poly = rawPoly.map(p => [p[0] - cx, p[1] - cy]);
            const winMap = {0: "ordinary"};
            const pyrMap = {};
            for (const [eOff, [rk, rf]] of pathRoles.entries()) {
              if (rk === "window") winMap[2 + eOff] = rf ? "odd" : "ordinary";
              else pyrMap[2 + eOff] = rf;
            }
            const ex = extrudePrism(poly, 1.0, aWin, d, winMap, pyrMap, oddPars);
            const topPoly2d = ex.faces[0].map(idx => [ex.vertices[idx][0], ex.vertices[idx][1]]);
            if (isSimplePolygon2D(topPoly2d)) {
              const V = ex.vertices.map(p => [...p]);
              const F = ex.faces.map(f => [...f]);
              const band = getBand(d, bandModel, 0.45);
              const bandFaces = [], bandVerts = [];
              for (const att of ex.attachList) {
                const res = attachBandToRim(V, F, att.rimIds, att.normal, band);
                bandFaces.push(...res.addedFaces);
                bandVerts.push(...res.addedVerts);
              }
              const model = intermediate(
                g === 4 && v === 44 ? "immersed_nonorientable_g4_v44_crosscap_base" : `immersed_nonorientable_g${g}_v${v}_window_pyramid`,
                `Prism with ${m} window${m === 1 ? "" : "s"} and ${b} lateral pyramid-band crosscap${b === 1 ? "" : "s"} (N_${g}, ${v} vertices)`,
                V, F, g, d,
                {orientable: false, source: "§4.3 · Figures 7–8, Theorem 1.2(ii)"}
              );
              const dashed = [[poly[2], [apexAux[0] - cx, apexAux[1] - cy], poly[poly.length - 1]]];
              return {
                model, poly, winMap, pyrMap, oddScaled: oddPars, ex, bandFaces, bandVerts, d, aWin, m, b, K, eta, R,
                plan2d: {
                  kind: "prism-plan", orientable: false, g, v, poly, dashedCorners: dashed,
                  windows: ex.windowMeta.map(w => ({A: poly[w.edge], B: poly[(w.edge + 1) % poly.length], C: w.apex2d, odd: w.kind === "odd"})),
                  pyramids: ex.pyramidMeta.map(p => ({A: p.A, B: p.B, Q: p.Q, rFlag: p.rFlag})),
                  caption: `To-scale ${poly.length}-gon prism base (cf. Figure 8): isosceles triangle T with base window W(s/2), ${m - 1 ? `${m - 1} upper window${m - 1 > 1 ? "s" : ""}, ` : ""}${b} lateral pyramid footprint${b > 1 ? "s" : ""} (orange) with separating band plane${b > 1 ? "s" : ""} A⁺A⁻Q (red dashed), and K = ${K} chain vertices.`
                }
              };
            }
          }
        }
        // Grow until both the base and the base with openings are simple.
        sR = Math.max(sR + 1.2, sR * 1.3);
      }
      return null;
    }

    const compactRes = tryCloseApexPath(pts, edgeRoles);
    if (compactRes) return compactRes;

    // Exact constructive fallback via Lemma 2.5 (projection-separated arc joins) and Lemma 3.6 (scaled window arcs)
    const rot2 = (pt, ang) => {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      return [pt[0] * ca - pt[1] * sa, pt[0] * sa + pt[1] * ca];
    };
    const joinTwo = (arcA, arcB, minStep = 0.55, margin = 0.55) => {
      const aEnd = arcA.pts[arcA.pts.length - 1];
      const aPts = arcA.pts.map(p => rot2(sub2(p, aEnd), -arcA.outDir));
      const aGuard = arcA.guard.map(p => rot2(sub2(p, aEnd), -arcA.outDir));
      const alpha = arcA.turn;

      const bStart = arcB.pts[0];
      const bPts = arcB.pts.map(p => rot2(sub2(p, bStart), -arcB.inDir));
      const bGuard = arcB.guard.map(p => rot2(sub2(p, bStart), -arcB.inDir));
      const beta = arcB.turn;

      const lo = Math.min(-alpha, 0, beta), hi = Math.max(-alpha, 0, beta);
      const mu = 0.5 * (lo + hi);
      const eMu = [Math.cos(mu), Math.sin(mu)];
      let maxA = -Infinity, minB = Infinity;
      for (const p of [...aPts, ...aGuard]) maxA = Math.max(maxA, p[0] * eMu[0] + p[1] * eMu[1]);
      for (const p of [...bPts, ...bGuard]) minB = Math.min(minB, p[0] * eMu[0] + p[1] * eMu[1]);
      const joinLen = Math.max(minStep, (maxA - minB + margin) / Math.cos(mu));
      const off = aPts.length;
      return {
        pts: [...aPts, ...bPts.map(p => [p[0] + joinLen, p[1]])],
        guard: [...aGuard, ...bGuard.map(p => [p[0] + joinLen, p[1]])],
        inDir: -alpha,
        outDir: beta,
        turn: alpha + beta,
        roles: [...arcA.roles, ...arcB.roles.map(([idx, rk, rf]) => [idx + off, rk, rf])]
      };
    };
    const makeTurnArc = ang => ({pts: [[0, 0]], guard: [], inDir: 0, outDir: ang, turn: ang, roles: []});
    const makePyrArc = rFlag => {
      const pp = pyrParams(rFlag);
      const pa = [0, 0], pb = [pp.w * Math.cos(pp.tA), pp.w * Math.sin(pp.tA)];
      const altQ = Math.sqrt(Math.max(0, 3 - 0.25 * pp.w * pp.w));
      const qXY = [0.5 * pb[0] + altQ * Math.sin(pp.tA), 0.5 * pb[1] - altQ * Math.cos(pp.tA)];
      return {pts: [pa, pb], guard: [qXY], inDir: 0, outDir: pp.F, turn: pp.F, roles: [[0, "pyramid", rFlag]]};
    };
    const makeWinArc = wSp => {
      const phi = wSp.phi, pI = Math.floor(wSp.n / 2), qI = wSp.n - pI;
      const ptsL = [[0, 0]];
      for (let j = 0; j < qI; j++) {
        const angB = phi + j * s;
        const last = ptsL[ptsL.length - 1];
        ptsL.push([last[0] + Math.cos(angB), last[1] + Math.sin(angB)]);
      }
      ptsL.reverse();
      const turnL = Math.PI - phi - qI * s;
      const arcL = {pts: ptsL, guard: [], inDir: -turnL, outDir: 0, turn: turnL, roles: []};

      const ptsR = [[0, 0]];
      for (let j = 0; j < pI; j++) {
        const angF = Math.PI - phi - j * s;
        const last = ptsR[ptsR.length - 1];
        ptsR.push([last[0] + Math.cos(angF), last[1] + Math.sin(angF)]);
      }
      const turnR = Math.PI - phi - pI * s;
      const arcR = {pts: ptsR, guard: [], inDir: 0, outDir: turnR, turn: turnR, roles: []};

      const joined = joinTwo(arcL, arcR, 2.5, 0.8);
      const rawAB = Math.hypot(joined.pts[qI + 1][0] - joined.pts[qI][0], joined.pts[qI + 1][1] - joined.pts[qI][1]);
      const sc = wSp.width / rawAB;
      const sPts = joined.pts.map(p => [p[0] * sc, p[1] * sc]);
      const openAng = wSp.odd ? 2 * aWin : aWin;
      const pa = sPts[qI], pb = sPts[qI + 1];
      const uAB = [(pb[0] - pa[0]) / wSp.width, (pb[1] - pa[1]) / wSp.width];
      const nLeft = [-uAB[1], uAB[0]];
      const apexC = [0.5 * (pa[0] + pb[0]) + 0.5 * wSp.width * Math.tan(openAng) * nLeft[0], 0.5 * (pa[1] + pb[1]) + 0.5 * wSp.width * Math.tan(openAng) * nLeft[1]];
      return {pts: sPts, guard: [apexC], inDir: joined.inDir, outDir: joined.outDir, turn: joined.turn, roles: [[qI, "window", wSp.odd]]};
    };

    let arcs = [];
    if (nSum > K) {
      const pJoin = joinTwo(makePyrArc(0), makePyrArc(0));
      arcs = [pJoin, makeWinArc({...remWindows[0], n: 1})];
    } else {
      const remK = K - nSum;
      const posArcs = [...pyrList.map(makePyrArc), ...remWindows.map(makeWinArc)];
      const baseC = Math.floor(remK / posArcs.length), extraC = remK % posArcs.length;
      posArcs.forEach((pArc, idx) => {
        arcs.push(pArc);
        const cnt = baseC + (idx < extraC ? 1 : 0);
        for (let k = 0; k < cnt; k++) arcs.push(makeTurnArc(-s));
      });
    }
    while (arcs.length > 1) {
      // Prefer the shortest eligible pair to limit repeated scaling of one large arc.
      let pick = 0, best = Infinity;
      for (let idx = 0; idx < arcs.length - 1; idx++) {
        const left = arcs[idx], right = arcs[idx + 1];
        const size = left.pts.length + right.pts.length;
        if (left.turn * right.turn <= 1e-12 && size < best) {
          pick = idx;
          best = size;
        }
      }
      arcs.splice(pick, 2, joinTwo(arcs[pick], arcs[pick + 1], 0.55, 0.55));
    }
    const fin = arcs[0];
    const rotFin = (Math.PI - 2 * s) - fin.inDir;
    const p0 = fin.pts[0];
    const l25Pts = fin.pts.map(p => rot2(sub2(p, p0), rotFin));
    const l25Roles = new Map(fin.roles.map(([idx, rk, rf]) => [idx, [rk, rf]]));
    return tryCloseApexPath(l25Pts, l25Roles);
  }


  function windowPyramidsPath(bandModel = "current") {
    const f44 = synthesizeNonorientableSpectrum(4, 44, bandModel);
    const f22 = synthesizeNonorientableSpectrum(3, 22, bandModel);
    const {poly, d, aWin, winMap, pyrMap} = f44;

    // Stage 0: height-2 13-gonal prism alone
    const ex0 = extrudePrism(poly, 1.0, aWin, d, {}, {});
    const stage0 = intermediate("prism_fig8_stage0", "Height-2 right prism over Figure 8 base (26 vertices)",
      ex0.vertices, ex0.faces, 0, undefined, {targetDefect: d});

    // Stage 1: insert base window W(s/2) and erect both closed lateral pyramids (including equilateral faces A+A-Q)
    const ex1 = extrudePrism(poly, 1.0, aWin, d, winMap, pyrMap);
    const closedPyrFaces = [...ex1.faces];
    const eqFaceIds = [];
    for (const att of ex1.attachList) {
      eqFaceIds.push(closedPyrFaces.length);
      closedPyrFaces.push(att.eqTri);
    }
    const stage1 = intermediate("prism_fig8_stage1", "Window inserted & two lateral pyramids erected (32 vertices)",
      ex1.vertices, closedPyrFaces, 1, undefined, {targetDefect: d});

    // Stage 2: open the two vertical equilateral faces A+A-Q
    const stage2 = intermediate("piece_fig8_open", "Equilateral faces A⁺A⁻Q opened for bands",
      ex1.vertices, ex1.faces, 1, undefined, {orientable: true, isPiece: true, targetDefect: d});

    return {
      id: "window-pyramids",
      group: "nonorientable",
      usesBand: true,
      title: "§4.3 · Windows, lateral pyramids and bands (Fig. 8: N₄, 44 vertices)",
      reference: "§4.3 · Figures 7–8, Lemma 2.5, Theorem 1.2(ii)",
      summary: "Decompose N_g as m handles (windows) + b ∈ {1, 2} crosscaps (lateral pyramids with Möbius bands).",
      steps: [
        step(
          "Build the Figure 8 base polygon on an isosceles triangle T",
          "Write g = 2m + b with b ∈ {1, 2}. For N₄ and v = 44 (Figure 8: m = 1, b = 2, K = 7), set s = π/11 and d = −π/11. Place an ordinary window side on the base of an isosceles triangle T of base angles 2s, and replace the apex of T (turn 4s) by two pyramid sides of width 4 sin(π/3 − c) separated by K = 7 clockwise turns of −s.",
          stage0, [0, 1], [],
          {formula: "v = 8m + 11b + η + 3R + 2K = 8 + 22 + 0 + 0 + 14 = 44 · d = −π/11", focusVertex: 0, targetDefect: d}
        ),
        step(
          "Insert window W(s/2) and erect lateral pyramids (Figure 7a)",
          "Insert W(π/22) on the base of T (adding 1 handle and 4 vertices of defect d). On each pyramid side erect a pyramid with all four lateral edges of length 2. Its apex Q has defect 4c (where c = π/6 + 3d/4 = 13π/132), and its two faces on vertical prism edges are equilateral triangles; the highlighted face A⁺A⁻Q receives the band.",
          stage1, [...ex1.windowMeta[0].faces, ...eqFaceIds], [...ex1.windowMeta[0].verts, ...ex1.pyramidMeta.map(p => p.qId)],
          {formula: "c = π/6 + (3+r)d/4 · Apex Q has δ = 4c · Corner drops by c", focusVertex: ex1.pyramidMeta[0].qId, targetDefect: d}
        ),
        step(
          "Open the equilateral faces A⁺A⁻Q (Figure 7b separation)",
          "Remove both highlighted equilateral faces. Because the angle ω = ∠BAQ_xy is strictly less than 5c (Figure 7b), the prism lies locally on the B-side of the plane of A⁺A⁻Q along the rim. Attach the Möbius band on the opposite side (Lemma 4.2).",
          stage2, [], ex1.attachList.flatMap(a => a.rimIds),
          {formula: "cos ω − cos 5c = sin c (2 sin 4c + 2 sin 2c − 1/√3) > 0", focusVertex: ex1.pyramidMeta[0].qId, targetDefect: d}
        ),
        step(
          "Attach two copies of M(−π/11): N₄ with 44 vertices",
          "Glue a scaled copy of M(−π/11) (side 2) onto each blue triangular rim on the side opposite B. Replacing A⁺A⁻Q changes the three rim defects by −2d − 2π/3 = d − 4c, leaving defect d = −π/11 at Q and at all 44 vertices on 1 handle + 2 crosscaps = N₄.",
          f44.model, f44.bandFaces, f44.bandVerts,
          {formula: "All 44 vertices: δ = −π/11 · 1 handle + 2 crosscaps = N₄", focusVertex: ex1.pyramidMeta[0].qId}
        ),
        step(
          "Odd parity when m = 1: extend one band by a frustum (R = 1)",
          "When v − 8m − 11b is odd, we use one odd window W*(s/2) if m ≥ 2 (η = 1), or extend one pyramid’s band by a triangular frustum if m = 1 (R = 1). Shown here is N₃ with v = 22 (m = 1, b = 1, R = 1, K = 0, d = −π/11): 1 window, 1 lateral pyramid, 1 frustum (+3 vertices), and 1 band M(−π/11).",
          f22.model, f22.bandFaces, f22.bandVerts,
          {formula: "Every v ≥ max{8m + 11b + 2, 10(g − 2)} occurs, in particular every v ≥ 11g", focusVertex: 0}
        )
      ]
    };
  }

  // --- Companion / Appendix routes ---
  function drillingPath(windowModel, drilledModel) {
    const n = drilledModel.parameters.tunnel_sides;
    const firstRim = windowModel.vertices.length;
    const upper = Array.from({length: n}, (_, i) => firstRim + i);
    const lower = upper.map(i => i + n);
    const rimVertices = [...upper, ...lower];
    const tubeStart = drilledModel.faces.length - n;
    const tubeFaces = Array.from({length: n}, (_, i) => tubeStart + i);
    const closedFaces = [...drilledModel.faces.slice(0, tubeStart), upper, lower.slice().reverse()];
    const capModel = intermediate("octagonal_mouths", "Marked octagonal discs",
      drilledModel.vertices, closedFaces, windowModel.genus, undefined, {targetDefect: -Math.PI / 4});
    return {
      id: "drilling",
      group: "appendices",
      title: "§3.1 · Octagonal drilling (companion example)",
      reference: "§3.1 · Lemma 3.1 (companion n = 8 model)",
      summary: "Drill an octagonal tunnel (n = 8 = −16/(−2)) through the 16-vertex genus-two window surface.",
      steps: [
        step(
          "Choose the drilling axis",
          "Begin with the genus-two, 16-vertex window surface (defect −π/4). The vertical segment through the centres of its horizontal caps misses the rest of the surface and is perpendicular to both caps.",
          windowModel, [0, 1], [],
          {formula: "n = −|V| / χ = −16 / (−2) = 8", focusVertex: 0}
        ),
        step(
          "Mark two regular octagonal discs",
          "Subdivide each cap around a regular octagon of radius 0.2 perpendicular to the axis. The 16 new rim vertices currently have defect 0 and the genus remains 2.",
          capModel, [tubeStart, tubeStart + 1], rimVertices,
          {formula: "k_disc = 2π/8 = π/4 at each rim vertex", focusVertex: 16, targetDefect: -Math.PI / 4}
        ),
        step(
          "Replace the discs by the octagonal tunnel",
          "Remove both octagonal interiors and insert the eight rectangular walls. By Lemma 3.1, each rim vertex acquires defect 0 − π/4 = −π/4, giving genus 3 with 32 vertices.",
          drilledModel, tubeFaces, rimVertices,
          {formula: "δ_new = 0 − 2π/8 = −π/4 · ΔV = +16, Δχ = −2", focusVertex: 16}
        )
      ]
    };
  }

  function subdivideTriangle(base, faceIndex, title) {
    const triangle = base.faces[faceIndex];
    const centre = [0, 1, 2].map(axis =>
      triangle.reduce((sum, vertex) => sum + base.vertices[vertex][axis], 0) / 3
    );
    const vertex = base.vertices.length;
    const faces = base.faces.slice();
    const subfaces = triangle.map((v, i) => [v, triangle[(i + 1) % 3], vertex]);
    faces.splice(faceIndex, 1, ...subfaces);
    return {
      model: intermediate("subdivided_flat_torus_" + (vertex + 1), title,
        [...base.vertices, centre], faces, base.genus, 0, {orientable: base.orientable}),
      changedFaces: [faceIndex, faceIndex + 1, faceIndex + 2],
      changedVertices: [vertex]
    };
  }

  function vertexPath(torus) {
    const firstFace = 12;
    const first = subdivideTriangle(torus, firstFace, "Ten-vertex flat torus");
    const second = subdivideTriangle(first.model, 7, "Eleven-vertex flat torus");
    return {
      id: "vertices",
      group: "appendices",
      title: "App. B · Nine-vertex flat torus & face subdivisions",
      reference: "§1 · Appendix B, Figure 10",
      summary: "Build a flat torus by symmetry alone, then insert zero-defect interior vertices to reach any v ≥ 9.",
      steps: [
        step(
          "Nine-vertex embedded flat torus (Appendix B)",
          "Three equilateral rings at heights 0, 1/2, 1 twisted by θ = π/4 are joined in cyclic order 1, 3, 2, 1 by three symmetric annuli (Figure 10). Each annulus is vertex-transitive with χ = 0, so its boundary turning vanishes by Lemma 2.4(i) and the torus is flat. Use the Slice tool to see the nested hexagonal sections.",
          torus, [firstFace], [],
          {formula: "Each annulus: χ = 0, transitive on 6 rim vertices ⇒ k = 0", focusVertex: 0}
        ),
        step(
          "Insert a flat vertex in a triangle",
          "Place a vertex at the centroid of a triangular face and join it to its three corners. The new vertex has angle sum 2π (defect 0), and existing corner angles are preserved.",
          first.model, first.changedFaces, first.changedVertices,
          {formula: "ΔV = +1, ΔE = +3, ΔF = +2 · All defects remain 0", focusVertex: first.changedVertices[0]}
        ),
        step(
          "Repeat to reach any count v ≥ 9",
          "Subdividing a second triangle gives 11 flat vertices. On surfaces with χ = 0 (torus and Klein bottle), interior subdivisions realise every vertex count above the starting model.",
          second.model, second.changedFaces, second.changedVertices,
          {formula: "All 11 vertices: δ = 0 · Embedded flat torus", focusVertex: second.changedVertices[0]}
        )
      ]
    };
  }

  // --- Master on-demand 3D CCP & 2D Plan Synthesiser for Find a CCP ---
  const maxLiveVertices = 220;
  function synthesize(orientable, g, v, options = {}) {
    if (!Number.isSafeInteger(g) || !Number.isSafeInteger(v) || g < (orientable ? 0 : 1) || v < 4 || v > maxLiveVertices) return null;
    const bandModel = options.bandModel === "legacy" ? "legacy" : "current";
    try {
      if (orientable) {
        if (g === 0 && v >= 4) {
          const n = v - 1;
          const d = (4 * Math.PI) / v;
          const apexAng = (2 * Math.PI - d) / n;
          const lEdge = Math.sin(Math.PI / n) / Math.sin(0.5 * apexAng);
          const h = Math.sqrt(Math.max(0, lEdge * lEdge - 1));
          const V = Array.from({length: n}, (_, j) => [Math.cos((2 * Math.PI * j) / n), Math.sin((2 * Math.PI * j) / n), 0]);
          V.push([0, 0, h]);
          const F = [
            Array.from({length: n}, (_, j) => n - 1 - j),
            ...Array.from({length: n}, (_, j) => [j, (j + 1) % n, n])
          ];
          const poly = V.slice(0, n).map(p => [p[0], p[1]]);
          return {
            model: intermediate(`embedded_orientable_g0_v${v}_pyramid`, `Right pyramid over a regular ${n}-gon (${v} vertices)`, V, F, 0, d, {source: "§3.3 · Theorem 1.2(i)"}),
            plan2d: {
              kind: "sphere-pyramid", g: 0, v, n, h, poly,
              caption: `Plan view of the right pyramid over a regular ${n}-gon (height h ≈ ${h.toFixed(3)}): apex and all ${n} base vertices share defect 4π/${v}.`
            }
          };
        }
        if (g === 1 && v >= 9) {
          const V = [];
          for (const [ang, z] of [[0, 0], [Math.PI / 8, 0.5], [Math.PI / 4, 1]]) {
            for (let j = 0; j < 3; j++) {
              const ph = ang + (2 * Math.PI * j) / 3;
              V.push([Math.cos(ph), Math.sin(ph), z]);
            }
          }
          const F = [];
          for (const [p, q] of [[0, 2], [2, 1], [1, 0]]) {
            for (let j = 0; j < 3; j++) {
              const k = (j + 1) % 3;
              F.push([3 * p + j, 3 * p + k, 3 * q + k], [3 * p + j, 3 * q + j, 3 * q + k]);
            }
          }
          let cur = intermediate("embedded_orientable_g1_v9_flat_torus", "Nine-vertex flat torus", V, F, 1, 0, {source: "Appendix B · Figure 10"});
          for (let addIdx = 0; addIdx < v - 9; addIdx++) {
            // Subdivide largest-area triangle to keep triangles well-shaped
            let bestF = 0, bestA = -1;
            cur.faces.forEach((f, fi) => {
              const a = norm(cross(sub(cur.vertices[f[1]], cur.vertices[f[0]]), sub(cur.vertices[f[2]], cur.vertices[f[0]])));
              if (a > bestA) { bestA = a; bestF = fi; }
            });
            cur = subdivideTriangle(cur, bestF, `Embedded flat torus (${10 + addIdx} vertices)`).model;
          }
          cur.name = `embedded_orientable_g1_v${v}_flat_torus`;
          return {model: cur, plan2d: null};
        }
        if (g >= 3 && v === 6 * (g - 1) && g <= 25) {
          return {model: buildLeopoldDrilled(g), plan2d: null};
        }
        if (g >= 2 && v >= 8 * g) {
          return synthesizeOrientableSpectrum(g, v);
        }
        return null;
      }

      // Non-orientable
      if (g === 1 && v >= 9) {
        return {model: buildProjectiveSpectrum(v, bandModel).closed, plan2d: null};
      }
      if (g === 2 && v >= 15) {
        const bandFlat = getBand(0, bandModel, 0.48);
        const V = [...bandFlat.vertices, ...bandFlat.vertices.slice(3).map(([x, y, z]) => [x, y, -z])];
        const F = [...bandFlat.faces, ...bandFlat.faces.map(f => f.map(i => i < 3 ? i : i + 6))];
        let cur = intermediate("immersed_nonorientable_g2_v15_klein", "Flat Klein bottle (15 vertices)", V, F, 2, 0, {orientable: false, source: "§4.1 · Corollary 4.3"});
        for (let addIdx = 0; addIdx < v - 15; addIdx++) {
          let bestF = 0, bestA = -1;
          cur.faces.forEach((f, fi) => {
            const a = norm(cross(sub(cur.vertices[f[1]], cur.vertices[f[0]]), sub(cur.vertices[f[2]], cur.vertices[f[0]])));
            if (a > bestA) { bestA = a; bestF = fi; }
          });
          cur = subdivideTriangle(cur, bestF, `Flat Klein bottle (${16 + addIdx} vertices)`).model;
        }
        cur.name = `immersed_nonorientable_g2_v${v}_klein`;
        return {model: cur, plan2d: null};
      }
      if (g >= 3 && v === 9 * g && g <= 24) {
        return {model: buildCupolaImmersion(g, bandModel).attachCount(g).model, plan2d: null};
      }
      if (g >= 5 && v === 9 * (g - 2) && g <= 26) {
        return {model: buildFaceCrosscaps(g, bandModel).closed, plan2d: null};
      }
      if (g >= 8 && g % 2 === 0 && v === 3 * (g - 2) && g <= 42) {
        return {model: buildMirrorDrilling(g), plan2d: null};
      }
      if (g >= 3) {
        const b = g % 2 === 1 ? 1 : 2, m = (g - b) / 2;
        if (v >= Math.max(8 * m + 11 * b + 2, 10 * (g - 2))) {
          const res = synthesizeNonorientableSpectrum(g, v, bandModel);
          if (res) return {model: res.model, plan2d: res.plan2d};
        }
      }
    } catch (err) {
      console.warn("Live CCP synthesis skipped:", err);
    }
    return null;
  }

  function list(modelMap, options = {}) {
    const bandModel = options.bandModel === "legacy" ? "legacy" : "current";
    const get = name => modelMap instanceof Map ? modelMap.get(name) : modelMap[name];
    const windowModel = get(models.windows);
    return [
      leopoldDrillingPath(),
      windowPath(windowModel),
      oddWindowPath(windowModel),
      cornerReplacement25Path(),
      mobiusBandPath(bandModel),
      convexCorePath(bandModel),
      faceCrosscapPath(bandModel),
      mirrorDrillingPath(),
      projectiveFrustaPath(bandModel),
      windowPyramidsPath(bandModel),
      drillingPath(windowModel, get(models.drilled)),
      vertexPath(get(models.torus))
    ];
  }

  function extraModels(routes) {
    const seen = new Set();
    const out = [];
    for (const route of routes) {
      for (const s of route.steps) {
        const m = s.model;
        if (!m || m.isPiece || !Number.isFinite(m.expected_defect)) continue;
        if (!m.name.startsWith("embedded_") && !m.name.startsWith("immersed_")) continue;
        if (seen.has(m.name)) continue;
        seen.add(m.name);
        out.push(m);
      }
    }
    return out;
  }

  return {list, extraModels, synthesize, maxLiveVertices, solveAppendixABand, solveLegacyBand, solveOddWindow};
})();
