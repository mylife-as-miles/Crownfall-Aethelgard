# Native building-disaster bridge verification — 13 November 2026

Branch: `codex/ealdholt-building-disasters`. All commands below ran from `main-game-vr/`.

## Integrated caller

`src/legacy/aethelgard/preview-experience.ts` keeps the existing stationary village miniature, source GLB, tracked-head camera and hand tray. It now supplies the exact source catalogue, verified site-artifact hash, authored stations and original-triangle ground sampler to the shared disaster coordinator. Source inspection uses the bounded asynchronous source-authoring pump with the current population AbortSignal, before the population group is attached. A stale owner after preparation disposes both the prepared helper and unplaced presenter. Disaster adoption waits for the canonical population's existing source/navigation binding.

Population presentation, environment lighting and physical source-module transforms read the committed composite checkpoint. The saved clock's `millisecondsPerWorldMinute / 1000` controls collapse speed; no sixty-second assumption is used. Historical collision projection uses the shared source solver rather than changing the live scene during catch-up. Fire hazards come from the source helper’s bounded original-triangle-derived volumes; no resident role is exempted from their clearance. The original population save remains owned by its existing store. Native always requests that canonical store’s current elapsed time; it has no historical observer-offset control, ignores the Desktop observer’s saved time offset for this request, and preserves that saved offset without rewriting it. An incompatible persisted checkpoint remains held.

Environmental presentation now uses the shared bounded presentation clock between completed samples. Sun/sky/cloud/wind/water/garden/fire phases advance smoothly, stop with the host pause, and cannot cross the next causal world-minute boundary. Rendering does not grant a new arrival, contact receipt or repair minute. The logical population and disaster cursor remain unchanged.

The paired `building-disaster-effects.ts` uses `@iwsdk/core` and shared shader sources, borrows the existing combustion runtime, and caps the miniature at sixteen building emitters and two fixed light slots. Water and repair effects borrow the current visible resident's verified prop and actual contact-marker event. A missing qualified station, loaded prop or contact event does not manufacture a visual contact or grant work. The existing recovery tray sends local rebuild requests through source-qualified, unfiltered repair candidates; funded simulation stations remain restricted to existing orders. All new effect entities and source wrappers have explicit teardown.

## Automated checks

- `npm run --if-present typecheck` — passed after the canonical-source gate, repair-candidate callback, asynchronous source preparation bounded presentation-clock wiring and the localized source-fire hazard callback.
- `./node_modules/.bin/tsx --test src/legacy/aethelgard/native-disaster-bridge.test.ts` — **4 passed, 0 failed**. Covers waiting for source without adoption/write; a persisted four-second-per-world-minute composite; retaining the prior projection on source retirement; failure to publish on storage denial; and coherent warm restoration without resetting canonical lives.
- `./node_modules/.bin/tsx --test ../shared/legacy/aethelgard/environment/world-presentation-clock.test.ts src/legacy/aethelgard/native-disaster-bridge.test.ts` — **7 passed, 0 failed** after the presentation fix. Covers smoothing without crossing the causal minute or mutating the logical source, pause/resume, explicit reset on world/rewind, and the four Native checkpoint contracts above.
- Earlier regression run: `./node_modules/.bin/tsx --test src/legacy/aethelgard/native-disaster-bridge.test.ts src/legacy/aethelgard/native-observer-recovery.test.ts src/legacy/aethelgard/native-recovery-ui.test.ts src/legacy/aethelgard/village-population-view.test.ts src/legacy/aethelgard/preview-placement.test.ts src/legacy/aethelgard/preview-touch.test.ts` — **37 passed, 0 failed**. This preceded the fourth warm-restore test and final source gate; it includes the original three new caller tests, existing recovery/tray/placement tests and presenter processing/site-extension tests.
- `git diff --check -- main-game-vr/src/legacy/aethelgard/preview-experience.ts` from the repository root — passed.

The new caller tests use explicitly synthetic source-shaped fixtures. They do not certify production mesh clearance, visible movement or hardware performance.

## Managed application boot

1. `npx @iwsdk/cli dev up --headless --timeout 45000` returned `ok: true`, `action: started`, serving `https://localhost:8081/`.
2. `npx @iwsdk/cli runtime wait --timeout 30000` returned `ok: true`, `serverReady: true`, browser lifecycle `running`, and connected managed app/editor endpoints with `commandReady: true`. Session: `bf990d08-3281-4818-828a-c1da8fcb4e56`.
3. The Vite log reported ready and **SwiftShader software rendering, no detected GPU**. No initialization error appeared in that startup log.
4. `npx @iwsdk/cli dev down` returned `ok: true`, `stopped: true` for that same session. The runtime was stopped to free CPU for the Desktop scene verification.

## Limits

The managed boot preceded the asynchronous source-preparation and presentation-clock follow-ups. Those final follow-ups were typechecked and exercised by the focused tests above; the managed runtime was not restarted.

Boot readiness establishes that the Native application and managed bridges initialized. It does **not** establish a live Native burn → collapse → evacuation/firefighting → rebuild sequence. Browser interaction commands were not exposed by the available MCP tools; an attempted `runtime snapshot` was rejected because this installed CLI only supports status/targets/wait/recover/pair-headset in that command group. No screenshot or input-driven disaster acceptance is claimed here.

No physical Quest, stereo-headset performance, hardware collision interaction or GPU fire-lighting measurements were made. Native retains its existing explicit ambient/GI fallback; the new fire lights do not establish measured multi-bounce illumination. Physical collapse remains the shared bounded authored-module AABB solver, not triangle fracture or a new ECS physics world.
