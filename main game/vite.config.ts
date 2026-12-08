import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { stripPrivatePreviewBuildInputs } from "../scripts/private-preview-build-env";
import { privateVillageService } from "../scripts/private-village-service";
import { releaseVillagePlugin } from "../scripts/release-village-build";
import { publicBuildFilter } from "../scripts/public-build-filter";

export default defineConfig(({ command, mode }) => {
  const privateInputs = loadEnv(mode, fileURLToPath(new URL(".", import.meta.url)), "VITE_ELDERBLOOM_");
  stripPrivatePreviewBuildInputs(command, process.env, privateInputs);
  return {
  // The village's local file service starts and stops with the dev server (scripts/private-village-service.ts);
  // release builds ship the verified local village installation, if any (scripts/release-village-build.ts).
  // The build copies only the public files the desktop app requests (scripts/public-build-filter.ts).
  plugins: [react(), privateVillageService(privateInputs), releaseVillagePlugin({ profiles: ["desktop"] }), publicBuildFilter("desktop")],
  base: "./",
  // Prewarm the lazy rules dependency so first entry cannot trigger a dev-page reload. The match's post-processing
  // (web/src/scene/postfx.ts, the arena look's glare) is pmndrs postprocessing; the three.js passes left are the
  // Ealdholt village's (src/legacy/environment/post.ts).
  optimizeDeps: { include: ["chess.js", "three", "three/tsl", "three/webgpu", "meshoptimizer", "jolt-physics", "postprocessing",
    ...["controls/OrbitControls", "loaders/GLTFLoader", "loaders/EXRLoader", "utils/SkeletonUtils", "utils/BufferGeometryUtils", "geometries/RoundedBoxGeometry", "geometries/DecalGeometry",
      "postprocessing/EffectComposer", "postprocessing/RenderPass", "postprocessing/UnrealBloomPass", "postprocessing/SMAAPass", "postprocessing/OutputPass", "postprocessing/ShaderPass"].map((name) => `three/examples/jsm/${name}.js`),
  ] },
  resolve: { alias: { "crownfall-world-bvh": fileURLToPath(new URL("./node_modules/three-mesh-bvh/src/index.js", import.meta.url)), "crownfall-world-three": fileURLToPath(new URL("./src/legacy/worlds/platform-three.ts", import.meta.url)) }, dedupe: ["react", "react-dom", "three", "chess.js", "jolt-physics", "postprocessing"] },
  server: {
    host: "0.0.0.0", port: 5173,
    fs: { allow: [".", fileURLToPath(new URL("../shared", import.meta.url)), fileURLToPath(new URL("../web/src", import.meta.url)), fileURLToPath(new URL("../node_modules", import.meta.url))] },
  },
  };
});
