# Polyhedra of Constant Gaussian Curvature

3D models accompanying [Polyhedra of Constant Gaussian Curvature](https://arxiv.org/abs/2512.19106), by Soto Hisakawa, Shizuo Kaji, and Ryo Kawai.

[Try the model explorer](https://shizuo-kaji.github.io/Polyhedra-of-Constant-Gaussian-Curvature/).


Whilst any closed smooth surface embedded in $\R^3$ with constant Gaussian curvature must be a sphere, the discrete setting exhibits far greater flexibility. This work demonstrates that any closed surface,
whether orientable or non-orientable and of arbitrary genus,
can be realised in $\R^3$ as a (possibly self-intersecting) polyhedral surface in which every vertex has the same angular defect, which is a discrete analogue of Gaussian curvature for which the Gauss--Bonnet theorem holds. Specifically, we prove that every connected closed surface admits a polyhedral immersion with equal angular defects, and every orientable surface admits an embedding.

![Printed models](images/3d_models.jpg)

![Representative models](images/model_overview.png)

The [model explorer on GitHub Pages](https://shizuo-kaji.github.io/Polyhedra-of-Constant-Gaussian-Curvature/) presents a **Paper guide** matching the current manuscript (Theorems 1.1–1.3, Table 1 pieces and interactive Table 2 vertex bounds), step-by-step 3D constructions with live vertex-star defect/turning inspection, a full model collection, and a **Find a CCP** planner with live 2D geometric diagrams. For Möbius-band constructions and the planner, both the current manuscript's implementation ($M(p,q,h)$, corner replacement, stacked frusta) and the previous implementation ($M_{\mathrm{alt}}(b,z,\varepsilon)$, short-chord chains, apex truncations) can be selected directly in the interface. For example, the [25-vertex orientable genus-three target](https://shizuo-kaji.github.io/Polyhedra-of-Constant-Gaussian-Curvature/#target?o=1&g=3&v=25) shows Figure 4(c) in 2D and 3D, and the [17-vertex orientable genus-two target](https://shizuo-kaji.github.io/Polyhedra-of-Constant-Gaussian-Curvature/#target?o=1&g=2&v=17) leads through the odd window $W^*$. For offline use, download or clone the repository and open [the local viewer](docs/index.html).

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
| Regular tetrahedron; embedded flat torus | 0; 1 | 4; 9 |
| Prism with windows | 2–8 | 8g |
| Adjacent windows sharing vertices | 5–8 | 6g |
| Central handle | 4, 5, 6 | 7g−7 |
| Octagonal drilling of the genus-two window surface | 3 | 32 |
| Immersed projective plane; flat Klein bottle | 1; 2 | 9; 15 |
| Immersed Möbius bands on a convex core | 3–6 | 9g |
| Singular tetrahemihexahedron; Klein bottle; flat torus | 1; 2; orientable 1 | 6; 9; 6 |
| Singular antiprism construction | 3, 5, 7, 9, 11 | 5g |
| Singular uniform core construction | 3, 4, 13 | 6g |
| Cubohemioctahedron; hexagonal drilling | 4; 6 | 12; 24 |
| Small rhombihexahedron; square drilling | 8; 10 | 24; 32 |
| Small dodecahemidodecahedron | 14 | 30 |
| Historical cube; historical cuboctahedron with four bands | orientable 2; non-orientable 4 | 24; 24 |

See the [source models](models/) for coordinates and source references and the [STL files](stl/) for individual surfaces. The [model explorer](docs/index.html) includes the three singular surfaces illustrated in Appendix C together with higher-genus singular examples in the companion collection. Select a surface from the Singular group in the model collection.

## Verification of the vertex bounds and manuscript figures

The verification scripts below check additional constructions for non-orientable surfaces attaining the entries marked $\dagger$ in Table 2 of §5, together with symbolic and interval checks for both the current Appendix A band $M(p,q,h)$ and the earlier alternative band $M_{\mathrm{alt}}(b,z,\varepsilon)$.

From the repository root, run

```sh
python -m pip install numpy scipy mpmath sympy
python scripts/check_vertex_bound_seams.py        # --band current|legacy|both
python scripts/verify_octahedral_immersions.py
python scripts/verify_mobius_links.py             # --band current|legacy|both
```

- [Window, band and tunnel checks](scripts/check_vertex_bound_seams.py) reconstruct the triangular bases for genera 3 and 4 and the oblique tunnel openings for genera 6 and 8. For genus 3 ($d = -2\pi/17$), interval arithmetic certifies the current Appendix A band $M(p,q,h)$ inside $|q|<\min\{p,5\}$ (as well as the alternative band $M_{\mathrm{alt}}$ under `--band legacy`). For genus 4 ($d = -\pi/6$), outward-rounded intervals certify the alternative band $M_{\mathrm{alt}}(b,z,\varepsilon)$ over $0 \le \varepsilon \le 10^{-5}$ and strict separation of the two reflected bands across their symmetry plane $H$.
- [Octahedral immersions](scripts/verify_octahedral_immersions.py) generate the 24 vertices and all faces from the face representatives defined in the script. The script checks connectedness, non-orientability, incidences and simplicity of the vertex links using integer arithmetic. It gives 132 edges and 86 faces in genus 24, and 120 edges and 80 faces in genus 18.
- [Symbolic link check](scripts/verify_mobius_links.py) verifies local injectivity over the full parameter domains of both the current Appendix A band $M(p,q,h)$ (`--band current`, Lemma A.1: $h>0$, $|q|<\min\{p,5\}$) and the earlier alternative band $M_{\mathrm{alt}}(b,z,\varepsilon)$ (`--band legacy`) using exact rational polynomials in SymPy.
- [Manuscript figure scripts](scripts/figures/README.md) regenerate and check the ten vector PDF panels in Figures 2, 8, 9 and 10 (including planarity, constant defects and isometric nonoverlapping developments): `python scripts/figures/regenerate_figures.py`.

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
python scripts/check_embedded_intersections.py --output models/embedded_intersections.json
```

The generation command writes mathematical models, print solids, JSON/OBJ data, the catalog, validation results, and preview. Without `--printable`, only mathematical data are regenerated. A filtered run leaves the full catalog unchanged:

```sh
python scripts/generate_models.py --list
python scripts/generate_models.py --model '*g4*'
python scripts/generate_models.py --model 'immersed_nonorientable_g1_v9_projective_plane' --printable --size-mm 100 --thickness-mm 2.4 --pitch-mm 0.4 --output build
```

`--output` selects a separate output directory. The compatibility command `python scripts/flat-torus.py` regenerates the corrected nine-vertex embedded torus in the canonical location.

Checks cover genus, orientability, polygon planarity and simplicity, closed vertex/edge incidences, equal angular defects, triangulation area and angle preservation, and STL round trips. [`models/validation.json`](models/validation.json) records numerical errors. The separate pairwise triangle-intersection check confirms no forbidden intersections in the 18 embedded examples; it supplements the paper's analytic proofs with a floating-point check.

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

We are grateful to Professor T. Tsuboi and Professor J. Itoh for stimulating discussions. The second-named author acknowledges support from KAKENHI, Grant-in-Aid for Scientific Research (B) 25K00921 and (S) 25H00399.
