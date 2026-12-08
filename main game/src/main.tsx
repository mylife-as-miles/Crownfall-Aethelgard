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
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <RootBoundary>
        <App />
      </RootBoundary>
    </React.StrictMode>,
  );
}
