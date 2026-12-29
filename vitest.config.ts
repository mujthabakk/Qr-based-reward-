import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "tests/empty.ts") } },
  test: {
    globalSetup: "./tests/setup.ts",
    testTimeout: 20_000,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://scankitti:scankitti@localhost:5432/scankitti_test",
      NEXT_PUBLIC_APP_URL: "https://app.example.com",
      QR_SIGNING_SECRET: "test-qr-secret-test-qr-secret-test-qr",
      NEXTAUTH_SECRET: "test-app-secret-test-app-secret-test-app",
      CRON_SECRET: "test-cron-secret-123",
      ONLINE_PAYMENTS: "on",
      RAZORPAY_KEY_ID: "rzp_test_x",
      RAZORPAY_KEY_SECRET: "rzp-secret",
      RAZORPAYX_ACCOUNT_NUMBER: "7878780000000000",
      RAZORPAY_WEBHOOK_SECRET: "rzp-webhook",
      OTP_PROVIDER: "console",
    },
  },
});
