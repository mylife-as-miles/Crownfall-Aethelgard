#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Offline regression tests for Wyrdmark asset staging (no game dependencies)."""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import stage_assets


class AssetStageTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.repo = Path(self.tmp.name)
        source = self.repo / 'shared/story/wyrdmark'
        (source / 'zones/graveyard').mkdir(parents=True)
        (source / 'surfaces.ts').write_text('set: "shared/tex/stone", format: "ktx2"')
        graveyard_source = 'const T = "graveyard/tex"; set: ' + chr(96) + '$' + '{T}/dirt' + chr(96)
        (source / 'zones/graveyard/index.ts').write_text(graveyard_source)
        self.root = self.repo / 'main game/public/assets/story/wyrdmark'
        for slot in ('diff', 'nor', 'arm'):
            for path in (f'shared/tex/stone/{slot}.ktx2', f'shared/tex/stone/{slot}.jpg',
                         f'graveyard/tex/dirt/{slot}.jpg', f'graveyard/tex/unused/{slot}.jpg'):
                self.touch(path)
        self.touch('cathedral/bake/gi.bin')
        self.touch('graveyard/bake/gi.bin')
        self.touch('graveyard/bake/gi_night.bin')

    def touch(self, relative):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b'dummy')

    def test_selection_keeps_required_assets_and_sources(self):
        kept, excluded, shared, graveyard = stage_assets.plan(self.repo, self.root)
        paths = {x['path'] for x in kept}
        omitted = {x['path'] for x in excluded}
        self.assertEqual((shared, graveyard), ({'stone'}, {'dirt'}))
        self.assertEqual((len(kept), len(excluded)), (8, 7))
        self.assertIn('graveyard/tex/dirt/diff.jpg', paths)
        self.assertIn('shared/tex/stone/nor.ktx2', paths)
        self.assertIn('cathedral/bake/gi.bin', paths)
        self.assertIn('graveyard/bake/gi.bin', paths)
        self.assertIn('graveyard/bake/gi_night.bin', omitted)
        self.assertIn('graveyard/tex/unused/diff.jpg', omitted)
        self.assertIn('shared/tex/stone/nor.jpg', omitted)
        self.assertTrue((self.root / 'graveyard/tex/unused/diff.jpg').exists())

    def test_prepared_ktx2_candidates_do_not_ship_before_activation(self):
        self.touch('graveyard/tex/dirt/diff.ktx2')
        kept, excluded, _, _ = stage_assets.plan(self.repo, self.root)
        self.assertNotIn('graveyard/tex/dirt/diff.ktx2', {x['path'] for x in kept})
        self.assertIn('graveyard/tex/dirt/diff.ktx2', {x['path'] for x in excluded})
        self.assertTrue((self.root / 'graveyard/tex/dirt/diff.ktx2').exists())

    def test_ktx2_runtime_switch_requires_an_updated_staging_rule(self):
        p = self.repo / 'shared/story/wyrdmark/zones/graveyard/index.ts'
        p.write_text(p.read_text() + '\n format: "ktx2",')
        with self.assertRaisesRegex(ValueError, 'update staging'):
            stage_assets.plan(self.repo, self.root)

    def test_missing_required_texture_fails_closed(self):
        (self.root / 'graveyard/tex/dirt/nor.jpg').unlink()
        with self.assertRaises(FileNotFoundError):
            stage_assets.plan(self.repo, self.root)

    def test_nonempty_output_is_rejected(self):
        target = self.repo / 'staged'
        target.mkdir()
        (target / 'old-file').write_text('stale')
        process = subprocess.run([sys.executable, str(Path(stage_assets.__file__)),
                                  '--repo', str(self.repo), '--output', str(target)],
                                 capture_output=True, text=True)
        self.assertNotEqual(process.returncode, 0)
        self.assertIn('must be empty', process.stderr)
        self.assertTrue((target / 'old-file').exists())


if __name__ == '__main__':
    unittest.main()
