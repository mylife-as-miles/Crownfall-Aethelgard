#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Audit or stage a minimal Wyrdmark asset tree without modifying source assets.

Usage (from any directory):
  python3 docs/story/wyrdmark/tools/stage_assets.py
  python3 docs/story/wyrdmark/tools/stage_assets.py --output /tmp/wyrdmark-ship --strict

The stage is NOT a quality/performance validation. The source files remain in the
repo for art iteration and offline baking; a staged set needs a browser smoke test.
"""
import argparse
import json
import re
import shutil
from pathlib import Path


def referenced_sets(repo: Path):
    shared = (repo / 'shared/story/wyrdmark/surfaces.ts').read_text()
    graveyard = (repo / 'shared/story/wyrdmark/zones/graveyard/index.ts').read_text()
    shared_ktx = set(re.findall(r'set:\s*["\']shared/tex/([\w-]+)["\'],\s*format:\s*["\']ktx2', shared))
    graveyard_jpg = set(re.findall(r'\$\{T\}/([\w-]+)', graveyard))
    if not shared_ktx or not graveyard_jpg:
        raise ValueError('Could not establish actual runtime texture references; refusing to prune')
    if re.search(r'format:\s*["\']ktx2["\']', graveyard):
        raise ValueError('Graveyard KTX2 format is activated; update staging to select the active format before shipping')
    return shared_ktx, graveyard_jpg


def plan(repo: Path, root: Path):
    shared, graveyard = referenced_sets(repo)
    for group, ids, ext in [('shared', shared, 'ktx2'), ('graveyard', graveyard, 'jpg')]:
        for sid in sorted(ids):
            tex = root / group / 'tex' / sid
            if not tex.is_dir():
                raise FileNotFoundError(f'Referenced texture set is missing: {tex}')
            for name in ('diff', 'nor'):
                if not (tex / f'{name}.{ext}').is_file():
                    raise FileNotFoundError(f'Referenced texture missing: {tex / (name + "." + ext)}')
            if not any((tex / f'{n}.{ext}').exists() for n in ('arm', 'rough')):
                raise FileNotFoundError(f'Referenced ARM/roughness missing: {tex}')
    keep, excluded = [], []
    for p in sorted(root.rglob('*')):
        if not p.is_file():
            continue
        rel = p.relative_to(root)
        parts = rel.parts
        reason = None
        if len(parts) >= 4 and parts[0] == 'graveyard' and parts[1] == 'tex' and parts[2] not in graveyard:
            reason = 'texture_set_not_referenced_by_graveyard_surfaces'
        elif len(parts) >= 4 and parts[0] == 'graveyard' and parts[1] == 'tex' and p.suffix.lower() == '.ktx2':
            reason = 'prepared_ktx2_candidate_not_active_in_graveyard'
        elif len(parts) >= 4 and parts[0] == 'shared' and parts[1] == 'tex' and p.suffix.lower() == '.jpg':
            reason = 'source_jpeg_shared_surfaces_use_ktx2'
        elif str(rel) == 'graveyard/bake/gi_night.bin':
            reason = 'alternate_bake_not_needed_at_runtime'
        item = {'path': rel.as_posix(), 'bytes': p.stat().st_size}
        if reason:
            excluded.append({**item, 'reason': reason})
        else:
            keep.append(item)
    return keep, excluded, shared, graveyard


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--repo', type=Path, default=None)
    ap.add_argument('--assets-root', type=Path, default=None)
    ap.add_argument('--output', type=Path, help='Copy selected files to an EMPTY directory (never delete originals)')
    ap.add_argument('--manifest', type=Path, help='Save JSON inventory outside the original asset tree')
    ap.add_argument('--budget-mb', type=float, default=100)
    ap.add_argument('--strict', action='store_true', help='Exit nonzero if staged files exceed the budget')
    args = ap.parse_args()
    repo = (args.repo or Path(__file__).resolve().parents[4]).resolve()
    root = (args.assets_root or repo / 'main game/public/assets/story/wyrdmark').resolve()
    if not root.is_dir():
        ap.error(f'Wyrdmark asset root not found: {root}')
    keep, excluded, shared, graveyard = plan(repo, root)
    total = sum(x['bytes'] for x in keep)
    original = total + sum(x['bytes'] for x in excluded)
    result = {'source_bytes': original, 'staged_bytes': total, 'excluded_bytes': original-total,
              'budget_bytes': int(args.budget_mb * 1_000_000), 'within_budget': total <= args.budget_mb * 1_000_000,
              'shared_ktx2_sets': sorted(shared), 'graveyard_jpg_sets': sorted(graveyard),
              'included': keep, 'excluded': excluded}
    if args.output:
        dest = args.output.resolve()
        if dest == root or root in dest.parents or dest in root.parents:
            ap.error('Output must be outside the original asset tree')
        if dest.exists() and any(dest.iterdir()):
            ap.error('Output directory must be empty to avoid stale assets')
        for item in keep:
            src = root / item['path']; target = dest / item['path']
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, target)
    if args.manifest:
        target = args.manifest.resolve()
        if target == root or root in target.parents:
            ap.error('Manifest must be outside the original asset tree')
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(result, indent=2) + '\n')
    print(f'Wyrdmark assets: source {original/1e6:.2f} MB; stage {total/1e6:.2f} MB; excluded {(original-total)/1e6:.2f} MB')
    print(f'Used texture sets: {len(shared)} shared KTX2, {len(graveyard)} graveyard JPG; budget {args.budget_mb:g} MB: {"PASS" if result["within_budget"] else "OVER"}')
    if args.strict and not result['within_budget']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
