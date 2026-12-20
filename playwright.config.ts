import { defineConfig, devices } from "@playwright/test";

const PORT = 8899;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `rm -f database/e2e.sqlite && touch database/e2e.sqlite && php artisan migrate:fresh --seed --force && php artisan serve --host=127.0.0.1 --port=${PORT}`,
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      APP_ENV: "local",
      APP_URL: BASE_URL,
      FRONTEND_URL: BASE_URL,
      BACKEND_URL: BASE_URL,
      DB_CONNECTION: "sqlite",
      DB_DATABASE: "database/e2e.sqlite",
      CACHE_STORE: "array",
      SESSION_DRIVER: "database",
      SESSION_SECURE_COOKIE: "false",
      QUEUE_CONNECTION: "sync",
      MAIL_MAILER: "log",
      ALLOW_PASSWORD_LOGIN: "true",
      ALLOW_REGISTRATION: "true",
      SEED_DEMO_WORKSPACE: "true",
    },
  },
});
