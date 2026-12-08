# Review evidence archive

On 13 November 2026, 639 media files (417 MB) were removed from the repository's working tree: screenshots, contact
sheets, test films, zips and PDFs that agents committed as proof of their work over many review rounds. They were never
used by the game, its builds or its tests. Every clone downloaded them.

They came from:
- `main game/artifacts/` (most of them)
- `main-game-vr/artifacts/`
- `artifacts/`

**Still tracked:** the small JSON, Markdown, log and text records beside them (about 14 MB). Some are read by verify
scripts, e.g. `main game/artifacts/card-artwork.json` and `home-artwork.json`.

**Nothing is lost.** Git history keeps every removed file. The last commit that has them all is:

    e71944737da0fec093b0e238b1dd71201d02f49b

To restore a folder into the working tree (it shows up as staged changes; don't commit them back):

    git checkout e71944737da0fec093b0e238b1dd71201d02f49b -- "main game/artifacts/legacy/latest"

To look at a single file without restoring it:

    git show "e71944737da0fec093b0e238b1dd71201d02f49b:main game/artifacts/home/verification.png" > /tmp/verification.png

**From now on:** `.gitignore` keeps new images, films, zips and PDFs under the three artifacts folders out of Git.
Verify and capture scripts still write them there locally. Share evidence as files or in a release, not in commits.

Old docs that link to removed images now have broken links. The images are at the commit above.

**Not done:** purging the files from history. That would shrink clones, but it rewrites every commit and forces
everyone, Codex included, to re-clone (level 2, deferred by the creator).
