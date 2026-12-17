// Constructive recipes matching the current manuscript (Theorems 1.1–1.3, §§2–5, Appendices A–C)
// plus companion-repository upper bounds (Table 2 entries marked with †).
const publishedOrientableCounts = new Map([[7, 24], [19, 60]]);
const nonorientableCoverBases = [[3, 17], [4, 24], [6, 32], [18, 24], [24, 24]];

function formatPiFrac(num, den) {
  if (num === 0) return "0";
  let a = Math.abs(num), b = Math.abs(den);
  while (b) [a, b] = [b, a % b];
  const top = Math.abs(num) / a, bot = Math.abs(den) / a;
  const sign = (num < 0) !== (den < 0) ? "−" : "";
  return sign + (top === 1 ? "" : top) + "π" + (bot === 1 ? "" : "/" + bot);
}

function nonorientableSpectrumMin(g) {
  if (g === 1) return 9;
  if (g === 2) return 15;
  const b = g % 2 === 1 ? 1 : 2;
  const m = (g - b) / 2;
  return Math.max(8 * m + 11 * b + 2, 10 * (g - 2));
}

// Representative constructed counts shown as suggestions and used to choose the minimum.
function recipeVertexCounts(orientable, g) {
  if (orientable) {
    if (g <= 2) return [[4, 5, 6], [8, 9, 10], [16, 17, 18, 22]][g];
    const counts = [6 * (g - 1), 8 * g, 8 * g + 1];
    if (publishedOrientableCounts.has(g)) counts.push(publishedOrientableCounts.get(g));
    return counts;
  }
  if (g === 1) return [9, 10, 11, 12, 13, 14];
  if (g === 2) return [15, 16, 17];
  const minSpec = nonorientableSpectrumMin(g);
  const counts = [9 * g, minSpec, minSpec + 1, 11 * g];
  if (g >= 5) counts.push(9 * (g - 2));
  if (g >= 8 && g % 2 === 0) counts.push(3 * (g - 2));
  for (const [baseGenus, baseVertices] of nonorientableCoverBases) {
    const sheets = (g - 2) / (baseGenus - 2);
    if (Number.isInteger(sheets) && sheets >= 1) counts.push(sheets * baseVertices);
  }
  return counts;
}

// Exact constructive recipes for embedded orientable surfaces (§3 & Appendix B).
function orientableRecipe(g, v) {
  if (!Number.isSafeInteger(g) || !Number.isSafeInteger(v) || g < 0 || v < 4) return null;
  const recipe = (title, steps, reference, extra = {}) => ({title, steps, reference, ...extra});

  if (g === 0) {
    if (v === 4) {
      return recipe("Regular tetrahedron", [
        "Take the four vertices (1, 1, 1), (1, −1, −1), (−1, 1, −1), (−1, −1, 1) of a regular tetrahedron.",
        "Three equilateral triangles meet at every vertex, giving angle sum π and common defect 2π − π = π."
      ], "§3 · Embedded orientable surfaces · §5 Table 2");
    }
    const n = v - 1;
    return recipe("Right pyramid over a regular polygon", [
      `Place a regular ${n}-gon of circumradius 1 in a horizontal plane, put an apex directly above its centre, and join it to every base edge.`,
      `As the height increases from 0 to ∞, the apex defect varies continuously from 0 to 2π. Choose the height giving apex defect ${formatPiFrac(4, v)} (each lateral apex angle is (2π − ${formatPiFrac(4, v)})/${n}).`,
      `Rotational symmetry makes all ${n} base defects equal, and the Gauss–Bonnet theorem forces them to match the apex defect ${formatPiFrac(4, v)}.`
    ], "§3.3 · Prescribing the vertex count (Theorem 1.2(i))");
  }

  if (g === 1) {
    if (v < 8) return null;
    if (v === 8) return {
      title: "Schwartz’s eight-vertex flat torus",
      steps: [
        "Index eight vertices cyclically modulo 8 and take the triangles (j, j+1, j+3) and (j, j+2, j+3) for each j.",
        "Use the planar projections and paired heights in Schwartz’s construction, with half-turn symmetry pairing j and 7 − j.",
        "Choose the three heights solving the angle-sum equations. Symmetry and the Gauss–Bonnet theorem give zero defect at all eight vertices, and the surface is embedded."
      ],
      reference: "§1 · Introduction · §5 · Table 2",
      source: {label: "Schwartz, Vertex-Minimal Paper Tori", url: "https://arxiv.org/pdf/2507.14998#page=4"}
    };
    const steps = [
      "Place three equilateral triangles at heights 0, 1/2 and 1 on the unit cylinder, rotating each by π/8 relative to the preceding ring.",
      "Join consecutive rings in the cycle 1, 3, 2, 1 by three symmetric annuli of six triangles each (Appendix B, Figure 10). Each annulus is vertex-transitive with χ = 0, so its boundary turning vanishes by Lemma 2.4(i) and all 9 vertices are flat."
    ];
    if (v > 9) {
      steps.push(`Subdivide triangular faces ${v - 9} time${v === 10 ? "" : "s"} by inserting an interior vertex joined to the three corners. Each added vertex has defect 0 and preserves all existing angle sums, giving ${v} vertices.`);
    }
    return recipe("Nine-vertex flat torus" + (v > 9 ? " with flat subdivisions" : ""), steps, "§1 · Appendix B, Figure 10");
  }

  if (publishedOrientableCounts.get(g) === v) {
    const group = g === 7 ? "octahedral" : "icosahedral";
    return {
      title: "Vertex-transitive polyhedron (Grünbaum and Shephard)",
      steps: [
        `Take the embedded genus-${g} vertex-transitive polyhedron with ${group} rotational symmetry.`,
        `Its ${v} vertices form a single symmetry orbit, so the Gauss–Bonnet theorem fixes every defect to ${formatPiFrac(4 - 4 * g, v)}.`
      ],
      reference: g === 7 ? "§5 · Vertex bounds, Table 2" : "Published vertex-transitive model",
      source: {label: "Grünbaum and Shephard, Figure 4", url: "https://mathreports.ca/article/polyhedra-with-transitivity-properties/"}
    };
  }

  if (g >= 3 && v === 6 * (g - 1)) {
    const steps = [
      "Begin with Leopold’s 12-vertex embedded genus-three polyhedron (Table 4 of Vertex-Transitive Polyhedra of Higher Genus, I). Transitivity of the tetrahedral rotation group T and the Gauss–Bonnet theorem give common defect −2π/3."
    ];
    if (g === 3) {
      steps.push("The 32 triangular faces already form an embedded genus-three CCP with 12 vertices of defect −2π/3 (Figure 1).");
    } else {
      steps.push(
        "Pick an order-three rotation ρ ∈ T. Because 32 ≡ 2 (mod 3) and ρ fixes no vertex or edge, its axis meets two parallel invariant triangles perpendicularly at their centroids, with the open segment between them disjoint from the surface.",
        `Drill ${g - 3} disjoint narrow triangular tunnel${g === 4 ? "" : "s"} parallel to this segment (Lemma 3.1 with n = 3). Each tunnel adds one handle and 6 vertices of defect −2π/3, giving 12 + 6·${g - 3} = ${v} vertices.`
      );
    }
    return recipe(
      g === 3 ? "Leopold’s genus-three polyhedron" : "Triangular drilling on Leopold’s polyhedron",
      steps,
      "§3.1 · Lemma 3.1, Theorem 3.2, Figure 1 (Theorem 1.3)"
    );
  }

  if (v === 8 * g) {
    return recipe("Prism with windows on alternate sides", [
      `Take a right prism of half-height 1 over a regular ${2 * g}-gon of side 2. Every base corner has exterior turn π/${g}.`,
      `Set a = ${formatPiFrac(g - 1, 4 * g)} and s = ½ sin a. On alternate sides (${g} sides in all), cut matching isosceles openings of base angle a and insert the window W(a) of Lemma 3.3.`,
      `Each window adds 4 vertices (2 apices and 2 waist vertices) of defect −2a = ${formatPiFrac(1 - g, 2 * g)}, and by equation (4) each prism vertex becomes π/${g} − (π − 2a) = −2a. Total: 4g + 4g = ${v} vertices.`
    ], "§3.2 · Lemma 3.3, Theorem 3.4, Figure 2");
  }

  // Companion-collection special families below 8g
  if (g >= 5 && v === 6 * g) {
    return recipe("Windows on all prism sides (companion collection)", [
      `Build a right prism of half-height 1 over a regular ${g}-gon of side 2, selecting all ${g} sides for windows.`,
      `Set a = ${formatPiFrac(g - 1, 3 * g)} and s = ½ sin a, and insert W(a) on every side so neighbouring openings share prism vertices (disjoint for g ≥ 5).`,
      `Each of the ${2 * g} prism corners meets two windows and receives defect 2π/${g} − 2(π − 2a) = −2a, giving 2g + 4g = ${v} vertices. (Theorem 3.2 improves this to 6(g − 1) = ${6 * (g - 1)} vertices.)`
    ], "Companion collection · Shared-window prism models");
  }

  if (g >= 4 && g <= 6 && v === 7 * (g - 1)) {
    const n = g - 1;
    return recipe("Windows and a central handle (companion collection)", [
      `Take a thin right prism over a regular ${n}-gon of side 2, set a = π/${n}, b = a + π/14 and ρ = cot a, and insert a window on every side with base-corner turning 2π/7.`,
      `Join the inner regular ${n}-gons formed by the window apices with a central pinched tunnel whose middle ring shifts inward so all ${v} vertices have defect −4π/7. (Theorem 3.2 gives ${6 * (g - 1)} vertices.)`
    ], "Companion collection · Central-handle models");
  }

  if (v < 8 * g) return null;

  // --- §3.3: Prescribing ANY vertex count v > 8g (Theorem 1.2(i)) ---
  const eta = v % 2;
  const K = (v - 8 * g - eta) / 2;
  const aNum = 2 * (g - 1), aDen = v;
  const aVal = (Math.PI * aNum) / aDen;
  const tauVal = 2 * aVal;

  if (g === 2) {
    const p = Math.floor(K / 2), q = K - p;
    const steps = [
      `Write v = 8·2 + 2·${K} + ${eta} = ${v}, and set a = ${formatPiFrac(aNum, aDen)}, τ = 2a = ${formatPiFrac(2 * aNum, aDen)}. The target defect is −2a = ${formatPiFrac(-2 * aNum, aDen)}.`,
      `Start with an isosceles triangle whose base angles are 4a = ${formatPiFrac(4 * aNum, aDen)} and whose apex has exterior turn 8a = ${formatPiFrac(8 * aNum, aDen)} ∈ (τ, π). Place an ordinary window W(a) (opening angle a < 4a) on the base.`,
      `Replace the apex by the window arc of Lemma 3.6 carrying all K = ${K} clockwise turns of −τ (split into p = ${p} and q = ${q} unit edges) around the second window ${eta ? "W*(a) (base angle 2a, endpoint turns π − 9a/2)" : "W(a) (base angle a, endpoint turns π − 4a)"}. Choose the base long enough to separate both openings and exceed h sin a.`,
      `Erect a right prism of ${eta ? "the half-height h prescribed by Lemma 3.5 for W*(a)" : "half-height h > 0"} over this ${4 + K}-gon and insert both windows. Vertex total: 2(4 + ${K}) + 4 + ${4 + eta} = ${v}, all of defect −2a.`
    ];
    return recipe(
      "Isosceles base with window arc" + (eta ? " and odd window W*" : ""),
      steps,
      "§2.2 Lemma 2.5 · §3.3 Lemmas 3.5–3.6, Figure 4(a), Theorem 1.2(i)",
      {diagram: {kind: "orientable-g2", g, v, K, eta, a: aVal, tau: tauVal, p, q}}
    );
  }

  const stepDen = 4 * (g - 1);
  const ordExcess = v - 16 * (g - 1);
  const nOrd = ordExcess < 0 ? 0 : Math.floor(ordExcess / stepDen) + 1;
  const oddExcess = v - 18 * (g - 1);
  const nOdd = eta ? (oddExcess < 0 ? 0 : Math.floor(oddExcess / stepDen) + 1) : 0;

  const psiOrdNum = 2 * v - (16 + 4 * nOrd) * (g - 1);
  const psiOddNum = eta ? 2 * v - (18 + 4 * nOdd) * (g - 1) : 0;
  const N = (g - eta) * nOrd + eta * nOdd;
  const remK = K - N;
  const ordCount = g - eta;

  const arcDesc = eta
    ? `${ordCount} ordinary window arc${ordCount === 1 ? "" : "s"} (each using n = ${nOrd} clockwise turn${nOrd === 1 ? "" : "s"}, net turn ψ = ${formatPiFrac(psiOrdNum, v)}) and 1 odd window arc for W*(a) (n = ${nOdd}, net turn ψ* = ${formatPiFrac(psiOddNum, v)})`
    : `${g} ordinary window arcs, each grouping W(a) with n = ${nOrd} clockwise turn${nOrd === 1 ? "" : "s"} for net turn ψ = ${formatPiFrac(psiOrdNum, v)}`;

  const auxDesc = remK > 0
    ? `the ${g} window-arc turns above together with the remaining K − Σn_i = ${remK} corners of turn −2a = ${formatPiFrac(-4 * (g - 1), v)}`
    : `these ${g} window-arc turns alone (K − Σn_i = 0)`;

  const steps = [
    `Write v = 8·${g} + 2·${K} + ${eta} = ${v}, and set a = ${formatPiFrac(aNum, aDen)} < π/4, τ = 2a = ${formatPiFrac(2 * aNum, aDen)}. Ordinary windows W(a) require endpoint turns π − 4a (φ = 4a)${eta ? ", and the modified window W*(a) requires π − 9a/2 (φ = 9a/2)" : ""}.`,
    `For each window choose the least integer n_i ≥ 0 with ψ_i = 2(π − φ_i) − n_iτ < π. This gives ${arcDesc}, absorbing Σn_i = ${N} ≤ K = ${K} clockwise turns.`,
    `Apply Lemma 2.5 to join ${auxDesc} (total turn 2π) into a simple polygon whose window discs are disjoint and contain the triangular openings.`,
    `Erect a right prism of ${eta ? "the half-height h from Lemma 3.5 (scaling ordinary widths L > h sin a)" : "half-height h > 0"} over the resulting ${2 * g + K}-gon and insert the ${g} windows. Vertex total: 2(${2 * g + K}) + ${4 * g + eta} = ${v}, all of defect −2a.`
  ];

  return recipe(
    "Corner replacement with window arcs" + (eta ? " and odd window W*" : ""),
    steps,
    "§2.2 Lemma 2.5 · §3.3 Lemmas 3.5–3.6, Figure 4(b–c), Theorem 1.2(i)",
    {
      diagram: {
        kind: "orientable-general", g, v, K, eta, a: aVal, tau: tauVal,
        ordCount, nOrd, nOdd, psiOrdNum, psiOddNum, N, remK
      }
    }
  );
}

// Exact constructive recipes for immersed non-orientable surfaces (§4 & companion repository).
function nonorientableRecipe(g, v) {
  if (!Number.isSafeInteger(g) || !Number.isSafeInteger(v) || g < 1 || v < 9) return null;
  const make = (title, reference, steps, extra = {}) => ({title, reference, steps, ...extra});
  const fromCompanion = (title, reference, steps) => ({title, reference, steps, isCompanion: true});

  // --- g = 1: Projective plane, EVERY v >= 9 (Proposition 4.9) ---
  if (g === 1) {
    const q = Math.floor((v - 9) / 3);
    const r = (v - 9) % 3;
    const dStr = formatPiFrac(2, v);
    const steps = [
      `Write v − 9 = 3·${q} + ${r} and set d = ${dStr}. Take the immersed nine-vertex Möbius band M(d) of Lemma 4.1 (Appendix A): its 6 interior vertices have defect d and its equilateral rim has turning −2d = ${formatPiFrac(-4, v)}.`
    ];
    if (q > 0) {
      steps.push(
        `Stack q = ${q} right equilateral triangular frust${q === 1 ? "um" : "a"} on the side opposite the band, attaching each along its wider rim. Set the wider-rim turning of the j-th frustum to (j + 2)d (< 2π/3 since 3(q + 2) < v). Each seam gets defect d and the remaining narrower rim has turning −(q + 2)d = ${formatPiFrac(-2 * (q + 2), v)}.`
      );
    }
    const cStr = formatPiFrac(2 * (q + 3), v);
    if (r === 0) {
      steps.push(`Close the remaining rim (turning ${formatPiFrac(-2 * (q + 2), v)}) with its flat equilateral triangle. Its turning is 2π/3 = ${cStr} = (q + 3)d, giving defect d = ${dStr} at all ${v} vertices (Lemma 4.2).`);
    } else if (r === 1) {
      steps.push(`Close the remaining rim with a right equilateral pyramid (r = 1 interior vertex) placed beyond the last rim. Choose its height so the apex has defect d = ${dStr}; by symmetry and Lemma 2.4(i), each rim corner has turning c = (q + 3)d = ${cStr}, giving seam defect d everywhere.`);
    } else {
      steps.push(`Close the remaining rim ABC with the symmetric two-vertex cap (r = 2, Proposition 4.9): draw rays in the vertical plane over AB at elevations α, β ∈ (0, π/2) meeting at P, and reflect P across the bisector of ∠BAC to obtain Q (forming triangles ABP, APQ, AQC and trapezoid BCQP). Choose α, β so the angle sums at A, B, C equal π − c where c = (q + 3)d = ${cStr}; by Lemma 2.4(i), P and Q also have defect d = ${dStr}.`);
    }
    return make(
      q === 0 && r === 0 ? "Cap the Möbius band M(2π/9)" : `Möbius band with ${q} frust${q === 1 ? "um" : "a"} and ${r}-vertex cap`,
      "§4.1 Corollary 4.3 · §4.3 Proposition 4.9 (Theorem 1.2(ii))",
      steps,
      {diagram: {kind: "rp2-frusta", v, q, r}}
    );
  }

  // --- g = 2: Klein bottle, EVERY v >= 15 (Corollary 4.3 & §1) ---
  if (g === 2) {
    if (v < 15) return null;
    const steps = [
      "Take the flat immersed nine-vertex Möbius band M(0) of Lemma 4.1 (Appendix A), whose six interior vertices have defect 0 and whose equilateral rim has turning 0.",
      "Reflect M(0) across its boundary plane and glue along the three rim edges. By Lemma 4.2 the doubled surface is a flat immersed Klein bottle with 6 + 3 + 6 = 15 vertices."
    ];
    if (v > 15) {
      steps.push(`Subdivide triangular faces ${v - 15} time${v === 16 ? "" : "s"} by inserting interior vertices of defect 0, reaching ${v} flat vertices.`);
    }
    return make("Double the flat Möbius band M(0)", "§4.1 · Corollary 4.3 · §1", steps);
  }

  // --- Even g >= 8: Mirror drilling on Leopold's polyhedron (3(g - 2) vertices, Lemma 4.7 & Proposition 4.8 — IN MAIN PAPER!) ---
  if (g >= 8 && g % 2 === 0 && v === 3 * (g - 2)) {
    const k = (g - 6) / 2;
    return make(
      "Mirror drilling on Leopold’s polyhedron",
      "§4.2 · Lemma 4.7, Proposition 4.8, Figure 6 (Theorem 1.3)",
      [
        "Start with Leopold’s 12-vertex embedded genus-three polyhedron (common defect −2π/3). Its coherently oriented faces F = v₁v₂v₃ and G = v₃v₆v₁₀ lie in −x + y + z = 7 and x + y + z = −5 with outward normals (−1, 1, 1)/√3 and (1, 1, 1)/√3.",
        "The reflection σ(x, y, z) = (x, 1 − z, 1 − y) maps Π_F to Π_G and reverses the chosen normals (sending the outward normal of F to the inward normal of G). Near v₃ = (−6, −1, 2), both F° and σ(G°) contain v₃ + τ(1, 1, 0) for small τ > 0 off the mirror y + z = 1.",
        `Project the tunnel direction d = (0, −1, −1)/√2 onto Π_F to get c = |d′| = 1/√3, set tan t = (1 + 2c)/√3, and choose ${k === 1 ? "a small isosceles triangle Δ ⊂ F°" : k + " pairwise disjoint small isosceles triangles Δ_i ⊂ F°"} in this overlap with apex angle 2t pointing along d′ (Figure 6).`,
        `Drill from ${k === 1 ? "Δ to σ(Δ)" : "each Δ_i to σ(Δ_i)"} by removing both interiors, triangulating F and G without extra vertices, and inserting the three parallel-generator trapezoids. By Lemma 4.7 each tunnel adds 6 vertices of defect −2π/3, lowers χ by 2, and reverses orientation across the first tunnel, yielding N_${g} with 12 + 6·${k} = ${v} vertices.`
      ],
      {diagram: {kind: "mirror-drilling", g, v, k}}
    );
  }

  // --- g >= 5: Face-interior crosscaps on 18-vertex genus-2 surface (9(g - 2) vertices, Corollary 4.6) ---
  if (g >= 5 && v === 9 * (g - 2)) {
    const holes = g - 4;
    return make(
      "Face-interior crosscaps on an 18-vertex genus-two surface",
      "§4.2 · Corollary 4.6 (Theorem 1.3) · §5 Table 2",
      [
        "Start with an 18-vertex embedded orientable genus-two CCP (Theorem 1.2(i) with K = 1, η = 0). Its common defect is d = −2π/9.",
        `Remove the interior${holes === 1 ? "" : "s"} of ${holes === 1 ? "one small equilateral triangle" : holes + " pairwise disjoint small equilateral triangles"} inside one face and triangulate the punctured face using its boundary vertices. Each new rim corner has turning π − 5π/3 = −2π/3 = 3d.`,
        `Attach a scaled copy of M(−2π/9) on the exterior side of ${holes === 1 ? "the rim" : "each rim"} (Lemma 4.2). Each band adds 9 vertices of defect −2π/9 and lowers χ by 1, yielding N_${g} with 18 + 9·${holes} = ${v} vertices.`
      ]
    );
  }

  // --- g >= 3: Convex core S_g (9g vertices, Theorem 4.5) ---
  function uniformCore(h) {
    const dStr = formatPiFrac(2 * (2 - h), 9 * h);
    return make(
      `Convex core S_${h} with Möbius bands`,
      "§4.2 · Lemma 4.4, Theorem 4.5, Figure 5 (Theorem 1.3)",
      [
        `Build the convex cupola S_${h} (Lemma 4.4) between a regular ${h}-gon and a regular ${2 * h}-gon, with upper trapezoid angle γ = (π + π/${h})/3.`,
        `Remove the interiors of its ${h} vertex-disjoint equilateral triangles. All ${3 * h} boundary vertices share turning 3d = ${formatPiFrac(2 * (2 - h), 3 * h)}, where d = ${dStr}.`,
        `Attach a scaled copy of M(d) on the exterior side of each triangular rim (Lemma 4.2). Every seam has defect 3d − 2d = d, giving N_${h} with 3·${h} + 6·${h} = ${9 * h} vertices.`
      ]
    );
  }
  if (v === 9 * g) return uniformCore(g);

  // --- Companion-repository small-genus upper bounds (marked with † in §5 Table 2) & covers below §4.3 threshold ---
  const minSpec = nonorientableSpectrumMin(g);
  if (v < minSpec) {
    function smallPrism(h) {
      const three = h === 3;
      const n = three ? 17 : 24;
      const angles = three ? "(20, 43, 39)π/51" : "(14, 17, 17)π/24";
      const d = three ? "−2π/17" : "−π/6";
      return fromCompanion("Triangular prism with window and " + (three ? "one crosscap" : "two crosscaps"), "§5 Table 2 (†) · Companion repository (scripts/check_vertex_bound_seams.py)", [
        `Take a right triangular prism of height 2 with base exterior turns (E_A, E_B, E_C) = ${angles}. Set d = ${d}, θ = π/6 − 3d/4 and AB = 4 sin θ.`,
        "Insert the window W(−d/2) on side BC, adding one handle and 4 vertices.",
        three
          ? "Erect the rectangular pyramid on AB and replace its vertical equilateral face by M(−2π/17) (Appendix A M(p, q, h), or alternative M_alt) on the exterior side of its supporting plane."
          : "Attach reflected rectangular pyramids to AB and AC. Replace their vertical equilateral faces meeting at A⁺A⁻ by the alternative band M_alt(b, z, ε) and its reflection across the bisector plane H (certified strictly separated by interval arithmetic in scripts/check_vertex_bound_seams.py).",
        `Each pyramid-and-band unit adds 7 vertices and one crosscap, giving 6 + 4 + ${three ? "7" : "2·7"} = ${n} vertices.`
      ]);
    }
    function obliqueSix() {
      return fromCompanion("Oblique polar octagonal tunnel on the 16-vertex window surface", "§5 Table 2 (†) · Companion repository (scripts/check_vertex_bound_seams.py)", [
        "Start with the 16-vertex embedded genus-two surface with two windows W(π/8) (defect −π/4).",
        "Choose the interior points on a window pentagon and outer lateral wall certified in scripts/check_vertex_bound_seams.py, and reflect a small circumscribed polar octagonal opening across the mirror plane mapping the pentagon plane to the wall plane with reversed normals.",
        "Join corresponding rim points by parallel segments. Because the reflection reverses face orientation, the tunnel produces N₆ with 16 + 16 = 32 vertices of defect −π/4."
      ]);
    }
    function octahedral(h) {
      const reps = h === 18 ? "(0,1,4), (0,1,12), (0,5,8), (0,6,13)" : "(0,1,3,2), (0,1,4), (0,5,7), (0,7,13), (0,11,18)";
      return fromCompanion("Octahedral vertex-transitive immersion", "Companion repository (scripts/verify_octahedral_immersions.py)", [
        "Apply the 24 orientation-preserving signed coordinate permutations to (1, 3, 7) and number the orbit 0..23 lexicographically.",
        `Take the rotational orbits of the cyclic faces ${reps}.`,
        `Verified by exact integer arithmetic in scripts/verify_octahedral_immersions.py: connected non-orientable immersion of N_${h} with 24 vertices, ${h === 18 ? "120 edges and 80 faces." : "132 edges and 86 faces."}`
      ]);
    }
    function lift(base, h, k) {
      return fromCompanion(`Cyclic ${k}-sheeted cover of N_${h}`, `Companion repository: Cyclic covers · ${base.reference}`, [
        ...base.steps,
        `Write N_${h} as N_${h - 2} # T², cut along a meridian of the torus summand, and join ${k} copies cyclically.`,
        `Lift the polygonal structure through the covering map: the resulting immersion of N_${g} has χ = ${2 - g} and ${v} vertices with the original defect.`
      ]);
    }
    for (const [h, n] of nonorientableCoverBases) {
      const k = v / n;
      if (!Number.isInteger(k) || g !== 2 + k * (h - 2)) continue;
      const base = h <= 4 ? smallPrism(h) : h === 6 ? obliqueSix() : octahedral(h);
      return k === 1 ? base : lift(base, h, k);
    }
    return null;
  }

  // --- §4.3: Prescribing ANY vertex count v >= max{8m + 11b + 2, 10(g - 2)} (Proof of Theorem 1.2(ii), Figures 7–8) ---
  const b = g % 2 === 1 ? 1 : 2;
  const m = (g - b) / 2;
  const parity = (v - 8 * m - 11 * b) % 2;
  const eta = (parity === 1 && m >= 2) ? 1 : 0;
  const R = (parity === 1 && m === 1) ? 1 : 0;
  const K = (v - 8 * m - 11 * b - eta - 3 * R) / 2;

  const s = (2 * Math.PI * (g - 2)) / v;
  const d = -s;
  const c0 = Math.PI / 6 + (3 * d) / 4;
  const c1 = Math.PI / 6 + d;
  const w0 = 4 * Math.sin(Math.PI / 3 - c0);
  const w1 = 4 * Math.sin(Math.PI / 3 - c1);
  const F0 = Math.PI - (11 / 2) * s;
  const F1 = Math.PI - 7 * s;
  const sStr = formatPiFrac(2 * (g - 2), v);
  const dStr = formatPiFrac(-2 * (g - 2), v);
  const f0Str = formatPiFrac(v - 11 * (g - 2), v);
  const f1Str = formatPiFrac(v - 14 * (g - 2), v);

  // Least n >= 0 with 2(π − φ) − ns < π. Evaluate the strict inequality
  // using integers, particularly at s = π/5, without walking every turn.
  const step = 2 * (g - 2);
  const nOrd = Math.max(0, Math.floor((v - 4 * step) / step) + 1);
  const nOdd = Math.max(0, Math.floor((v - 9 * (g - 2)) / step) + 1);
  const nSum = (m - 1 - eta) * nOrd + eta * nOdd;
  const pyramidTurns = R === 0 ? `F_0 = ${f0Str}`
    : b === 1 ? `F_1 = ${f1Str}` : `F_0 = ${f0Str} and F_1 = ${f1Str}`;

  const parityNote = parity === 0
    ? "η = R = 0"
    : (eta ? "η = 1, R = 0 (one modified window W*(s/2) since m ≥ 2)" : "η = 0, R = 1 (extend one band by a triangular frustum since m = 1)");

  const special640 = (g === 6 && v === 40);
  const steps = [
    `Write g = 2·${m} + ${b} (${m} handle${m === 1 ? "" : "s"} and ${b} crosscap${b === 1 ? "" : "s"}) and v = 8·${m} + 11·${b} + ${eta} + 3·${R} + 2·${K} = ${v} (${parityNote}). Set s = ${sStr} ≤ π/5 and target defect d = −s = ${dStr}.`,
    `Take a right prism of height 2. Use ${m} window${m === 1 ? "" : "s"} (${m - eta} ordinary W(s/2)${eta ? " and 1 modified W*(s/2) of width 2/h" : ""}) for the handles, and ${b} cop${b === 1 ? "y" : "ies"} of M(d)${R ? " (with one extended on its opposite side by a right equilateral triangular frustum of narrower-rim turning 3d)" : ""} scaled to rim side 2 for the crosscaps.`,
    `For each band with r frusta, set c_r = π/6 + (3 + r)d/4 and erect a lateral pyramid of edge length 2 on a prism rectangle of width w_r = 4 sin(π/3 − c_r) (${b > R ? `w_0 ≈ ${w0.toFixed(3)}` : ""}${R ? `${b > 1 ? ", " : ""}w_1 ≈ ${w1.toFixed(3)}` : ""}) (Figure 7a). Replacing its vertical equilateral face A⁺A⁻Q by the band leaves defect d at Q and requires base turns 5c_r at A and c_r + d at B (net turn ${pyramidTurns}). Since ∠BAQ_xy < 5c_r, the prism lies locally on the B-side of plane A⁺A⁻Q along the seam (Figure 7b).`,
    special640
      ? "Place one ordinary window on the base of an isosceles triangle T of base angles 2s = 2π/5 (apex turn 4s = 4π/5). The second window’s Lemma 3.6 arc uses n₁ = 2 turns of −s; because 2F₀ = −s, join the two pyramid arcs by Lemma 2.5 to replace one of those two −s corners (leaving K = 1 chain vertex), and replace the apex of T."
      : `Place one ordinary window W(s/2) on the base of an isosceles triangle T with base angles 2s (Figure 8). Group ${m > 1 ? `the remaining ${m - 1} window${m - 1 === 1 ? "" : "s"} into Lemma 3.6 arc${m - 1 === 1 ? "" : "s"} (using Σn_i = ${nSum} turns of −s), combine with ` : ""}the ${b} pyramid arc${b === 1 ? "" : "s"} and ${K - nSum} chain corner${K - nSum === 1 ? "" : "s"} of turn −s (total turn 4s), and replace the apex of T by Lemma 2.5 over a sufficiently long base.`
  ];

  return make(
    `Prism with ${m} window${m === 1 ? "" : "s"} and ${b} lateral pyramid-band crosscap${b === 1 ? "" : "s"}`,
    "§2.2 Lemma 2.5 · §4.3 Figures 7–8, Proof of Theorem 1.2(ii)",
    steps,
    {
      diagram: {
        kind: "nonorientable-pyramid",
        g, v, m, b, eta, R, K, nSum, s, d, c0, c1, F0, F1, w0, w1
      }
    }
  );
}

// ---------------------------------------------------------------------------
// Previous implementation (earlier tangential-polygon / apex-truncation /
// short-chord closure recipes and alternative band M_alt(b, z, ε))
// ---------------------------------------------------------------------------
function orientableRecipeLegacy(g, v) {
  if (!Number.isSafeInteger(g) || !Number.isSafeInteger(v) || g < 0 || v < 4) return null;
  if (g <= 1 || publishedOrientableCounts.get(g) === v || (g >= 3 && v === 6 * (g - 1)) ||
      v === 8 * g || (g >= 5 && v === 6 * g) || (g >= 4 && g <= 6 && v === 7 * (g - 1))) {
    return orientableRecipe(g, v);
  }
  const recipe = (title, steps, reference) => ({title, steps, reference});
  if (g === 2 && v >= 16) {
    const odd = v % 2, k = (v - 16 - odd) / 2;
    return recipe("Two windows joined by circular-tangent chains (previous)", [
      `Set a = 2π/${v}. Choose two window sides in a planar base and join their ends by an upper chain with ${Math.floor(k / 2)} interior vertices and a lower chain with ${Math.ceil(k / 2)}, each turning clockwise by 2a.`,
      `Use endpoint turns π − 4a for W(a)${odd ? " and π − 9a/2 for W*(a)" : ""}. Choose the horizontal separation of the side midpoints greater than D₀ so the openings remain disjoint.`,
      `Erect the right prism and insert both windows, giving ${8 + 2 * k} + ${8 + odd} = ${v} vertices of defect −2a.`
    ], "Previous implementation · Two-window closure");
  }
  const tunnelSides = v / (2 * (g - 1));
  if (Number.isInteger(tunnelSides) && tunnelSides >= 8) {
    return recipe("Two windows followed by polygonal drilling (previous)", [
      `Start with the genus-two, ${2 * tunnelSides}-vertex two-window surface (n = ${tunnelSides}).`,
      `Drill ${g - 2} disjoint narrow regular ${tunnelSides}-gonal tunnels through the open strip between the two windows, adding ${2 * tunnelSides} vertices per handle for ${v} vertices.`
    ], "Previous implementation · Polygonal drilling progression");
  }
  if (v < 8 * g) return null;
  const odd = v % 2, total = (v - 8 * g - odd) / 2;
  const k = Math.floor(total / g), extra = total % g;
  const a = 2 * Math.PI * ((g - 1) / v), ordinary = Math.PI - 4 * a;
  const leastTurn = ordinary - odd * a / 2;
  const phiMin = 2 * (leastTurn - (k + Number(extra > 0)) * a);
  const phiMax = 2 * (ordinary - k * a);
  const margin = 1e-9;
  if (phiMin <= margin || phiMax + 2 * (1 + odd) * a >= Math.PI - margin) return null;
  if (odd) {
    if (a >= Math.PI / 4 - margin) return null;
    const minLength = 2 * Math.tan(phiMin / 2) / Math.tan(phiMax / 2);
    const required = Math.tan(2 * a) ** 2 * Math.cos(a / 2) / 2;
    if (minLength <= required + margin) return null;
  }
  const split = extra ? `${extra} chains with ${k + 1} turns and ${g - extra} with ${k}` : `${g} chains with ${k} turns each`;
  return recipe("Windows on a tangential base with short corner chains (previous)", [
    `Set a = 2π(${g} − 1)/${v}. Distribute ${total} clockwise turns of 2a as ${split}. Prescribe endpoint turns π − 4a${odd ? " (and π − 9a/2 at side 1 for W*(a))" : ""}.`,
    "Draw consecutive supporting tangents to a unit circle with turns φ_i = E_i + E_{i+1} − 2k_i a, bounding a convex tangential g-gon.",
    "Trim each corner by a short chord making angle γ_i = E_i − k_i a and replace it by a circular-tangent chain of k_i clockwise turns.",
    `Insert W(a)${odd ? " (and W*(a) on side 1)" : ""} on the ${g} trimmed sides to obtain ${v} vertices of defect −2a.`
  ], "Previous implementation · Tangential base placement");
}

function nonorientableRecipeLegacy(g, v) {
  if (!Number.isSafeInteger(g) || !Number.isSafeInteger(v) || g < 1 || v < 9) return null;
  const make = (title, reference, steps) => ({title, reference, steps});
  if (g === 1) {
    const m = v - 9;
    const steps = [`Set d = 2π/${v}. Take the alternative nine-vertex Möbius band M_alt(b, z, ε) (rim turning −2d; verified in scripts/verify_mobius_links.py --band legacy).`];
    if (m === 0) {
      steps.push("Cap the rim with its flat equilateral triangle (turning 2π/3 = 3d), giving 9 vertices of defect 2π/9.");
    } else if (m % 2 === 1) {
      steps.push(`Place a right equilateral pyramid on the opposite side of the rim with apex defect ${m}d (rim turning 3d).`);
      if (m > 1) steps.push(`Perform ${(m - 1) / 2} shallow apex truncation${m === 3 ? "" : "s"}, each splitting off two normal spherical triangles of area d.`);
    } else {
      const k = m / 2;
      steps.push(`Build the symmetric two-vertex ridge cap with ridge endpoint defects ${k}d and rim turning 3d.`);
      if (k > 1) steps.push(`Bevel the ridge ${k - 1} time${k === 2 ? "" : "s"}, splitting off defect d at each end per cut.`);
    }
    if (m) steps.push(`Attach the cap along the rim to obtain 9 + ${m} = ${v} vertices of defect d.`);
    return make("Cap M_alt via apex truncation / ridge bevelling (previous)", "Previous implementation · M_alt(b, z, ε)", steps);
  }
  if (g === 2 || v === 9 * g || (g >= 5 && v === 9 * (g - 2)) || (g >= 8 && g % 2 === 0 && v === 3 * (g - 2))) {
    return nonorientableRecipe(g, v);
  }
  const cur = nonorientableRecipe(g, v);
  if (cur && cur.isCompanion) return cur;

  const pi = Math.PI, tau = 2 * pi * (g - 2) / v;
  if (!(tau > 0 && tau < 2 * pi / 9) || v < 11 * g) return null;
  const collar = (v - 11 * g) % 2;
  const K = (v - 11 * g - 3 * collar) / 2;
  if (K < 0 || !Number.isInteger(K)) return null;
  const uniform = collar === 0 && K % g === 0;
  function sector(r, k) {
    const theta = pi / 6 + (3 + r) * tau / 4;
    const B = pi / 6 - (7 + r) * tau / 4, A = B + 2 * pi / 3 - (2 + r) * tau;
    const beta = k * tau / 2;
    return {A, B, beta, gamma: B - beta, length: 4 * Math.sin(theta), theta};
  }
  const margin = 1e-8;
  const good = s => s.theta < pi / 3 - margin && s.A > pi / 2 + margin && s.A < pi - margin &&
    s.B > margin && s.B < pi - margin && s.beta < pi / 2 - margin;
  const quotient = Math.floor(K / g), rem = K % g;
  let closure;
  if (uniform) {
    const s = sector(0, quotient);
    if (!good(s) || 2 * pi / g - s.gamma <= margin || 2 * pi / g - s.gamma >= pi - margin) return null;
    closure = `Use equal short chords and rotate this sector through multiples of 2π/${g} to close the base.`;
  } else if (g > 96) {
    if (g * tau >= 0.001) return null;
    closure = `Start with chord length 1/8 and adjust chords 1 and ${Math.round(g / 4) + 1} via ∑(L_i t_i + ℓ_i u_i) = 0.`;
  } else {
    const sectors = [];
    for (let i = 0; i < g; i++) {
      const extra = Math.floor((i + 1) * rem / g) - Math.floor(i * rem / g);
      sectors.push(sector(i === 0 ? collar : 0, quotient + extra));
    }
    const result = nonorientableChordClosureLegacy(sectors, tau, good);
    if (!result) return null;
    closure = `Set base chord length ${result.length} and adjust chords 1 and ${result.other + 1} by solving ∑(L_i t_i + ℓ_i u_i) = 0.`;
  }
  return make("Close a g-pyramid prism with short-chord chains (previous)", "Previous implementation · Short-chord closure & M_alt(b, z, ε)", [
    `Set d = ${formatPiFrac(2 * (2 - g), v)}, τ = −d. Use ${g} selected pyramid sides with M_alt(b, z, ε)${collar ? " (extending side 1 by one triangular frustum)" : ""}.`,
    `Distribute K = ${K} clockwise turns of τ among the connecting chains using balanced flooring.`,
    closure + " Realise each chain by circular-tangent arcs.",
    `Erect the height-2 prism, add the ${g} pyramids and attach the bands for 11·${g} + 2·${K} + 3·${collar} = ${v} vertices.`
  ]);
}

function nonorientableChordClosureLegacy(sectors, tau, good) {
  const n = sectors.length, pi = Math.PI;
  const vec = a => [Math.cos(a), Math.sin(a)];
  const sum = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const scale = (a, c) => [a[0] * c, a[1] * c];
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const det = (a, b) => a[0] * b[1] - a[1] * b[0];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const dist = (a, b) => Math.hypot(...minus(a, b));
  const margin = 1e-7;
  function distToSide(p, a, b) {
    const d = minus(b, a), t = Math.max(0, Math.min(1, dot(minus(p, a), d) / dot(d, d)));
    return dist(p, sum(a, scale(d, t)));
  }
  function separated(a, b, c, d) {
    const dir = minus(b, a), x = det(dir, minus(c, a)), y = det(dir, minus(d, a));
    return (x > margin && y > margin) || (x < -margin && y < -margin);
  }
  const sides = [], chords = [];
  let heading = 0, sideSum = [0, 0], chordSum = [0, 0];
  for (let i = 0; i < n; i++) {
    const s = sectors[i], next = sectors[(i + 1) % n];
    const phi = s.B - 2 * s.beta + next.A;
    if (!good(s) || phi <= margin || phi >= pi - margin || phi - s.gamma <= margin || phi - s.gamma >= pi - margin) return null;
    const side = scale(vec(heading), s.length), chord = vec(heading + s.gamma);
    sides.push(side); chords.push(chord);
    sideSum = sum(sideSum, side); chordSum = sum(chordSum, chord);
    heading += phi;
  }
  let other = 1;
  for (let i = 2; i < n; i++)
    if (Math.abs(det(chords[0], chords[i])) > Math.abs(det(chords[0], chords[other]))) other = i;
  const area = det(chords[0], chords[other]);
  if (Math.abs(area) < 0.25) return null;
  for (const length of [0.125, 0.25, 0.5, 0.75, 1, 1.5, 2, 3]) {
    const residual = scale(sum(sideSum, scale(chordSum, length)), -1);
    const lengths = Array(n).fill(length);
    lengths[0] += det(residual, chords[other]) / area;
    lengths[other] += det(chords[0], residual) / area;
    if (lengths.some(x => x <= margin)) continue;
    let p = [0, 0];
    const A = [], B = [], radius = [];
    for (let i = 0; i < n; i++) {
      A.push(p); p = sum(p, sides[i]); B.push(p);
      p = sum(p, scale(chords[i], lengths[i]));
      const beta = sectors[i].beta;
      const factor = (1 / Math.cos(beta / 2) + Math.tan(beta / 2) / Math.cos(tau / 2)) / 2;
      radius.push(lengths[i] * Math.max(1, factor));
    }
    if (Math.hypot(...p) > margin) continue;
    let clear = true;
    for (let i = 0; i < n && clear; i++) {
      for (let j = 0; j < n && clear; j++) {
        if (j !== i && j !== (i + 1) % n && distToSide(B[i], A[j], B[j]) <= radius[i] + margin) clear = false;
        if (j <= i) continue;
        if (dist(B[i], B[j]) <= radius[i] + radius[j] + margin) clear = false;
        if (j !== i + 1 && !(i === 0 && j === n - 1) &&
            !separated(A[i], B[i], A[j], B[j]) && !separated(A[j], B[j], A[i], B[i])) clear = false;
      }
    }
    if (clear) return {length, other};
  }
  return null;
}
