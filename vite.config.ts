import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative base so the build works at https://<user>.github.io/Chess/
  base: "./",
  test: {
    globals: true,
    // Engine tests run in node; UI tests can opt in with
    // `// @vitest-environment jsdom` at the top of the file.
    environment: "node",
  },
});
