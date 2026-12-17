(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, txt = null) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (txt != null) node.textContent = txt;
    return node;
  };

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

  const allModels = [...MODEL_LIBRARY];
  const collection = new Map(baseCollection);
  for (const extra of Constructions.extraModels(routes)) {
    if (!collection.has(extra.name)) {
      collection.set(extra.name, extra);
      allModels.push(extra);
    }
  }

  const titles = {
    tetrahedron: "Regular tetrahedron (§3)",
    pyramid: "Right pyramid over regular polygon (§3.3)",
    flat_torus: "Flat torus",
    leopold: "Leopold’s genus-three polyhedron (§3.1, Fig. 1)",
    leopold_drilling: "Triangularly drilled Leopold polyhedron (§3.1)",
    windows: "Prism with windows (§3.2, Fig. 2)",
    odd_window: "Prism with odd window W* (§3.3, Fig. 3)",
    window_chain: "Two windows with chain vertex (§3.3)",
    two_windows_chain: "Two windows with chain vertex (§3.3)",
    window_chains: "Isosceles base with window arc (§3.3, Fig. 4a)",
    corner_replacement: "Truncated-triangle prism (§3.3, Fig. 4c)",
    window_arcs: "Auxiliary pentagon with window arcs (§3.3, Fig. 4b)",
    shared_windows: "Prism with shared windows (companion)",
    drilled_windows: "Octagonally drilled window surface (companion)",
    central_handle: "Central handle (companion)",
    historical_cube: "Cube construction (historical)",
    projective_plane: "Projective plane from M(2π/9) (§4.1)",
    appendixA_rp2: "Projective plane from Appendix A M(2π/9)",
    klein_bottle: "Flat Klein bottle from M(0) (§4.1)",
    appendixA_klein: "Flat Klein bottle from Appendix A M(0)",
    mobius_bands: "Möbius bands on convex cupola (§4.2, Fig. 5)",
    appendixA_core: "N₃ from Appendix A bands on S₃ (§4.2)",
    face_crosscaps: "Face-interior crosscaps (§4.2 Corollary 4.6)",
    face_crosscap: "Face-interior crosscap (§4.2 Corollary 4.6)",
    mirror_drilling: "Mirror-drilled Leopold polyhedron (§4.2 Proposition 4.8)",
    frustum_cap: "Projective plane via frustum & cap (§4.3 Proposition 4.9)",
    window_pyramid: "Prism with window & lateral pyramid (§4.3)",
    crosscap_base: "Prism with window & 2 pyramids (§4.3, Fig. 8)",
    triangular_prism: "Triangular prism upper bound (§5 Table 2 †)",
    oblique_octagonal_tunnel: "Oblique polar octagonal tunnel (§5 Table 2 †)",
    octahedral: "Octahedral vertex-transitive immersion (companion)",
    antiprism: "Antiprism core with bands (App. C Table 3 †)",
    uniform_core: "Cupola core with singular bands (Appendix C, Table 3)",
    tetrahemihexahedron: "Tetrahemihexahedron (App. C, Fig. 12a)",
    cubohemioctahedron: "Cubohemioctahedron (App. C Table 3 †)",
    historical_cuboctahedron: "Cuboctahedron with bands (historical)",
    cubohemioctahedron_hexagonal_drilling: "Hexagonally drilled cubohemioctahedron (App. C †)",
    small_rhombihexahedron: "Small rhombihexahedron (companion)",
    small_rhombihexahedron_square_drilling: "Square-drilled small rhombihexahedron (companion)",
    small_dodecahemidodecahedron: "Small dodecahemidodecahedron (App. C Table 3 †)"
  };

  const suffixOf = model => model.name.replace(/^(embedded|immersed|singular)_(nonorientable|orientable)_g\d+_v\d+_/, "");
  const modelTitle = model => {
    const suf = suffixOf(model);
    if (suf === "flat_torus" && model.name.startsWith("singular_")) return "Six-vertex singular flat torus (App. C, Fig. 11)";
    if (model._live && model.construction) return model.construction;
    if (suf === "flat_torus" && model.name.startsWith("embedded_")) return "Nine-vertex flat torus (App. B, Fig. 10)";
    if (suf === "klein_bottle" && model.name.startsWith("singular_")) return "Doubled flat band Klein bottle (App. C, Fig. 12c)";
    return titles[suf] || model.construction;
  };
  const category = model => model.name.split("_")[0];
  const capital = txt => txt[0].toUpperCase() + txt.slice(1);
  const minus = number => String(number).replace(/-/g, "−");
  const text = (id, value) => { setMathSubscripts(byId(id), value); };

  // Classify models for quick filter tabs in Models mode
  function modelTags(model) {
    const tags = new Set(["all"]);
    const cat = category(model), suf = suffixOf(model);
    if (cat === "singular") tags.add("singular");
    if (["triangular_prism", "oblique_octagonal_tunnel", "octahedral"].includes(suf)) tags.add("table2");
    const companionOnly = new Set([
      "shared_windows", "central_handle", "drilled_windows", "historical_cube",
      "historical_cuboctahedron", "triangular_prism", "oblique_octagonal_tunnel",
      "octahedral", "small_rhombihexahedron", "small_rhombihexahedron_square_drilling"
    ]);
    if (!companionOnly.has(suf) && !model.historical) tags.add("paper");
    return tags;
  }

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
    setMathSubscripts(node, value);
    return node;
  };
  function splitTitle(title) {
    const m = /^((?:§|App\.)[^·]*?)\s·\s(.+)$/.exec(title);
    return m ? [m[1], m[2]] : ["", title];
  }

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

  function exactPiLabel(rad) {
    if (Math.abs(rad) < 1e-7) return "0";
    const ratio = rad / Math.PI;
    for (let den = 1; den <= 180; den++) {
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
  let activeCatFilter = "all";

  function rebuildModelCatalogue() {
    modelList.replaceChildren();
    byId("model").replaceChildren();
    modelItems.length = 0;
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
        const meta = "g = " + model.genus + " · " + model.vertices.length + " vertices" + (model._live ? " · live" : "");
        item.append(span("cat-name", modelTitle(model)), span("cat-meta", meta));
        item.onclick = () => { byId("model").value = model.name; byId("model").onchange(); };
        item._heading = heading;
        item._tags = model._live ? new Set(["all", "paper"]) : modelTags(model);
        item._search = (modelTitle(model) + " " + meta + " " + headingText + " " + (model.source || "")).toLowerCase().replace(/\s+/g, "");
        modelItems.push(item);
        modelList.append(item);
      }
      byId("model").append(group);
    }
    const emptyNote = span("cat-empty", "No model matches this filter.");
    emptyNote.id = "cat-empty-note";
    emptyNote.hidden = true;
    modelList.append(emptyNote);
    applyModelFilter();
  }

  function applyModelFilter() {
    const query = byId("model-filter").value.toLowerCase().replace(/\s+/g, "");
    const visibleHeadings = new Set();
    for (const item of modelItems) {
      const matchCat = item._tags.has(activeCatFilter);
      const matchText = !query || item._search.includes(query);
      item.hidden = !(matchCat && matchText);
      if (!item.hidden) visibleHeadings.add(item._heading);
    }
    for (const node of modelList.querySelectorAll(".cat-group")) node.hidden = !visibleHeadings.has(node);
    const emptyNote = byId("cat-empty-note");
    if (emptyNote) emptyNote.hidden = visibleHeadings.size > 0;
  }

  rebuildModelCatalogue();
  byId("model").value = "embedded_orientable_g3_v24_windows";
  byId("model-filter").addEventListener("input", applyModelFilter);
  for (const btn of byId("model-quick-filters").querySelectorAll("button[data-cat]")) {
    btn.onclick = () => {
      activeCatFilter = btn.dataset.cat;
      for (const b of byId("model-quick-filters").querySelectorAll("button[data-cat]")) {
        b.setAttribute("aria-pressed", String(b === btn));
      }
      applyModelFilter();
    };
  }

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
    for (const id of ["wire", "annotate", "xray", "slice-toggle", "top-view", "spin", "zoom-in", "zoom-out", "reset"]) byId(id).disabled = true;
  }
  try {
    viewer = new MeshViewer(byId("mesh"), {onPick: picked});
  } catch (error) {
    console.error(error);
    showRenderError();
  }

  function openModelByName(name) {
    if (!collection.has(name)) return;
    if (activeCatFilter !== "all") {
      activeCatFilter = "all";
      for (const b of byId("model-quick-filters").querySelectorAll("button[data-cat]")) {
        b.setAttribute("aria-pressed", String(b.dataset.cat === "all"));
      }
      applyModelFilter();
    }
    byId("model").value = name;
    visitMode("general");
  }

  function openSynthesizedModel(synthModel) {
    if (!synthModel) return;
    if (!collection.has(synthModel.name)) {
      synthModel._live = true;
      collection.set(synthModel.name, synthModel);
      allModels.push(synthModel);
      rebuildModelCatalogue();
    }
    openModelByName(synthModel.name);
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

  // --- Build the Interactive Paper Guide (Table 1, Sections 3–4 Roadmap, Table 2 & Charts, Table 3) ---
  function buildPaperGuide() {
    const pieces = [
      {
        name: "n-gonal tunnel", ref: "Lemma 3.1",
        along: "Two parallel faces", verts: "+2n", defect: "−2π/n", dchi: "−2",
        effect: "None on adjoining vertices",
        action: {label: "Tunnel (§3.1)", fn: () => openRouteById("leopold-drilling", 2)}
      },
      {
        name: "Triangular tunnel", ref: "Lemma 4.7",
        along: "Two mirror-related faces", verts: "+6", defect: "−2π/3", dchi: "−2",
        effect: "None (adds 2 crosscaps if normals reverse)",
        action: {label: "Mirror (§4.2)", fn: () => openRouteById("mirror-drilling", 2)}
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
        along: "A triangular rim", verts: "+6", defect: "d", dchi: "−1",
        effect: "Rim turning −2d (needs 3d)",
        action: {label: "M(2π/9)", fn: () => openRouteById("mobius-band", 1)}
      },
      {
        name: "Triangular frustum", ref: "Proposition 4.9",
        along: "A triangular rim", verts: "+3", defect: "d", dchi: "0",
        effect: "Rim turning changed by −d",
        action: {label: "Frustum (§4.3)", fn: () => openRouteById("projective-frusta", 1)}
      },
      {
        name: "Pyramid on a lateral face", ref: "§4.3, Fig. 7",
        along: "A rectangle", verts: "+1", defect: "4c", dchi: "0",
        effect: "Corner defects lowered by c",
        action: {label: "Pyramid (§4.3)", fn: () => openRouteById("window-pyramids", 1)}
      }
    ];
    const piecesTable = document.createElement("table");
    piecesTable.className = "data-table pieces-table";
    piecesTable.innerHTML = `<thead><tr><th scope="col">Piece</th><th scope="col">Attached along</th><th scope="col">New vertices</th><th scope="col">Their defect</th><th scope="col">Δχ</th><th scope="col">Effect on adjoining vertices</th><th scope="col"><span class="sr-only">View</span></th></tr></thead><tbody></tbody>`;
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
          ["steps", "g = 3 → 5", () => openRouteById("leopold-drilling", 0)],
          ["model", "g = 3, v = 12", () => openModelByName("embedded_orientable_g3_v12_leopold")],
          ["find", "g = 6, v = 30", () => openTarget(true, 6, 30)]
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
        sec: "§3.3 · Prescribing the vertex count", thm: "Lemmas 2.5, 3.5, 3.6 · Figs. 3–4 · Theorem 1.2(i)",
        title: "Odd window W*(a) & planar corner replacement",
        body: "Pinching one window’s inner edge adds a 5th vertex for odd counts; grouping each window with clockwise turns into a Lemma 3.6 arc and applying Lemma 2.5 realises every integer v ≥ 8g (and right pyramids cover every v ≥ 4 on S²).",
        actions: [
          ["steps", "Fig. 3: W*(a), v = 17", () => openRouteById("odd-window", 0)],
          ["steps", "Fig. 4(b–c): v = 25 & 40", () => openRouteById("corner-replacement-25", 0)],
          ["find", "Fig. 4(a): g = 2, v = 22", () => openTarget(true, 2, 22)]
        ]
      }
    ];

    const nonorientableCards = [
      {
        sec: "§4.1 & Appendix A · Attaching a Möbius band", thm: "Lemmas 4.1–4.2, A.1 · Corollary 4.3 · Fig. 9",
        title: "Threefold-symmetric band M(p, q, h), ℝP² & Klein bottle",
        body: "Moving the boundary triangle A_i = ρ^i(p, q/√3, 0) while raising interior triples B_i, C_i yields M(d) for all |d| ≤ 2π/9 with rim turning −2d. Capping M(2π/9) gives 9-vertex ℝP²; doubling M(0) gives a 15-vertex flat Klein bottle.",
        actions: [
          ["steps", "M(p, q, h)", () => openRouteById("mobius-band", 0)],
          ["find", "ℝP², v = 9", () => openTarget(false, 1, 9)]
        ]
      },
      {
        sec: "§4.2 · Cupola S_g, face crosscaps & mirror drilling", thm: "Lemmas 4.4, 4.7 · Theorem 4.5 · Corollary 4.6 · Proposition 4.8 · Figs. 5–6",
        title: "9g on N_g, 9(g − 2) for g ≥ 5, and 3(g − 2) for even g ≥ 8",
        body: "Replacing g triangular faces of S_g by Möbius bands gives 9g vertices. For g ≥ 5, attaching g − 4 bands inside one face of an 18-vertex genus-two surface gives 9(g − 2) vertices. For even g ≥ 8, drilling between reflected openings on Leopold’s polyhedron gives 3(g − 2) vertices.",
        actions: [
          ["steps", "Proposition 4.8: N₈, v = 18", () => openRouteById("mirror-drilling", 0)],
          ["steps", "Corollary 4.6: N₅, v = 27", () => openRouteById("face-crosscap", 0)],
          ["steps", "Theorem 4.5: S₃ → N₃", () => openRouteById("convex-core", 0)]
        ]
      },
      {
        sec: "§4.3 · Prescribing the vertex count", thm: "Proposition 4.9 · Lemma 2.5 · Figs. 7–8 · Theorem 1.2(ii)",
        title: "Stacked frusta on ℝP² & windows + lateral pyramids on N_g",
        body: "Stacking q equilateral frusta plus an r-vertex cap (r ∈ {0, 1, 2}) realises every v ≥ 9 on ℝP². Writing N_g as m handles + b ∈ {1, 2} crosscaps, windows in a height-2 prism plus b lateral pyramids with bands realise every v ≥ max{8m + 11b + 2, 10(g − 2)} (< 11g).",
        actions: [
          ["steps", "Fig. 8: N₄, v = 44", () => openRouteById("window-pyramids", 0)],
          ["steps", "Proposition 4.9: ℝP², v = 12–14", () => openRouteById("projective-frusta", 0)],
          ["find", "N₃, v = 21", () => openTarget(false, 3, 21)]
        ]
      }
    ];

    const appendices = [
      {
        sec: "Appendix B · Fig. 10", title: "Nine-vertex embedded flat torus",
        body: "Three twisted equilateral rings joined by three vertex-transitive annuli (k = 0 by symmetry alone), plus flat subdivisions for all v ≥ 9.",
        actions: [["steps", "Flat subdivisions", () => openRouteById("vertices", 0)]]
      },
      {
        sec: "Appendix C · Figs. 11–12, Table 3", title: "Singular polygonal models",
        body: "Dropping local injectivity yields a 6-vertex flat torus, the 6-vertex tetrahemihexahedron (ℝP²), and a 9-vertex doubled flat Klein bottle.",
        actions: [["model", "6-vertex singular torus", () => openModelByName("singular_orientable_g1_v6_flat_torus")]]
      },
      {
        sec: "§5 · Companion repository", title: "Table 2 (†) & companion models",
        body: "Explicit coordinate models for i₃ ≤ 17†, i₄ ≤ 24†, i₆ ≤ 32†, octahedral vertex-transitive immersions (N₁₈, N₂₄), and 3D-printable STLs.",
        actions: [
          ["model", "N₃, v = 17†", () => openModelByName("immersed_nonorientable_g3_v17_triangular_prism")],
          ["model", "N₆, v = 32†", () => openModelByName("immersed_nonorientable_g6_v32_oblique_octagonal_tunnel")]
        ]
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
      setMathSubscripts(h, item.title);
      const p = document.createElement("p");
      setMathSubscripts(p, item.body);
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

    // Interactive Table 2 (exact match to sections/vertex-bounds.tex)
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
    table.innerHTML = `<thead><tr><th scope="col">Genus g</th>${[0, 1, 2, 3, 4, 5, 6, 7].map(g => `<th scope="col">${g}</th>`).join("")}</tr></thead><tbody></tbody>`;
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

    // Interactive Vertex-Bounds & Continuous Spectra Charts (g = 0..12)
    buildBoundsCharts();

    // Interactive Table 3 (Singular polygonal models, Appendix C)
    const singularRows = [
      {ori: "Orientable", g: "1", v: "6", desc: "Six-vertex singular flat torus (Figure 11)", model: "singular_orientable_g1_v6_flat_torus"},
      {ori: "Non-orientable", g: "1", v: "6", desc: "Tetrahemihexahedron (Figure 12a)", model: "singular_nonorientable_g1_v6_tetrahemihexahedron"},
      {ori: "Non-orientable", g: "2", v: "9", desc: "Doubled flat band (Figure 12c)", model: "singular_nonorientable_g2_v9_klein_bottle"},
      {ori: "Non-orientable", g: "3, 5, 7, 9, 11", v: "5g", desc: "Antiprism core and bands†", model: "singular_nonorientable_g3_v15_antiprism"},
      {ori: "Non-orientable", g: "odd g ≥ 13", v: "6g", desc: "Cupola core S_g and bands", model: "singular_nonorientable_g13_v78_uniform_core"},
      {ori: "Non-orientable", g: "4, 6", v: "6g − 12", desc: "Cubohemioctahedron and hexagonal drilling†", model: "singular_nonorientable_g4_v12_cubohemioctahedron"},
      {ori: "Non-orientable", g: "14", v: "30", desc: "Small dodecahemidodecahedron†", model: "singular_nonorientable_g14_v30_small_dodecahemidodecahedron"}
    ];
    const sTable = document.createElement("table");
    sTable.className = "data-table pieces-table";
    sTable.innerHTML = `<thead><tr><th scope="col">Orientability</th><th scope="col">Genus g</th><th scope="col">Vertices</th><th scope="col">Construction (Appendix C, Table 3)</th><th scope="col"><span class="sr-only">Inspect</span></th></tr></thead><tbody></tbody>`;
    for (const r of singularRows) {
      const tr = document.createElement("tr");
      for (const [val, cls] of [[r.ori, ""], [r.g, "num-col"], [r.v, "num-col"], [r.desc, ""]]) {
        const td = document.createElement("td");
        if (cls) td.className = cls;
        setMathSubscripts(td, val);
        tr.append(td);
      }
      const td = document.createElement("td");
      td.append(actionButton("model", "Inspect 3D", () => openModelByName(r.model)));
      tr.append(td);
      sTable.tBodies[0].append(tr);
    }
    byId("singular-table-wrap").replaceChildren(sTable);

    for (const button of document.querySelectorAll("[data-goto]")) button.onclick = () => visitMode(button.dataset.goto);
    for (const button of document.querySelectorAll("[data-scroll]")) {
      button.onclick = () => byId(button.dataset.scroll).scrollIntoView({behavior: "smooth", block: "start"});
    }
  }

  function buildBoundsCharts() {
    const wrap = byId("bounds-chart-wrap");
    if (!wrap) return;
    wrap.replaceChildren();

    const configs = [
      {
        orientable: true,
        title: "Orientable e_g & continuous spectrum (g = 0…12)",
        subtitle: "Green band: all counts from 4 on the sphere, 8 on the torus and 8g for g ≥ 2 · Dots: upper bounds · Dashed: lower bounds from §5",
        gMin: 0, gMax: 12, vMax: 100,
        lower: g => ([4, 8, 10, 10, 11, 12, 13, 13][g] ?? Math.ceil((7 + Math.sqrt(1 + 48 * g)) / 2)),
        upper: g => (g === 0 ? 4 : g === 1 ? 8 : g === 2 ? 16 : g === 7 ? 24 : 6 * (g - 1)),
        spec: g => (g === 0 ? 4 : g === 1 ? 8 : 8 * g),
        isCompanion: () => false
      },
      {
        orientable: false,
        title: "Non-orientable i_g & continuous spectrum (g = 1…12)",
        subtitle: "Green band: all counts from 9 on the projective plane, 15 on the Klein bottle and the §4.3 bound for g ≥ 3 · Dots: upper bounds · Amber: Table 2 (†)",
        gMin: 1, gMax: 12, vMax: 112,
        lower: g => ([0, 9, 9, 9, 9, 10, 10, 10][g] ?? Math.ceil((7 + Math.sqrt(1 + 24 * g)) / 2)),
        upper: g => {
          const table = {1: 9, 2: 15, 3: 17, 4: 24, 5: 27, 6: 32, 7: 45, 8: 18, 9: 63, 10: 24, 11: 81, 12: 30};
          return table[g];
        },
        spec: g => nonorientableSpectrumMin(g),
        isCompanion: g => g === 3 || g === 4 || g === 6
      }
    ];

    for (const cfg of configs) {
      const box = document.createElement("div");
      box.className = "bound-chart-card";
      const h3 = document.createElement("h3");
      setMathSubscripts(h3, cfg.title);
      const subP = document.createElement("p");
      setMathSubscripts(subP, cfg.subtitle);

      const W = 440, H = 205, padL = 34, padR = 14, padT = 14, padB = 26;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const xOf = g => padL + ((g - cfg.gMin) / (cfg.gMax - cfg.gMin)) * plotW;
      const yOf = v => padT + (1 - Math.min(v, cfg.vMax) / cfg.vMax) * plotH;

      const svg = svgEl("svg", {viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": cfg.title});

      // Gridlines
      for (let vTick = 0; vTick <= cfg.vMax; vTick += 20) {
        const y = yOf(vTick);
        svg.append(svgEl("line", {x1: padL, y1: y, x2: W - padR, y2: y, stroke: "#e5eae3", "stroke-width": 1}));
        svg.append(svgEl("text", {x: padL - 5, y: y + 3, "text-anchor": "end", class: "svg-muted"}, String(vTick)));
      }
      for (let g = cfg.gMin; g <= cfg.gMax; g++) {
        const x = xOf(g);
        svg.append(svgEl("text", {x, y: H - 8, "text-anchor": "middle", class: "svg-muted"}, String(g)));
      }

      // Shaded continuous spectrum region (all v >= spec(g))
      const specPoly = [[xOf(cfg.gMin), padT]];
      for (let g = cfg.gMin; g <= cfg.gMax; g++) specPoly.push([xOf(g), yOf(cfg.spec(g))]);
      specPoly.push([xOf(cfg.gMax), padT]);
      svg.append(svgEl("polygon", {
        points: specPoly.map(p => p.join(",")).join(" "),
        fill: "#dcece1", "fill-opacity": 0.72
      }));
      const specLine = [];
      for (let g = cfg.gMin; g <= cfg.gMax; g++) specLine.push([xOf(g), yOf(cfg.spec(g))]);
      svg.append(svgEl("polyline", {
        points: specLine.map(p => p.join(",")).join(" "),
        fill: "none", stroke: "#5c9477", "stroke-width": 1.35, "stroke-dasharray": "3 2"
      }));

      // Shaded forbidden region below Heawood lower bound
      const lowPoly = [[xOf(cfg.gMin), yOf(0)]];
      const lowLine = [];
      for (let g = cfg.gMin; g <= cfg.gMax; g++) {
        const pt = [xOf(g), yOf(cfg.lower(g))];
        lowPoly.push(pt); lowLine.push(pt);
      }
      lowPoly.push([xOf(cfg.gMax), yOf(0)]);
      svg.append(svgEl("polygon", {points: lowPoly.map(p => p.join(",")).join(" "), fill: "#efefe8"}));
      svg.append(svgEl("polyline", {
        points: lowLine.map(p => p.join(",")).join(" "),
        fill: "none", stroke: "#7a8d86", "stroke-width": 1.4, "stroke-dasharray": "4 3"
      }));

      // Best upper bound curve + clickable vertices
      const upLine = [];
      for (let g = cfg.gMin; g <= cfg.gMax; g++) upLine.push([xOf(g), yOf(cfg.upper(g))]);
      svg.append(svgEl("polyline", {
        points: upLine.map(p => p.join(",")).join(" "),
        fill: "none", stroke: "#1c5142", "stroke-width": 1.85
      }));

      for (let g = cfg.gMin; g <= cfg.gMax; g++) {
        const vUp = cfg.upper(g);
        const cx = xOf(g), cy = yOf(vUp);
        const comp = cfg.isCompanion(g);
        const dotNode = svgEl("circle", {
          cx, cy, r: 4.1,
          fill: comp ? "#b95124" : "#1c5142",
          stroke: "#fffefa", "stroke-width": 1.4,
          class: "chart-dot"
        });
        const tip = svgEl("title", {}, `${cfg.orientable ? "Orientable" : "Non-orientable"} g = ${g}: v = ${vUp}${comp ? " (†)" : ""} (lower bound ${cfg.lower(g)}, spectrum ≥ ${cfg.spec(g)})`);
        dotNode.append(tip);
        dotNode.addEventListener("click", () => openTarget(cfg.orientable, g, vUp));
        svg.append(dotNode);
      }

      box.append(h3, subP, svg);
      wrap.append(box);
    }
  }

  // --- Live 2D Unfolded Vertex Star & Spherical Link SVG Widget ---
  function renderVertexStarDiagram(star, mesh, useRadians) {
    const host = byId("vertex-star-diagram");
    if (!host) return;
    host.replaceChildren();
    const svg = svgEl("svg", {viewBox: "0 0 320 132", role: "img", "aria-label": "Unfolded vertex star and spherical link"});

    // Left panel: Unfolded face-angle fan around vertex v
    const cx1 = 78, cy1 = 68;
    const refTotal = star.isBoundary ? Math.PI : 2 * Math.PI;
    // Reference 2pi circle (or pi semicircle for boundary rim vertex)
    if (star.isBoundary) {
      svg.append(svgEl("path", {
        d: `M ${cx1 - 44} ${cy1} A 44 44 0 0 1 ${cx1 + 44} ${cy1} Z`,
        fill: "none", stroke: "#9fb3a8", "stroke-width": 1.1, "stroke-dasharray": "3 2"
      }));
    } else {
      svg.append(svgEl("circle", {cx: cx1, cy: cy1, r: 44, fill: "none", stroke: "#9fb3a8", "stroke-width": 1.1, "stroke-dasharray": "3 2"}));
    }

    const wedgePalette = ["#bce0d4", "#cfe2ef", "#f3dfb9", "#dcd3ec", "#e8c8bc", "#cde3bf"];
    const total = star.angleSumRad;
    const spiral = total > refTotal + 1e-4;
    let acc = 0;
    const rAt = ang => spiral ? 28 + 20 * (ang / Math.max(total, 2 * Math.PI)) : 43;

    star.corners.forEach((c, idx) => {
      const a0 = acc, a1 = acc + c.angleRad;
      const steps = Math.max(4, Math.ceil((c.angleRad / (Math.PI / 10)) * 3));
      const pts = [[cx1, cy1]];
      for (let s = 0; s <= steps; s++) {
        const th = a0 + ((a1 - a0) * s) / steps;
        const r = rAt(th);
        pts.push([cx1 + r * Math.cos(-th), cy1 + r * Math.sin(-th)]);
      }
      const dPath = "M " + pts.map(p => p[0].toFixed(2) + " " + p[1].toFixed(2)).join(" L ") + " Z";
      const wedge = svgEl("path", {
        d: dPath,
        fill: wedgePalette[idx % wedgePalette.length],
        "fill-opacity": spiral ? 0.68 : 0.85,
        stroke: "#1c5142", "stroke-width": 0.95
      });
      wedge.append(svgEl("title", {}, `Face F${c.face + 1} (${mesh.faces[c.face].length}-gon): ${c.angleDeg.toFixed(2)}°`));
      svg.append(wedge);
      acc = a1;
    });

    // Highlight positive defect gap (when total < refTotal) or negative defect excess arc (when total > refTotal)
    if (refTotal - total > 1e-3) {
      const gapSteps = Math.max(4, Math.ceil(((refTotal - total) / (Math.PI / 10)) * 3));
      const gPts = [[cx1, cy1]];
      for (let s = 0; s <= gapSteps; s++) {
        const th = total + ((refTotal - total) * s) / gapSteps;
        gPts.push([cx1 + 44 * Math.cos(-th), cy1 + 44 * Math.sin(-th)]);
      }
      svg.append(svgEl("path", {
        d: "M " + gPts.map(p => p[0].toFixed(2) + " " + p[1].toFixed(2)).join(" L ") + " Z",
        fill: "#f7cba4", "fill-opacity": 0.65, stroke: "#b95124", "stroke-width": 1.1, "stroke-dasharray": "2.5 2"
      }));
    } else if (total - refTotal > 1e-3) {
      const exSteps = Math.max(5, Math.ceil(((total - refTotal) / (Math.PI / 10)) * 3));
      const arcPts = [];
      for (let s = 0; s <= exSteps; s++) {
        const th = refTotal + ((total - refTotal) * s) / exSteps;
        const r = rAt(th) + 3;
        arcPts.push([cx1 + r * Math.cos(-th), cy1 + r * Math.sin(-th)]);
      }
      svg.append(svgEl("polyline", {
        points: arcPts.map(p => p[0].toFixed(2) + "," + p[1].toFixed(2)).join(" "),
        fill: "none", stroke: "#b95124", "stroke-width": 2.3, "stroke-linecap": "round"
      }));
    }
    svg.append(svgEl("circle", {cx: cx1, cy: cy1, r: 2.6, fill: "#193831"}));
    const fanCaption = Math.abs(star.curvatureRad) < 1e-5
      ? (star.isBoundary ? "k = 0 (straight)" : "δ = 0 (flat 2π)")
      : (star.curvatureRad > 0
        ? `${star.isBoundary ? "k" : "δ"} = +${formatAngleCompact(star.curvatureRad, useRadians)} gap`
        : `${star.isBoundary ? "k" : "δ"} = ${formatAngleCompact(star.curvatureRad, useRadians)} excess`);
    svg.append(svgEl("text", {x: cx1, y: 12, "text-anchor": "middle", class: "svg-muted"}, "Unfolded star Θ(v)"));
    svg.append(svgEl("text", {x: cx1, y: 126, "text-anchor": "middle", class: "svg-seam"}, fanCaption));

    // Divider
    svg.append(svgEl("line", {x1: 158, y1: 12, x2: 158, y2: 120, stroke: "#d8dfd7", "stroke-width": 1}));

    // Right panel: Stereographic Vertex Link Cycle (Local injectivity!)
    const cx2 = 239, cy2 = 68, R2 = 42;
    svg.append(svgEl("circle", {cx: cx2, cy: cy2, r: R2 + 3, fill: "#f2f5ef", stroke: "#cad6cc", "stroke-width": 1}));
    const segs = star.linkSegments2d || [];
    if (segs.length) {
      let maxR = 1e-6;
      for (const s of segs) {
        maxR = Math.max(maxR, Math.hypot(s.p1[0], s.p1[1]), Math.hypot(s.p2[0], s.p2[1]));
      }
      const sc = R2 / maxR;
      const linkCol = star.locallyInjective ? "#1c5142" : "#b95124";
      const ptsSeen = new Map();
      for (const s of segs) {
        const x1 = cx2 + sc * s.p1[0], y1 = cy2 - sc * s.p1[1];
        const x2 = cx2 + sc * s.p2[0], y2 = cy2 - sc * s.p2[1];
        svg.append(svgEl("line", {x1, y1, x2, y2, stroke: linkCol, "stroke-width": 1.75, "stroke-linecap": "round"}));
        ptsSeen.set(s.a, [x1, y1]);
        ptsSeen.set(s.b, [x2, y2]);
      }
      for (const [nbId, [px, py]] of ptsSeen.entries()) {
        const dotN = svgEl("circle", {cx: px, cy: py, r: 2.6, fill: linkCol});
        dotN.append(svgEl("title", {}, `Ray to v${nbId + 1}`));
        svg.append(dotN);
      }
    }
    svg.append(svgEl("text", {x: cx2, y: 12, "text-anchor": "middle", class: "svg-muted"}, "Spherical vertex link"));
    svg.append(svgEl("text", {
      x: cx2, y: 126, "text-anchor": "middle",
      class: star.locallyInjective ? "svg-turn" : "svg-seam"
    }, star.locallyInjective ? "Simple (locally injective)" : "Self-crossing (singular!)"));

    host.append(svg);
  }

  // --- Picking & Measurement Inspector ---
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
    byId("vertex-star-diagram").hidden = !isVertex;
    byId("vertex-breakdown").hidden = !isVertex;
    updateColourKey();

    const useRadians = radioValue("angle-unit") === "radians";
    viewer?.setPickMode(kind);

    if (isVertex) {
      const vId = Number(byId("vertex").value);
      const star = MeshViewer.vertexStar(current, vId, currentSummary?.boundaryVertices, viewer?.triangles);
      viewer?.setSelection({kind: "vertex", vertex: vId});
      const valStr = formatAngle(star.curvatureRad, useRadians);
      text("value", valStr);
      const sym = star.isBoundary ? "k" : "δ";
      const role = star.isBoundary
        ? `Boundary rim vertex · turning k = π − Θ (${star.corners.length} faces)`
        : `Interior vertex · defect δ = 2π − Θ (${star.corners.length} faces)`;
      const target = Number.isFinite(current.expected_defect) ? current.expected_defect : current.targetDefect;
      let statusNote = "";
      if (!star.isBoundary && Number.isFinite(target)) {
        const err = Math.abs(star.curvatureRad - target);
        statusNote = err < 1e-6
          ? ` · Matches ${formatAngleCompact(target, useRadians)} (err ${err.toExponential(1)})`
          : ` · Target ${formatAngleCompact(target, useRadians)} (pending gluing)`;
      }
      text("vertex-meta", role + statusNote);
      renderVertexStarDiagram(star, current, useRadians);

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
      text("measure-help", "Click any vertex on the 3D surface to compare its unfolded angle fan Θ(v) and spherical vertex link.");
      return;
    }

    if (isAngle) {
      const face = Number(byId("face").value), corner = Number(byId("corner").value);
      viewer?.setSelection({kind, face, corner});
      const degVal = MeshViewer.cornerAngle(current, face, corner);
      const radVal = (degVal * Math.PI) / 180;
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

  // --- Direct Browser Download of Polygonal OBJ and Binary Float32 STL ---
  function triggerDownload(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function downloadOBJ() {
    if (!current) return;
    const lines = [
      `# ${current.name}`,
      `# ${current.construction || modelTitle(current)}`,
      ...current.vertices.map(p => `v ${p[0]} ${p[1]} ${p[2]}`),
      ...current.faces.map(f => `f ${f.map(i => i + 1).join(" ")}`)
    ];
    triggerDownload(`${current.name}.obj`, new Blob([lines.join("\n") + "\n"], {type: "text/plain;charset=utf-8"}));
  }

  function downloadSTL() {
    if (!current) return;
    const tris = current.faces.flatMap(f => MeshViewer.triangulateFace(current.vertices, f));
    const buf = new ArrayBuffer(84 + 50 * tris.length);
    const view = new DataView(buf);
    const header = (current.name || "ccp").slice(0, 79);
    for (let i = 0; i < header.length; i++) view.setUint8(i, header.charCodeAt(i) & 0x7f);
    view.setUint32(80, tris.length, true);
    let off = 84;
    for (const [i0, i1, i2] of tris) {
      const p0 = current.vertices[i0], p1 = current.vertices[i1], p2 = current.vertices[i2];
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      view.setFloat32(off, nx / nl, true);
      view.setFloat32(off + 4, ny / nl, true);
      view.setFloat32(off + 8, nz / nl, true);
      let vOff = off + 12;
      for (const pt of [p0, p1, p2]) {
        view.setFloat32(vOff, pt[0], true);
        view.setFloat32(vOff + 4, pt[1], true);
        view.setFloat32(vOff + 8, pt[2], true);
        vOff += 12;
      }
      view.setUint16(off + 48, 0, true);
      off += 50;
    }
    triggerDownload(`${current.name}.stl`, new Blob([buf], {type: "application/octet-stream"}));
  }

  const planner = createTargetFinder({
    models: allModels, routes, modelTitle,
    openModel(model) { openModelByName(model.name); },
    openRoute(route, stepIndex, band) { openRouteById(route.id, stepIndex, band); },
    openSynthesized(synthModel) { openSynthesizedModel(synthModel); }
  });

  // Colour key on the 3D view: list only the colours actually in use.
  const keyState = {changed: false, marked: false, rim: false, status: false, crossings: false};
  function updateColourKey() {
    const entries = [];
    if (keyState.changed) entries.push(["changed", "Changed in this step"]);
    if (keyState.marked && !(keyState.status && byId("defect-colors").checked)) entries.push(["dot pending", "New vertex"]);
    if (radioValue("measure-kind") === "vertex") entries.push(["star", "Faces around the selected vertex"]);
    if (keyState.rim) entries.push(["rim", "Open boundary rim"]);
    if (keyState.crossings && byId("show-intersections").checked) entries.push(["crossing", "Sheet self-intersection"]);
    if (byId("slice-toggle").checked) entries.push(["slice", "Horizontal cross-section"]);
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

    if (guiding || planning) viewer?.setSpin(false);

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
    byId("model-quick-filters").hidden = following;
    byId("model-list").hidden = following;
    byId("route-list").hidden = !following;
    const label = byId("choose-label");
    label.htmlFor = following ? "route" : "model";
    label.textContent = following ? "Constructions" : "Models";

    const route = getRouteById(byId("route").value);
    const lastStep = route.steps.length - 1;
    if (index > lastStep) index = lastStep;
    const step = following ? route.steps[index] : null;
    current = step ? step.model : (collection.get(byId("model").value) || allModels[0]);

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
      setMathSubscripts(srcEl, current.source);
      srcEl.hidden = false;
    } else if (following && route.summary) {
      setMathSubscripts(srcEl, route.summary);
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
      if (step.formula) { setMathSubscripts(fBox, step.formula); fBox.hidden = false; }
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
    viewer?.setModel(current, highlights, {preserveView});
    viewer?.setRevealChanges(following && !byId("reveal-wrap").hidden && byId("reveal").checked);
    viewer?.setDefectStatus(showStatusToggle && byId("defect-colors").checked);
    viewer?.setXray(byId("xray").checked);
    viewer?.setColorMode(byId("color-mode").value);
    viewer?.setShowIntersections(byId("show-intersections").checked);
    viewer?.setSlice(byId("slice-toggle").checked, Number(byId("slice-range").value));

    const crossingCount = viewer?.selfIntersections?.length || 0;
    byId("intersections-wrap").hidden = crossingCount === 0;

    // Check local injectivity across vertices & report self-intersection count
    let badStarVertex = null;
    for (let vIdx = 0; vIdx < current.vertices.length; vIdx++) {
      const st = MeshViewer.vertexStar(current, vIdx, currentSummary.boundaryVertices, viewer?.triangles);
      if (!st.locallyInjective) { badStarVertex = vIdx; break; }
    }
    const injEl = byId("injectivity-status");
    if (badStarVertex !== null) {
      injEl.textContent = `Fails at v${badStarVertex + 1} (singular star)`;
      injEl.className = "warn";
    } else if (crossingCount > 0) {
      injEl.textContent = `All stars embedded · ${crossingCount} sheet crossing${crossingCount === 1 ? "" : "s"}`;
      injEl.className = "";
    } else {
      injEl.textContent = "Embedded (0 crossings)";
      injEl.className = "";
    }

    Object.assign(keyState, {
      changed: highlights.faces.length > 0,
      marked: highlights.vertices.length > 0,
      rim: hasBoundary,
      status: showStatusToggle,
      crossings: crossingCount > 0
    });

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
      if (params.has("model")) {
        const mName = params.get("model");
        if (!collection.has(mName)) {
          // Check if it matches a live synthesisable pattern {embedded|immersed}_{orientable|nonorientable}_g{g}_v{v}_...
          const match = /^(embedded|immersed)_(orientable|nonorientable)_g(\d+)_v(\d+)_/.exec(mName);
          if (match) {
            const synth = Constructions.synthesize(match[2] === "orientable", Number(match[3]), Number(match[4]));
            if (synth?.model?.name === mName) {
              synth.model._live = true;
              collection.set(mName, synth.model);
              allModels.push(synth.model);
              rebuildModelCatalogue();
            }
          }
        }
        if (collection.has(mName)) byId("model").value = mName;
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

  byId("top-view").onclick = () => viewer?.setTopView();
  byId("spin").onclick = () => {
    const next = byId("spin").getAttribute("aria-pressed") !== "true";
    byId("spin").setAttribute("aria-pressed", String(next));
    viewer?.setSpin(next);
  };
  byId("zoom-in").onclick = () => viewer?.zoom(1.2);
  byId("zoom-out").onclick = () => viewer?.zoom(1 / 1.2);
  byId("reset").onclick = () => viewer?.reset();

  byId("wire").onchange = () => viewer?.setWireframe(byId("wire").checked);
  byId("annotate").onchange = readMeasurement;
  byId("xray").onchange = () => viewer?.setXray(byId("xray").checked);
  byId("slice-toggle").onchange = () => {
    const on = byId("slice-toggle").checked;
    byId("slice-bar").hidden = !on;
    viewer?.setSlice(on, Number(byId("slice-range").value));
    updateColourKey();
  };
  byId("slice-range").addEventListener("input", () => {
    viewer?.setSlice(byId("slice-toggle").checked, Number(byId("slice-range").value));
  });
  byId("show-intersections").onchange = () => {
    viewer?.setShowIntersections(byId("show-intersections").checked);
    updateColourKey();
  };
  byId("color-mode").onchange = () => viewer?.setColorMode(byId("color-mode").value);
  byId("reveal").onchange = () => viewer?.setRevealChanges(byId("reveal").checked);
  byId("defect-colors").onchange = () => { viewer?.setDefectStatus(byId("defect-colors").checked); updateColourKey(); };

  byId("export-obj").onclick = downloadOBJ;
  byId("export-stl").onclick = downloadSTL;

  buildPaperGuide();
  applyHash();
})();
