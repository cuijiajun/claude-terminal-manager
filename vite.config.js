import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  root: ".",
  esbuild: {
    jsx: "automatic"
  },
  build: {
    outDir: "dist",
    emptyOutDir: true
  },
  test: {
    environment: "node"
  }
});
