#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Prepare KTX2 texture candidates for Wyrdmark, without activating them.

From the repo root:
  python3 docs/story/wyrdmark/tools/pack_textures.py graveyard --only-active --dry-run
  python3 docs/story/wyrdmark/tools/pack_textures.py graveyard --only-active --toktx /path/to/toktx

JPEG sources are preserved by default. Review and judge images before changing
zone surface formats to ktx2. --move-sources is for an explicitly approved
source cleanup only; it must not be used before visual validation.
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
BASE = ROOT / 'main game/public/assets/story/wyrdmark'


def sha(path: Path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def encode(bin_path: str, out: Path, source: Path, srgb: bool, uastc: bool, half: bool):
    temp = out.with_name(out.stem + '.tmp.ktx2')
    cmd = [bin_path, '--t2', '--genmipmap', '--lower_left_maps_to_s0t0', '--threads', '2',
           '--assign_oetf', 'srgb' if srgb else 'linear', '--assign_primaries', 'bt709']
    if half:
        cmd += ['--resize', '1024x1024']
    cmd += (['--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18'] if uastc
            else ['--encode', 'etc1s', '--clevel', '4', '--qlevel', '200'])
    try:
        subprocess.run(cmd + [str(temp), str(source)], check=True)
        temp.replace(out)
    finally:
        temp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('group', choices=['shared', 'cathedral', 'graveyard'])
    parser.add_argument('sets', nargs='*', help='Optional texture-set names (defaults to all sets)')
    parser.add_argument('--only-active', action='store_true', help='Only sets referenced by active zone surfaces')
    parser.add_argument('--dry-run', action='store_true', help='Print planned conversions without writing files')
    parser.add_argument('--toktx', default=os.environ.get('TOKTX') or shutil.which('toktx'))
    parser.add_argument('--source-root', type=Path, default=ROOT / 'texture-sources')
    parser.add_argument('--move-sources', action='store_true', help='Danger: move JPEGs out of the asset tree after conversion')
    parser.add_argument('--keep', action='store_true', help='Compatibility flag; keeping JPEGs is already the default')
    args = parser.parse_args()
    if args.only_active and args.sets:
        parser.error('Use --only-active OR an explicit set list, not both')
    if args.dry_run and args.move_sources:
        parser.error('--dry-run cannot move sources')
    root = BASE / args.group
    if not (root / 'tex').is_dir():
        parser.error(f'Texture folder does not exist: {root / "tex"}')
    if not args.dry_run and not args.toktx:
        parser.error('KTX-Software toktx not found. Install it or specify --toktx /path/to/toktx')
    if args.only_active:
        from stage_assets import referenced_sets
        shared, graveyard = referenced_sets(ROOT)
        if args.group == 'graveyard':
            selected = graveyard
        elif args.group == 'shared':
            selected = shared
        else:
            parser.error('--only-active is supported for shared and graveyard; specify cathedral sets explicitly')
    else:
        selected = set(args.sets) if args.sets else {p.name for p in (root / 'tex').iterdir() if p.is_dir()}
    provenance_path = root / 'provenance.json'
    provenance = json.loads(provenance_path.read_text()) if provenance_path.exists() else {'assets': {}}
    prepared = 0
    for sid in sorted(selected):
        folder = root / 'tex' / sid
        if not folder.is_dir():
            raise FileNotFoundError(f'Missing texture set: {folder}')
        converted = []
        for name, srgb, uastc, half in [('diff', True, False, False), ('nor', False, True, False),
                                        ('arm', False, False, True), ('rough', False, False, True)]:
            original = folder / f'{name}.jpg'
            stored = args.source_root / args.group / sid / f'{name}.jpg'
            source = original if original.is_file() else stored
            if not source.is_file():
                continue
            out = folder / f'{name}.ktx2'
            print(('WOULD ENCODE' if args.dry_run else 'ENCODING'), f'{args.group}/{sid}/{name}', flush=True)
            if args.dry_run:
                prepared += 1
                continue
            encode(args.toktx, out, source, srgb, uastc, half)
            converted.append(dict(path=f'tex/{sid}/{name}.ktx2', sha256=sha(out), bytes=out.stat().st_size,
                                  madeFrom=f'tex/{sid}/{name}.jpg'))
            prepared += 1
            if args.move_sources and source == original:
                stored.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(str(original), str(stored))
        if converted and sid in provenance.get('assets', {}):
            entry = provenance['assets'][sid]
            entry['preparedKtx2'] = converted
            note = ' Prepared KTX2 candidates; original JPEG runtime surface is not switched until judged.'
            if note.strip() not in entry.get('changes', ''):
                entry['changes'] = entry.get('changes', '') + note
    if not args.dry_run:
        provenance_path.write_text(json.dumps(provenance, indent=1, sort_keys=True) + '\n')
        subprocess.run([sys.executable, str(Path(__file__).with_name('fetch_assets.py')), args.group, '--sources'], check=True)
    print(f'{"Planned" if args.dry_run else "Prepared"} {prepared} KTX2 files from {len(selected)} texture sets; JPEG sources kept: {not args.move_sources}')


if __name__ == '__main__':
    main()
