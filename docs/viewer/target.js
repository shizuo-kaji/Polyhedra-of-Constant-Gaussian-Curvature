function setMathSubscripts(node, value) {
  if (!node) return;
  node.replaceChildren();
  const s = String(value ?? "");
  const re = /(?<![A-Za-z_/])(N|S|M|e|i|d|c|w|F|k|p|q|n|m|v|A|B|C|Q|Δ|δ|BAQ)_(\{[^}]+\}|g|h|i|j|k|r|m|n|xy|alt|band|disc|core|hole|wide|narrow|cap|old|new|seam|\d+)(?![A-Za-z0-9_])/g;
  let last = 0, m;
  while ((m = re.exec(s)) !== null) {
    if (m.index > last) node.append(s.slice(last, m.index));
    node.append(m[1]);
    const sub = document.createElement("sub");
    sub.textContent = m[2].startsWith("{") ? m[2].slice(1, -1) : m[2];
    node.append(sub);
    last = re.lastIndex;
  }
  if (last < s.length) node.append(s.slice(last));
}

function fractionOfPi(num, den) {
  if (num === 0) return "0";
  let a = Math.abs(num), b = Math.abs(den);
  while (b) [a, b] = [b, a % b];
  const top = Math.abs(num) / a, bottom = Math.abs(den) / a;
  const sign = (num < 0) !== (den < 0) ? "−" : "";
  return sign + (top === 1 ? "" : top) + "π" + (bottom === 1 ? "" : "/" + bottom);
}

// Live SVG diagrams matching Figures 4, 6, 7, 8 and Proposition 4.9 of the paper,
// preferring exact to-scale 2D base polygons whenever live synthesis succeeds.
function buildRecipeDiagram(diagram, plan2d = null) {
  if (!diagram && !plan2d) return null;
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}, text = null) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text != null) node.textContent = text;
    return node;
  };
  const wrap = document.createElement("figure");
  wrap.className = "recipe-diagram";
  const deg = rad => ((rad * 180) / Math.PI).toFixed(1) + "°";

  // 1. Exact to-scale 2D base polygon plan (Figures 4a, 4b, 4c, Figure 8, regular 2g-gon, sphere pyramid)
  if (plan2d && plan2d.kind === "prism-plan") {
    const {poly, dashedCorners, windows, pyramids, caption} = plan2d;
    const svg = el("svg", {viewBox: "0 0 460 235", role: "img", "aria-label": "To-scale 2D prism base polygon"});
    const allPts = [...poly];
    for (const dc of dashedCorners || []) allPts.push(...dc);
    for (const w of windows || []) allPts.push(w.A, w.B, w.C);
    for (const p of pyramids || []) allPts.push(p.A, p.B, p.Q);
    const xs = allPts.map(p => p[0]), ys = allPts.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const sc = Math.min(395 / Math.max(0.5, maxX - minX), 188 / Math.max(0.5, maxY - minY));
    const ox = 230 - (sc * (minX + maxX)) / 2, oy = 118 + (sc * (minY + maxY)) / 2;
    const map = ([x, y]) => [ox + sc * x, oy - sc * y];

    // Prism base polygon
    svg.append(el("polygon", {
      points: poly.map(p => map(p).join(",")).join(" "),
      fill: "#edf4ef", stroke: "#1c5142", "stroke-width": 1.85, "stroke-linejoin": "round"
    }));

    // Dashed auxiliary corners
    for (const dc of dashedCorners || []) {
      svg.append(el("polyline", {
        points: dc.map(p => map(p).join(",")).join(" "),
        fill: "none", stroke: "#7a8d86", "stroke-width": 1.25, "stroke-dasharray": "4 3"
      }));
      const mid = map(dc[1]);
      svg.append(el("circle", {cx: mid[0], cy: mid[1], r: 2.5, fill: "#7a8d86"}));
    }

    // Shaded window openings (blue for W(a), distinct violet for W*(a))
    for (const w of windows || []) {
      svg.append(el("polygon", {
        points: [w.A, w.B, w.C].map(p => map(p).join(",")).join(" "),
        fill: w.odd ? "#d5c7f7" : "#8ec0d6", "fill-opacity": 0.76,
        stroke: w.odd ? "#5e35b1" : "#235b8e", "stroke-width": 1.2
      }));
      const mA = map(w.A), mB = map(w.B);
      svg.append(el("line", {x1: mA[0], y1: mA[1], x2: mB[0], y2: mB[1], stroke: w.odd ? "#5e35b1" : "#235b8e", "stroke-width": 2.4}));
    }

    // Shaded lateral pyramid footprints + dashed separating band plane AQ_xy (Figure 7b & Figure 8)
    for (const p of pyramids || []) {
      svg.append(el("polygon", {
        points: [p.A, p.B, p.Q].map(pt => map(pt).join(",")).join(" "),
        fill: "#f5cba0", "fill-opacity": 0.74,
        stroke: "#a2411a", "stroke-width": 1.2
      }));
      const dx = p.Q[0] - p.A[0], dy = p.Q[1] - p.A[1];
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const p1 = map([p.A[0] - 0.55 * len * ux, p.A[1] - 0.55 * len * uy]);
      const p2 = map([p.Q[0] + 0.55 * len * ux, p.Q[1] + 0.55 * len * uy]);
      svg.append(el("line", {x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: "#b95124", "stroke-width": 1.2, "stroke-dasharray": "3 2.5"}));
      const mA = map(p.A), mQ = map(p.Q);
      svg.append(el("line", {x1: mA[0], y1: mA[1], x2: mQ[0], y2: mQ[1], stroke: "#b95124", "stroke-width": 2.3}));
    }

    // Base vertices
    if (poly.length <= 60) {
      for (const pt of poly) {
        const m = map(pt);
        svg.append(el("circle", {cx: m[0], cy: m[1], r: poly.length > 28 ? 1.8 : 2.5, fill: "#193831"}));
      }
    }

    // Legend badges inside SVG corner
    const legendItems = [];
    if ((windows || []).some(w => !w.odd)) legendItems.push(["#8ec0d6", "#235b8e", "Window W"]);
    if ((windows || []).some(w => w.odd)) legendItems.push(["#d5c7f7", "#5e35b1", "Odd window W*"]);
    if ((pyramids || []).length) legendItems.push(["#f5cba0", "#a2411a", "Lateral pyramid + band plane"]);
    let lx = 12;
    for (const [fill, stroke, lbl] of legendItems) {
      svg.append(el("rect", {x: lx, y: 10, width: 10, height: 10, rx: 2, fill, stroke, "stroke-width": 1}));
      svg.append(el("text", {x: lx + 14, y: 18.5, class: "svg-muted"}, lbl));
      lx += 18 + lbl.length * 5.6;
    }

    wrap.append(svg);
    const cap = document.createElement("figcaption");
    setMathSubscripts(cap, caption);
    wrap.append(cap);
    return wrap;
  }

  if (plan2d && plan2d.kind === "sphere-pyramid") {
    const {poly, n, caption} = plan2d;
    const svg = el("svg", {viewBox: "0 0 420 205", role: "img", "aria-label": `Regular ${n}-gon pyramid plan`});
    const sc = 76, ox = 210, oy = 103;
    const map = ([x, y]) => [ox + sc * x, oy - sc * y];
    svg.append(el("polygon", {
      points: poly.map(p => map(p).join(",")).join(" "),
      fill: "#edf4ef", stroke: "#1c5142", "stroke-width": 1.8
    }));
    for (const p of poly) {
      const m = map(p);
      svg.append(el("line", {x1: ox, y1: oy, x2: m[0], y2: m[1], stroke: "#235b8e", "stroke-width": 1.15}));
      if (n <= 40) svg.append(el("circle", {cx: m[0], cy: m[1], r: 2.5, fill: "#193831"}));
    }
    svg.append(el("circle", {cx: ox, cy: oy, r: 3.5, fill: "#b95124"}));
    svg.append(el("text", {x: ox + 8, y: oy - 6, class: "svg-label"}, "apex"));
    wrap.append(svg);
    const cap = document.createElement("figcaption");
    setMathSubscripts(cap, caption);
    wrap.append(cap);
    return wrap;
  }

  if (!diagram) return null;

  // 2. Mirror drilling schematic (Figure 6: cross-section & isosceles opening Delta with apex angle 2t)
  if (diagram.kind === "mirror-drilling") {
    const {g, v, k} = diagram;
    const svg = el("svg", {viewBox: "0 0 450 210", role: "img", "aria-label": "Mirror drilling section and opening Δ (Figure 6)"});
    // Left panel: mirror section
    svg.append(el("line", {x1: 22, y1: 105, x2: 255, y2: 105, stroke: "#7a8d86", "stroke-width": 1.3, "stroke-dasharray": "5 3"}));
    svg.append(el("text", {x: 248, y: 98, "text-anchor": "end", class: "svg-muted"}, "mirror σ"));
    // Tunnel trapezoid in section
    svg.append(el("polygon", {
      points: "118,58 164,34 164,176 118,152",
      fill: "#cfe0ec", "fill-opacity": 0.72, stroke: "#235b8e", "stroke-width": 1.5
    }));
    // Face F (upper) and Face G (lower) with shaded inner sides
    svg.append(el("polygon", {points: "58,89 214,8 219,17 63,98", fill: "#dfe7e1"}));
    svg.append(el("line", {x1: 58, y1: 89, x2: 118, y2: 58, stroke: "#193831", "stroke-width": 1.8}));
    svg.append(el("line", {x1: 164, y1: 34, x2: 214, y2: 8, stroke: "#193831", "stroke-width": 1.8}));
    svg.append(el("polygon", {points: "58,121 214,202 209,210 53,129", fill: "#dfe7e1"}));
    svg.append(el("line", {x1: 58, y1: 121, x2: 118, y2: 152, stroke: "#193831", "stroke-width": 1.8}));
    svg.append(el("line", {x1: 164, y1: 176, x2: 214, y2: 202, stroke: "#193831", "stroke-width": 1.8}));
    // Outward normal arrows (F points up-left outward, G points up-right INWARD side mapped!)
    svg.append(el("line", {x1: 192, y1: 19, x2: 179, y2: -4 + 8, stroke: "#b95124", "stroke-width": 1.6}));
    svg.append(el("text", {x: 70, y: 74, class: "svg-label"}, "F"));
    svg.append(el("text", {x: 70, y: 145, class: "svg-label"}, "G"));
    svg.append(el("text", {x: 138, y: 38, "text-anchor": "middle", class: "svg-turn"}, "Δ"));
    svg.append(el("text", {x: 141, y: 185, "text-anchor": "middle", class: "svg-turn"}, "σ(Δ)"));
    svg.append(el("line", {x1: 141, y1: 76, x2: 141, y2: 126, stroke: "#235b8e", "stroke-width": 1.5}));
    svg.append(el("polygon", {points: "141,131 137,122 145,122", fill: "#235b8e"}));
    svg.append(el("text", {x: 148, y: 101, class: "svg-turn"}, "d"));

    // Right panel: isosceles opening Delta in plane of F (apex angle 2t, tan t = (1+2c)/sqrt(3))
    const ax = 292, ay = 105, bx = 394, by1 = 42, by2 = 168;
    svg.append(el("polygon", {
      points: `${ax},${ay} ${bx},${by1} ${bx},${by2}`,
      fill: "#cfe0ec", "fill-opacity": 0.72, stroke: "#235b8e", "stroke-width": 1.6
    }));
    svg.append(el("path", {d: `M ${ax + 26} ${ay - 16} A 30 30 0 0 1 ${ax + 26} ${ay + 16}`, fill: "none", stroke: "#193831", "stroke-width": 1.2}));
    svg.append(el("text", {x: ax + 42, y: ay + 4, class: "svg-label"}, "2t"));
    svg.append(el("text", {x: 364, y: 84, class: "svg-turn"}, "Δ ⊂ F"));
    svg.append(el("line", {x1: 392, y1: 188, x2: 306, y2: 188, stroke: "#b95124", "stroke-width": 1.5}));
    svg.append(el("polygon", {points: "300,188 309,184 309,192", fill: "#b95124"}));
    svg.append(el("text", {x: 348, y: 202, "text-anchor": "middle", class: "svg-seam"}, "projection d′ (|d′| = c = 1/√3)"));

    wrap.append(svg);
    const cap = document.createElement("figcaption");
    setMathSubscripts(cap, `Figure 6 geometry (Lemma 4.7 & Proposition 4.8): σ maps the outward normal of F to the inward normal of G, so ${k === 1 ? "the oblique tunnel passes" : `each of the k = ${k} oblique tunnels passes`} through the surface (+6 vertices of defect −2π/3, +2 crosscaps), yielding N_${g} with ${v} vertices.`);
    wrap.append(cap);
    return wrap;
  }

  // 3. Fallback local window-arc diagram for large v > 220
  if (diagram.kind === "orientable-g2" || diagram.kind === "orientable-general") {
    const {g, v, K, eta, a, tau} = diagram;
    const svg = el("svg", {viewBox: "0 0 420 225", role: "img"});
    const showOdd = eta === 1;
    const phi = showOdd ? 4.5 * a : 4 * a;
    const nTurns = diagram.kind === "orientable-g2" ? K : (showOdd ? diagram.nOdd : diagram.nOrd);
    if (nTurns > 512) return null; // Keep large targets as exact text recipes.
    const openAngle = showOdd ? 2 * a : a;
    const psi = 2 * (Math.PI - phi) - nTurns * tau;
    const p = Math.floor(nTurns / 2), q = nTurns - p;
    svg.setAttribute("aria-label", `Window arc of Lemma 3.6 with ${nTurns} clockwise turns`);

    const A = [-1, 0], B = [1, 0];
    const stepLen = nTurns > 0 ? Math.min(0.42, 1.35 / Math.max(1, Math.max(p, q))) : 0;
    const leftPts = [A];
    let cur = A;
    for (let k = 0; k < p; k++) {
      const ang = phi + k * tau;
      cur = [cur[0] + stepLen * Math.cos(ang), cur[1] + stepLen * Math.sin(ang)];
      leftPts.push(cur);
    }
    const alpha = phi + p * tau;
    const rayLen = 1.25;
    const leftEnd = [cur[0] + rayLen * Math.cos(alpha), cur[1] + rayLen * Math.sin(alpha)];

    const rightPts = [B];
    cur = B;
    for (let k = 0; k < q; k++) {
      const ang = Math.PI - (phi + k * tau);
      cur = [cur[0] + stepLen * Math.cos(ang), cur[1] + stepLen * Math.sin(ang)];
      rightPts.push(cur);
    }
    const beta = phi + q * tau;
    const rightEnd = [cur[0] + rayLen * Math.cos(Math.PI - beta), cur[1] + rayLen * Math.sin(Math.PI - beta)];
    const apex = [0, Math.tan(openAngle)];

    const samplePts = [...leftPts, leftEnd, ...rightPts, rightEnd, apex];
    const xs = samplePts.map(pt => pt[0]), ys = samplePts.map(pt => pt[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const sc = Math.min(340 / Math.max(0.5, maxX - minX), 155 / Math.max(0.5, maxY - minY));
    const ox = 210 - (sc * (minX + maxX)) / 2, oy = 115 + (sc * (minY + maxY)) / 2;
    const map = ([x, y]) => [ox + sc * x, oy - sc * y];

    svg.append(el("polygon", {
      points: [A, B, apex].map(pt => map(pt).join(",")).join(" "),
      fill: showOdd ? "#d5c7f7" : "#8ec0d6", "fill-opacity": 0.72,
      stroke: showOdd ? "#5e35b1" : "#235b8e", "stroke-width": 1.15
    }));
    const fullPath = [leftEnd, ...leftPts.slice().reverse(), ...rightPts, rightEnd];
    svg.append(el("polyline", {
      points: fullPath.map(pt => map(pt).join(",")).join(" "),
      fill: "none", stroke: "#1c5142", "stroke-width": 2.1, "stroke-linejoin": "round"
    }));
    const mA = map(A), mB = map(B);
    svg.append(el("line", {x1: mA[0], y1: mA[1], x2: mB[0], y2: mB[1], stroke: "#b95124", "stroke-width": 3}));
    svg.append(el("text", {x: (mA[0] + mB[0]) / 2, y: mA[1] + 22, "text-anchor": "middle", class: "svg-label"},
      (showOdd ? "W*(a), opening 2a = " : "W(a), opening a = ") + deg(openAngle)));
    wrap.append(svg);
    const cap = document.createElement("figcaption");
    cap.textContent = `Lemma 3.6 window arc (net turn ψ = ${deg(psi)}): side AB flanked by p = ${p} and q = ${q} clockwise turns of −2a = −${deg(tau)} (g = ${g}, v = ${v}).`;
    wrap.append(cap);
    return wrap;
  }

  // 4. Projective plane stacked frusta ledger (Proposition 4.9)
  if (diagram.kind === "rp2-frusta") {
    const {v, q, r} = diagram;
    const svg = el("svg", {viewBox: "0 0 420 225", role: "img", "aria-label": `Frustum stack turning balance for v = ${v}`});
    const layers = [];
    layers.push({label: "Möbius band M(d)", topNote: "6 interior vertices (δ = d)", botTurn: "−2d", fill: "#d9eadf", stroke: "#1c5142"});
    const shownQ = q <= 3 ? Array.from({length: q}, (_, i) => i + 1) : [1, "…", q];
    for (const j of shownQ) {
      if (j === "…") {
        layers.push({ellipsis: true, label: `… ${q - 2} intermediate frusta …`});
      } else {
        layers.push({
          label: `Frustum ${j} (+3 vertices)`,
          topTurn: `+${j + 2}d`,
          botTurn: `−${j + 2}d`,
          seam: `seam = +${j + 2}d − ${j + 1}d = d`,
          fill: "#e5eef4", stroke: "#235b8e"
        });
      }
    }
    const capName = r === 0 ? "Flat triangle cap (r = 0)" : r === 1 ? "Right pyramid cap (r = 1)" : "Two-vertex ridge cap (r = 2)";
    layers.push({
      label: capName,
      topTurn: `+${q + 3}d`,
      seam: `seam = +${q + 3}d − ${q + 2}d = d`,
      botNote: r ? `${r} interior vert${r === 1 ? "ex" : "ices"} (δ = d) · 3c + ${r}d = 2π` : "c = 2π/3 · 3c = 2π",
      fill: "#f7e3c6", stroke: "#b95124"
    });

    const rowH = Math.min(44, 192 / layers.length);
    let y = 14;
    const cx = 232;
    layers.forEach((layer, idx) => {
      if (layer.ellipsis) {
        svg.append(el("text", {x: cx, y: y + rowH * 0.6, "text-anchor": "middle", class: "svg-muted"}, layer.label));
        y += rowH * 0.75;
        return;
      }
      const wTop = 152 - idx * 8, wBot = Math.max(96, wTop - (idx === 0 ? 0 : 10));
      const boxH = rowH - 8;
      svg.append(el("polygon", {
        points: `${cx - wTop / 2},${y} ${cx + wTop / 2},${y} ${cx + wBot / 2},${y + boxH} ${cx - wBot / 2},${y + boxH}`,
        fill: layer.fill, stroke: layer.stroke, "stroke-width": 1.4
      }));
      svg.append(el("text", {x: cx, y: y + boxH / 2 + 4, "text-anchor": "middle", class: "svg-label"}, layer.label));
      if (layer.topTurn) svg.append(el("text", {x: cx + wTop / 2 + 10, y: y + 10, "text-anchor": "start", class: "svg-turn"}, `rim ${layer.topTurn}`));
      if (layer.botTurn) svg.append(el("text", {x: cx + wBot / 2 + 10, y: y + boxH - 2, "text-anchor": "start", class: "svg-muted"}, `rim ${layer.botTurn}`));
      if (layer.seam) {
        const seamY = y - 2;
        svg.append(el("line", {x1: cx - wTop / 2 - 14, y1: seamY, x2: cx - wTop / 2 - 2, y2: seamY, stroke: "#b95124", "stroke-width": 1.1, "stroke-dasharray": "2 2"}));
        svg.append(el("text", {x: cx - wTop / 2 - 18, y: seamY + 3, "text-anchor": "end", class: "svg-seam"}, layer.seam));
      }
      if (layer.botNote) svg.append(el("text", {x: cx, y: y + boxH + 14, "text-anchor": "middle", class: "svg-muted"}, layer.botNote));
      y += rowH + 2;
    });
    wrap.append(svg);
    const cap = document.createElement("figcaption");
    cap.textContent = `Proposition 4.9 turning ledger for v = 9 + 3·${q} + ${r} = ${v} with d = ${fractionOfPi(2, v)}: each frustum adds 3 vertices and shifts rim turning by −d.`;
    wrap.append(cap);
    return wrap;
  }

  // 5. Fallback local Figure 7(b) lateral pyramid plan when v > 220
  if (diagram.kind === "nonorientable-pyramid") {
    const {R, d, c0, c1, F0, F1, w0, w1} = diagram;
    const c = R ? c1 : c0, w = R ? w1 : w0, F = R ? F1 : F0;
    const turnA = 5 * c, turnB = c + d, intA = Math.PI - turnA;
    const pPyr = Math.sqrt(3 - (w * w) / 4);
    const svg = el("svg", {viewBox: "0 0 420 225", role: "img", "aria-label": "Plan view of lateral pyramid and band plane (Figure 7b)"});
    const A = [0, 0], B = [w, 0], Q = [w / 2, -pPyr];
    const inDir = [Math.cos(intA), Math.sin(intA)];
    const outDir = [Math.cos(turnB), Math.sin(turnB)];
    const prevPt = [A[0] + 1.9 * inDir[0], A[1] + 1.9 * inDir[1]];
    const nextPt = [B[0] + 1.9 * outDir[0], B[1] + 1.9 * outDir[1]];
    const aqLen = Math.hypot(Q[0] - A[0], Q[1] - A[1]);
    const aqU = [(Q[0] - A[0]) / aqLen, (Q[1] - A[1]) / aqLen];
    const planeBack = [A[0] - 1.5 * aqU[0], A[1] - 1.5 * aqU[1]];
    const planeFwd = [Q[0] + 0.65 * aqU[0], Q[1] + 0.65 * aqU[1]];

    const pts = [A, B, Q, prevPt, nextPt, planeBack, planeFwd];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = Math.min(...xs) - 0.5, maxX = Math.max(...xs) + 0.5;
    const minY = Math.min(...ys) - 0.3, maxY = Math.max(...ys) + 0.3;
    const sc = Math.min(360 / (maxX - minX), 185 / (maxY - minY));
    const ox = 210 - (sc * (minX + maxX)) / 2, oy = 114 + (sc * (minY + maxY)) / 2;
    const map = ([x, y]) => [ox + sc * x, oy - sc * y];

    const leftN = [-aqU[1], aqU[0]];
    const bandSign = (B[0] * leftN[0] + B[1] * leftN[1]) > 0 ? -1 : 1;
    const bOff = [bandSign * leftN[0] * 1.4, bandSign * leftN[1] * 1.4];
    svg.append(el("polygon", {
      points: [planeBack, planeFwd, [planeFwd[0] + bOff[0], planeFwd[1] + bOff[1]], [planeBack[0] + bOff[0], planeBack[1] + bOff[1]]].map(p => map(p).join(",")).join(" "),
      fill: "#f7e3c6", "fill-opacity": 0.42
    }));
    svg.append(el("polygon", {points: [prevPt, A, B, nextPt].map(p => map(p).join(",")).join(" "), fill: "#d9eadf", "fill-opacity": 0.65}));
    svg.append(el("polygon", {points: [A, B, Q].map(p => map(p).join(",")).join(" "), fill: "#cfe0ec", "fill-opacity": 0.6, stroke: "#235b8e", "stroke-width": 1.2}));
    svg.append(el("polyline", {points: [prevPt, A, B, nextPt].map(p => map(p).join(",")).join(" "), fill: "none", stroke: "#1c5142", "stroke-width": 2}));
    const p1 = map(planeBack), p2 = map(planeFwd);
    svg.append(el("line", {x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: "#b95124", "stroke-width": 1.6, "stroke-dasharray": "5 3"}));
    const mA = map(A), mB = map(B), mQ = map(Q);
    svg.append(el("line", {x1: mA[0], y1: mA[1], x2: mQ[0], y2: mQ[1], stroke: "#b95124", "stroke-width": 2.8}));
    for (const [pt, lbl, subLbl, dx, dy] of [[mA, "A", null, -11, 3], [mB, "B", null, 11, 4], [mQ, "Q", "xy", 8, 13]]) {
      svg.append(el("circle", {cx: pt[0], cy: pt[1], r: 3.2, fill: "#193831"}));
      const tNode = el("text", {x: pt[0] + dx, y: pt[1] + dy, "text-anchor": "middle", class: "svg-label"}, lbl);
      if (subLbl) tNode.append(el("tspan", {dy: 2.5, "font-size": "8px"}, subLbl));
      svg.append(tNode);
    }
    wrap.append(svg);
    const cap = document.createElement("figcaption");
    setMathSubscripts(cap, `Figure 7(b) plan view: ∠BAQ_xy < 5c keeps the prism locally on the B-side of plane A⁺A⁻Q (dashed red) while the band attaches on the opposite side. Total corner turn F = ${deg(F)}.`);
    wrap.append(cap);
    return wrap;
  }
  return null;
}

// Lookup by surface invariants. Only locally injective realisations count as CCPs.
function createTargetFinder({models, routes, modelTitle, openModel, openRoute, openSynthesized}) {
  const el = id => document.getElementById(id);
  const genus = el("target-genus"), vertices = el("target-vertices"), impl = el("target-impl");
  const orientationInputs = [...document.querySelectorAll('input[name="target-orientation"]')];
  const orientation = {
    get value() { return orientationInputs.find(input => input.checked)?.value || "orientable"; },
    set value(next) { orientationInputs.forEach(input => { input.checked = input.value === next; }); },
    set onchange(fn) { orientationInputs.forEach(input => { input.onchange = fn; }); }
  };
  const regularModels = models.filter(model => !model.name.startsWith("singular_"));
  const exactCount = value => Number.isInteger(value) && Number.isSafeInteger(128 * value);
  const minus = value => String(value).replace("-", "−");
  const routeStages = routes.flatMap(route => route.steps.map((step, index) => ({route, model: step.model, index}))
    .filter(stage => !stage.model.isPiece && Number.isFinite(stage.model.expected_defect)));

  function lowerBound(orientable, g) {
    // Table 2 & Corollary 5.2 of §5 (exact minima and strengthened small-genus lower bounds).
    const small = orientable ? [4, 8, 10, 10, 11, 12, 13, 13] : [0, 9, 9, 9, 9, 10, 10, 10];
    if (g < small.length) return small[g];
    return Math.ceil((7 + Math.sqrt(1 + (orientable ? 48 : 24) * g)) / 2);
  }

  function fragment() {
    if (!genus.value) return "#target";
    const params = new URLSearchParams({o: orientation.value === "orientable" ? "1" : "0", g: genus.value});
    if (vertices.value) params.set("v", vertices.value);
    if (impl && impl.value === "legacy") params.set("impl", "legacy");
    return "#target?" + params.toString();
  }

  function constructedCounts(orientable, g) {
    const counts = new Set(recipeVertexCounts(orientable, g).filter(exactCount));
    const sameSurface = model => model.orientable === orientable && model.genus === g;
    regularModels.filter(sameSurface).forEach(model => counts.add(model.vertices.length));
    routeStages.filter(stage => sameSurface(stage.model)).forEach(stage => counts.add(stage.model.vertices.length));
    return counts;
  }

  function selectMinimum() {
    const orientable = orientation.value === "orientable";
    const g = genus.valueAsNumber;
    if (!exactCount(g) || g < (orientable ? 0 : 1)) return;
    const counts = constructedCounts(orientable, g);
    vertices.value = counts.size ? Math.min(...counts) : "";
  }

  function setSuggestions(orientable, g, v) {
    const parent = el("target-suggestions");
    parent.replaceChildren();
    const counts = constructedCounts(orientable, g);
    const spectrumStart = orientable
      ? (g === 0 ? 4 : g === 1 ? 8 : 8 * g)
      : nonorientableSpectrumMin(g);
    for (const nearby of [v - 1, v + 1, spectrumStart, spectrumStart + 1]) {
      if (exactCount(nearby) && nearby >= spectrumStart) counts.add(nearby);
    }
    counts.delete(v);
    const nearest = [...counts].sort((a, b) => Math.abs(a - v) - Math.abs(b - v) || a - b).slice(0, 6).sort((a, b) => a - b);
    if (!nearest.length) return;
    const caption = document.createElement("p");
    caption.textContent = "Other constructed vertex counts";
    parent.append(caption);
    nearest.forEach(n => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(n);
      button.setAttribute("aria-label", "Use " + n + " vertices");
      button.onclick = () => { vertices.value = n; update(true); vertices.focus(); };
      parent.append(button);
    });
  }

  function action(kind, label, fn) {
    const button = document.createElement("button");
    button.type = "button";
    const host = el("target-actions");
    button.className = "act" + (host.children.length ? "" : " primary");
    button.title = kind === "steps" ? "Open in Constructions" : "Open in Models";
    button.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${kind === "steps" ? "i-steps" : "i-model"}"/></svg>`;
    const labelNode = document.createElement("span");
    labelNode.textContent = label;
    button.append(labelNode);
    button.onclick = fn;
    host.append(button);
  }

  function showResult({status, title, message = "", steps = [], reference = "", source, diagram = null, plan2d = null}) {
    el("target-status").textContent = status;
    setMathSubscripts(el("recipe-title"), title);
    setMathSubscripts(el("target-message"), message);
    el("target-message").hidden = !message;
    const diagramHost = el("target-diagram");
    if (diagramHost) {
      diagramHost.replaceChildren();
      const fig = buildRecipeDiagram(diagram, plan2d);
      if (fig) diagramHost.append(fig);
      diagramHost.hidden = !fig;
    }
    el("target-steps").replaceChildren(...steps.map(instruction => {
      const li = document.createElement("li");
      setMathSubscripts(li, instruction);
      return li;
    }));
    setMathSubscripts(el("target-reference"), reference);
    if (source) {
      const link = document.createElement("a");
      link.href = source.url;
      link.textContent = source.label;
      el("target-reference").append(" · ", link);
    }
    el("target-reference").hidden = !reference && !source;
  }

  function update(save = false) {
    const orientable = orientation.value === "orientable", g = genus.valueAsNumber, v = vertices.valueAsNumber;
    genus.min = orientable ? "0" : "1";
    const nonoriSpec = !orientable && Number.isInteger(g) && g >= 3 ? nonorientableSpectrumMin(g) : null;
    setMathSubscripts(el("genus-meaning"), orientable
      ? "For an orientable surface, g counts handles (χ = 2 − 2g). Theorem 1.2(i) realises every v ≥ 8g for g ≥ 2 (and every v ≥ 4 on S²). On T² every v ≥ 8 is possible (§1)."
      : `For a non-orientable surface N_g, g counts crosscaps (χ = 2 − g). ${g === 1 ? "Every v ≥ 9 occurs on the projective plane (Proposition 4.9)." : g === 2 ? "The flat Klein bottle admits every v ≥ 15 (§1, Corollary 4.3). Its minimum lies between 9 and 15." : `Theorem 1.2(ii) gives every v ≥ 11g for g ≥ 3${nonoriSpec ? ` (the §4.3 proof realises every v ≥ ${nonoriSpec} for N_${g})` : ""}.`}`);
    el("target-actions").replaceChildren();
    el("target-suggestions").replaceChildren();
    const validG = exactCount(g) && g >= Number(genus.min);
    const validV = exactCount(v) && v >= 1;
    genus.setAttribute("aria-invalid", String(!validG));
    vertices.setAttribute("aria-invalid", String(!validV));
    el("target-invariants").hidden = !(validG && validV);
    if (save && validG && (validV || !vertices.value) && location.hash !== fragment()) {
      history.replaceState(null, "", fragment());
    }
    if (validG && !vertices.value && !constructedCounts(orientable, g).size) {
      showResult({status: "Vertex count", title: "No construction within the supported range",
        message: "The vertex counts of the indexed constructions for this genus exceed the planner’s exact integer range."});
      return;
    }
    if (!(validG && validV)) {
      const tooLarge = Math.max(g || 0, v || 0) > Number.MAX_SAFE_INTEGER / 128;
      showResult({status: "Target parameters", title: "Check the target values",
        message: tooLarge ? "These counts exceed the exact integer range used by the planner."
          : "Enter an integer genus of at least " + genus.min + " and a positive integer vertex count."});
      return;
    }
    const chi = orientable ? 2 - 2 * g : 2 - g;
    el("target-chi").textContent = minus(chi);
    el("target-defect").textContent = fractionOfPi(2 * chi, v);
    setSuggestions(orientable, g, v);
    const min = lowerBound(orientable, g);
    if (v < min) {
      showResult({status: "Vertex lower bound", title: "Too few vertices",
        message: "A " + (orientable ? "genus-" + g + " embedded orientable" : "genus-" + g + " immersed non-orientable") +
          " CCP requires at least " + min + " vertices by Corollary 5.2 and Table 2 of the paper.", reference: "§5 · Vertex bounds, Corollary 5.2, Table 2"});
      return;
    }

    const exact = model => model.orientable === orientable && model.genus === g && model.vertices.length === v;
    const meshes = regularModels.filter(exact);
    const matches = routeStages.filter(stage => exact(stage.model));
    matches.sort((a, b) => b.index - a.index);
    const animated = matches[0];

    let useLegacy = impl?.value === "legacy";
    let recipe = useLegacy
      ? (orientable ? orientableRecipeLegacy(g, v) : nonorientableRecipeLegacy(g, v))
      : (orientable ? orientableRecipe(g, v) : nonorientableRecipe(g, v));
    // Failure of an earlier algorithm says nothing about existence.
    let fallback = false;
    if (!recipe && useLegacy) {
      recipe = orientable ? orientableRecipe(g, v) : nonorientableRecipe(g, v);
      fallback = !!recipe || !!animated || meshes.length > 0;
      useLegacy = false;
    }
    if (!recipe && animated) {
      recipe = {
        title: animated.route.title,
        steps: animated.route.steps.slice(0, animated.index + 1).map(s => s.description),
        reference: animated.route.reference
      };
    }
    if (!recipe && meshes.length) {
      const model = meshes[0];
      recipe = {
        title: modelTitle(model),
        steps: [
          "Take the " + v + " indexed vertices in the coordinate data for " + modelTitle(model) + ".",
          "Join the vertices of each listed face in cyclic order by straight edges, and fill the resulting planar polygon."
        ],
        reference: model.source || "Companion collection · Original polygon coordinates and face cycles"
      };
    }
    if (!recipe) {
      const threshold = orientable ? 8 * g : nonorientableSpectrumMin(g);
      const open = g === 2 && ((orientable && v <= 15) || (!orientable && v <= 14));
      const message = open
        ? "The paper leaves this count open (unresolved range: " + (orientable ? "10–15 vertices for orientable genus 2)." : "9–14 vertices for the Klein bottle).")
        : `This count is below the range covered by the general construction (${threshold} vertices${!orientable ? `, Theorem 1.2(ii) uniform bound ${11 * g}` : ""}). Try ${threshold} or one of the constructed upper-bound counts suggested on the left.`;
      showResult({status: open ? "Open in the paper" : "Unresolved intermediate count",
        title: "No construction listed for this count", message, reference: "§1 Theorems 1.2–1.3 · §5 Vertex bounds, Table 2"});
      return;
    }

    // The previous recipes do not use the current solver.
    const synth = !useLegacy && typeof Constructions !== "undefined" && Constructions.synthesize
      ? Constructions.synthesize(orientable, g, v)
      : null;

    const notes = [];
    if (fallback) notes.push("The previous method does not cover this count. Showing the current construction.");
    if (!meshes.length && !animated && !synth?.model) {
      notes.push(v > Constructions.maxLiveVertices
        ? `Live 3D generation is limited to ${Constructions.maxLiveVertices} vertices. The construction below still applies.`
        : "This recipe has no 3D preview in the selected implementation.");
    }
    showResult({
      message: notes.join(" "),
      status: (orientable ? "Embedded" : "Immersed") + " CCP · " + v + " vertices" + (useLegacy ? " · Previous" : ""),
      ...recipe,
      plan2d: synth?.plan2d || null
    });

    if (animated) {
      action("steps", "Step through: " + animated.route.title, () => openRoute(animated.route, animated.index, useLegacy ? "legacy" : "current"));
    }
    const shownNames = new Set();
    for (const model of meshes) {
      if (shownNames.has(model.name)) continue;
      shownNames.add(model.name);
      action("model", "View model: " + modelTitle(model), () => openModel(model));
    }
    if (!meshes.length && synth?.model && openSynthesized) {
      action("model", `Build & inspect 3D surface (${v} vertices)`, () => openSynthesized(synth.model));
    }
  }

  orientation.onchange = () => {
    if (orientation.value === "nonorientable" && genus.valueAsNumber === 0) genus.value = "1";
    surfaceChanged();
  };
  function surfaceChanged() {
    selectMinimum();
    update(true);
  }
  genus.addEventListener("input", surfaceChanged);
  vertices.addEventListener("input", () => update(true));
  if (impl) impl.onchange = () => update(true);
  function restore(hash) {
    const params = new URLSearchParams(hash.split("?")[1] || "");
    if (params.has("o")) orientation.value = params.get("o") === "0" ? "nonorientable" : "orientable";
    if (impl) {
      impl.value = params.get("impl") === "legacy" ? "legacy" : "current";
      if (impl.value === "legacy" && el("target-advanced")) el("target-advanced").open = true;
    }
    if (params.has("g")) genus.value = params.get("g");
    if (params.has("v")) vertices.value = params.get("v");
    else selectMinimum();
    update();
  }
  function jumpTo(orientable, g, v) {
    orientation.value = orientable ? "orientable" : "nonorientable";
    genus.value = String(g);
    if (v != null) vertices.value = String(v);
    else selectMinimum();
    update(true);
  }
  selectMinimum();
  return {fragment, restore, jumpTo};
}
