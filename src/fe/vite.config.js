const backend = process.env.VITE_BACKEND_PROXY || "http://127.0.0.1:8080";
const proxy = {
  "/api/taxi": "http://127.0.0.1:8196",
  "/api/npcs": backend,
  "/api/learning": backend,
  "/api/dialogue": backend,
};
export default {
  server: { proxy },
  preview: { proxy },
};
