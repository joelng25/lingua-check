import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { crx } from "@crxjs/vite-plugin";
import manifest from "./src/manifest.json";

export default defineConfig({
  plugins: [crx({ manifest })],
  worker: { format: "es" },
  build: {
    rollupOptions: { input: { offscreen: fileURLToPath(new URL("./src/offscreen/index.html", import.meta.url)) } },
    target: "esnext",
  },
});
