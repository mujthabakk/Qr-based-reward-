import { execSync } from "node:child_process";

/** Brings the test database up to date. Tests create their own shops, so nothing is wiped. */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://scankitti:scankitti@localhost:5432/scankitti_test";
  if (!/test/.test(new URL(url).pathname)) throw new Error("TEST_DATABASE_URL must point at a database with 'test' in its name");
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url }, stdio: "pipe" });
}
