# Three.js r186 upgrade — 15 November 2026

Desktop (`main game`) and the older `web` app now pin upstream `three` and
`@types/three` to 0.186.0. Both npm lockfiles and the web Bun lock record the
same versions. The desktop Basis transcoder shipped with Crownfall is byte-for-byte
identical to the one in the 0.186.0 package; its source manifest now identifies
the installed package and retains the original licences. The character preview
uses that local decoder for alternate models. The standard sorcerer loads its
WebP textures directly.

Quest stays on `npm:super-three@0.185.0`. IWSDK 1.1.0-rc.2 depends on that
fork and no 0.186.0 `super-three` is published. Upgrading Quest to ordinary
upstream Three would introduce a second runtime beside `@iwsdk/core` and break
the SDK's renderer ownership. Review a supported IWSDK/fork update before
changing the Quest alias.

Initial validation on the upgrade branch:

- Desktop typecheck and production build passed.
- Web production build passed. The initial typecheck reported four errors in
  resident queue, population runtime and scene test files. Commit `afdacc8f`
  added compatibility fixes for those files.
- Quest typecheck and production build passed with the supported fork.
- Desktop environment loader tests passed (4/4), including exact local Basis
  decoder byte comparison and a real rock GLB parse.
- `npm run check:sync` passed after the generated Quest copy refreshed.

The original private Ealdholt village was also launched through the normal
Desktop entry on a software GL renderer. It remained in vegetation shader
preparation (19 jobs pending, none completed) during this check, so this run
did not reach a clean village frame. It cannot establish visual parity or a
before/after triangle or frame-time result for r186. The prior r185 source GLB
contains 23,167,799 authored triangles, mostly alder trees and groundcover;
that source count is not a rendered-frame count.

This version change does not by itself reduce village triangle count or add
meshlet rendering. The official Three.js meshlet drawing pipeline arrived in
r187, so r186 cannot be treated as that integration. The experimental
`three-nanite` library is a separate candidate and has not been added here.
