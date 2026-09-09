import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    host: "127.0.0.1",
    port: 5123,
  },
  build: {
    target: "es2020",
    rollupOptions: { output: { manualChunks: { three: ["three"] } } },
  },
});
