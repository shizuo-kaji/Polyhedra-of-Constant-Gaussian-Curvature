# Manuscript figure sources and verification scripts

These scripts generate and check the ten vector PDF panels used in the manuscript
(Figures 2, 10, 11 and 12). The remaining figures in the paper are compiled directly
from TikZ sources.

## Regenerating and checking the PDF panels

Run from the companion repository root, with `numpy` and `matplotlib` installed
(see `requirements-figures.txt` or `../requirements.txt`):

```sh
python3 scripts/figures/regenerate_figures.py
```

By default, the ten PDF panels are written to `build/figures/` and PNG previews to
`/private/tmp/ccp-panel-previews/`. Pass `--out PATH` to write directly into a
manuscript's `fig/` folder:

```sh
python3 scripts/figures/regenerate_figures.py --out /path/to/manuscript/fig
```

Every construction is built from the coordinates and face incidences of the paper
and checked by assertions before drawing (do not run Python with `-O`).

| Panels | Generator | Figure | Checks |
| --- | --- | --- | --- |
| `orientable-8g-a`, `orientable-8g-window`, `orientable-8g-net` | `fig_windows.py` | Figure 2 (§3.2) | For $2 \le g \le 12$: every edge lies in two faces, $\chi = 2 - 2g$, faces are planar, every vertex link is a single cycle, and all $8g$ vertices have defect $-\pi(g-1)/(2g)$. Partial development is isometric, nonoverlapping, and matches marked lengths. |
| `embedded-torus-a`, `embedded-torus-c` | `fig_embedded.py` (`torus9`) | Figure 10 (Appendix B) | 9 vertices, 27 edges and 18 planar faces, every edge in two faces, zero defect at every vertex. |
| `torus-block-a`, `torus-block-b` | `fig_embedded.py` (`torus6`) | Figure 11 (Appendix C) | 6 vertices, 15 edges and 9 planar faces, every edge in two faces. |
| `projective-block-a`, `projective-block-net` | `fig_nonorientable.py` (`projective`) | Figure 12 (Appendix C) | 6 vertices, 12 edges and 7 planar faces, every edge in two faces, defect $\pi/3$ at every vertex. Development of two faces of the flat band is isometric and nonoverlapping. |
| `klein-bottle-a` | `fig_nonorientable.py` (`klein`) | Figure 12 (Appendix C) | 9 vertices, 21 edges and 12 planar faces, every edge in two faces, zero defect at every vertex. |

To rebuild only Figure 2:

```sh
python3 scripts/figures/fig_windows.py
```

## Preparing the journal and arXiv submissions

Run these commands from the repository root with pdfLaTeX and BibTeX installed.

```sh
python3 scripts/figures/make_submission.py --manuscript-dir /path/to/manuscript --output-dir build
python3 scripts/figures/make_submission.py --manuscript-dir /path/to/manuscript --output-dir build --arxiv
```

Each command assembles a flat source tree and compiles it in a temporary directory.
The journal archive `build/submission.zip` includes the BibTeX database and the compiled bibliography.
The arXiv archive `build/arxiv.tar.gz` includes `main.bbl` with the TeX sources and figure files.
The script does not submit or upload files.
