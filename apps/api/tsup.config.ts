import { defineConfig } from "tsup";

// One server file for production. @siteryze/shared is TypeScript source in this
// repository, so it is bundled in; every other dependency stays in node_modules.
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  target: "node20",
  noExternal: ["@siteryze/shared"],
  clean: true,
});
