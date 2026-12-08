import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import RootBoundary from "./RootBoundary";
import { applyMenuTheme } from "./theme";
import "./styles.css";

applyMenuTheme();

// ?storyPreview=wyrdmark mounts the story environment preview (shared/story/wyrdmark) on its own lazy chunk.
const storyPreviews = import.meta.glob<{ mountWyrdmarkPreview: (root: HTMLElement) => Promise<void> }>("./story/wyrdmark/harness.ts");
const loadStoryPreview = new URLSearchParams(window.location.search).get("storyPreview") === "wyrdmark" ? Object.values(storyPreviews)[0] : undefined;
const root = document.getElementById("root")!;

if (loadStoryPreview) void loadStoryPreview().then((module) => module.mountWyrdmarkPreview(root)).catch((error) => { root.textContent = String(error); console.error(error); });
else {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <RootBoundary>
        <App />
      </RootBoundary>
    </React.StrictMode>,
  );
}
