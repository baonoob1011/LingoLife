import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const backend = process.env.VITE_BACKEND_PROXY || "http://127.0.0.1:8080";
const proxy = {
  "/api/taxi": "http://127.0.0.1:8196",
  "/api/auth": backend,
  "/api/admin": backend,
  "/api/player": backend,
  "/api/avatars": backend,
  "/api/world": backend,
  "/api/npcs": backend,
  "/api/speech": backend,
  "/api/stores": backend,
  "/api/store-orders": backend,
  "/api/scenes": backend,
  "/api/interior": backend,
  "/api/learning": backend,
  "/api/dialogue": backend,
  "/api/ws": {
    target: backend,
    ws: true,
    changeOrigin: true,
  },
  "/ws": {
    target: backend,
    ws: true,
    changeOrigin: true,
  },
};

function appVendorChunksPlugin() {
  return {
    name: "lifelingo-app-vendor-chunks",
    config(userConfig) {
      // Only split vendor chunks for app builds (preserve single-file lib builds in unit tests)
      if (userConfig.build?.lib) return undefined;
      return {
        build: {
          rollupOptions: {
            output: {
              manualChunks(id) {
                if (!id.includes("node_modules")) return undefined;
                if (id.includes("node_modules/three/")) return "three-vendor";
                if (id.includes("node_modules/@react-three/"))
                  return "r3f-vendor";
                if (
                  id.includes("node_modules/react/") ||
                  id.includes("node_modules/react-dom/") ||
                  id.includes("node_modules/scheduler/") ||
                  id.includes("node_modules/zustand/")
                ) {
                  return "react-vendor";
                }
                return undefined;
              },
            },
          },
        },
      };
    },
  };
}

export default {
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
  server: { proxy },
  preview: { proxy },
  plugins: [tailwindcss(), appVendorChunksPlugin()],
};
