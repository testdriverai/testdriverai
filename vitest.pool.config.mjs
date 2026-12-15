// The example suite (examples/) on your team's own runners instead of cloud
// sandboxes, e.g. the local ones from deploy/local/local.sh:
//
//   TD_POOL=true TD_OS=mac TD_API_ROOT=... TD_API_KEY=... npx vitest run --config vitest.pool.config.mjs
//
// Unlike vitest.config.mjs it does not pick the API and key from
// shared/resolve-env.js: it uses the environment as given.
import TestDriver from "testdriverai/vitest";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["examples/**/*.test.mjs"],
    // Sessions wait for a free runner.
    testTimeout: 900000,
    hookTimeout: 900000,
    // Report what happened, not what passed on a second try.
    retry: 0,
    pool: "forks",
    // One test file per runner: files waiting for a runner would otherwise
    // each hold a Node process in memory.
    maxWorkers: Number(process.env.TD_WORKERS || 1),
    maxConcurrency: 100,
    reporters: ["verbose", TestDriver()],
    setupFiles: ["testdriverai/vitest/setup", "testdriverai/vitest/setup-aws"],
  },
});
