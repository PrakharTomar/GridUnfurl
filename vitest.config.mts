import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tools/**/*.test.ts", "lib/**/*.test.ts", "guides/**/*.test.ts"],
    fileParallelism: false,
  },
});
