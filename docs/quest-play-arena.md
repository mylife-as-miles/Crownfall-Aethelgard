# Quest Play: original desktop match

Quest's **Start match** now opens the same-origin desktop Play app with the selected mode, Eclipse or Violet Night setting, side, difficulty and clock. That app runs the original `SceneEngine`, living armies, combat, effects and React match HUD. It opens as a browser page; **Enter VR** on that page starts the experimental immersive view. The older Quest procedural match remains in source but is no longer the Play setup button's destination. If the original bundle is missing, Quest shows an availability error rather than opening the procedural substitute.

The private `gameport-look-360-2026-11-10` release supplies the authored arena art. With authorized Crownfall access, install it before building. Do not commit raw art or the generated bundles to a public repository.

From the repository root, with `gh` authenticated for Crownfall:

```sh
gh release download gameport-look-360-2026-11-10 --repo mylife-as-miles/Crownfall --pattern crownfall-360-panorama-arenas.zip --dir /tmp/crownfall-play-look
node scripts/install-look-release.mjs --zip /tmp/crownfall-play-look/crownfall-360-panorama-arenas.zip
npm run build:desktop
npm run build:quest
```

The Quest build copies the desktop output to `main-game-vr/dist/original-play/` and writes `bundle.json`. The local development server can serve the same files after `npm --prefix main-game-vr run prepare:original-play`. The copy uses hard links where possible to avoid storing the 508 MiB build twice locally. The Quest menu checks the bundle marker before navigating. The installed files and development copy are ignored by Git.

An emulated browser run loaded the bundled Eclipse match with the original HUD, 15 successful local army-model requests and no HTTP or page errors. This verifies the destination page and assets; the Quest menu's click-through, frame rate and controls still need a physical Quest check. The immersive HUD requires WebXR DOM Overlay support; the existing emulator did not expose it. See [the immersive entry status](play/original-play-xr.md).
