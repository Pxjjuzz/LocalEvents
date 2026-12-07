import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/serverless.ts"],
  format: ["esm"],
  outDir: "dist",
  clean: true,
  sourcemap: true,
  // The workspace package exports TypeScript sources, not runnable JavaScript.
  noExternal: ["@led/shared"],
});
