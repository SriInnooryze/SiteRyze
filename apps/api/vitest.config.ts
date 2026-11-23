import { config } from "dotenv";
import { defineConfig } from "vitest/config";

const testEnv = config({ path: ".env.test" }).parsed ?? {};

export default defineConfig({
  test: {
    env: testEnv,
    globalSetup: "./tests/global-setup.ts",
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
