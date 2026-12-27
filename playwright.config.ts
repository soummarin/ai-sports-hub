import { defineConfig, devices } from "@playwright/test";

// Two servers from one build: with and without an AI key. Neither reads .env,
// and e2e/stubs.mjs answers every outgoing request.
const start = "node --import ./e2e/stubs.mjs .output-e2e/server/index.mjs";
const supabase = { SUPABASE_URL: "https://supabase.test", SUPABASE_PUBLISHABLE_KEY: "test" };

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  timeout: 20_000,
  reporter: "list",
  use: { baseURL: "http://localhost:4173", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: start,
      url: "http://localhost:4173",
      env: {
        ...supabase,
        PORT: "4173",
        OPENROUTER_API_KEY: "test-key",
        OPENROUTER_MODEL: "test/model",
        TRUST_PROXY: "true",
      },
    },
    { command: start, url: "http://localhost:4174", env: { ...supabase, PORT: "4174" } },
  ],
});
