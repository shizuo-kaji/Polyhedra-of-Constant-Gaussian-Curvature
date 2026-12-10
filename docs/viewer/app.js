(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const baseCollection = new Map(MODEL_LIBRARY.map(model => [model.name, model]));
  const routesByBand = {
    current: Constructions.list(baseCollection, {bandModel: "current"}),
    legacy: null
  };
  let bandModel = "current";
  function activeRoutes() {
    if (bandModel === "legacy" && !routesByBand.legacy) {
      routesByBand.legacy = Constructions.list(baseCollection, {bandModel: "legacy"});
    }
    return routesByBand[bandModel];
  }
  const routes = routesByBand.current;
  function getRouteById(id) {
    return activeRoutes().find(r => r.id === id) || routes[0];
  }
  const routeById = new Map(routes.map(route => [route.id, route]));

  // Merge newly constructed current-paper closed CCPs into the explorable library.
  const allModels = [...MODEL_LIBRARY];
  const collection = new Map(baseCollection);
  for (const extra of Constructions.extraModels(routes)) {
    if (!collection.has(extra.name)) {
      collection.set(extra.name, extra);
      allModels.push(extra);
    }
  }

  const titles = {
    tetrahedron: "Regular tetrahedron",
    flat_torus: "Flat torus",
    leopold: "Leopold’s genus-three polyhedron (§3.1)",
    leopold_drilling: "Triangularly drilled Leopold polyhedron (§3.1)",
    windows: "Prism with windows (§3.2)",
    odd_window: "Prism with odd window W* (§3.3)",
    two_windows_chain: "Two windows with chain vertex (§3.3)",
    corner_replacement: "Corner replacement prism, Fig. 4c (§3.3)",
    shared_windows: "Prism with shared windows (companion)",
    drilled_windows: "Octagonally drilled window surface (companion)",
    central_handle: "Central handle (companion)",
    historical_cube: "Cube construction (historical)",
    appendixA_rp2: "Projective plane from Appendix A M(2π/9)",
    appendixA_klein: "Flat Klein bottle from Appendix A M(0)",
    appendixA_core: "N₃ from Appendix A bands on S₃ (§4.2)",
    face_crosscap: "N₅ from face-interior crosscap (§4.2 Cor. 4.6)",
    frustum_cap: "Projective plane via frustum & cap (§4.3 Prop. 4.7)",
    prism_pyramids: "N₃ via lateral pyramids & frustum (§4.3 Thm. 1.2)",
    mobius_bands: "Möbius bands on convex core S_g (§4.2)",
    projective_plane: "Projective plane (repository)",
    klein_bottle: "Klein bottle (repository)",
    antiprism: "Antiprism with bands (companion)",
    uniform_core: "Uniform core with bands (companion)",
    tetrahemihexahedron: "Tetrahemihexahedron (Appendix C)",
    cubohemioctahedron: "Cubohemioctahedron (companion)",
    historical_cuboctahedron: "Cuboctahedron with bands (historical)",
    cubohemioctahedron_hexagonal_drilling: "Hexagonally drilled cubohemioctahedron",
    small_rhombihexahedron: "Small rhombihexahedron",
    small_rhombihexahedron_square_drilling: "Square-drilled small rhombihexahedron",
    small_dodecahemidodecahedron: "Small dodecahemidodecahedron"
  };
  const modelTitle = model => titles[model.name.replace(/^(embedded|immersed|singular)_(nonorientable|orientable)_g\d+_v\d+_/, "")] || model.construction;
  const category = model => model.name.split("_")[0];
  const capital = text => text[0].toUpperCase() + text.slice(1);
  const minus = number => String(number).replace(/-/g, "−");
  const text = (id, value) => { byId(id).textContent = value; };

  function options(select, entries) {
    select.replaceChildren(...entries.map(([value, title]) => new Option(title, value)));
  }
  const radios = name => [...document.querySelectorAll(`input[name="${name}"]`)];
  const radioValue = name => radios(name).find(r => r.checked)?.value;
  const setRadio = (name, value) => radios(name).forEach(r => { r.checked = r.value === value; });
  const onRadio = (name, fn) => radios(name).forEach(r => r.addEventListener("change", fn));
  const span = (className, value) => {
    const node = document.createElement("span");
    node.className = className;
    node.textContent = value;
    return node;
  };
  // Split "§3.2 · Prism with windows W(a)" into its section tag and its name.
  function splitTitle(title) {
    const m = /^((?:§|App\.)[^·]*?)\s·\s(.+)$/.exec(title);
    return m ? [m[1], m[2]] : ["", title];
  }
  // Buttons that open another mode carry that mode's icon, so the destination is visible at a glance.
  const icons = {steps: "i-steps", model: "i-model", find: "i-find"};
  const destination = {steps: "Open in Constructions", model: "Open in Models", find: "Open in Find a CCP"};
  function actionButton(kind, label, fn, primary = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "act" + (primary ? " primary" : "");
    button.title = destination[kind];
    button.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${icons[kind]}"/></svg>`;
    button.append(span("", label));
    button.onclick = fn;
    return button;
  }

  // Try to represent an angle in radians as an exact small rational multiple of pi.
  function exactPiLabel(rad) {
    if (Math.abs(rad) < 1e-7) return "0";
    const ratio = rad / Math.PI;
    for (let den = 1; den <= 72; den++) {
      const num = Math.round(ratio * den);
      if (Math.abs(ratio - num / den) < 1e-6) {
        return fractionOfPi(num, den);
      }
    }
    return null;
  }

  function formatAngle(rad, useRadians) {
    const exact = exactPiLabel(rad);
    const num = useRadians ? minus(rad.toFixed(5)) + " rad" : minus((rad * 180 / Math.PI).toFixed(2)) + "°";
    return exact ? `${exact} (${num})` : num;
  }

  function formatAngleCompact(rad, useRadians) {
    const exact = exactPiLabel(rad);
    if (exact) return exact;
    return useRadians ? minus(rad.toFixed(4)) + " rad" : minus((rad * 180 / Math.PI).toFixed(2)) + "°";
  }

  // Populate the model selector (narrow screens) and the model list (wide screens).
  const modelList = byId("model-list");
  const modelItems = [];
  for (const type of ["embedded", "immersed", "singular"]) {
    const group = document.createElement("optgroup");
    group.label = capital(type);
    const models = allModels.filter(model => category(model) === type);
    models.sort((a, b) => Number(b.orientable) - Number(a.orientable) || a.genus - b.genus || a.vertices.length - b.vertices.length);
    let heading = null;
    for (const model of models) {
      group.append(new Option(modelTitle(model) + " · g = " + model.genus + " · " + model.vertices.length + " vertices", model.name));
      const headingText = capital(type) + " · " + (model.orientable ? "orientable" : "non-orientable");
      if (!heading || heading.textContent !== headingText) {
        heading = span("cat-group", headingText);
        heading.setAttribute("role", "heading");
        heading.setAttribute("aria-level", "3");
        heading.style.display = "block";
        modelList.append(heading);
      }
      const item = document.createElement("button");
      item.type = "button";
      item.className = "cat-item";
      item.dataset.id = model.name;
      const meta = "g = " + model.genus + " · " + model.vertices.length + " vertices";
      item.append(span("cat-name", modelTitle(model)), span("cat-meta", meta));
      item.onclick = () => { byId("model").value = model.name; byId("model").onchange(); };
      item._heading = heading;
      item._search = (modelTitle(model) + " " + meta + " " + headingText).toLowerCase().replace(/\s+/g, "");
      modelItems.push(item);
      modelList.append(item);
    }
    byId("model").append(group);
  }
  byId("model").value = "embedded_orientable_g3_v24_windows";
  const emptyNote = span("cat-empty", "No model matches this filter.");
  emptyNote.hidden = true;
  modelList.append(emptyNote);
  byId("model-filter").addEventListener("input", () => {
    const query = byId("model-filter").value.toLowerCase().replace(/\s+/g, "");
    const visibleHeadings = new Set();
    for (const item of modelItems) {
      item.hidden = !!query && !item._search.includes(query);
      if (!item.hidden) visibleHeadings.add(item._heading);
    }
    for (const node of modelList.querySelectorAll(".cat-group")) node.hidden = !visibleHeadings.has(node);
    emptyNote.hidden = visibleHeadings.size > 0;
  });

  // Populate grouped construction route selector matching paper sections
  const routeGroups = [
    ["orientable", "§3 · Embedded orientable surfaces"],
    ["nonorientable", "§4 & Appendix A · Non-orientable immersions"],
    ["appendices", "Appendices & companion examples"]
  ];
  for (const [key, label] of routeGroups) {
    const group = document.createElement("optgroup");
    group.label = label;
    const heading = span("cat-group", label);
    heading.setAttribute("role", "heading");
    heading.setAttribute("aria-level", "3");
    heading.style.display = "block";
    byId("route-list").append(heading);
    for (const route of routes.filter(r => r.group === key)) {
      group.append(new Option(route.title, route.id));
      const [sec, name] = splitTitle(route.title);
      const item = document.createElement("button");
      item.type = "button";
      item.className = "cat-item route";
      item.dataset.id = route.id;
      item.append(span("cat-sec", sec), span("cat-name", name), span("cat-meta", route.steps.length + " steps"));
      item.onclick = () => { byId("route").value = route.id; byId("route").onchange(); };
      byId("route-list").append(item);
    }
    byId("route").append(group);
  }

  // Mark the displayed item in a list and scroll it into view inside the list only.
  function markCurrent(list, id) {
    let active = null;
    for (const item of list.querySelectorAll(".cat-item")) {
      const on = item.dataset.id === id;
      item.setAttribute("aria-current", String(on));
      if (on) active = item;
    }
    if (!active || list.hidden || !list.clientHeight) return;
    const top = active.offsetTop - list.offsetTop, bottom = top + active.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top - 30;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 10;
  }

  let mode = "guide", index = 0, current, currentSummary = null, edges = [], viewer;
  function showRenderError() {
    text("render-error", "The 3D view is unavailable in this browser. Measurements and surface data remain available alongside the view.");
    byId("render-error").hidden = false;
    for (const id of ["wire", "annotate", "zoom-in", "zoom-out", "reset"]) byId(id).disabled = true;
  }
  try {
    viewer = new MeshViewer(byId("mesh"), {onPick: picked});
  } catch (error) {
    console.error(error);
    showRenderError();
  }

  function openModelByName(name) {
    if (!collection.has(name)) return;
    byId("model").value = name;
    visitMode("general");
  }

  function openRouteById(id, stepIndex = 0, band = null) {
    if (!routeById.has(id)) return;
    if (band === "legacy" || band === "current") {
      bandModel = band;
      setRadio("band-impl", band);
    }
    byId("route").value = id;
    index = Math.max(0, Math.min(stepIndex, getRouteById(id).steps.length - 1));
    setRadio("measure-kind", "vertex");
    visitMode("construction");
  }

  function openTarget(orientable, g, v) {
    planner.jumpTo(orientable, g, v);
    visitMode("target");
  }

  // --- Build the Interactive Paper Guide (Table 1, Sections 3–4 Roadmap, Table 2) ---
  function buildPaperGuide() {
    const pieces = [
      {
        name: "n-gonal tunnel", ref: "Lemma 3.1",
        along: "Two parallel faces", verts: "+2n", defect: "−2π/n", dchi: "−2",
        effect: "None on adjoining vertices",
        action: {label: "Tunnel (§3.1)", fn: () => openRouteById("leopold-drilling", 1)}
      },
      {
        name: "Window W(a)", ref: "Lemma 3.3",
        along: "A side of a prism", verts: "+4", defect: "−2a", dchi: "−2",
        effect: "Defect lowered by π − 2a",
        action: {label: "W(π/8)", fn: () => openRouteById("windows", 1)}
      },
      {
        name: "Window W*(a)", ref: "Lemma 3.5",
        along: "A side of a prism", verts: "+5", defect: "−2a", dchi: "−2",
        effect: "Defect lowered by π − 5a/2",
        action: {label: "W*(2π/17)", fn: () => openRouteById("odd-window", 0)}
      },
      {
        name: "Möbius band M(d)", ref: "Lemma 4.1",
        along: "Equilateral triangular rim", verts: "+6", defect: "d", dchi: "−1",
        effect: "Rim turning −2d (needs 3d)",
        action: {label: "M(2π/9)", fn: () => openRouteById("mobius-band", 1)}
      },
      {
        name: "Triangular frustum", ref: "Prop. 4.7",
        along: "Equilateral triangular rim", verts: "+3", defect: "d", dchi: "0",
        effect: "Rim turning shifted by −d",
        action: {label: "Frustum (§4.3)", fn: () => openRouteById("projective-frusta", 1)}
      },
      {
        name: "Lateral pyramid", ref: "§4.3, Fig. 6",
        along: "A prism rectangle", verts: "+1", defect: "4c", dchi: "0",
        effect: "Corner defects lowered by c",
        action: {label: "Pyramid (§4.3)", fn: () => openRouteById("prism-pyramids", 1)}
      }
    ];
    const piecesTable = document.createElement("table");
    piecesTable.className = "data-table pieces-table";
    piecesTable.innerHTML = `<thead><tr><th scope="col">Piece</th><th scope="col">Attached along</th><th scope="col">New vertices</th><th scope="col">Their defect</th><th scope="col">Δχ</th><th scope="col">Effect on the seam</th><th scope="col"><span class="sr-only">View</span></th></tr></thead><tbody></tbody>`;
    for (const p of pieces) {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.append(span("piece-name", p.name), span("piece-ref", p.ref));
      tr.append(th);
      for (const [value, cls] of [[p.along, ""], [p.verts, "num-col"], [p.defect, "num-col"], [p.dchi, "num-col"], [p.effect, ""]]) {
        const td = document.createElement("td");
        if (cls) td.className = cls;
        td.textContent = value;
        tr.append(td);
      }
      const td = document.createElement("td");
      td.append(actionButton("steps", p.action.label, p.action.fn));
      tr.append(td);
      piecesTable.tBodies[0].append(tr);
    }
    byId("pieces-grid").replaceChildren(piecesTable);

    const orientableCards = [
      {
        sec: "§3.1 · Adding handles at fixed defect", thm: "Lemma 3.1 · Theorem 3.2 · Fig. 1",
        title: "Leopold’s polyhedron & triangular drilling",
        body: "An order-three rotation of Leopold’s 12-vertex genus-3 polyhedron fixes two parallel equilateral faces. Drilling g − 3 disjoint triangular tunnels gives e_g ≤ 6(g − 1) for every g ≥ 3 at defect −2π/3.",
        actions: [
          ["steps", "g = 3 → 4", () => openRouteById("leopold-drilling", 0)],
          ["find", "g = 5, v = 24", () => openTarget(true, 5, 24)]
        ]
      },
      {
        sec: "§3.2 · A prism with windows", thm: "Lemma 3.3 · Theorem 3.4 · Fig. 2",
        title: "Pinched windows on a regular 2g-gonal prism",
        body: "Placing g windows W(a) on alternate sides of a 2g-gonal prism lowers every prism corner from π/g to π/g − (π − 2a) = −2a, giving 8g embedded vertices for all g ≥ 2.",
        actions: [
          ["steps", "g = 0 → 2", () => openRouteById("windows", 0)],
          ["model", "Fig. 2: g = 3, v = 24", () => openModelByName("embedded_orientable_g3_v24_windows")]
        ]
      },
      {
        sec: "§3.3 · Prescribing the vertex count", thm: "Lemmas 2.5, 3.5, 3.6 · Figs. 3–4 · Thm. 1.2(i)",
        title: "Odd window W*(a) & planar corner replacement",
        body: "Pinching one window’s inner edge adds a 5th vertex for odd counts; grouping each window with clockwise turns into a Lemma 3.6 arc and applying Lemma 2.5 realises every integer v ≥ 8g.",
        actions: [
          ["steps", "W*(a), v = 17", () => openRouteById("odd-window", 0)],
          ["steps", "Fig. 4(c): g = 3, v = 25", () => openRouteById("corner-replacement-25", 0)],
          ["find", "Fig. 4(b): g = 3, v = 40", () => openTarget(true, 3, 40)]
        ]
      }
    ];

    const nonorientableCards = [
      {
        sec: "§4.1 & Appendix A · Attaching a Möbius band", thm: "Lemmas 4.1, 4.2, A.1 · Cor. 4.3 · Fig. 7",
        title: "Threefold-symmetric band M(p, q, h), ℝP² & Klein bottle",
        body: "Moving the boundary triangle A_i = ρ^i(p, q/√3, 0) while raising interior triples B_i, C_i yields M(d) for all |d| ≤ 2π/9 with rim turning −2d. Capping M(2π/9) gives 9-vertex ℝP²; doubling M(0) gives a 15-vertex flat Klein bottle.",
        actions: [
          ["steps", "M(p, q, h)", () => openRouteById("mobius-band", 0)],
          ["find", "ℝP², v = 9", () => openTarget(false, 1, 9)]
        ]
      },
      {
        sec: "§4.2 · A sphere with g triangular holes", thm: "Lemma 4.4 · Thm. 4.5 · Cor. 4.6 · Fig. 5",
        title: "Convex cupola S_g (9g) & face-interior crosscaps (9(g − 2))",
        body: "Puncturing g equilateral triangles in the cupola S_g gives turning 3d_g and 9g vertices on N_g. For g ≥ 5, cutting g − 4 small equilateral holes in a face of the 18-vertex genus-2 CCP and attaching M(−2π/9) gives 9(g − 2) vertices.",
        actions: [
          ["steps", "S₃ → N₃, v = 27", () => openRouteById("convex-core", 0)],
          ["steps", "Cor. 4.6: N₅, v = 27", () => openRouteById("face-crosscap", 0)]
        ]
      },
      {
        sec: "§4.3 · Prescribing the vertex count", thm: "Prop. 4.7 · Lemma 2.5 · Fig. 6 · Thm. 1.2(ii)",
        title: "Stacked frusta on ℝP² & lateral pyramids on a prism",
        body: "Stacking q equilateral frusta plus an r-vertex cap (r ∈ {0, 1, 2}) realises every v ≥ 9 on ℝP². For g ≥ 3 and every v ≥ 36(g − 2), pyramids on a height-2 prism plus an optional frustum and corner replacement realise N_g.",
        actions: [
          ["steps", "ℝP², v = 12–14", () => openRouteById("projective-frusta", 0)],
          ["steps", "Fig. 6: N₃, v = 36", () => openRouteById("prism-pyramids", 0)],
          ["find", "Fig. 6(b): N₄, v = 72", () => openTarget(false, 4, 72)]
        ]
      }
    ];

    const appendices = [
      {
        sec: "Appendix B · Fig. 8", title: "Nine-vertex embedded flat torus",
        body: "Three twisted equilateral rings joined by three vertex-transitive annuli (k = 0 by symmetry alone), plus flat subdivisions for all v ≥ 9.",
        actions: [["steps", "Flat subdivisions", () => openRouteById("vertices", 0)]]
      },
      {
        sec: "Appendix C · Figs. 9–10, Table 3", title: "Singular polygonal models",
        body: "Dropping local injectivity yields a 6-vertex flat torus, the 6-vertex tetrahemihexahedron (ℝP²), and a 9-vertex doubled flat Klein bottle.",
        actions: [["model", "6-vertex singular torus", () => openModelByName("singular_orientable_g1_v6_flat_torus")]]
      },
      {
        sec: "§5 · Companion repository", title: "Companion repository models",
        body: "Additional small-genus models (marked † in Table 2), shared-window and central-handle embeddings, octahedral immersions, and 3D-printable STLs.",
        actions: [["model", "All models", () => visitMode("general")]]
      }
    ];

    const card = item => {
      const node = document.createElement("article");
      node.className = "roadmap-card";
      const meta = document.createElement("div");
      meta.className = "rc-meta";
      meta.append(span("rc-sec", item.sec));
      if (item.thm) meta.append(span("rc-thm", item.thm));
      const h = document.createElement("h3");
      h.textContent = item.title;
      const p = document.createElement("p");
      p.textContent = item.body;
      const box = document.createElement("div");
      box.className = "rc-actions";
      item.actions.forEach(([kind, label, fn], i) => box.append(actionButton(kind, label, fn, i === 0)));
      node.append(meta, h, p, box);
      return node;
    };

    const host = byId("roadmap-columns");
    host.replaceChildren();
    for (const [heading, list] of [
      ["§3 · Embedded orientable surfaces", orientableCards],
      ["§4 & Appendix A · Immersed non-orientable surfaces", nonorientableCards]
    ]) {
      const col = document.createElement("div");
      col.className = "roadmap-col";
      col.append(span("roadmap-col-title", heading), ...list.map(card));
      host.append(col);
    }
    const appRow = document.createElement("div");
    appRow.className = "roadmap-appendices";
    appRow.append(...appendices.map(card));
    host.append(appRow);

    // Interactive Table 2 (exact match to sections/vertex-bounds.tex!)
    const eRow = [
      {g: 0, label: "4", v: 4, kind: "exact"},
      {g: 1, label: "8", v: 8, kind: "exact"},
      {g: 2, label: "[10, 16]", v: 16, kind: "paper"},
      {g: 3, label: "[10, 12]", v: 12, kind: "paper"},
      {g: 4, label: "[11, 18]", v: 18, kind: "paper"},
      {g: 5, label: "[12, 24]", v: 24, kind: "paper"},
      {g: 6, label: "[13, 30]", v: 30, kind: "paper"},
      {g: 7, label: "[13, 24]", v: 24, kind: "paper"}
    ];
    const iRow = [
      {g: 0, label: "—", v: null},
      {g: 1, label: "9", v: 9, kind: "exact"},
      {g: 2, label: "[9, 15]", v: 15, kind: "paper"},
      {g: 3, label: "[9, 17†]", v: 17, kind: "notes"},
      {g: 4, label: "[9, 24†]", v: 24, kind: "notes"},
      {g: 5, label: "[10, 27]", v: 27, kind: "paper"},
      {g: 6, label: "[10, 32†]", v: 32, kind: "notes"},
      {g: 7, label: "[10, 45]", v: 45, kind: "paper"}
    ];
    const table = document.createElement("table");
    table.className = "data-table bounds-table";
    table.innerHTML = `<thead><tr><th scope="col">Genus g</th>${[0,1,2,3,4,5,6,7].map(g => `<th scope="col">${g}</th>`).join("")}</tr></thead><tbody></tbody>`;
    const tbody = table.querySelector("tbody");
    for (const [labelHtml, orientable, row] of [["e<sub>g</sub><small>embedded orientable</small>", true, eRow], ["i<sub>g</sub><small>immersed non-orientable</small>", false, iRow]]) {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.innerHTML = labelHtml;
      tr.append(th);
      for (const cell of row) {
        const td = document.createElement("td");
        if (cell.v == null) {
          td.append(span("bound-dash", "—"));
        } else {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "bound-btn " + cell.kind;
          btn.textContent = cell.label;
          btn.title = `Find a CCP: ${orientable ? "orientable" : "non-orientable"} genus ${cell.g}, ${cell.v} vertices`;
          btn.onclick = () => openTarget(orientable, cell.g, cell.v);
          td.append(btn);
        }
        tr.append(td);
      }
      tbody.append(tr);
    }
    byId("bounds-table-wrap").replaceChildren(table);

    for (const button of document.querySelectorAll("[data-goto]")) button.onclick = () => visitMode(button.dataset.goto);
    for (const button of document.querySelectorAll("[data-scroll]")) {
      button.onclick = () => byId(button.dataset.scroll).scrollIntoView({behavior: "smooth", block: "start"});
    }
  }

  // --- Picking & Measurement Inspector (Vertex Star / Interior Face Angle / Edge) ---
  function picked(selection) {
    if (!selection) return;
    if (selection.kind === "vertex") {
      byId("vertex").value = String(selection.vertex);
    } else if (selection.kind === "edge") {
      const id = [selection.a, selection.b].sort((a, b) => a - b).join(",");
      byId("edge").value = id;
    } else if (selection.kind === "angle") {
      byId("face").value = String(selection.face);
      setCornerOptions();
      byId("corner").value = String(selection.corner);
    }
    readMeasurement();
  }

  function setCornerOptions() {
    const face = current.faces[Number(byId("face").value)];
    options(byId("corner"), face.map((v, i) => [i, "v" + (v + 1)]));
  }

  function readMeasurement() {
    const kind = radioValue("measure-kind") || "vertex";
    const isVertex = kind === "vertex", isAngle = kind === "angle", isEdge = kind === "edge";
    byId("vertex-box").hidden = !isVertex;
    byId("edge-box").hidden = !isEdge;
    byId("angle-box").hidden = !isAngle;
    byId("length-units").hidden = !isEdge;
    byId("angle-unit-box").hidden = isEdge;
    byId("vertex-meta").hidden = !isVertex;
    byId("vertex-breakdown").hidden = !isVertex;
    updateColourKey();

    const useRadians = radioValue("angle-unit") === "radians";
    viewer?.setPickMode(kind);

    if (isVertex) {
      const vId = Number(byId("vertex").value);
      const star = MeshViewer.vertexStar(current, vId, currentSummary?.boundaryVertices);
      viewer?.setSelection({kind: "vertex", vertex: vId});
      const valStr = formatAngle(star.curvatureRad, useRadians);
      text("value", valStr);
      const sym = star.isBoundary ? "k" : "δ";
      const role = star.isBoundary
        ? `Boundary rim vertex · turning k = π − Θ (${star.corners.length} incident faces)`
        : `Interior vertex · angle defect δ = 2π − Θ (${star.corners.length} incident faces)`;
      const target = Number.isFinite(current.expected_defect) ? current.expected_defect : current.targetDefect;
      let statusNote = "";
      if (!star.isBoundary && Number.isFinite(target)) {
        const err = Math.abs(star.curvatureRad - target);
        statusNote = err < 1e-6
          ? ` · Matches target ${formatAngleCompact(target, useRadians)} (err ${err.toExponential(1)})`
          : ` · Target ${formatAngleCompact(target, useRadians)} (awaiting next gluing step)`;
      }
      text("vertex-meta", role + statusNote);

      const bd = byId("vertex-breakdown");
      bd.replaceChildren();
      for (const c of star.corners) {
        const row = document.createElement("div");
        row.className = "vb-row";
        const val = useRadians ? c.angleRad.toFixed(5) + " rad" : c.angleDeg.toFixed(2) + "°";
        row.innerHTML = `<span>Face F${c.face + 1} (${current.faces[c.face].length}-gon)</span><span>${val}</span>`;
        bd.append(row);
      }
      const tot = document.createElement("div");
      tot.className = "vb-total";
      const sumStr = useRadians ? star.angleSumRad.toFixed(5) + " rad" : star.angleSumDeg.toFixed(2) + "°";
      tot.innerHTML = `<span>Angle sum Θ(v${vId + 1})</span><span>${sumStr}</span>`;
      bd.append(tot);

      const callout = `v${vId + 1} · ${sym} = ${formatAngleCompact(star.curvatureRad, useRadians)}`;
      viewer?.setMeasurementLabel(byId("annotate").checked ? callout : null);
      text("measure-help", "Click a vertex on the surface, or choose one above, to see every face angle around it.");
      return;
    }

    if (isAngle) {
      const face = Number(byId("face").value), corner = Number(byId("corner").value);
      viewer?.setSelection({kind, face, corner});
      const degVal = MeshViewer.cornerAngle(current, face, corner);
      const radVal = degVal * Math.PI / 180;
      text("value", useRadians ? radVal.toFixed(5) + " rad" : degVal.toFixed(2) + "°");
      const name = "F" + (face + 1) + " · v" + (current.faces[face][corner] + 1);
      viewer?.setMeasurementLabel(byId("annotate").checked ? name + "   " + byId("value").textContent : null);
      text("measure-help", "Click inside a face near one of its corners, or choose the face and corner above.");
      return;
    }

    const [a, b] = byId("edge").value.split(",").map(Number);
    viewer?.setSelection({kind, a, b});
    const len = MeshViewer.edgeLength(current, a, b);
    text("value", len.toFixed(4));
    const name = "v" + (a + 1) + "–v" + (b + 1);
    viewer?.setMeasurementLabel(byId("annotate").checked ? name + "   " + byId("value").textContent : null);
    text("measure-help", "Click an edge on the surface, or choose one above.");
  }

  function showCurvatureData(model, summary) {
    const hasBoundary = summary.boundary.length > 0;
    const fmtRange = list => {
      if (!list.length) return "none";
      const vals = list.map(x => x.value);
      const lo = Math.min(...vals), hi = Math.max(...vals);
      if (hi - lo <= 1e-6) return formatAngleCompact(lo, false);
      return `${formatAngleCompact(lo, false)} to ${formatAngleCompact(hi, false)}`;
    };

    if (hasBoundary) {
      byId("metric-primary-dt").innerHTML = "<i>b</i>";
      byId("metric-primary-dt").title = "Boundary rims";
      text("genus", String(summary.rimCount));
      text("defect-label", summary.interior.length ? `Interior defect (${summary.interior.length} v)` : "Interior vertices");
      text("defect", fmtRange(summary.interior));
      byId("boundary-line").hidden = false;
      text("boundary-label", `Boundary turning (${summary.boundary.length} v)`);
      text("boundary-turning", fmtRange(summary.boundary));
      byId("gb-line").hidden = false;
      text("gb-check", `${fractionOfPi(2 * summary.chi, 1)} (err ${summary.gbError.toExponential(1)})`);
      return;
    }

    byId("metric-primary-dt").innerHTML = "<i>g</i>";
    byId("metric-primary-dt").title = "Genus";
    text("genus", String(model.genus));
    byId("boundary-line").hidden = true;
    byId("gb-line").hidden = true;
    const vals = summary.interior.map(x => x.value);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo > 1e-6) {
      text("defect-label", "Vertex defect range");
      text("defect", `${minus((lo * 180 / Math.PI).toFixed(2))}° to ${minus((hi * 180 / Math.PI).toFixed(2))}°`);
      return;
    }
    text("defect-label", "Common vertex defect");
    text("defect", fractionOfPi(2 * summary.chi, vals.length));
  }

  const planner = createTargetFinder({
    models: allModels, routes, modelTitle,
    openModel(model) { openModelByName(model.name); },
    openRoute(route, stepIndex, band) { openRouteById(route.id, stepIndex, band); }
  });

  // Colour key on the 3D view: list only the colours actually in use.
  const keyState = {changed: false, marked: false, rim: false, status: false};
  function updateColourKey() {
    const entries = [];
    if (keyState.changed) entries.push(["changed", "Changed in this step"]);
    if (keyState.marked && !(keyState.status && byId("defect-colors").checked)) entries.push(["dot pending", "New vertex"]);
    if (radioValue("measure-kind") === "vertex") entries.push(["star", "Faces around the selected vertex"]);
    if (keyState.rim) entries.push(["rim", "Open boundary rim"]);
    if (keyState.status && byId("defect-colors").checked) {
      entries.push(["dot target", "Vertex with the target defect"], ["dot pending", "Vertex awaiting a later gluing"]);
      if (keyState.rim) entries.push(["dot rimdot", "Rim vertex"]);
    }
    byId("colour-key").replaceChildren(...entries.map(([cls, label]) => {
      const li = document.createElement("li");
      li.append(span("sw " + cls, ""), label);
      return li;
    }));
  }

  function render(preserveView = false) {
    const guiding = mode === "guide", planning = mode === "target", following = mode === "construction", exploring = mode === "general";
    byId("guide-btn").setAttribute("aria-pressed", String(guiding));
    byId("construction").setAttribute("aria-pressed", String(following));
    byId("general").setAttribute("aria-pressed", String(exploring));
    byId("find-target").setAttribute("aria-pressed", String(planning));

    byId("guide").hidden = !guiding;
    byId("planner").hidden = !planning;
    byId("workbench").hidden = guiding || planning;

    if (guiding) {
      document.title = "Paper guide · Polyhedra of Constant Gaussian Curvature";
      return;
    }
    if (planning) {
      document.title = "Find a CCP · Polyhedra of Constant Gaussian Curvature";
      planner.restore(location.hash);
      return;
    }

    byId("construction-card").hidden = !following;
    byId("model").hidden = following;
    byId("route").hidden = !following;
    byId("model-filter").hidden = following;
    byId("model-list").hidden = following;
    byId("route-list").hidden = !following;
    const label = byId("choose-label");
    label.htmlFor = following ? "route" : "model";
    label.textContent = following ? "Constructions" : "Models";

    const route = getRouteById(byId("route").value);
    const lastStep = route.steps.length - 1;
    if (index > lastStep) index = lastStep;
    const step = following ? route.steps[index] : null;
    current = step ? step.model : collection.get(byId("model").value);

    byId("band-impl-box").hidden = !(following && route.usesBand);
    if (following && route.usesBand) setRadio("band-impl", bandModel);

    if (following) {
      const [sec, name] = splitTitle(route.title);
      text("title", name);
      text("category", sec ? "Construction · " + sec : "Construction");
      markCurrent(byId("route-list"), route.id);
    } else {
      text("title", modelTitle(current));
      text("category", capital(category(current)) + " · " + (current.orientable ? "orientable" : "non-orientable"));
      markCurrent(byId("model-list"), current.name);
    }
    const srcEl = byId("model-source");
    if (!following && current.source) {
      srcEl.textContent = current.source;
      srcEl.hidden = false;
    } else if (following && route.summary) {
      srcEl.textContent = route.summary;
      srcEl.hidden = false;
    } else {
      srcEl.hidden = true;
    }
    document.title = byId("title").textContent + " · Polyhedra of Constant Gaussian Curvature";

    if (following) {
      text("step-count", "Step " + (index + 1) + " of " + (lastStep + 1));
      text("step-title", step.title);
      text("step-text", step.description);
      const fBox = byId("step-formula");
      if (step.formula) { fBox.textContent = step.formula; fBox.hidden = false; }
      else fBox.hidden = true;
      text("reference", step.reference ?? route.reference);

      const connections = byId("connections");
      connections.replaceChildren();
      for (const other of activeRoutes()) {
        if (other.id === route.id) continue;
        const leadsHere = index === 0 && other.steps.at(-1).model.name === step.model.name;
        const continues = index === lastStep && other.steps[0].model.name === step.model.name;
        if (!leadsHere && !continues) continue;
        const button = document.createElement("button");
        button.className = "route-link";
        button.textContent = (leadsHere ? "How the starting surface is built: " : "Continue with ") + other.title;
        button.onclick = () => { byId("route").value = other.id; byId("route").onchange(); };
        connections.append(button);
      }
      byId("step-prev").disabled = index === 0;
      byId("step-next").disabled = index === lastStep;
      byId("steps").replaceChildren(...route.steps.map((item, i) => {
        const button = document.createElement("button");
        button.textContent = String(i + 1);
        button.title = item.title;
        button.setAttribute("aria-label", "Step " + (i + 1) + ". " + item.title);
        if (i === index) button.setAttribute("aria-current", "step");
        else if (i < index) button.className = "done";
        button.addEventListener("click", () => { index = i; render(true); byId("steps").children[i].focus(); });
        return button;
      }));
    }

    currentSummary = MeshViewer.curvatureSummary(current);
    edges = currentSummary.edges.map(({a, b}) => [a, b]);
    const hasBoundary = currentSummary.boundary.length > 0;
    const type = hasBoundary
      ? "Open building-block piece"
      : (following && !baseCollection.has(current.name) && !Number.isFinite(current.expected_defect)
        ? "Intermediate construction stage"
        : capital(category(current)));
    text("surface-type", type + " · " + (current.orientable ? "Orientable" : "Non-orientable"));
    text("chi", minus(currentSummary.chi));
    text("vertices", current.vertices.length);
    text("edges", edges.length);
    text("faces", current.faces.length);
    showCurvatureData(current, currentSummary);

    // Compute vertex status colouring for intermediate / open stages
    const targetVal = Number.isFinite(current.expected_defect) ? current.expected_defect : (step?.targetDefect ?? current.targetDefect);
    let vertexStatuses = null;
    if (following && (hasBoundary || Number.isFinite(targetVal))) {
      vertexStatuses = currentSummary.all.map(info => {
        if (info.isBoundary) return "boundary";
        if (Number.isFinite(targetVal)) return Math.abs(info.value - targetVal) < 1e-6 ? "target" : "pending";
        return "target";
      });
    }
    const showStatusToggle = following && !!vertexStatuses;
    byId("defect-color-wrap").hidden = !showStatusToggle;

    const highlights = {
      faces: step?.changedFaces || [],
      vertices: step?.changedVertices || [],
      vertexStatuses
    };
    byId("reveal-wrap").hidden = highlights.faces.length + highlights.vertices.length === 0;
    Object.assign(keyState, {changed: highlights.faces.length > 0, marked: highlights.vertices.length > 0, rim: hasBoundary, status: showStatusToggle});
    viewer?.setModel(current, highlights, {preserveView});
    viewer?.setRevealChanges(following && !byId("reveal-wrap").hidden && byId("reveal").checked);
    viewer?.setDefectStatus(showStatusToggle && byId("defect-colors").checked);

    // Populate measurement selectors
    options(byId("vertex"), current.vertices.map((_, i) => {
      const info = currentSummary.all[i];
      const tag = info.isBoundary ? " · rim (k = " + formatAngleCompact(info.value, false) + ")" : " · δ = " + formatAngleCompact(info.value, false);
      return [i, "v" + (i + 1) + tag];
    }));
    options(byId("edge"), edges.map(([a, b]) => [[a, b].join(","), "v" + (a + 1) + " — v" + (b + 1)]));
    options(byId("face"), current.faces.map((vs, i) => [i, "F" + (i + 1) + " · " + vs.length + " sides"]));

    if (step?.focusVertex != null && step.focusVertex < current.vertices.length) {
      byId("vertex").value = String(step.focusVertex);
    } else if (highlights.vertices.length) {
      byId("vertex").value = String(highlights.vertices[0]);
    }
    if (highlights.faces.length) {
      const faceId = highlights.faces[0], face = current.faces[faceId];
      byId("face").value = String(faceId);
      byId("edge").value = [face[0], face[1]].sort((a, b) => a - b).join(",");
    }
    setCornerOptions();
    readMeasurement();
  }

  function setMode(next, refresh = false) {
    if (next !== mode || refresh) { mode = next; render(); }
  }

  function applyHash() {
    const raw = location.hash.slice(1);
    const [name, query] = raw.split("?");
    const params = new URLSearchParams(query || "");
    if (name === "construction") {
      if (params.has("band") && (params.get("band") === "legacy" || params.get("band") === "current")) {
        bandModel = params.get("band");
        setRadio("band-impl", bandModel);
      }
      if (params.has("route") && routeById.has(params.get("route"))) {
        byId("route").value = params.get("route");
        index = Number(params.get("step") || 0) || 0;
      }
      setMode("construction", true);
      return;
    }
    if (name === "general") {
      if (params.has("model") && collection.has(params.get("model"))) {
        byId("model").value = params.get("model");
      }
      setMode("general", true);
      return;
    }
    if (name === "target") {
      setMode("target", true);
      return;
    }
    setMode("guide", true);
  }

  function constructionFragment() {
    const rId = byId("route").value;
    const r = getRouteById(rId);
    let f = "#construction?route=" + encodeURIComponent(rId) + "&step=" + index;
    if (r?.usesBand && bandModel === "legacy") f += "&band=legacy";
    return f;
  }

  function visitMode(next) {
    let fragment = "#" + next;
    if (next === "target") fragment = planner.fragment();
    else if (next === "construction") fragment = constructionFragment();
    else if (next === "general") fragment = "#general?model=" + encodeURIComponent(byId("model").value);
    if (location.hash !== fragment) history.replaceState(null, "", fragment);
    setMode(next, true);
  }

  byId("guide-btn").onclick = () => visitMode("guide");
  byId("construction").onclick = () => visitMode("construction");
  byId("general").onclick = () => visitMode("general");
  byId("find-target").onclick = () => visitMode("target");
  window.addEventListener("hashchange", applyHash);

  onRadio("band-impl", () => {
    bandModel = radioValue("band-impl") === "legacy" ? "legacy" : "current";
    history.replaceState(null, "", constructionFragment());
    render(true);
  });
  const panelToTop = () => { document.querySelector(".panel").scrollTop = 0; };
  byId("route").onchange = () => {
    index = 0;
    history.replaceState(null, "", constructionFragment());
    render();
    panelToTop();
  };
  byId("model").onchange = () => {
    history.replaceState(null, "", "#general?model=" + encodeURIComponent(byId("model").value));
    render();
    panelToTop();
  };
  byId("step-prev").onclick = () => {
    if (index > 0) {
      index--;
      history.replaceState(null, "", constructionFragment());
      render(true);
    }
  };
  byId("step-next").onclick = () => {
    const route = getRouteById(byId("route").value);
    if (index < route.steps.length - 1) {
      index++;
      history.replaceState(null, "", constructionFragment());
      render(true);
    }
  };

  for (const id of ["vertex", "edge", "corner"]) byId(id).onchange = readMeasurement;
  onRadio("measure-kind", readMeasurement);
  onRadio("angle-unit", readMeasurement);
  byId("face").onchange = () => { setCornerOptions(); readMeasurement(); };
  byId("zoom-in").onclick = () => viewer?.zoom(1.2);
  byId("zoom-out").onclick = () => viewer?.zoom(1 / 1.2);
  byId("reset").onclick = () => viewer?.reset();
  byId("reveal").onchange = () => viewer?.setRevealChanges(byId("reveal").checked);
  byId("defect-colors").onchange = () => { viewer?.setDefectStatus(byId("defect-colors").checked); updateColourKey(); };
  byId("annotate").onchange = readMeasurement;
  byId("wire").onchange = () => viewer?.setWireframe(byId("wire").checked);

  buildPaperGuide();
  applyHash();
})();
