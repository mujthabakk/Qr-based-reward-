import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // Migrations need a real session, which the pooled DATABASE_URL (port 6543) cannot give.
  // Empty during a build, where only `prisma generate` runs.
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL || "" },
});
