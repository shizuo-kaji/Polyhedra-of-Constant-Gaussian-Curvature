// Run with node scripts/test_viewer.js. No browser, network or npm packages required.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");
const js = ["models", "renderer", "constructions", "recipes", "target"]
  .map(name => read("docs", "viewer", name + ".js")).join("\n");
const api = vm.runInNewContext(js + "\n({MODEL_LIBRARY, MeshViewer, Constructions," +
  "orientableRecipe, nonorientableRecipe, nonorientableSpectrumMin, buildRecipeDiagram})", {console, Map});
const {MODEL_LIBRARY, MeshViewer, Constructions, orientableRecipe, nonorientableRecipe,
  nonorientableSpectrumMin} = api;

function checkMesh(model, orientable, g, v) {
  const key = model.name;
  assert.equal(model.orientable, orientable, key);
  assert.equal(model.genus, g, key);
  assert.equal(model.vertices.length, v, key);
  const sum = MeshViewer.curvatureSummary(model);
  const chi = 2 - (orientable ? 2 : 1) * g;
  assert.equal(sum.chi, chi, key);
  assert.equal(sum.boundary.length, 0, key);
  const target = 2 * Math.PI * chi / v;
  assert.ok(sum.all.every(x => Math.abs(x.value - target) < 2e-8), key + " defects");
  if (key.startsWith("singular_")) return;
  const tris = model.faces.map(f => MeshViewer.triangulateFace(model.vertices, f));
  for (let i = 0; i < v; ++i) {
    const star = MeshViewer.vertexStar(model, i, sum.boundaryVertices, tris);
    assert.ok(star.locallyInjective, key + " link at vertex " + i);
  }
}

const library = new Map(MODEL_LIBRARY.map(m => [m.name, m]));
const files = fs.readdirSync(path.join(root, "models")).filter(n => /^(embedded|immersed|singular)_(nonorientable|orientable)_g\d+_v\d+_.*\.json$/.test(n));
assert.equal(files.length, library.size);
for (const file of files) {
  const data = JSON.parse(read("models", file)), model = library.get(data.name);
  assert.ok(model, file);
  for (const k of Object.keys(model)) {
    assert.deepEqual(JSON.parse(JSON.stringify(model[k])), data[k], file + " " + k);
  }
  checkMesh(model, data.orientable, data.genus, data.vertices.length);
}
for (const bandModel of ["current", "legacy"]) {
  const routes = Constructions.list(library, {bandModel});
  for (const route of routes) {
    assert.ok(route.steps.length, route.id);
    for (const {model} of route.steps) {
      if (!model.isPiece && Number.isFinite(model.expected_defect))
        checkMesh(model, model.orientable, model.genus, model.vertices.length);
    }
  }
}
console.log("Checked the gallery and both sets of construction steps.");

const boundaries = [[1,9], [2,15], [3,21], [4,32], [5,30], [6,40]];
for (const [g, v] of boundaries) assert.equal(nonorientableSpectrumMin(g), v);
for (let g = 3; g <= 64; ++g) {
  const min = nonorientableSpectrumMin(g);
  assert.ok(min <= 11 * g);
  for (let v = min; v <= 11 * g + 2; ++v) {
    const recipe = nonorientableRecipe(g, v);
    assert.ok(recipe, [g,v].join(","));
    if (recipe.diagram?.kind !== "nonorientable-pyramid") continue;
    const {m,b,eta,R,K,nSum} = recipe.diagram;
    assert.equal(8*m + 11*b + eta + 3*R + 2*K, v);
    assert.equal(nSum > K, g === 6 && v === 40);
  }
}
assert.match(nonorientableRecipe(4, 33).steps.join(" "), /F_0 = .* and F_1 = /);
assert.equal(nonorientableRecipe(6, 40).diagram.nSum, 2);
assert.equal(orientableRecipe(2, 15), null);
assert.equal(nonorientableRecipe(2, 14), null);
assert.ok(nonorientableRecipe(100000000, 1100000001));
assert.ok(nonorientableRecipe(5, 1000000000000));
const samples = [
  [true, 2, 17], [true, 3, 25], [true, 3, 83], [true, 3, 220],
  [false, 1, 113], [false, 1, 218], [false, 1, 219], [false, 1, 220],
  [false, 3, 21], [false, 3, 33], [false, 4, 32], [false, 4, 33], [false, 4, 44],
  [false, 5, 30], [false, 5, 55], [false, 6, 40], [false, 6, 66], [false, 8, 18]
];
if (process.argv.includes("--all")) {
  samples.length = 0;
  for (const o of [true, false]) {
    for (let g = o ? 0 : 1; g <= (o ? 27 : 42); ++g) {
      const first = o ? ([4, 9][g] ?? 8*g) : nonorientableSpectrumMin(g);
      for (let v = 4; v <= Constructions.maxLiveVertices; ++v) {
        const extra = o ? g >= 3 && g <= 25 && v === 6*(g-1)
          : (g >= 3 && v === 9*g) || (g >= 5 && v === 9*(g-2)) ||
            (g >= 8 && g % 2 === 0 && v === 3*(g-2));
        if (extra || v >= first) samples.push([o,g,v]);
      }
    }
  }
}
for (const [o,g,v] of samples) {
  assert.ok((o ? orientableRecipe : nonorientableRecipe)(g, v));
  const result = Constructions.synthesize(o,g,v);
  assert.ok(result?.model, [o,g,v].join(","));
  checkMesh(result.model, o, g, v);
}
assert.equal(Constructions.synthesize(false, 1, Constructions.maxLiveVertices + 1), null);
console.log("Checked genus bounds, integer counts and " + samples.length + " live surfaces.");
