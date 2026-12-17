# Polyhedra of Constant Gaussian Curvature

3D models accompanying [Polyhedra of Constant Gaussian Curvature](https://arxiv.org/abs/2512.19106), by Soto Hisakawa, Shizuo Kaji, and Ryo Kawai.

[Try the model explorer](https://shizuo-kaji.github.io/Polyhedra-of-Constant-Gaussian-Curvature/).


Every connected closed surface admits a polyhedral immersion in $\mathbb{R}^3$ with equal angle defects at all vertices. If the surface is orientable, it admits an embedding with this property. The paper also prescribes every sufficiently large vertex count.

![Printed models](images/3d_models.jpg)

![Representative models](images/model_overview.png)

The [model explorer on GitHub Pages](https://shizuo-kaji.github.io/Polyhedra-of-Constant-Gaussian-Curvature/) presents:

- **Guide**: a structured overview matching the manuscript (Theorems 1.1–1.3, all seven Table 1 building-block pieces, interactive Table 2 vertex bounds, two-panel interactive SVG charts of $e_g$, $i_g$ and the realised spectra for $g \le 12$, and interactive Table 3 singular models).
- **Constructions**: twelve step-by-step 3D constructions covering parallel and oblique mirror drilling on Leopold's polyhedron (§3.1, §4.2 Proposition 4.8), windows and odd windows $W^*$ (§3.2–3.3), planar corner replacement (Figure 4), the Appendix A Möbius band $M(p,q,h)$, cupola cores $S_g$ (Theorem 4.5), face-interior crosscaps (Corollary 4.6), projective-plane frusta and caps (Proposition 4.9), and prisms with windows and lateral pyramid-band crosscaps (§4.3, Figures 7–8), with translucent X-ray rendering, an interactive horizontal cross-section slicer and 2D section inset, self-intersection seam curves, and face colouring by $n$-gon or structural piece.
- **Models**: all 65 coordinate models (filterable by `All`, `Paper`, `Table 2 †`, and `Singular`), a dual-panel 2D unfolded vertex-star and spherical-link local-injectivity inspector, and direct `.obj` / `.stl` export.
- **Find a CCP**: choose a genus and a vertex count to see bounds and construction steps. The current solver provides to-scale plans and 3D previews for supported families up to 220 vertices. A missing preview does not imply a missing mathematical construction. Both the current manuscript's implementation ($M(p,q,h)$, corner replacement, mirror drilling, windows with lateral pyramids) and the previous implementation ($M_{\mathrm{alt}}(b,z,\varepsilon)$, short-chord chains, apex truncations) can be selected in the interface. For example, see the [18-vertex non-orientable genus-eight mirror-drilling target](https://shizuo-kaji.github.io/Polyhedra-of-Constant-Gaussian-Curvature/#target?o=0&g=8&v=18), the [44-vertex non-orientable genus-four target (Figure 8)](https://shizuo-kaji.github.io/Polyhedra-of-Constant-Gaussian-Curvature/#target?o=0&g=4&v=44), or the [25-vertex orientable genus-three target (Figure 4c)](https://shizuo-kaji.github.io/Polyhedra-of-Constant-Gaussian-Curvature/#target?o=1&g=3&v=25). For offline use, download or clone the repository and open [the local viewer](docs/index.html).

## Files and names

| Directory | Contents |
|---|---|
| [`stl/`](stl/) | Triangulated mathematical surfaces, in the paper's coordinate units |
| [`3dprint/`](3dprint/) | Closed solid STL files in millimetres, with individual generation/validation reports |
| [`models/`](models/) | Original coordinates, incidences and parameters in JSON, and validation results |
| [`scripts/`](scripts/) | Python construction, triangulation, printing, preview, and verification scripts |
| [`scripts/figures/`](scripts/figures/) | Scripts generating and checking the ten vector PDF figure panels of the manuscript (plus submission bundler) |
| [`docs/`](docs/) | Interactive web explorer (`index.html`, `viewer/`) |
| [`geogebra/`](geogebra/) | Existing GeoGebra files, retained without regeneration |

Names have the form

```text
{embedded|immersed|singular}_{orientable|nonorientable}_g{genus}_v{vertices}_{construction}.stl
```

These terms follow the revised paper: **embedded** surfaces have no self-intersections; **immersed** surfaces may have intersecting sheets but are locally injective; **singular** models also allow singular vertex stars. `g` is orientable genus or non-orientable crosscap genus, respectively. `v` counts the original polygon vertices, before export subdivisions or thickening. Names containing `historical` identify earlier constructions.

## Included constructions

| Family | Included genera | Vertex count |
|---|---|---|
| Regular tetrahedron; right pyramid on $S^2$; embedded flat torus | 0; 0; 1 | 4; 5; 9 |
| Leopold's genus-three polyhedron and parallel triangular drilling (§3.1, Theorem 3.2) | 3–6 | 6(g−1) |
| Prism with windows (§3.2, Theorem 3.4) | 2–8 | 8g |
| Odd window $W^*$, window chains and corner replacement (§3.3, Figures 3–4) | 2; 3 | 17, 18, 22; 25, 40 |
| Adjacent windows sharing vertices (companion) | 5–8 | 6g |
| Central handle (companion) | 4, 5, 6 | 7g−7 |
| Octagonal drilling of the genus-two window surface (companion) | 3 | 32 |
| Immersed projective plane; stacked frusta and caps (§4.1, §4.3 Proposition 4.9) | 1 | 9; 12, 13, 14 |
| Immersed flat Klein bottle (§4.1, Corollary 4.3) | 2 | 15 |
| Immersed Möbius bands on a convex cupola core $S_g$ (§4.2, Theorem 4.5) | 3–6 | 9g |
| Face-interior crosscaps on an 18-vertex genus-two surface (§4.2, Corollary 4.6) | 5, 7 | 9(g−2) |
| Mirror-drilled Leopold polyhedron (§4.2, Lemma 4.7, Proposition 4.8) | 8, 10 | 3(g−2) |
| Prisms with windows and lateral pyramid-band crosscaps (§4.3, Figures 7–8) | 3; 4 | 21; 44 |
| Table 2 ($\dagger$) upper bounds: triangular prism with window and band(s); oblique octagonal tunnel | 3; 4; 6 | 17; 24; 32 |
| Octahedral vertex-transitive immersions (companion) | 18, 24 | 24 |
| Singular tetrahemihexahedron; Klein bottle; flat torus (Appendix C, Figures 11–12) | 1; 2; orientable 1 | 6; 9; 6 |
| Singular antiprism construction (Table 3 $\dagger$) | 3, 5, 7, 9, 11 | 5g |
| Singular uniform core construction (Appendix C, Table 3) | 3, 4, 13 shown, formula for all $g\ge 3$ | 6g |
| Cubohemioctahedron; hexagonal drilling (Table 3 $\dagger$) | 4; 6 | 12; 24 |
| Small rhombihexahedron; square drilling (companion) | 8; 10 | 24; 32 |
| Small dodecahemidodecahedron (Table 3 $\dagger$) | 14 | 30 |
| Historical cube; historical cuboctahedron with four bands | orientable 2; non-orientable 4 | 24; 24 |

See the [source models](models/) for coordinates and source references and the [STL files](stl/) for individual surfaces. The [model explorer](docs/index.html) includes the three singular surfaces illustrated in Appendix C together with higher-genus singular examples in the companion collection. Select a surface from the Singular group in the model collection.

## Verification of the vertex bounds and manuscript figures

The verification scripts below check additional constructions for non-orientable surfaces attaining the entries marked $\dagger$ in Table 2 of §5, together with symbolic and interval checks for both the current Appendix A band $M(p,q,h)$ and the earlier alternative band $M_{\mathrm{alt}}(b,z,\varepsilon)$.

[Verification of the three marked upper bounds](models/vertex-bounds.md) gives the geometric arguments and explains how the interval and link tests enter the proofs.

From the repository root, run

```sh
python -m pip install numpy scipy mpmath sympy
python scripts/check_vertex_bound_seams.py        # --band current|legacy|both
python scripts/verify_octahedral_immersions.py
python scripts/verify_mobius_links.py             # --band current|legacy|both
```

- [Window, band and tunnel checks](scripts/check_vertex_bound_seams.py) reconstruct the triangular bases for genera 3 and 4, the oblique polar octagonal tunnel opening for genus 6, and Proposition 4.8's oblique mirror-drilling overlap and orientation-reversing normals on Leopold's polyhedron (even genera $g \ge 8$). For genus 3 ($d = -2\pi/17$), interval arithmetic certifies the current Appendix A band $M(p,q,h)$ inside $|q|<\min\{p,5\}$ (as well as the alternative band $M_{\mathrm{alt}}$ under `--band legacy`). For genus 4 ($d = -\pi/6$), outward-rounded intervals certify the alternative band $M_{\mathrm{alt}}(b,z,\varepsilon)$ over $0 \le \varepsilon \le 10^{-5}$ and strict separation of the two reflected bands across their symmetry plane $H$.
- [Octahedral immersions](scripts/verify_octahedral_immersions.py) generate the 24 vertices and all faces from the face representatives defined in the script. The script checks connectedness, non-orientability, incidences and simplicity of the vertex links using integer arithmetic. It gives 132 edges and 86 faces in genus 24, and 120 edges and 80 faces in genus 18.
- [Symbolic link check](scripts/verify_mobius_links.py) verifies local injectivity over the full parameter domains of both the current Appendix A band $M(p,q,h)$ (`--band current`, Lemma A.1: $h>0$, $|q|<\min\{p,5\}$) and the earlier alternative band $M_{\mathrm{alt}}(b,z,\varepsilon)$ (`--band legacy`) using exact rational polynomials in SymPy.
- [Manuscript figure scripts](scripts/figures/README.md) regenerate and check the ten vector PDF panels in Figures 2, 10, 11 and 12 (including planarity, constant defects and isometric nonoverlapping developments): `python scripts/figures/regenerate_figures.py`.

The [central-handle face data](models/central-handle-face-data.md) give the edge lengths and interior angles in cyclic order for each nonrectangular face in the central-handle models.

## Mathematical surfaces and printing

Every generated source model is a **closed abstract surface**: each polygon edge belongs to exactly two faces, and each vertex link is one cycle. Shared corners use identical coordinates. Concave polygons are triangulated along internal diagonals, preserving the paper's faces and angle defects.

For four singular examples, triangulation creates distinct abstract diagonals with the same endpoints. Their STL export subdivides face interiors using distinct flat vertices so that the reloaded STL also has exactly two triangles per edge. These additional vertices have zero defect; the constant-defect assertion refers to the original vertices. JSON preserves the original polygon presentation.

An intersecting or non-orientable mathematical surface is not the boundary of an ordinary solid. For printing, use **`3dprint/`**. Embedded models are scaled to a maximum extent of 80 mm. Immersed and singular models are thickened to approximately 2.4 mm using a sampled distance field with 0.8 mm grid spacing; intersecting sheets are fused. These print aids have different vertex counts, defects, and potentially topology from their source surfaces. Their output extent is approximately 82.4 mm. Subvoxel cavity removal and sampling parameters are recorded in the adjacent JSON reports.

## Reproduction

```sh
python -m pip install -r scripts/requirements.txt
python scripts/generate_models.py --printable --preview               # uses current Appendix A M(p,q,h)
python scripts/generate_models.py --band-model legacy --output build  # previous M_alt(b,z,eps) models
python scripts/test_models.py
node scripts/test_viewer.js  # add --all to check all supported live targets up to 220 vertices
python scripts/check_embedded_intersections.py --output models/embedded_intersections.json
```

[Manuscript checksums](models/paper_source.json) identify the revised paper. The [build environment](models/build_environment.json) records the software and script versions used to generate the bundled files. Some generators and tests have since been updated.

For a non-destructive check of the bundled JSON and the viewer, run `node scripts/test_viewer.js`. The separate `generate_models.py --check` compares regenerated outputs exactly. Floating-point rounding and the choice of diagonal in a cocircular quadrilateral may vary with the numerical environment. To check regeneration in the current environment, run `python scripts/generate_models.py --output build` followed by `python scripts/generate_models.py --output build --check`.

The generation command writes mathematical models, print solids, JSON/OBJ data, the catalogue, validation results, and preview. Without `--printable`, only mathematical data are regenerated. A filtered run leaves the full catalogue unchanged:

```sh
python scripts/generate_models.py --list
python scripts/generate_models.py --model '*g4*'
python scripts/generate_models.py --model 'immersed_nonorientable_g1_v9_projective_plane' --printable --size-mm 100 --thickness-mm 2.4 --pitch-mm 0.4 --output build
```

`--output` selects a separate output directory. The compatibility command `python scripts/flat-torus.py` regenerates the corrected nine-vertex embedded torus in the canonical location.

Checks cover genus, orientability, polygon planarity and simplicity, closed vertex/edge incidences, spherical-link local injectivity (distinguishing embedded and immersed surfaces from singular models), equal angular defects, triangulation area and angle preservation, and STL round trips. [`models/validation.json`](models/validation.json) records numerical errors. The separate pairwise triangle-intersection check confirms no forbidden intersections in the 28 embedded examples; it supplements the paper's analytic proofs with a floating-point check.

## Related resources

GeoGebra models: [Soto Hisakawa on GeoGebra](https://www.geogebra.org/u/hisakawa).

## Citation

```bibtex
@article{hisakawa2025polyhedra,
  title={Polyhedra of Constant Gaussian Curvature},
  author={Hisakawa, Soto and Kaji, Shizuo and Kawai, Ryo},
  journal={arXiv preprint arXiv:2512.19106},
  url={https://arxiv.org/abs/2512.19106},
  year={2025}
}
```

## Acknowledgements

We are grateful to Professor T. Tsuboi and Professor J. Itoh for stimulating discussions. Shizuo Kaji was supported by JSPS KAKENHI Grant Numbers JP25K00921 and JP25K24692.
