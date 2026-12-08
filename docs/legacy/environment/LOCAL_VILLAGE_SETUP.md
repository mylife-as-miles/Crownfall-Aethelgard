# Restore the local Ealdholt village

The source checkout keeps the existing Legacy fallback when the separately
licensed village inputs are absent. For the configured Ealdholt development
route, restore the original private release rather than substituting a scene.
Release builds take the village from the same installation (see Release builds).

Run from the repository root with Node 20.19 or later:

```sh
npm run assets:village:install
npm run assets:village:configure
npm run assets:village:serve
```

Keep that asset service running, and start the desktop app in a second terminal:

```sh
npm run dev:desktop
```

For a private static host with a per-file size limit, My Legacy can instead
reassemble the pinned desktop village GLB from verified 16 MiB parts. Generate
those parts from an authorized local copy with
`node scripts/split-village-model.mjs --input <verified-private-model.glb> --output-dir <private-host-directory>`.
The script checks the original size and SHA-256, writes a manifest and parts,
and does not replace different existing files. Keep the parts and manifest behind
the same access controls as the original model. Serve them next to the model URL,
then set `VITE_ELDERBLOOM_CHUNKED_MODEL=1` for the local development preview.
The loader verifies every part and the reassembled GLB. Production village entry
and protected asset delivery require a separate host integration; this switch
does not enable a production route or change the authored scene.

The installer uses an authorized local Git credential or `GH_TOKEN`/`GITHUB_TOKEN`.
Credentials remain in the installer process; they are never written into the
browser, local setup files, installation receipt, or Git. The pinned release
metadata records expected file sizes and SHA-256 digests. Mismatched existing
files are preserved and reported; installation does not overwrite them.

To check an existing installation without fetching anything:

```sh
npm run assets:village:install -- --verify-only
```

Downloaded files and the installation receipt stay under the ignored
`private-assets/elderbloom/` folder. Configuration creates ignored
`.env.development.local` files for Desktop and Quest with the paired model and
pond-reflection identities. It preserves an existing different configuration.
The allowlisted asset service binds to loopback port 4188. Local Quest preview
configuration does not establish network access or physical-headset behavior.

## Release builds

The creator confirmed (13 November 2026) that `LICENSE-USE.md` lets the village
ship inside the game, to every player, on desktop and Quest. A release build
includes it from the same local installation, on a machine with GitHub access:

```sh
npm run assets:village:install
npm run build
```

No configure or serve step is needed for a release. Each app's Vite build
(`scripts/release-village-build.ts`) reads `private-assets/elderbloom/installation.json`
and, when it reports a verified installation of the pinned release, copies only
the files that app loads into its `dist/legacy/elderbloom/`:

- desktop (`main game/dist`): the desktop village GLB (174 MB), its pond HDR and metadata;
- Quest (`main-game-vr/dist`): the Quest village GLB (36 MB), its pond HDR and metadata.

Every file's SHA-256 is checked against `scripts/private-village-release.json`
before the bundle is made and again after the copy; any mismatch fails the build.
The bundle learns only the relative path `legacy/elderbloom/`, the file names and
each pond probe's model hash and lighting version (`__CROWNFALL_RELEASE_VILLAGE__`).
The `VITE_ELDERBLOOM_*` development values stay blanked in every build, so no
loopback URL, build-machine path or `.env` value reaches a player.

With the village present, My Legacy opens the inherited House Ealdholt village
(after the opening film on a first visit), loaded from the game's own files. A
village that fails to load offers Retry, as in development: on desktop the
village loading screen's Retry and Home, on Quest the village panel's Retry; a
My Legacy download that fails keeps its existing Retry (desktop) or returns to
Home with a retry line (Quest).
Without a verified installation the build still succeeds, prints
`release village not installed: My Legacy will use its fallback screen`, and My
Legacy shows its own Legacy screen as before. Development keeps using the
loopback asset service above, with its query flags unchanged.

The GitHub release is not a runtime CDN: never point the game at it. Deploy the
whole `dist` folder, `legacy/elderbloom/` included, to the game's own host; the
174 MB model is over GitHub's 100 MB file limit and is never committed.

Use the source package's `LICENSE-USE.md` restrictions. Do not publish the
licensed GLBs, captured radiance or private configuration outside the game's own
release, change repository visibility, or use those assets as generative-AI
inputs. Existing house saves are retained; the inherited entry handles its own
explicit save confirmation.

Current launch uses the four-arm cinematic artwork and automatically starts
the fully downloaded desktop intro. Audible autoplay and browser fullscreen
remain subject to browser activation policy. The real user-input controls can
restore sound, pause, resume and skip. Fresh environment visual quality and
target-device performance require separate verification.
