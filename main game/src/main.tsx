import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import RootBoundary from "./RootBoundary";
import { applyMenuTheme } from "./theme";
import "./styles.css";

applyMenuTheme();

// Optional seam owned by the Legacy environment workflow (docs/legacy/WORKFLOWS.md):
// ?legacyEnvironment mounts the Bannerhold environment harness with labelled fixtures.
const environmentHarness = import.meta.glob<{ mountLegacyEnvironmentHarness: (root: HTMLElement) => void }>("./legacy/environment/harness.ts");
const loadHarness = new URLSearchParams(window.location.search).has("legacyEnvironment") ? Object.values(environmentHarness)[0] : undefined;
// ?storyPreview=wyrdmark mounts the story environment preview (shared/story/wyrdmark) on its own lazy chunk.
const storyPreviews = import.meta.glob<{ mountWyrdmarkPreview: (root: HTMLElement) => Promise<void> }>("./story/wyrdmark/harness.ts");
const loadStoryPreview = new URLSearchParams(window.location.search).get("storyPreview") === "wyrdmark" ? Object.values(storyPreviews)[0] : undefined;
const root = document.getElementById("root")!;

if (loadStoryPreview) void loadStoryPreview().then((module) => module.mountWyrdmarkPreview(root)).catch((error) => { root.textContent = String(error); console.error(error); });
else if (loadHarness) void loadHarness().then((module) => module.mountLegacyEnvironmentHarness(root));
else {
  const mount = () => {
    const app = ReactDOM.createRoot(root);
    app.render(
      <React.StrictMode>
        <RootBoundary>
          <App />
        </RootBoundary>
      </React.StrictMode>,
    );
    return app;
  };
  let app: ReactDOM.Root | null = mount();
  // Embedded in the Quest app's page (main-game-vr/src/play/embedded-original-play.ts): that page closes the match
  // when the player goes Back to Play, and opens it again (with the settings on the address it has set) for the next.
  if (new URLSearchParams(window.location.search).get("embedded") === "1") {
    // In the headset, played with hands: the keyboard and gamepad key hints (styles.css .cf-in-headset) are left out.
    document.documentElement.classList.add("cf-in-headset");
    (window as unknown as { __crownfallEmbeddedHost?: { open(): void; close(): void } }).__crownfallEmbeddedHost = {
      open() { document.documentElement.classList.add("cf-in-headset"); app ??= mount(); },
      close() { app?.unmount(); app = null; document.documentElement.classList.remove("cf-in-headset"); },
    };
  }
}
