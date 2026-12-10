function fractionOfPi(num, den) {
  if (num === 0) return "0";
  let a = Math.abs(num), b = Math.abs(den);
  while (b) [a, b] = [b, a % b];
  const top = Math.abs(num) / a, bottom = Math.abs(den) / a;
  const sign = (num < 0) !== (den < 0) ? "−" : "";
  return sign + (top === 1 ? "" : top) + "π" + (bottom === 1 ? "" : "/" + bottom);
}

// Live SVG schematic diagrams matching Figures 4 and 6 and Proposition 4.7 of the paper.
function buildRecipeDiagram(diagram) {
  if (!diagram) return null;
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}, text = null) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text != null) node.textContent = text;
    return node;
  };
  const wrap = document.createElement("figure");
  wrap.className = "recipe-diagram";

  const deg = rad => (rad * 180 / Math.PI).toFixed(1) + "°";

  if (diagram.kind === "orientable-g2" || diagram.kind === "orientable-general") {
    const {g, v, K, eta, a, tau} = diagram;
    const svg = el("svg", {viewBox: "0 0 420 225", role: "img"});
    // Special complete truncated triangle for g=3, K=0 (Figure 4c!)
    if (diagram.kind === "orientable-general" && g === 3 && K === 0) {
      svg.setAttribute("aria-label", `Truncated auxiliary triangle for genus 3, ${v} vertices`);
      const phi0 = eta ? 4.5 * a : 4 * a;
      const phi1 = 4 * a;
      const t0 = Math.PI - phi0, t1 = Math.PI - phi1;
      const angs = [0, t0, t0 + t1, t0 + 2 * t1, t0 + 3 * t1, t0 + 4 * t1];
      const dirs = angs.map(th => [Math.cos(th), Math.sin(th)]);
      const L0 = 1.6, S1 = 1.6, L1 = 1.6;
      const S3 = L0 + 2 * S1 * Math.cos(t0) + 2 * L1 * Math.cos(t0 + t1);
      const lens = [L0, S1, L1, S3, L1, S1];
      const pts = [[0, 0]];
      for (let i = 0; i < 5; i++) pts.push([pts[i][0] + lens[i] * dirs[i][0], pts[i][1] + lens[i] * dirs[i][1]]);
      // Also compute the 3 dashed auxiliary triangle corners (intersections of spacer lines 5&1, 1&3, 3&5)
      const intersect = (p1, d1, p2, d2) => {
        const det = d1[0] * d2[1] - d1[1] * d2[0];
        const t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / det;
        return [p1[0] + t * d1[0], p1[1] + t * d1[1]];
      };
      const tri = [
        intersect(pts[5], dirs[5], pts[1], dirs[1]),
        intersect(pts[1], dirs[1], pts[3], dirs[3]),
        intersect(pts[3], dirs[3], pts[5], dirs[5])
      ];
      const all = [...pts, ...tri];
      const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      const sc = Math.min(340 / (maxX - minX), 175 / (maxY - minY));
      const ox = 210 - sc * (minX + maxX) / 2, oy = 116 + sc * (minY + maxY) / 2;
      const map = ([x, y]) => [ox + sc * x, oy - sc * y];

      // Auxiliary dashed triangle
      svg.append(el("polygon", {
        points: tri.map(p => map(p).join(",")).join(" "),
        fill: "none", stroke: "#7a8d86", "stroke-width": 1.2, "stroke-dasharray": "4 3"
      }));
      // Prism base hexagon
      svg.append(el("polygon", {
        points: pts.map(p => map(p).join(",")).join(" "),
        fill: "#edf4ef", stroke: "#1c5142", "stroke-width": 1.8
      }));
      // Shaded triangular openings on sides 0, 2, 4
      for (const side of [0, 2, 4]) {
        const A = pts[side], B = pts[(side + 1) % 6];
        const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        const ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L;
        const nx = -uy, ny = ux;
        const baseAng = (side === 0 && eta) ? 2 * a : a;
        const C = [(A[0] + B[0]) / 2 + 0.5 * L * Math.tan(baseAng) * nx, (A[1] + B[1]) / 2 + 0.5 * L * Math.tan(baseAng) * ny];
        svg.append(el("polygon", {
          points: [A, B, C].map(p => map(p).join(",")).join(" "),
          fill: side === 0 && eta ? "#f0b984" : "#8ec0d6", "fill-opacity": 0.65,
          stroke: "#1c5142", "stroke-width": 1.1
        }));
      }
      const b0 = map([(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2]);
      svg.append(el("text", {x: b0[0], y: b0[1] + 15, "text-anchor": "middle", class: "svg-label"}, eta ? "W*(a)" : "W(a)"));
      const b2 = map([(pts[2][0] + pts[3][0]) / 2, (pts[2][1] + pts[3][1]) / 2]);
      svg.append(el("text", {x: b2[0] + 18, y: b2[1] - 4, "text-anchor": "start", class: "svg-label"}, "W(a)"));
      const b4 = map([(pts[4][0] + pts[5][0]) / 2, (pts[4][1] + pts[5][1]) / 2]);
      svg.append(el("text", {x: b4[0] - 18, y: b4[1] - 4, "text-anchor": "end", class: "svg-label"}, "W(a)"));
      wrap.append(svg);
      const cap = document.createElement("figcaption");
      cap.textContent = `Figure 4(c) geometry: truncating the dashed auxiliary triangle (turns ${fractionOfPi(diagram.psiOrdNum, v)}, ${fractionOfPi(diagram.psiOrdNum, v)}, ${fractionOfPi(eta ? diagram.psiOddNum : diagram.psiOrdNum, v)}) gives the hexagonal prism base with ${eta ? "two W(a) and one W*(a)" : "three W(a)"}.`;
      wrap.append(cap);
      return wrap;
    }

    // Draw the Lemma 3.6 window arc (for g=2 apex or general g>=3 window corner!)
    const showOdd = eta === 1;
    const phi = showOdd ? 4.5 * a : 4 * a;
    const nTurns = diagram.kind === "orientable-g2" ? K : (showOdd ? diagram.nOdd : diagram.nOrd);
    const openAngle = showOdd ? 2 * a : a;
    const psi = 2 * (Math.PI - phi) - nTurns * tau;
    const p = Math.floor(nTurns / 2), q = nTurns - p;
    svg.setAttribute("aria-label", `Window arc of Lemma 3.6 with ${nTurns} clockwise turns`);

    // Build window arc in local coords: AB horizontal from (-1,0) to (1,0), opening above!
    const A = [-1, 0], B = [1, 0];
    const stepLen = nTurns > 0 ? Math.min(0.42, 1.35 / Math.max(1, Math.max(p, q))) : 0;
    const leftPts = [A];
    let cur = A;
    for (let k = 0; k < p; k++) {
      const dir = Math.PI - (phi + k * tau); //Wait: outward from A!
      // Check Lemma 3.6: from A draw edges in directions phi, phi+tau, ..., alpha=phi+p*tau?
      // Wait: in Lemma 3.6, AB goes right (dir 0). Going LEFTWARD from A along the incoming ray:
      // At A, moving incoming -> A -> B turns CCW by pi - phi, so incoming ray arrives in direction -(pi - phi) = phi - pi,
      // meaning going OUTWARDS from A goes in direction phi! (Since phi in (pi/2, 3*pi/2) or with turns goes up-left!)
      // Wait: let's check! If phi < pi/2 (when n > 0), dir phi goes UP-RIGHT, wait: in Lemma 3.6:
      // "Direct AB horizontally to the right... From A draw p short edges followed by a ray, in successive directions phi, phi+tau, ..., alpha=phi+p*tau. From B use reflected with final direction pi - beta."
      // Notice: moving from A in direction phi < pi/2 goes UP AND RIGHT (wait: toward the interior? NO! Let's check!).
      // Look at Lemma 3.6 line 120: "If n=0, phi in (pi/2, 3*pi/2), so the first ray goes strictly to the LEFT of A and the second strictly to the RIGHT of B"!
      //Wait: direction angle phi in (pi/2, pi) has cos(phi) < 0 (LEFT) and sin(phi) > 0 (UP)!
      // And when n > 0, phi is small (< pi/2), wait: why does Lemma 3.6 say "from A in directions phi, phi+tau, ..., alpha" where alpha = phi + p*tau < pi?
      // Because along the chain from the incoming ray TOWARD A: each vertex turns CLOCKWISE by tau (so direction decreases by tau as you walk toward A, meaning walking AWAY from A the direction INCREASES by tau: phi, phi+tau, ...!).
      // Wait: if phi < pi/2, walking AWAY from A in direction phi goes UP AND RIGHT — OVER AB!! Wait: why doesn't it hit the opening triangle?!
      // CHECK! The opening triangle on AB has base angle < phi! So the side AC of the triangle leaves A at angle `openAngle < phi`, while the ray leaves A at angle `phi > openAngle`! So the ray stays ABOVE/OUTSIDE the triangle's sloping side, and since alpha + beta = 2*pi - psi > pi, the two final rays DIVERGE as they go upward!!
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

    // Opening triangle above AB (base angle openAngle < phi)
    const apex = [0, Math.tan(openAngle)];

    // Auxiliary corner vertex = intersection of the two final ray lines!
    let cornerPt = null;
    const dL = [Math.cos(alpha), Math.sin(alpha)];
    const dR = [Math.cos(Math.PI - beta), Math.sin(Math.PI - beta)];
    const det = dL[0] * dR[1] - dL[1] * dR[0];
    if (Math.abs(det) > 1e-4) {
      const pL = leftPts[leftPts.length - 1], pR = rightPts[rightPts.length - 1];
      const tInt = ((pR[0] - pL[0]) * dR[1] - (pR[1] - pL[1]) * dR[0]) / det;
      cornerPt = [pL[0] + tInt * dL[0], pL[1] + tInt * dL[1]];
    }

    const samplePts = [...leftPts, leftEnd, ...rightPts, rightEnd, apex];
    if (cornerPt && Math.hypot(cornerPt[0], cornerPt[1]) < 6) samplePts.push(cornerPt);
    const xs = samplePts.map(pt => pt[0]), ys = samplePts.map(pt => pt[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const sc = Math.min(340 / Math.max(0.5, maxX - minX), 155 / Math.max(0.5, maxY - minY));
    const ox = 210 - sc * (minX + maxX) / 2, oy = 115 + sc * (minY + maxY) / 2;
    const map = ([x, y]) => [ox + sc * x, oy - sc * y];

    // Dashed auxiliary corner
    if (cornerPt && Math.hypot(cornerPt[0], cornerPt[1]) < 6) {
      svg.append(el("polyline", {
        points: [leftEnd, cornerPt, rightEnd].map(pt => map(pt).join(",")).join(" "),
        fill: "none", stroke: "#7a8d86", "stroke-width": 1.25, "stroke-dasharray": "4 3"
      }));
      const cp = map(cornerPt);
      svg.append(el("circle", {cx: cp[0], cy: cp[1], r: 3, fill: "#7a8d86"}));
      svg.append(el("text", {x: cp[0], y: cp[1] + (cornerPt[1] < 0 ? 14 : -8), "text-anchor": "middle", class: "svg-muted"}, `corner ψ = ${deg(psi)}`));
    }

    // Opening triangle
    svg.append(el("polygon", {
      points: [A, B, apex].map(pt => map(pt).join(",")).join(" "),
      fill: showOdd ? "#f0b984" : "#8ec0d6", "fill-opacity": 0.6,
      stroke: "#235b8e", "stroke-width": 1.1
    }));

    // Full path of window arc
    const fullPath = [leftEnd, ...leftPts.slice().reverse(), ...rightPts, rightEnd];
    svg.append(el("polyline", {
      points: fullPath.map(pt => map(pt).join(",")).join(" "),
      fill: "none", stroke: "#1c5142", "stroke-width": 2.1, "stroke-linejoin": "round"
    }));
    // Highlight window side AB
    const mA = map(A), mB = map(B);
    svg.append(el("line", {x1: mA[0], y1: mA[1], x2: mB[0], y2: mB[1], stroke: "#b95124", "stroke-width": 3}));
    for (const pt of [...leftPts, ...rightPts]) {
      const m = map(pt);
      svg.append(el("circle", {cx: m[0], cy: m[1], r: 2.8, fill: "#193831"}));
    }
    svg.append(el("text", {x: mA[0] - 9, y: mA[1] + 13, "text-anchor": "end", class: "svg-label"}, "A"));
    svg.append(el("text", {x: mB[0] + 9, y: mB[1] + 13, "text-anchor": "start", class: "svg-label"}, "B"));
    const mAp = map(apex);
    svg.append(el("text", {x: (mA[0] + mB[0]) / 2, y: mA[1] + 24, "text-anchor": "middle", class: "svg-label"},
      (showOdd ? "W*(a), opening 2a = " : "W(a), opening a = ") + deg(openAngle)));

    wrap.append(svg);
    const cap = document.createElement("figcaption");
    if (diagram.kind === "orientable-g2") {
      cap.textContent = `Window arc replacing the apex (turn 8a = ${deg(8 * a)}) of the isosceles base triangle: side AB (red) carries ${showOdd ? "W*(a)" : "W(a)"}, flanked by p = ${p} and q = ${q} clockwise turns of −2a = −${deg(tau)}.`;
    } else {
      cap.textContent = `Lemma 3.6 ${showOdd ? "odd-" : ""}window arc replacing a corner of turn ψ = ${deg(psi)}: side AB (red) with p = ${p}, q = ${q} clockwise turns of −2a = −${deg(tau)}. Turn budget: ${diagram.ordCount}·(${fractionOfPi(diagram.psiOrdNum, v)})${eta ? " + " + fractionOfPi(diagram.psiOddNum, v) : ""}${diagram.remK ? ` − ${diagram.remK}·(${fractionOfPi(4 * (g - 1), v)})` : ""} = 2π.`;
    }
    wrap.append(cap);
    return wrap;
  }

  if (diagram.kind === "rp2-frusta") {
    const {v, q, r} = diagram;
    const svg = el("svg", {viewBox: "0 0 420 225", role: "img", "aria-label": `Frustum stack turning balance for v = ${v}`});
    const layers = [];
    layers.push({label: `Möbius band M(d)`, topNote: "6 interior vertices (δ = d)", botTurn: "−2d", fill: "#d9eadf", stroke: "#1c5142"});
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
      if (layer.topTurn) {
        svg.append(el("text", {x: cx + wTop / 2 + 10, y: y + 10, "text-anchor": "start", class: "svg-turn"}, `rim ${layer.topTurn}`));
      }
      if (layer.botTurn) {
        svg.append(el("text", {x: cx + wBot / 2 + 10, y: y + boxH - 2, "text-anchor": "start", class: "svg-muted"}, `rim ${layer.botTurn}`));
      }
      if (layer.seam) {
        const seamY = y - 2;
        svg.append(el("line", {x1: cx - wTop / 2 - 14, y1: seamY, x2: cx - wTop / 2 - 2, y2: seamY, stroke: "#b95124", "stroke-width": 1.1, "stroke-dasharray": "2 2"}));
        svg.append(el("text", {x: cx - wTop / 2 - 18, y: seamY + 3, "text-anchor": "end", class: "svg-seam"}, layer.seam));
      }
      if (layer.botNote) {
        svg.append(el("text", {x: cx, y: y + boxH + 14, "text-anchor": "middle", class: "svg-muted"}, layer.botNote));
      }
      y += rowH + 2;
    });
    wrap.append(svg);
    const cap = document.createElement("figcaption");
    cap.textContent = `Proposition 4.7 turning ledger for v = 9 + 3·${q} + ${r} = ${v} with d = ${fractionOfPi(2, v)}: each frustum adds 3 vertices and shifts rim turning by −d.`;
    wrap.append(cap);
    return wrap;
  }

  if (diagram.kind === "nonorientable-pyramid") {
    const {g, v, R, K, d, c0, c1, F0, F1, w0, w1} = diagram;
    const c = R ? c1 : c0;
    const w = R ? w1 : w0;
    const F = R ? F1 : F0;
    const turnA = 5 * c, turnB = c + d;
    const intA = Math.PI - turnA; // acute! (< pi/2)
    const pPyr = Math.sqrt(3 - (w * w) / 4);
    const svg = el("svg", {viewBox: "0 0 420 225", role: "img", "aria-label": "Plan view of lateral pyramid and band plane (Figure 6b)"});

    // Place A = (0, 0), B = (w, 0) horizontal; prism interior ABOVE y = 0; pyramid apex Q_xy at (w/2, -pPyr) BELOW!
    const A = [0, 0], B = [w, 0], Q = [w / 2, -pPyr];
    // Incoming prism side into A makes interior angle intA with AB (going UP and RIGHT from A since intA < pi/2!)
    const inDir = [Math.cos(intA), Math.sin(intA)];
    // Outgoing prism side from B turns CCW by turnB (going UP and RIGHT from B at angle turnB)
    const outDir = [Math.cos(turnB), Math.sin(turnB)];
    const prevPt = [A[0] + 1.9 * inDir[0], A[1] + 1.9 * inDir[1]];
    const nextPt = [B[0] + 1.9 * outDir[0], B[1] + 1.9 * outDir[1]];
    // Intersection of dashed lines (corner of turn F_r!)
    const det = inDir[0] * outDir[1] - inDir[1] * outDir[0];
    let corner = null;
    if (Math.abs(det) > 1e-4) {
      const tC = ((B[0] - A[0]) * outDir[1] - (B[1] - A[1]) * outDir[0]) / det;
      corner = [A[0] + tC * inDir[0], A[1] + tC * inDir[1]];
    }
    // Line of vertical plane A+A-Q passes through A and Q!
    const aqLen = Math.hypot(Q[0] - A[0], Q[1] - A[1]);
    const aqU = [(Q[0] - A[0]) / aqLen, (Q[1] - A[1]) / aqLen];
    const planeBack = [A[0] - 1.5 * aqU[0], A[1] - 1.5 * aqU[1]];
    const planeFwd = [Q[0] + 0.65 * aqU[0], Q[1] + 0.65 * aqU[1]];

    const pts = [A, B, Q, prevPt, nextPt, planeBack, planeFwd];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = Math.min(...xs) - 0.5, maxX = Math.max(...xs) + 0.5;
    const minY = Math.min(...ys) - 0.3, maxY = Math.max(...ys) + 0.3;
    const sc = Math.min(360 / (maxX - minX), 185 / (maxY - minY));
    const ox = 210 - sc * (minX + maxX) / 2, oy = 114 + sc * (minY + maxY) / 2;
    const map = ([x, y]) => [ox + sc * x, oy - sc * y];

    // Shade band half-plane (left of AQ, away from B!)
    const leftN = [-aqU[1], aqU[0]]; // check side opposite B: dot(B-A, leftN)
    const bandSign = (B[0] * leftN[0] + B[1] * leftN[1]) > 0 ? -1 : 1;
    const bOff = [bandSign * leftN[0] * 1.4, bandSign * leftN[1] * 1.4];
    svg.append(el("polygon", {
      points: [planeBack, planeFwd, [planeFwd[0] + bOff[0], planeFwd[1] + bOff[1]], [planeBack[0] + bOff[0], planeBack[1] + bOff[1]]].map(p => map(p).join(",")).join(" "),
      fill: "#f7e3c6", "fill-opacity": 0.42
    }));

    // Prism local region (above AB, to the left of A->B)
    svg.append(el("polygon", {
      points: [prevPt, A, B, nextPt].map(p => map(p).join(",")).join(" "),
      fill: "#d9eadf", "fill-opacity": 0.65
    }));
    // Pyramid footprint triangle A-B-Q
    svg.append(el("polygon", {
      points: [A, B, Q].map(p => map(p).join(",")).join(" "),
      fill: "#cfe0ec", "fill-opacity": 0.6, stroke: "#235b8e", "stroke-width": 1.2
    }));
    // Prism boundary polyline
    svg.append(el("polyline", {
      points: [prevPt, A, B, nextPt].map(p => map(p).join(",")).join(" "),
      fill: "none", stroke: "#1c5142", "stroke-width": 2
    }));
    // Separating vertical plane A+A-Q
    const p1 = map(planeBack), p2 = map(planeFwd);
    svg.append(el("line", {x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: "#b95124", "stroke-width": 1.6, "stroke-dasharray": "5 3"}));
    // Highlight face edge A-Q that receives band
    const mA = map(A), mB = map(B), mQ = map(Q);
    svg.append(el("line", {x1: mA[0], y1: mA[1], x2: mQ[0], y2: mQ[1], stroke: "#b95124", "stroke-width": 2.8}));
    for (const [pt, lbl, dx, dy] of [[mA, "A", -11, 3], [mB, "B", 11, 4], [mQ, "Q_xy", 8, 13]]) {
      svg.append(el("circle", {cx: pt[0], cy: pt[1], r: 3.2, fill: "#193831"}));
      svg.append(el("text", {x: pt[0] + dx, y: pt[1] + dy, "text-anchor": "middle", class: "svg-label"}, lbl));
    }
    const prismLbl = map([(prevPt[0] + B[0]) / 2 + 0.1, (prevPt[1] + A[1]) / 2 + 0.1]);
    svg.append(el("text", {x: prismLbl[0], y: prismLbl[1], "text-anchor": "middle", class: "svg-label"}, `Prism (B-side)`));
    const bandLbl = map([A[0] + 0.7 * bOff[0], A[1] + 0.7 * bOff[1] - 0.25]);
    svg.append(el("text", {x: bandLbl[0], y: bandLbl[1], "text-anchor": "middle", class: "svg-seam"}, R ? "Frustum + M(d)" : "Band M(d) side"));
    svg.append(el("text", {x: mA[0] + 22, y: mA[1] - 12, "text-anchor": "start", class: "svg-muted"}, `π − 5c = ${deg(intA)} < 90°`));
    svg.append(el("text", {x: mB[0] + 12, y: mB[1] - 14, "text-anchor": "start", class: "svg-muted"}, `turn ${deg(turnB)}`));

    wrap.append(svg);
    const cap = document.createElement("figcaption");
    cap.textContent = `Figure 6(b) plan view (${R ? "side with r = 1 frustum" : "r = 0 side"}): interior angle π − 5c = ${deg(intA)} is acute, so the prism stays strictly on the B-side of plane A⁺A⁻Q (dashed red) while the band attaches on the opposite side. Total corner turn F = ${deg(F)}.`;
    wrap.append(cap);
    return wrap;
  }
  return null;
}

// Lookup by surface invariants. Only locally injective realisations count as CCPs.
function createTargetFinder({models, routes, modelTitle, openModel, openRoute}) {
  const el = id => document.getElementById(id);
  const genus = el("target-genus"), vertices = el("target-vertices"), impl = el("target-impl");
  // Orientability is a pair of radio buttons; this object gives it the interface of a select.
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
    // Table 2 of §5 (exact minima and strengthened small-genus lower bounds).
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
    const spectrumStart = orientable ? (g === 0 ? 4 : g === 1 ? 9 : 8 * g) : (g === 1 ? 9 : g === 2 ? 15 : 36 * (g - 2));
    for (const nearby of [v - 1, v + 1, spectrumStart, spectrumStart + 1]) {
      if (exactCount(nearby) && nearby >= spectrumStart) counts.add(nearby);
    }
    counts.delete(v);
    const nearest = [...counts].sort((a, b) => Math.abs(a - v) - Math.abs(b - v) || a - b).slice(0, 5).sort((a, b) => a - b);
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
    const label_ = document.createElement("span");
    label_.textContent = label;
    button.append(label_);
    button.onclick = fn;
    host.append(button);
  }

  function showResult({status, title, message = "", steps = [], reference = "", source, diagram = null}) {
    el("target-status").textContent = status;
    el("recipe-title").textContent = title;
    el("target-message").textContent = message;
    el("target-message").hidden = !message;
    const diagramHost = el("target-diagram");
    if (diagramHost) {
      diagramHost.replaceChildren();
      const fig = buildRecipeDiagram(diagram);
      if (fig) diagramHost.append(fig);
      diagramHost.hidden = !fig;
    }
    el("target-steps").replaceChildren(...steps.map(instruction => {
      const li = document.createElement("li");
      li.textContent = instruction;
      return li;
    }));
    el("target-reference").textContent = reference;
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
    el("genus-meaning").textContent = orientable
      ? "For an orientable surface, g counts handles (χ = 2 − 2g). Theorem 1.2(i) realises every v ≥ 8g for g ≥ 2."
      : "For a non-orientable surface, g counts crosscaps (χ = 2 − g). Theorem 1.2(ii) realises every v ≥ 36(g − 2) for g ≥ 3.";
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
          " CCP requires at least " + min + " vertices by Proposition 5.2 and Table 2 of the paper.", reference: "§5 · Vertex bounds, Table 2"});
      return;
    }

    const exact = model => model.orientable === orientable && model.genus === g && model.vertices.length === v;
    const meshes = regularModels.filter(exact);
    const matches = routeStages.filter(stage => exact(stage.model));
    matches.sort((a, b) => b.index - a.index);
    const animated = matches[0];

    const useLegacy = impl && impl.value === "legacy";
    let recipe = useLegacy
      ? (orientable ? orientableRecipeLegacy(g, v) : nonorientableRecipeLegacy(g, v))
      : (orientable ? orientableRecipe(g, v) : nonorientableRecipe(g, v));
    if (!recipe && animated && !useLegacy) {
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
        reference: "Companion collection · Original polygon coordinates and face cycles"
      };
    }
    if (!recipe) {
      const threshold = orientable ? 8 * g : 36 * (g - 2);
      const open = g === 2 && ((orientable && v <= 15) || (!orientable && v <= 14));
      const message = open
        ? "The paper leaves this count open (unresolved range: " + (orientable ? "10–15 vertices for orientable genus 2)." : "9–14 vertices for the Klein bottle).")
        : `This count lies in the intermediate range below the Theorem 1.2 threshold (${threshold} vertices). Whether it occurs is not settled by the general spectrum theorem; try ${threshold} or one of the other constructed counts.`;
      showResult({status: open ? "Open in the paper" : "Below general spectrum threshold",
        title: "No construction indexed for this count", message, reference: "§1 Theorem 1.2 · §5 Vertex bounds, Table 2"});
      return;
    }

    showResult({status: (orientable ? "Embedded" : "Immersed") + " CCP · " + v + " vertices" + (useLegacy ? " · Previous" : ""), ...recipe});
    if (animated) {
      action("steps", "Step through: " + animated.route.title, () => openRoute(animated.route, animated.index, useLegacy ? "legacy" : "current"));
    }
    const shownNames = new Set();
    for (const model of meshes) {
      if (shownNames.has(model.name)) continue;
      shownNames.add(model.name);
      action("model", "View model: " + modelTitle(model), () => openModel(model));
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
