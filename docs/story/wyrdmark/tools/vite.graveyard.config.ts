// Dev server for a Wyrdmark worktree: its own code, the main tree's public folder (read-only), its own dependency
// cache, and the shared scratch asset folder served at its future public path (/assets/story/wyrdmark/...).
// Run from "<worktree>/main game":  npx vite --config <this file> --port <port> --strictPort --host 127.0.0.1
import base from "/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-graveyard-wt/main game/vite.config.ts";
import { createReadStream, existsSync, statSync } from "node:fs";
import { join, normalize } from "node:path";
const SCRATCH = "/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad";
const WT = "/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-graveyard-wt";
const ASSETS = `${SCRATCH}/wyrdmark-env/assets-public`;
const CACHE = "/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-graveyard/vite-cache";
const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".hdr": "application/octet-stream", ".bin": "application/octet-stream", ".json": "application/json", ".gltf": "model/gltf+json", ".glb": "model/gltf-binary", ".ktx2": "image/ktx2", ".exr": "application/octet-stream" };
const scratchAssets = { name: "wyrdmark-scratch-assets", configureServer(server: any) {
  server.middlewares.use((req: any, res: any, next: any) => {
    const url = decodeURIComponent((req.url || "").split("?")[0]);
    if (!url.startsWith("/assets/story/wyrdmark/")) return next();
    const file = normalize(join(ASSETS, url));
    if (!file.startsWith(ASSETS) || !existsSync(file) || !statSync(file).isFile()) { res.statusCode = 404; res.end("not found"); return; }
    const ext = file.slice(file.lastIndexOf("."));
    res.setHeader("Content-Type", TYPES[ext] || "application/octet-stream"); res.setHeader("Cache-Control", "no-cache");
    createReadStream(file).pipe(res);
  });
} };
export default async (env: any) => {
  const config = await (base as any)(env);
  return { ...config, root: `${WT}/main game`, publicDir: "/home/user/Crownfall/main game/public", cacheDir: CACHE, plugins: [...(config.plugins ?? []), scratchAssets],
    server: { ...config.server, fs: { allow: [...(config.server?.fs?.allow ?? []), "/home/user/Crownfall/main game/public", "/home/user/Crownfall/main game/node_modules", "/home/user/Crownfall/node_modules", WT] } } };
};
