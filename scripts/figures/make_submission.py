#!/usr/bin/env python3
"""Prepare the manuscript for journal submission or an arXiv replacement.

The journal ZIP includes the BibTeX database. The arXiv tarball uses the
freshly compiled main.bbl. Both bundles contain a single main document,
its input files and the figures. Run with --help for usage.
"""
import argparse
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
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
    sources = [root / 'main.tex', root / 'macros.tex', *sorted((root / 'sections').glob('*.tex'))]
    figures = sorted(p for p in (root / 'fig').iterdir() if p.suffix in ('.tex', '.pdf'))
    names = [p.name.lower() for p in sources + figures]
    if len(names) != len(set(names)):
        raise ValueError('Source file names collide when flattened')
    for src in sources:
        (out / src.name).write_text(flatten(src.read_text(encoding='utf-8')), encoding='utf-8')
    for src in figures:
        if src.suffix == '.tex':
            (out / src.name).write_text(flatten(src.read_text(encoding='utf-8'), False), encoding='utf-8')
        elif src.suffix == '.pdf':
            shutil.copyfile(src, out / src.name)
    shutil.copyfile(root / 'references.bib', out / 'references.bib')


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
    parser.add_argument('--output-dir', type=Path, help='Destination for the archive (default: manuscript directory)')
    parser.add_argument('--arxiv', action='store_true', help='Build arxiv.tar.gz with a fresh main.bbl')
    args = parser.parse_args(argv)
    if args.arxiv and args.no_build:
        parser.error('--arxiv needs a fresh build to include main.bbl')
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
        if not ok:
            return 1
        destination = args.output_dir or root
        destination.mkdir(parents=True, exist_ok=True)
        if args.arxiv:
            sources.remove('references.bib')
            target = destination / 'arxiv.tar.gz'
            with tarfile.open(target, 'w:gz', format=tarfile.USTAR_FORMAT) as archive:
                for name in sources:
                    info = archive.gettarinfo(str(out / name), arcname=name)
                    info.uid = info.gid = 0
                    info.uname = info.gname = ''
                    info.mode = 0o644
                    with (out / name).open('rb') as source:
                        archive.addfile(info, source)
        else:
            target = destination / 'submission.zip'
            with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as archive:
                for name in sources:
                    archive.write(out / name, name)
        print(f'{target}: {len(sources)} files')
    return 0


if __name__ == '__main__':
    sys.exit(main())
