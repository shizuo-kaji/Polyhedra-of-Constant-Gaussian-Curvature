// Step meshes and current-paper constructions built from exact coordinates
// and oriented polygon cycles matching the manuscript.
const Constructions = (() => {
  const S3 = Math.sqrt(3);
  const models = {
    windows: "embedded_orientable_g2_v16_windows",
    drilled: "embedded_orientable_g3_v32_drilled_windows",
    torus: "embedded_orientable_g1_v9_flat_torus"
  };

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
  function solveAppendixABand(d, h = 0.45) {
    const key = d.toFixed(12) + ":" + h.toFixed(4);
    if (bandCache.has(key)) return bandCache.get(key);
    const theta = Math.PI / 6 - d / 2;
    const tau = S3 * Math.tan(theta);
    let p = 0.5 * (11 + 5 * tau), q = 0.5 * (1 + 3 * tau);
    const steps = Math.max(1, Math.ceil(h / 0.05));
    const eps = 1e-7;
    for (let s = 1; s <= steps; s++) {
      const hs = (h * s) / steps;
      for (let iter = 0; iter < 18; iter++) {
        const [f0, g0] = bandDefectPair(p, q, hs);
        const r0 = f0 - d, r1 = g0 - d;
        if (Math.max(Math.abs(r0), Math.abs(r1)) < 1e-13) break;
        const [fp, gp] = bandDefectPair(p + eps, q, hs);
        const [fq, gq] = bandDefectPair(p, q + eps, hs);
        const a11 = (fp - f0) / eps, a12 = (fq - f0) / eps;
        const a21 = (gp - g0) / eps, a22 = (gq - g0) / eps;
        const det = a11 * a22 - a12 * a21;
        p -= (a22 * r0 - a12 * r1) / det;
        q -= (-a21 * r0 + a11 * r1) / det;
      }
    }
    const mesh = mobiusPQH(p, q, h);
    const res = {...mesh, p, q, h, d};
    bandCache.set(key, res);
    return res;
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
    const step = 1e-7;
    let best = null;
    for (const [b0, z0] of guesses) {
      let b = b0, z = z0;
      for (let iter = 0; iter < 40; iter++) {
        const [f0, g0] = legacyDefectPair(b, z, eps);
        const r0 = f0 - d, r1 = g0 - d;
        const err = Math.max(Math.abs(r0), Math.abs(r1));
        if (err < 1e-13) { best = {b, z, err}; break; }
        const [fb, gb] = legacyDefectPair(b + step, z, eps);
        const [fz, gz] = legacyDefectPair(b, z + step, eps);
        const a11 = (fb - f0) / step, a12 = (fz - f0) / step;
        const a21 = (gb - g0) / step, a22 = (gz - g0) / step;
        const det = a11 * a22 - a12 * a21;
        if (Math.abs(det) < 1e-18) break;
        let db = (a22 * r0 - a12 * r1) / det;
        let dz = (-a21 * r0 + a11 * r1) / det;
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

  // --- §3.1: Leopold's 12-vertex genus-3 polyhedron + triangular drilling (Theorem 3.2) ---
  function leopoldData() {
    const vertices = [
      [1, 2, 6], [-2, 6, -1], [-6, -1, 2], [6, 1, 2], [-1, -2, 6], [2, -6, -1],
      [1, -2, -6], [-2, -6, 1], [-6, 1, -2], [-1, 2, -6], [2, 6, 1], [6, -1, -2]
    ];
    const faces = [
      [0, 1, 2], [10, 1, 0], [0, 2, 4], [4, 3, 0], [0, 3, 6], [0, 6, 11], [0, 7, 10], [11, 7, 0],
      [8, 2, 1], [6, 3, 1], [1, 3, 8], [1, 5, 6], [9, 5, 1], [10, 9, 1], [9, 4, 2], [2, 5, 9],
      [11, 5, 2], [8, 7, 2], [2, 7, 11], [3, 4, 5], [3, 5, 11], [10, 8, 3], [11, 10, 3], [7, 5, 4],
      [10, 7, 4], [9, 8, 4], [4, 8, 10], [7, 6, 5], [6, 7, 8], [6, 8, 9], [6, 9, 11], [9, 10, 11]
    ];
    return {vertices, faces, fA: 0, fB: 26};
  }

  function leopoldDrillingPath() {
    const {vertices, faces, fA, fB} = leopoldData();
    const base = intermediate(
      "embedded_orientable_g3_v12_leopold",
      "Leopold’s genus-three polyhedron",
      vertices, faces, 3, -2 * Math.PI / 3,
      {source: "§3.1 · Figure 1, Theorem 3.2"}
    );
    const cA = scale(add(add(vertices[0], vertices[1]), vertices[2]), 1 / 3);
    const cB = scale(add(add(vertices[4], vertices[8]), vertices[10]), 1 / 3);
    const axis = unit(sub(cB, cA));
    const uDir = unit(sub(vertices[0], cA));
    const wDir = cross(axis, uDir);
    const sortCyclic = (idxs, c) => [...idxs].sort((i, j) => {
      const ai = (Math.atan2(dot(sub(vertices[i], c), wDir), dot(sub(vertices[i], c), uDir)) + 2 * Math.PI) % (2 * Math.PI);
      const aj = (Math.atan2(dot(sub(vertices[j], c), wDir), dot(sub(vertices[j], c), uDir)) + 2 * Math.PI) % (2 * Math.PI);
      return ai - aj;
    });
    const outerA = sortCyclic(faces[fA], cA);
    const outerB = sortCyclic(faces[fB], cB);
    const r = 1.2;
    const ringA = [0, 1, 2].map(j => add(cA, add(scale(uDir, r * Math.cos(2 * Math.PI * j / 3)), scale(wDir, r * Math.sin(2 * Math.PI * j / 3)))));
    const ringB = [0, 1, 2].map(j => add(cB, add(scale(uDir, r * Math.cos(2 * Math.PI * j / 3)), scale(wDir, r * Math.sin(2 * Math.PI * j / 3)))));
    const v18 = [...vertices, ...ringA, ...ringB];
    const retained = faces.filter((_, i) => i !== fA && i !== fB);
    const surround = [];
    for (let j = 0; j < 3; j++) {
      const k = (j + 1) % 3;
      surround.push([outerA[j], outerA[k], 12 + k, 12 + j]);
      surround.push([outerB[j], outerB[k], 15 + k, 15 + j]);
    }
    const capFaces = [...retained, ...surround, [12, 13, 14], [17, 16, 15]];
    const marked = intermediate(
      "leopold_marked_triangles", "Marked parallel triangles on Leopold’s polyhedron",
      v18, capFaces, 3, undefined, {targetDefect: -2 * Math.PI / 3}
    );
    const tunnelWalls = [0, 1, 2].map(j => [12 + j, 12 + (j + 1) % 3, 15 + (j + 1) % 3, 15 + j]);
    const drilled = intermediate(
      "embedded_orientable_g4_v18_leopold_drilling",
      "Triangularly drilled Leopold polyhedron",
      v18, [...retained, ...surround, ...tunnelWalls], 4, -2 * Math.PI / 3,
      {source: "§3.1 · Theorem 3.2"}
    );
    const rimVerts = [12, 13, 14, 15, 16, 17];
    const wallStart = retained.length + surround.length;
    return {
      id: "leopold-drilling",
      group: "orientable",
      title: "§3.1 · Triangular drilling on Leopold’s polyhedron",
      reference: "§3.1 · Lemma 3.1, Theorem 3.2, Figure 1",
      summary: "Drill triangular tunnels parallel to a threefold axis to obtain 6(g − 1) vertices for all g ≥ 3.",
      steps: [
        step(
          "Identify two invariant parallel faces",
          "Start with Leopold’s twelve-vertex embedded genus-three polyhedron. The tetrahedral rotation group T acts transitively on its vertices, giving common defect 2π(−4)/12 = −2π/3. An order-three rotation fixes no vertex or edge, so its axis pierces two parallel invariant triangles (highlighted) perpendicularly at their centroids.",
          base, [fA, fB], [],
          {formula: "δ = 2πχ / |V| = 2π(−4) / 12 = −2π/3", focusVertex: 0}
        ),
        step(
          "Mark two narrow equilateral discs",
          "Subdivide each invariant triangle around a small concentric equilateral triangle perpendicular to the drilling segment. Because the discs stay inside the two planar faces, all six new rim vertices currently have defect 0 and the genus remains 3.",
          marked, [wallStart, wallStart + 1], rimVerts,
          {formula: "k_disc = 2π/3 at each of the 6 rim vertices; δ_old = 0", focusVertex: 12, targetDefect: -2 * Math.PI / 3}
        ),
        step(
          "Insert the triangular tunnel wall",
          "Remove both triangular interiors and insert the three rectangular walls of the triangular prism. Each rim vertex loses turning 2π/3 and gains 0 from the wall, so by equation (3) all 18 vertices have defect −2π/3. Drilling g − 3 disjoint parallel tunnels yields genus g with 6(g − 1) vertices.",
          drilled, [wallStart, wallStart + 1, wallStart + 2], rimVerts,
          {formula: "δ_new = 0 + (0 − 2π/3) = −2π/3 · ΔV = +6, Δχ = −2", focusVertex: 12}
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
          "Shrink an isosceles opening triangle Δ (base 2, base angles a = π/8) at mid-height by factor 1 − s with s = ½ sin a. Click the blue rim vertices and interior waist vertices (v5, v6) in Vertex-defect mode: by Lemma 3.3, the apices have turning 0, the four base corners have turning a = π/8, and the two waist vertices have defect −2a = −π/4.",
          piece, [0, 1, 2, 3], [4, 5],
          {formula: "χ = 0 · Σ k = 2(0) + 4(a) + 2(−2a) = 0", focusVertex: 4, targetDefect: -Math.PI / 4}
        ),
        step(
          "Insert the first window W(π/8)",
          "Cut matching triangular openings along one side of the prism and glue W(π/8) along the blue rims. By equation (4), each prism corner at the window side drops from ε = π/2 to ε − (π − 2a) = −π/4, matching the two apices and two waist vertices. The four untouched corners on the opposite side still have defect +π/2.",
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

  function standaloneOddWindowPiece(a) {
    const {u, b, t, h} = solveOddWindow(a);
    // Scaled by 1/b with base edge along x = 0, apex at x = -t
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
      {source: "§3.3 · Lemma 3.5, Theorem 1.2(i)"}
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
          "By Lemma 3.5, taking base angle 2a and pulling the inner vertical edge inward creates three waist vertices (v5, v6, v9), each of defect −2a. Click any vertex in Vertex-defect mode: the four base corners have turning a/2 and the two apices have turning 2a.",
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

  // --- §3.3: Corner replacement in 3D (Figure 4(c), g = 3, v = 25) ---
  function cornerReplacement25Path() {
    const a = 4 * Math.PI / 25;
    const {u, b, t, h} = solveOddWindow(a);
    const angs = [0, 7, 16, 25, 34, 43].map(k => (k * Math.PI) / 25);
    const dirs = angs.map(th => [Math.cos(th), Math.sin(th)]);
    const L0 = 2, S1 = 2, Lord = 2;
    const S3len = 2 + 2 * S1 * Math.cos(7 * Math.PI / 25) + 2 * Lord * Math.cos(16 * Math.PI / 25);
    const lens = [L0, S1, Lord, S3len, Lord, S1];
    const P = [[0, 0]];
    for (let i = 0; i < 5; i++) P.push([P[i][0] + lens[i] * dirs[i][0], P[i][1] + lens[i] * dirs[i][1]]);
    const cx = P.reduce((s, p) => s + p[0], 0) / 6;
    const cy = P.reduce((s, p) => s + p[1], 0) / 6;
    const poly = P.map(p => [p[0] - cx, p[1] - cy]);

    function buildHexStage(useOrd, useOdd) {
      const V = [];
      for (const z of [h, -h]) for (const p of poly) V.push([p[0], p[1], z]);
      const topCap = [], botCap = [], faces = [];
      const changedFaces = [], changedVertices = [];
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        topCap.push(i); botCap.push(6 + i);
        if (useOrd && (i === 2 || i === 4)) {
          const A = poly[i], B = poly[j];
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
          const ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L;
          const nx = -uy, ny = ux;
          const s = (h * Math.sin(a)) / L;
          const C = [(A[0] + B[0]) / 2 + 0.5 * L * Math.tan(a) * nx, (A[1] + B[1]) / 2 + 0.5 * L * Math.tan(a) * ny];
          const WA = [A[0] + s * (C[0] - A[0]), A[1] + s * (C[1] - A[1])];
          const WB = [B[0] + s * (C[0] - B[0]), B[1] + s * (C[1] - B[1])];
          const ct = V.length; V.push([C[0], C[1], h]);
          const cb = V.length; V.push([C[0], C[1], -h]);
          const wa = V.length; V.push([WA[0], WA[1], 0]);
          const wb = V.length; V.push([WB[0], WB[1], 0]);
          topCap.push(ct); botCap.push(cb);
          if (!useOdd) changedVertices.push(ct, cb, wa, wb);
          const fStart = faces.length + 2;
          faces.push(
            [i, ct, cb, 6 + i, wa], [j, ct, cb, 6 + j, wb],
            [i, j, wb, wa], [6 + i, 6 + j, wb, wa], [i, 6 + i, 6 + j, j]
          );
          if (!useOdd) changedFaces.push(fStart, fStart + 1, fStart + 2, fStart + 3);
        } else if (useOdd && i === 0) {
          const A = poly[i], B = poly[j];
          const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
          const ux = (B[0] - A[0]) / 2, uy = (B[1] - A[1]) / 2;
          const nx = -uy, ny = ux;
          const C = [M[0] + t * nx, M[1] + t * ny];
          const V1 = [C[0] - (t / b) * nx - (1 / b) * ux, C[1] - (t / b) * ny - (1 / b) * uy];
          const V2 = [C[0] - (t / b) * nx + (1 / b) * ux, C[1] - (t / b) * ny + (1 / b) * uy];
          const W = [C[0] - (u / b) * nx, C[1] - (u / b) * ny];
          const ct = V.length; V.push([C[0], C[1], h]);
          const cb = V.length; V.push([C[0], C[1], -h]);
          const v1 = V.length; V.push([V1[0], V1[1], 0]);
          const v2 = V.length; V.push([V2[0], V2[1], 0]);
          const wId = V.length; V.push([W[0], W[1], 0]);
          topCap.push(ct); botCap.push(cb);
          changedVertices.push(ct, cb, v1, v2, wId);
          const fStart = faces.length + 2;
          faces.push(
            [i, 6 + i, 6 + j, j],
            [i, j, v2, v1], [6 + i, 6 + j, v2, v1],
            [ct, i, v1], [ct, v1, wId], [ct, wId, v2], [ct, v2, j],
            [cb, 6 + i, v1], [cb, v1, wId], [cb, wId, v2], [cb, v2, 6 + j]
          );
          for (let k = 1; k < 11; k++) changedFaces.push(fStart + k);
        } else {
          faces.push([i, 6 + i, 6 + j, j]);
        }
      }
      const allFaces = [topCap, [...botCap].reverse(), ...faces];
      const genus = (useOrd ? 2 : 0) + (useOdd ? 1 : 0);
      const isComplete = useOrd && useOdd;
      const model = intermediate(
        isComplete ? "embedded_orientable_g3_v25_corner_replacement" : "hex_prism_25_stage_" + genus,
        isComplete ? "Genus-three 25-vertex prism (Figure 4c)" : (genus === 0 ? "Truncated hexagonal prism base" : "Two ordinary windows inserted"),
        V, allFaces, genus, isComplete ? -2 * a : undefined,
        {targetDefect: -2 * a, source: "§3.3 · Figure 4(c), Theorem 1.2(i)"}
      );
      return {model, changedFaces, changedVertices};
    }

    const s0 = buildHexStage(false, false);
    const s1 = buildHexStage(true, false);
    const s2 = buildHexStage(true, true);
    return {
      id: "corner-replacement-25",
      group: "orientable",
      title: "§3.3 · Corner replacement in 3D (g = 3, v = 25)",
      reference: "§2.2 Lemma 2.5 · §3.3 Lemma 3.6, Figure 4(c), Theorem 1.2(i)",
      summary: "Truncate an auxiliary triangle to a hexagonal prism base and insert two W(a) plus one W*(a).",
      steps: [
        step(
          "Truncate the auxiliary triangle (Lemma 2.5)",
          "For g = 3, v = 25 (K = 0, η = 1), we set a = 4π/25. The three window-arc turns are 18π/25, 18π/25 and 14π/25 (Figure 4c), forming an isosceles triangle. Truncating its three corners gives a hexagonal prism base with turns 9π/25 at the two ordinary-window sides and 7π/25 at the odd-window side.",
          s0.model, [2, 4, 6], [],
          {formula: "Auxiliary turns: 18π/25 + 18π/25 + 14π/25 = 2π", focusVertex: 0, targetDefect: -2 * a}
        ),
        step(
          "Insert the two ordinary windows W(4π/25)",
          "Insert W(4π/25) on the two upper truncated sides (each adding 4 vertices). At their four base endpoints, the defect drops from 9π/25 to 9π/25 − (π − 8π/25) = −8π/25, matching their apices and waist vertices.",
          s1.model, s1.changedFaces, s1.changedVertices,
          {formula: "δ = 9π/25 − 17π/25 = −8π/25 on 16 of 20 vertices", focusVertex: 12, targetDefect: -2 * a}
        ),
        step(
          "Insert the odd window W*(4π/25)",
          "Insert W*(4π/25) on the bottom truncated side (length 2, adding 5 vertices). Its four base endpoints drop from 7π/25 to 7π/25 − (π − 10π/25) = −8π/25. All 12 + 4 + 4 + 5 = 25 vertices now share defect −8π/25.",
          s2.model, s2.changedFaces, s2.changedVertices,
          {formula: "All 25 vertices: δ = −8π/25 · Embedded genus 3", focusVertex: 24}
        )
      ]
    };
  }

  // --- §4.1 & Appendix A: Möbius band M(p,q,h) (or legacy M_alt(b,z,ε)), RP^2 (9v) and Klein bottle (15v) ---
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
      {orientable: false, source: isLegacy ? "Previous parameterisation · M_alt(b, z, ε)" : "§4.1 Corollary 4.3 · Appendix A"}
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
        : "§4.1 Lemma 4.1, Lemma 4.2, Corollary 4.3 · Appendix A, Figure 7",
      summary: isLegacy
        ? "Alternative band M_alt(b, z, ε) from the earlier parameterisation (verified in scripts/verify_mobius_links.py --band legacy)."
        : "Construct the threefold-symmetric band M(p, q, h) from its flat limit h = 0, then cap or double it.",
      steps: [
        step(
          isLegacy ? "Near-singular perturbation ε → 0 (M_alt)" : "The flat limit h → 0 (Appendix A)",
          isLegacy
            ? "In the earlier parameterisation M_alt(b, z, ε), the rim A_i is fixed on the unit circle while B_0 = (b, −b/√3, √z) and C_0 is perturbed by ε > 0 from the singular edge-sharing limit ε = 0 (here ε = 0.0005)."
            : "Fix the horizontal positions of the two interior triples B_i, C_i and move the boundary triangle A_i = ρ^i(p, q/√3, 0). At h = 0 all face angles lie in the plane and δ_B = π/3 − 2θ_b, δ_C = π/3 − 2θ_c can be prescribed independently (here h = 0.03 shows the near-flat geometry).",
          flatModel, [], [0, 1, 2],
          {
            formula: isLegacy ? "0 < b < 2, z > 0, 0 < ε/(1+b) < 2b/3 (verify_mobius_links.py --band legacy)" : "At h = 0: δ_B = π/3 − 2θ_b, δ_C = π/3 − 2θ_c (Eq. 10)",
            focusVertex: 3, targetDefect: dRP2
          }
        ),
        step(
          isLegacy ? "Perturbed immersed band M_alt(2π/9)" : "Raise the interior vertices: immersed M(2π/9)",
          isLegacy
            ? `With ε = 0.01 (${paramTag}), the sheets separate into a locally injective immersion certified symbolically by scripts/verify_mobius_links.py --band legacy. All 6 interior vertices have δ = 2π/9 and the 3 blue rim vertices have turning k = −4π/9.`
            : `Raising B_i to height 4h and C_i to 5h (${paramTag}) separates the sheets into an immersion whenever |q| < min{p, 5} (Lemma A.1). Click any interior vertex (v4–v9) to see δ = 2π/9, and any blue rim vertex (v1–v3) to see turning k = −2d = −4π/9.`,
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

  // --- §4.2: Convex core S_3 -> N_3 (27 vertices, Lemma 4.4, Theorem 4.5, Figure 5) ---
  function convexCorePath(bandModel = "current") {
    const g = 3;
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
    const baseFaces = [
      [0, 3, 6],
      [1, 2, 4, 5, 7, 8],
      [0, 3, 4, 2], [3, 6, 7, 5], [6, 0, 1, 8]
    ];
    const holes = [[0, 1, 2], [3, 4, 5], [6, 7, 8]];

    const closedCore = intermediate(
      "convex_core_S3", "Convex core S₃ (triangular cupola)",
      coreVerts, [...baseFaces, ...holes], 0, 4 * Math.PI / 9,
      {orientable: true, source: "§4.2 · Lemma 4.4, Figure 5"}
    );
    const d3 = -2 * Math.PI / 27;
    const puncturedCore = intermediate(
      "piece_punctured_S3", "Punctured core S₃ (three triangular holes)",
      coreVerts, baseFaces, 0, undefined,
      {orientable: true, isPiece: true, targetDefect: d3}
    );

    const band = getBand(d3, bandModel, 0.45);
    const centre = scale(coreVerts.reduce((acc, v) => add(acc, v), [0, 0, 0]), 1 / coreVerts.length);
    function attachCount(count) {
      const V = coreVerts.map(v => [...v]);
      const F = baseFaces.map(f => [...f]);
      let changedF = [], changedV = [];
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
      const complete = count === 3;
      const model = intermediate(
        complete ? "immersed_nonorientable_g3_v27_appendixA_core" : "core_S3_one_band",
        complete ? "N₃ on convex core S₃ (27 vertices)" : "Core S₃ with one band attached",
        V, F, count, complete ? d3 : undefined,
        {orientable: false, isPiece: !complete, targetDefect: d3, source: "§4.2 · Theorem 4.5"}
      );
      return {model, changedF, changedV};
    }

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
          "Place a regular 3-gon above a regular 6-gon so that the lateral facets alternate between 3 equilateral triangles (highlighted) and 3 isosceles trapezoids with upper angle γ = (π + π/3)/3 = 4π/9. Every vertex has the same defect 4π/9, and the three triangles partition all 9 vertices.",
          closedCore, [5, 6, 7], [],
          {formula: "Upper angle sum = (π − 2x) + 2γ = (π − x) + (π − γ) + 0", focusVertex: 0}
        ),
        step(
          "Remove the three equilateral triangles",
          "Delete the interiors of the three highlighted triangles. Every vertex now lies on a blue triangular rim and loses interior angle π/3. By the Gauss–Bonnet theorem (χ = −1), all 9 boundary vertices share turning k_core = 2π(−1)/9 = −2π/9 = 3d₃.",
          puncturedCore, [], [0, 1, 2, 3, 4, 5, 6, 7, 8],
          {formula: "χ = −1 · k_core = −2π/9 = 3d₃ where d₃ = −2π/27", focusVertex: 0, targetDefect: d3}
        ),
        step(
          "Attach the first Möbius band M(−2π/27)",
          "Glue a scaled copy of M(−2π/27) to the first triangular rim on the exterior side of its supporting plane (Lemma 4.2). Its six interior vertices have defect d₃, and at the three seam vertices k_core + k_band = 3d₃ − 2d₃ = d₃ = −2π/27.",
          oneBand.model, oneBand.changedF, oneBand.changedV,
          {formula: "Seam defect = 3d₃ + (−2d₃) = d₃ = −2π/27", focusVertex: 0, targetDefect: d3}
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

  // --- §4.2: Face-interior crosscap (Corollary 4.6, N_5 with 27 vertices) ---
  function faceCrosscapPath(bandModel = "current") {
    const a = Math.PI / 9;
    const d = -2 * a; // -2*pi/9
    const angles = [0, Math.PI - 4 * a, 2 * (Math.PI - 4 * a), 3 * (Math.PI - 4 * a), 3 * (Math.PI - 4 * a) - 2 * a];
    const dirs = angles.map(th => [Math.cos(th), Math.sin(th)]);
    const L0 = 3.0, L2 = 2.0, L3 = 0.25, h = 0.75;
    const rhs = [
      -(L0 * dirs[0][0] + L2 * dirs[2][0] + L3 * dirs[3][0]),
      -(L0 * dirs[0][1] + L2 * dirs[2][1] + L3 * dirs[3][1])
    ];
    const det = dirs[1][0] * dirs[4][1] - dirs[1][1] * dirs[4][0];
    const L1 = (rhs[0] * dirs[4][1] - rhs[1] * dirs[4][0]) / det;
    const L4 = (dirs[1][0] * rhs[1] - dirs[1][1] * rhs[0]) / det;
    const lens = [L0, L1, L2, L3, L4];
    const P = [[0, 0]];
    for (let i = 0; i < 4; i++) P.push([P[i][0] + lens[i] * dirs[i][0], P[i][1] + lens[i] * dirs[i][1]]);
    const cx = P.reduce((s, p) => s + p[0], 0) / 5;
    const cy = P.reduce((s, p) => s + p[1], 0) / 5;
    const poly = P.map(p => [p[0] - cx, p[1] - cy]);

    const V18 = [];
    for (const z of [h, -h]) for (const p of poly) V18.push([p[0], p[1], z]);
    const topCap = [], botCap = [], sideFaces = [];
    let rectIdx = -1;
    for (let i = 0; i < 5; i++) {
      const j = (i + 1) % 5;
      topCap.push(i); botCap.push(5 + i);
      if (i === 0 || i === 2) {
        const A = poly[i], B = poly[j];
        const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        const ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L;
        const nx = -uy, ny = ux;
        const s = (h * Math.sin(a)) / L;
        const C = [(A[0] + B[0]) / 2 + 0.5 * L * Math.tan(a) * nx, (A[1] + B[1]) / 2 + 0.5 * L * Math.tan(a) * ny];
        const WA = [A[0] + s * (C[0] - A[0]), A[1] + s * (C[1] - A[1])];
        const WB = [B[0] + s * (C[0] - B[0]), B[1] + s * (C[1] - B[1])];
        const ct = V18.length; V18.push([C[0], C[1], h]);
        const cb = V18.length; V18.push([C[0], C[1], -h]);
        const wa = V18.length; V18.push([WA[0], WA[1], 0]);
        const wb = V18.length; V18.push([WB[0], WB[1], 0]);
        topCap.push(ct); botCap.push(cb);
        sideFaces.push(
          [i, ct, cb, 5 + i, wa], [j, ct, cb, 5 + j, wb],
          [i, j, wb, wa], [5 + i, 5 + j, wb, wa], [i, 5 + i, 5 + j, j]
        );
      } else {
        if (i === 1) rectIdx = sideFaces.length + 2;
        sideFaces.push([i, 5 + i, 5 + j, j]);
      }
    }
    const F18 = [topCap, [...botCap].reverse(), ...sideFaces];
    const base18 = intermediate(
      "embedded_orientable_g2_v18_two_windows_chain",
      "Embedded genus-two surface (18 vertices)",
      V18, F18, 2, d,
      {orientable: true, source: "§3.3 Theorem 1.2(i) · §4.2 Corollary 4.6"}
    );

    // Cut an equilateral triangle in the interior of side 1 rectangle [1, 6, 7, 2]
    const rect = F18[rectIdx];
    const cR = scale(rect.reduce((acc, idx) => add(acc, V18[idx]), [0, 0, 0]), 0.25);
    const uR = unit(sub(V18[2], V18[1]));
    const vR = [0, 0, 1];
    const nR = cross(uR, vR); // outward normal
    const rHole = 0.52;
    const holePts = [0, 1, 2].map(k => add(cR, add(scale(uR, rHole * Math.cos(2 * Math.PI * k / 3)), scale(vR, rHole * Math.sin(2 * Math.PI * k / 3)))));
    const rectOrd = [...rect].sort((i, j) => {
      const ai = (Math.atan2(dot(sub(V18[i], cR), vR), dot(sub(V18[i], cR), uR)) + 2 * Math.PI) % (2 * Math.PI);
      const aj = (Math.atan2(dot(sub(V18[j], cR), vR), dot(sub(V18[j], cR), uR)) + 2 * Math.PI) % (2 * Math.PI);
      return ai - aj;
    });
    const V21 = [...V18, ...holePts];
    const hIds = [18, 19, 20];
    const puncturedTris = [
      [rectOrd[0], rectOrd[1], hIds[1]],
      [rectOrd[0], hIds[1], hIds[0]],
      [rectOrd[1], rectOrd[2], hIds[1]],
      [rectOrd[2], hIds[2], hIds[1]],
      [rectOrd[2], rectOrd[3], hIds[2]],
      [rectOrd[3], hIds[0], hIds[2]],
      [rectOrd[3], rectOrd[0], hIds[0]]
    ];
    const kept = F18.filter((_, i) => i !== rectIdx);
    const F21 = [...kept, ...puncturedTris];
    const punctured = intermediate(
      "piece_g2_v18_punctured", "Punctured 18-vertex genus-two surface",
      V21, F21, 2, undefined,
      {orientable: true, isPiece: true, targetDefect: d}
    );

    const V27 = V21.map(v => [...v]);
    const F27 = F21.map(f => [...f]);
    const band = getBand(d, bandModel, 0.15);
    const {addedVerts, addedFaces} = attachBandToRim(V27, F27, hIds, nR, band);
    const closedN5 = intermediate(
      "immersed_nonorientable_g5_v27_face_crosscap",
      "N₅ from face-interior crosscap (27 vertices)",
      V27, F27, 5, d,
      {orientable: false, source: "§4.2 · Corollary 4.6"}
    );
    return {
      id: "face-crosscap",
      group: "nonorientable",
      usesBand: true,
      title: "§4.2 · Face-interior crosscap (N₅, 27 vertices)",
      reference: "§4.2 · Corollary 4.6",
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
          "Remove a small equilateral triangle from the interior of the highlighted rectangle and triangulate the punctured face without adding extra vertices. At each of the 3 new blue rim vertices, the punctured plane leaves angle 5π/3, so its boundary turning is π − 5π/3 = −2π/3 = 3(−2π/9).",
          punctured, puncturedTris.map((_, i) => kept.length + i), hIds,
          {formula: "k_hole = π − 5π/3 = −2π/3 = 3d · Existing defects unchanged", focusVertex: 18, targetDefect: d}
        ),
        step(
          "Attach M(−2π/9) on the exterior side",
          "Glue a scaled copy of M(−2π/9) along the blue rim on the outside of the face. Each attachment adds 9 vertices of defect −2π/9 and lowers χ by 1, turning orientable genus 2 into non-orientable N₅ with 27 vertices. Attaching g − 4 disjoint copies gives 9(g − 2) vertices on N_g for every g ≥ 5.",
          closedN5, addedFaces, [...hIds, ...addedVerts],
          {formula: "δ_seam = −2π/3 + 4π/9 = −2π/9 · 18 + 9(g − 4) = 9(g − 2)", focusVertex: 18}
        )
      ]
    };
  }

  // --- §4.3: Projective plane via stacked triangular frusta and caps (Proposition 4.7) ---
  function projectiveFrustaPath(bandModel = "current") {
    function buildRP2(v) {
      const d = (2 * Math.PI) / v;
      const q = Math.floor((v - 9) / 3);
      const r = (v - 9) % 3;
      const band = getBand(d, bandModel, 0.50);
      const rRim = Math.hypot(band.vertices[0][0], band.vertices[0][1]);
      // Scale band so rim circumradius is 1 and lies in z = 0, band in z > 0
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
        const nextR = curR * 0.58;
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
      // Close with r-vertex cap (rim turning c = (q+3)*d)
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
        // r === 2 ridge cap from Proposition 4.7
        function bisect(fn, lo, hi) {
          for (let it = 0; it < 60; it++) {
            const m = (lo + hi) / 2;
            if (fn(m) < 0) lo = m; else hi = m;
          }
          return (lo + hi) / 2;
        }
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
        {orientable: false, source: "§4.3 · Proposition 4.7"}
      );
      return {band, openWithFrustum, closed, capFaces, capVerts};
    }

    const b12 = buildRP2(12);
    const b13 = buildRP2(13);
    const b14 = buildRP2(14);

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
      reference: "§4.3 · Proposition 4.7, Theorem 1.2(ii)",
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
          "Attach a triangular frustum along its wider rim (opposite the band), adjusting its height so the wider rim has turning 3d = π/2. At the join, 3d − 2d = d = π/6! The narrower blue rim now has the opposite turning −3d = −π/2. Repeating q times adds 3q vertices and lowers rim turning to −(q+2)d.",
          openFrustum12, b12.openWithFrustum.frustumFaces, b12.openWithFrustum.frustumVerts,
          {formula: "Frustum j: k_wide = (j+2)d, k_narrow = −(j+2)d · ΔV = +3", focusVertex: 9, targetDefect: Math.PI / 6}
        ),
        step(
          "Remainder r = 0: flat triangle cap (v = 12)",
          "For r = 0, the remaining rim needs turning c = (q+3)d = 4d = 2π/3, which is exactly the turning of a flat equilateral triangle. Capping the narrower rim gives an immersed 12-vertex projective plane of defect π/6.",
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
          "For v = 14 (q = 1, r = 2, d = π/7), construct the symmetric two-vertex ridge cap with P above AB, Q above AC, three triangles and the trapezoid BCQP. Tuning α and β matches angle sum π − 4d at all three rim corners, forcing defect d at P and Q.",
          b14.closed, b14.capFaces, b14.capVerts,
          {formula: "3c + 2d = 2π · Ridge vertices v13, v14 have δ = π/7", focusVertex: 12}
        )
      ]
    };
  }

  // --- §4.3: Lateral pyramids, frustum, and bands on a prism (N_3, v = 36, Figure 6 & Theorem 1.2(ii)) ---
  function prismPyramidsPath(bandModel = "current") {
    const s = Math.PI / 18, d = -s;
    const c0 = Math.PI / 6 + (3 * d) / 4;
    const c1 = Math.PI / 6 + d;
    const w0 = 4 * Math.sin(Math.PI / 3 - c0);
    const w1 = 4 * Math.sin(Math.PI / 3 - c1);
    const turns = [c1 + d, 5 * c0, c0 + d, 5 * c0, c0 + d, 5 * c1];
    const angs = [0];
    for (let i = 0; i < 5; i++) angs.push(angs[i] + turns[i]);
    const dirs = angs.map(th => [Math.cos(th), Math.sin(th)]);
    const S1 = 3.0;
    const rhs = [
      -(w1 * dirs[0][0] + S1 * dirs[1][0] + w0 * dirs[2][0] + w0 * dirs[4][0]),
      -(w1 * dirs[0][1] + S1 * dirs[1][1] + w0 * dirs[2][1] + w0 * dirs[4][1])
    ];
    const det = dirs[3][0] * dirs[5][1] - dirs[3][1] * dirs[5][0];
    const S3len = (rhs[0] * dirs[5][1] - rhs[1] * dirs[5][0]) / det;
    const S5len = (dirs[3][0] * rhs[1] - dirs[3][1] * rhs[0]) / det;
    const lens = [w1, S1, w0, S3len, w0, S5len];
    const P = [[0, 0]];
    for (let i = 0; i < 5; i++) P.push([P[i][0] + lens[i] * dirs[i][0], P[i][1] + lens[i] * dirs[i][1]]);
    const cx = P.reduce((acc, p) => acc + p[0], 0) / 6;
    const cy = P.reduce((acc, p) => acc + p[1], 0) / 6;
    const poly = P.map(p => [p[0] - cx, p[1] - cy]);

    // Stage 0: height-2 hexagonal prism
    const V0 = [];
    for (const z of [1, -1]) for (const p of poly) V0.push([p[0], p[1], z]);
    const F0 = [[0, 1, 2, 3, 4, 5], [11, 10, 9, 8, 7, 6]];
    for (let i = 0; i < 6; i++) F0.push([i, 6 + i, 6 + (i + 1) % 6, (i + 1) % 6]);
    const stage0 = intermediate("prism_36_base", "Height-2 hexagonal prism (12 vertices)", V0, F0, 0, undefined, {targetDefect: d});

    // Stage 1: erect the 3 lateral pyramids of edge 2 (still closed sphere, highlight the 3 equilateral faces!)
    const V1 = V0.map(v => [...v]);
    const F1 = [[0, 1, 2, 3, 4, 5], [11, 10, 9, 8, 7, 6]];
    const eqFaces1 = [], pyrVerts = [], sideFrames = [];
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      if (i === 0 || i === 2 || i === 4) {
        const A = poly[i], B = poly[j];
        const w = Math.hypot(B[0] - A[0], B[1] - A[1]);
        const ux = (B[0] - A[0]) / w, uy = (B[1] - A[1]) / w;
        const outX = uy, outY = -ux;
        const pPyr = Math.sqrt(3 - (w * w) / 4);
        const qId = V1.length;
        pyrVerts.push(qId);
        V1.push([(A[0] + B[0]) / 2 + pPyr * outX, (A[1] + B[1]) / 2 + pPyr * outY, 0]);
        F1.push([i, j, qId], [6 + j, 6 + i, qId], [j, 6 + j, qId]);
        eqFaces1.push(F1.length);
        F1.push([i, 6 + i, qId]);
        sideFrames.push({i, j, qId, rFlag: i === 0 ? 1 : 0});
      } else {
        F1.push([i, 6 + i, 6 + j, j]);
      }
    }
    const stage1 = intermediate("prism_36_pyramids", "Three lateral pyramids erected (15 vertices)", V1, F1, 0, undefined, {targetDefect: d});

    // Stage 2: open the 3 equilateral faces and add the R = 1 triangular frustum on side 0
    const V2 = V1.map(v => [...v]);
    const eqSet = new Set(eqFaces1);
    const F2 = F1.filter((_, idx) => !eqSet.has(idx));
    const frustumFaces2 = [], frustumVerts2 = [], attachSpecs = [];
    for (const sf of sideFrames) {
      const triIds = [sf.i, 6 + sf.i, sf.qId];
      const triPts = triIds.map(id => V2[id]);
      const midT = scale(add(add(triPts[0], triPts[1]), triPts[2]), 1 / 3);
      const bPt = [poly[sf.j][0], poly[sf.j][1], 0];
      let nt = unit(cross(sub(triPts[1], triPts[0]), sub(triPts[2], triPts[0])));
      if (dot(nt, sub(bPt, midT)) > 0) nt = scale(nt, -1);
      const uT = sub(triPts[0], midT);
      const rTri = norm(uT);
      const uHat = scale(uT, 1 / rTri);
      let vHat = cross(nt, uHat);
      if (dot(sub(triPts[1], midT), vHat) < 0) vHat = scale(vHat, -1);

      if (sf.rFlag === 1) {
        const rNarrow = 0.65 * rTri;
        const hf = frustumHeight(rTri, rNarrow, -3 * d);
        const nIds = [];
        for (let k = 0; k < 3; k++) {
          const ang = (2 * Math.PI * k) / 3;
          const pt = add(add(midT, scale(nt, hf)), add(scale(uHat, rNarrow * Math.cos(ang)), scale(vHat, rNarrow * Math.sin(ang))));
          nIds.push(V2.length); frustumVerts2.push(V2.length); V2.push(pt);
        }
        for (let k = 0; k < 3; k++) {
          const kn = (k + 1) % 3;
          frustumFaces2.push(F2.length);
          F2.push([triIds[k], triIds[kn], nIds[kn], nIds[k]]);
        }
        attachSpecs.push({rimIds: nIds, normal: nt});
      } else {
        attachSpecs.push({rimIds: triIds, normal: nt});
      }
    }
    const stage2 = intermediate(
      "piece_prism_36_open", "Punctured pyramids with one triangular frustum (18 vertices)",
      V2, F2, 0, undefined, {orientable: true, isPiece: true, targetDefect: d}
    );

    // Stage 3: attach 3 copies of M(-pi/18) -> complete 36-vertex immersed N_3!
    const V3 = V2.map(v => [...v]);
    const F3 = F2.map(f => [...f]);
    const band = getBand(d, bandModel, 0.45);
    const bandFaces3 = [], bandVerts3 = [];
    for (const sp of attachSpecs) {
      const res = attachBandToRim(V3, F3, sp.rimIds, sp.normal, band);
      bandFaces3.push(...res.addedFaces);
      bandVerts3.push(...res.addedVerts);
    }
    const stage3 = intermediate(
      "immersed_nonorientable_g3_v36_prism_pyramids",
      "N₃ from pyramids, frustum and bands (36 vertices)",
      V3, F3, 3, d,
      {orientable: false, source: "§4.3 · Figure 6, Theorem 1.2(ii)"}
    );

    return {
      id: "prism-pyramids",
      group: "nonorientable",
      usesBand: true,
      title: "§4.3 · Lateral pyramids, frustum and bands (N₃, 36 vertices)",
      reference: "§4.3 · Figure 6, Lemma 2.5, Theorem 1.2(ii)",
      summary: "Realise the Theorem 1.2(ii) threshold v = 36(g − 2) by attaching pyramids and bands to a prism.",
      steps: [
        step(
          "Hexagonal base from corner replacement",
          "For N₃ with v = 36 = 11·3 + 3·1 + 2·0 (R = 1, K = 0), we have d = −s = −π/18. Truncate the three corners of an auxiliary triangle (turns 25π/36, 25π/36, 11π/18) by the prescribed pyramid widths w₀, w₀, w₁ and erect a right prism of height 2.",
          stage0, [2, 4, 6], [],
          {formula: "v = 11g + 3R + 2K = 33 + 3 + 0 = 36 · d = −π/18", focusVertex: 0, targetDefect: d}
        ),
        step(
          "Erect three pyramids with lateral edges of length 2",
          "On each selected lateral rectangle, erect a pyramid whose four lateral edges have length 2 (Figure 6a). Its two vertical faces are equilateral triangles; the highlighted face A⁺A⁻Q will receive the band. Choosing width w_r = 4 sin(π/3 − c_r) sets the apex defect to 4c_r and lowers each rectangle corner by c_r.",
          stage1, eqFaces1, pyrVerts,
          {formula: "c_r = π/6 + (3+r)d/4 · Apex defect = 4c_r", focusVertex: 12, targetDefect: d}
        ),
        step(
          "Open the equilateral faces and add one frustum (R = 1)",
          "Remove the three highlighted equilateral faces. On side 1 (r = 1), attach a right triangular frustum along its wider rim (turning −3d = +π/6) so its narrower blue rim has turning 3d = −π/6. Because 5c_r > π/2, the interior base angle π − 5c_r at A is acute, keeping the prism on the B-side of plane A⁺A⁻Q.",
          stage2, frustumFaces2, frustumVerts2,
          {formula: "Side 1 frustum: +3 vertices, narrower rim k = 3d", focusVertex: 15, targetDefect: d}
        ),
        step(
          "Attach three copies of M(−π/18): N₃ with 36 vertices",
          "Glue M(−π/18) onto each of the three blue rims on the side away from B (Lemma 4.2). Every seam vertex receives defect d = −π/18, and all 36 vertices share the same negative defect. Adding K clockwise turns −s to the base realises every v ≥ 36(g − 2).",
          stage3, bandFaces3, bandVerts3,
          {formula: "All 36 vertices: δ = −π/18 · Proves Theorem 1.2(ii)", focusVertex: 12}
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
      reference: "§3.1 · Lemma 3.1 (companion model)",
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
        [...base.vertices, centre], faces, 1, 0),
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
      reference: "§1 · Appendix B, Figure 8",
      summary: "Build a flat torus by symmetry alone, then insert zero-defect interior vertices to reach any v ≥ 9.",
      steps: [
        step(
          "Nine-vertex embedded flat torus (Appendix B)",
          "Three equilateral rings at heights 0, 1/2, 1 twisted by θ = π/4 are joined in cyclic order 1, 3, 2, 1 by three symmetric annuli. Each annulus is vertex-transitive with χ = 0, so its boundary turning vanishes by Lemma 2.4(i) and the torus is flat.",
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
      projectiveFrustaPath(bandModel),
      prismPyramidsPath(bandModel),
      drillingPath(windowModel, get(models.drilled)),
      vertexPath(get(models.torus))
    ];
  }

  function extraModels(routes) {
    // Collect newly constructed closed current-paper CCPs so readers can inspect
    // them directly in Explore models and Find a CCP.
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

  return {list, extraModels, solveAppendixABand, solveLegacyBand, solveOddWindow};
})();
