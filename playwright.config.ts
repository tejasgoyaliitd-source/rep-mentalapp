import { defineConfig, devices } from "@playwright/test";

/** E2E_LLM=fake runs the same suite through the real LLM code path against scripts/smoke/fake-llm.mjs. */
const FAKE = process.env.E2E_LLM === "fake";

/**
 * E2E against the production build, in mock mode (no API keys), demo repo.
 *   pnpm build && pnpm test:e2e
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
    },
  ],
  webServer: [
    ...(FAKE
      ? [
          {
            command: "node scripts/smoke/fake-llm.mjs",
            url: "http://127.0.0.1:8799/v1",
            timeout: 20_000,
          },
        ]
      : []),
    {
      command: "pnpm exec next start -p 3100",
      url: "http://localhost:3100",
      reuseExistingServer: false,
      timeout: 120_000,
      env: FAKE
        ? {
            // Real agent code path, pointed at the fake OpenAI-compatible server.
            LLM_API_KEY: "fake-key",
            LLM_BASE_URL: "http://127.0.0.1:8799/v1",
            // E2E_MODEL=claude-haiku-5-5 exercises the Claude call settings (no temperature).
            LLM_MODEL_SMALL: process.env.E2E_MODEL ?? "fake-small",
            LLM_MODEL_LARGE: process.env.E2E_MODEL ?? "fake-large",
            EMBEDDINGS_API_KEY: "",
            NEXT_PUBLIC_POSTHOG_KEY: "",
          }
        : // Mock mode, even if a developer has keys in .env.local.
          { LLM_API_KEY: "", EMBEDDINGS_API_KEY: "", NEXT_PUBLIC_POSTHOG_KEY: "" },
    },
  ],
});
