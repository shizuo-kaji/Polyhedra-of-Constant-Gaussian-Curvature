#!/usr/bin/env python3
"""Build a flat source bundle of the manuscript for a journal submission system.

Elsevier's Editorial Manager cannot process LaTeX sources in subfolders, so
this script copies main.tex, macros.tex, the section files, the figure sources
and the bibliography into one folder, rewrites the paths accordingly, removes
whole-line comments from the text sources, compiles the result as a check and
writes the bundle to submission.zip in the project root.

Run from anywhere:  python3 scripts/figures/make_submission.py --manuscript-dir /path/to/manuscript [--no-build]
Only the Python standard library is used; the check needs pdflatex and bibtex.
"""
import argparse
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

INPUT = re.compile(r'\\input\{(?:sections|fig)/([^}]+)\}')


def flatten(text, strip_comments=True):
    text = INPUT.sub(r'\\input{\1}', text)
    text = text.replace('{fig/#3.pdf}', '{#3.pdf}')
    text = re.sub(r'^\\graphicspath\{.*\}\n', '', text, flags=re.M)
    if strip_comments:
        text = re.sub(r'^[ \t]*%.*\n', '', text, flags=re.M)
    assert not re.search(r'\{(?:\./)?(?:sections|fig)/', text), 'a subfolder path is left'
    return text


def collect(root, out):
    for src in [root / 'main.tex', root / 'macros.tex', *sorted((root / 'sections').glob('*.tex'))]:
        (out / src.name).write_text(flatten(src.read_text(encoding='utf-8')), encoding='utf-8')
    for src in sorted((root / 'fig').iterdir()):
        if src.suffix == '.tex':
            (out / src.name).write_text(flatten(src.read_text(encoding='utf-8'), False), encoding='utf-8')
        elif src.suffix == '.pdf':
            shutil.copyfile(src, out / src.name)
    shutil.copyfile(root / 'references.bib', out / 'references.bib')
    names = [p.name for p in out.iterdir()]
    assert len(names) == len(set(n.lower() for n in names)), 'file names collide'


def build(out):
    def run(*cmd):
        subprocess.run(cmd, cwd=out, check=True, stdout=subprocess.DEVNULL)
    latex = ('pdflatex', '-interaction=nonstopmode', '-halt-on-error', 'main.tex')
    run(*latex); run('bibtex', 'main')
    for _ in range(5):
        run(*latex)
        log = (out / 'main.log').read_text(encoding='utf-8', errors='replace')
        if 'Rerun to get' not in log:
            break
    problems = [ln for ln in log.splitlines()
                if re.search(r'Warning|Overfull|Underfull|undefined', ln) and 'infwarerr' not in ln]
    pages = re.search(r'Output written on main\.pdf \((\d+) pages', log)
    print(f"compiled: {pages.group(1) if pages else '?'} pages, {len(problems)} warnings")
    for ln in problems:
        print('  ' + ln)
    return not problems


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--manuscript-dir', type=Path, default=Path.cwd(),
                        help='Manuscript root containing main.tex, sections/, fig/ and references.bib')
    parser.add_argument('--no-build', action='store_true',
                        help='Skip the pdflatex/bibtex check build')
    args = parser.parse_args(argv)
    root = args.manuscript_dir.resolve()
    if not (root / 'main.tex').is_file():
        parser.error(f'main.tex not found in {root}; pass --manuscript-dir')
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp)
        collect(root, out)
        sources = sorted(p.name for p in out.iterdir())
        ok = True
        if not args.no_build:
            ok = build(out)
            sources.append('main.bbl')
        target = root / 'submission.zip'
        with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
            for name in sources:
                z.write(out / name, name)
        print(f'{target}: {len(sources)} files')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
