import { defineConfig } from "vitest/config";

export default defineConfig({
  // relative asset paths, so the build works in any folder (e.g. GitHub Pages)
  base: "./",
  test: {
    globals: true,
    environment: "jsdom",
    include: ["src/**/*.test.ts"],
  },
});
