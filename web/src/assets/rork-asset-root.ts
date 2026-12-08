const RORK_ORIGIN = "https://r2-pub.rork.com";
const PROJECT = "g9111r67kl6tq85g540sd";

// Reddit's WebView serves the same assets beside the game entrypoint. The model
// loaders and the animation libraries must agree on the URL of each source rig.
function assetRoot(kind: "generated-3d-models" | "generated-audio"): string {
  const path = `${kind}/${PROJECT}`;
  if (typeof document !== "undefined" && import.meta.env.MODE === "devvit") {
    return new URL(`rork/${path}`, new URL(import.meta.env.BASE_URL, document.baseURI)).pathname;
  }
  return `${RORK_ORIGIN}/${path}`;
}

export const RORK_MODEL_ROOT = assetRoot("generated-3d-models");
export const RORK_AUDIO_ROOT = assetRoot("generated-audio");
