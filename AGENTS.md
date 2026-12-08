# Crownfall Ash and Aether

- `main game/` is the desktop app. Preserve its layout, animated sorcerer, keyboard controls, and gamepad controls.
- `shared/` holds common content and game logic. `web/` supplies the match engine and its assets.
- Run `npm run setup`, `npm run build`, and `npm run check:sync` from the repository root. Run the relevant unit or interaction tests for behavioral changes.
- Use Node 20.19 or later. Keep the desktop renderer dependencies in `main game/`.
- Do not merge, force-push, or deploy without authorization.
