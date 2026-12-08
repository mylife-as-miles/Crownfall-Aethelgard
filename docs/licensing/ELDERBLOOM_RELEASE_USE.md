# Can the Elderbloom village ship inside the game?

**Yes.** On 13 November 2026 the creator confirmed that `LICENSE-USE.md` allows the village to ship inside the game.
Release builds now include it: the village is copied into the release build and loaded from the game's own files.

## How a release build includes the village

On a machine with GitHub access to the private release:

```sh
npm run assets:village:install
npm run build
```

- The installer downloads the release into the ignored `private-assets/elderbloom/` and checks every SHA-256 against
  `scripts/private-village-release.json`.
- Each app's Vite build (`scripts/release-village-build.ts`) re-checks the files it needs and copies them into its own
  `dist/legacy/elderbloom/`: desktop gets the desktop village GLB (174 MB) with its pond HDR and metadata, Quest gets
  the Quest village GLB (36 MB) with its pond HDR and metadata. A hash mismatch fails the build.
- My Legacy then opens the inherited House Ealdholt village on desktop and Quest. Without a verified installation the
  build still succeeds, says `release village not installed: My Legacy will use its fallback screen`, and My Legacy
  keeps its own Legacy screen.
- The bundle carries no URL, credential or `.env` value: only the relative path, file names and the pond probe's model
  hash and lighting version.
- **The GitHub release is not a runtime CDN.** Players never download from GitHub; the files are served by the game's
  own host, as part of the deployed `dist` folder. The 174 MB model is over GitHub's 100 MB file limit and is never
  committed.

Setup details: `docs/legacy/environment/LOCAL_VILLAGE_SETUP.md`.

## What the release says (13 November 2026)

The private release `elderbloom-village-2026-11-06`, which holds the village GLBs, says in its description:

> Access and licensing: keep this release private. Elderbloom derivatives retain their original Fab Standard License
> and NoAI restrictions, for authorized project collaboration only. Separately identified Poly Haven content remains
> CC0. Private GitHub downloads require authenticated project access and are not a runtime CDN; never embed GitHub
> credentials in client code.

The release also attaches `LICENSE-USE.md` (1,034 bytes). It could not be read from the cloud session: this session
has repository access but no credential for private release files (HTTP 401).

## What that means

- **The village models (Elderbloom derivatives):** Fab Standard License with a NoAI restriction. The Fab Standard
  License is written for using content inside a product. A web game, though, serves the GLB to every player's browser
  as a downloadable file. Whether that counts as permitted distribution inside a product, or as redistributing the raw
  asset, is the question `LICENSE-USE.md` and the Fab terms must answer. The release itself says "keep this release
  private … for authorized project collaboration only".
- **The Poly Haven kits** in the same release (grass, shrub, dirt floor, boulders, flower) are CC0 and may ship
  freely.
- **The NoAI restriction:** no village frame or model may go to a generative service. This is already the project's
  rule.

## Decision (13 November 2026): ship it

The creator read `LICENSE-USE.md` and confirmed the village may ship. What follows was the decision as written before.

1. Open `LICENSE-USE.md` from the release, and check the Fab Standard License terms for web delivery.
2. If shipping is allowed, the release path to build is (built 13 November 2026, see above):
   - the build copies the installed village into the game's files and checks its hashes;
   - desktop and Quest load it from there, falling back to today's screen if it is missing;
   - `npm run assets:village:install` then `npm run build` on a machine with GitHub access (the 174 MB desktop model
     is over GitHub's 100 MB file limit, so it can't be committed).
3. If not, the village stays development-only. A release village could be rebuilt from CC0 sources (the Poly Haven
   kits are a start).
