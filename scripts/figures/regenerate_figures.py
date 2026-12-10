#!/usr/bin/env python3
"""Regenerate the ten vector panels of the manuscript, running their geometric checks.

Run from anywhere, e.g.:
  python3 scripts/figures/regenerate_figures.py
  python3 scripts/figures/regenerate_figures.py --out path/to/manuscript/fig
"""
import argparse
import os
from pathlib import Path
import runpy
import sys


def main(argv=None):
    here = Path(__file__).resolve().parent
    repo_root = here.parents[1]
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--out', type=Path, default=repo_root / 'build' / 'figures',
                        help='Output directory for the ten PDF panels (default: build/figures)')
    parser.add_argument('--preview-dir', type=Path, default=Path('/private/tmp/ccp-panel-previews'),
                        help='Output directory for PNG previews')
    args = parser.parse_args(argv)

    os.environ['CCP_FIG_OUT'] = str(args.out.resolve())
    os.environ['CCP_FIG_PREVIEW'] = str(args.preview_dir.resolve())
    if str(here) not in sys.path:
        sys.path.insert(0, str(here))
    os.chdir(repo_root)

    for script in ['fig_embedded.py', 'fig_nonorientable.py', 'fig_windows.py']:
        print(f'Rebuilding {script}', flush=True)
        runpy.run_path(str(here / script), run_name='__main__')


if __name__ == '__main__':
    main()
