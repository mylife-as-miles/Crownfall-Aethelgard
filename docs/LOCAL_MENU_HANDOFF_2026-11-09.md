# Local menu integration checkpoint

The local branch combines the environment work through `471ab1f` with the
creator's opening/credits films, the textured Atlas book, existing gameplay,
and the following menu changes:

- Crownfall: Aethelgard branding and a cinematic splash with the sorcerer's
  four distinct arms. Versioned artwork, prompts and provenance are under
  `main game/public/assets/launch/`; v2 is active.
- Desktop downloads the complete opening behind that artwork, then starts it
  automatically. The full film plays on first entry and the short titles on
  later entries. Reduced motion still suppresses automatic startup playback.
  Film frames use contain sizing. Device-aware Pause/Skip buttons work with
  keyboard, pointer and emulated standard-gamepad input.
- Audible playback is requested automatically, with no Begin or Enable Sound
  gate. Browser autoplay restrictions can initially require muted playback;
  ordinary interaction requests sound again. Fullscreen defaults on and is
  requested at the first browser-permitted gesture; Windowed is saved.
- Play uses the existing real arena/board captures, explicit arena selection,
  native controls, remappable menu bindings and translated preview labels.
  Graphics remain owned by Settings. The Quest menu mirrors setup choices and
  clearly retains its existing desktop-only chess capability boundary.
- The discarded landscape Atlas implementation is retained, inactive, under
  `experiments/chronicles-landscape-v1/`, as requested. The active original map
  and physical book remain in place.

For the correct local My Legacy village, follow
[the private village setup instructions](legacy/environment/LOCAL_VILLAGE_SETUP.md).
The licensed GLBs, pond captures, local environment files, installation receipt
and authentication values are excluded from Git. The installer/configurator
never replaces an existing different setup or edits house saves.

Validation includes the two app builds/typechecks and shared-menu/asset sync,
startup browser checks, menu/state/audio tests, arena-selection browser checks,
and the focused environment regressions. Browser gamepad emulation does not
prove physical controller behavior or Quest comfort/performance. The actual
Ealdholt Medium reconnection screenshot predates `471ab1f`; the later failed
river capture remains failed. Fresh visual acceptance and hardware performance
are not established by this integration.
