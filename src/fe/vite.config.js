const proxy = { "/api/taxi": "http://127.0.0.1:8196" };
export default {
  server: { proxy },
  preview: { proxy },
};
