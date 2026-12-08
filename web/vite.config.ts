import { cpSync, createReadStream, existsSync, statSync } from "fs";
import path from "path";

import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * The generated armies (Korvenia, Solforiz, Kwind-09) ship in the main game's public folder; this shell serves
 * them at the same /models paths in dev and preview and copies them into its own build, so its muster can field
 * every army. See ARMY_SKIN_ORDER in src/assets/generated.ts.
 */
function sharedArmyModels(): Plugin {
  const root = path.resolve(__dirname, "../main game/public/models");
  // Returns nothing on purpose: Vite runs any function a configureServer / configurePreviewServer hook returns as a
  // post hook, and `use()` returns the connect app itself, which crashes the server at startup when called bare.
  const serve = (middlewares: { use(route: string, handler: (req: { url?: string }, res: NodeJS.WritableStream & { setHeader(name: string, value: string): void }, next: () => void) => void): void }): void => {
    middlewares.use("/models", (req, res, next) => {
      const file = path.join(root, decodeURIComponent((req.url ?? "/").split("?")[0]));
      if (!file.startsWith(root + path.sep) || !existsSync(file) || !statSync(file).isFile()) return next();
      res.setHeader("Content-Type", file.endsWith(".glb") ? "model/gltf-binary" : "text/plain; charset=utf-8");
      createReadStream(file).pipe(res);
    });
  };
  return {
    name: "crownfall-shared-army-models",
    configureServer: (server) => serve(server.middlewares),
    configurePreviewServer: (server) => serve(server.middlewares),
    writeBundle: (options) => { if (options.dir && existsSync(root)) cpSync(root, path.join(options.dir, "models"), { recursive: true }); },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), sharedArmyModels()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // Expose both VITE_* (Vite default) and EXPO_PUBLIC_* (Rork's cross-platform
  // public-env convention, written by tools like getOrCreateAuthConfig).
  envPrefix: ["VITE_", "EXPO_PUBLIC_"],
}));
