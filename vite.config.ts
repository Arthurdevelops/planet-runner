import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    // Resolves the "@/..." alias declared in tsconfig.json.
    tsconfigPaths: true,
  },
});
