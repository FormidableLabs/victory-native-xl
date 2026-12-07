import { defineConfig } from "vitest/config";

// Time-dependent output (time scale ticks and labels) is pinned to UTC. Set
// here so every worker inherits it; src/utils/timeZone.test.ts checks it.
process.env.TZ = "UTC";

export default defineConfig({
  test: {
    env: { TZ: "UTC" },
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
