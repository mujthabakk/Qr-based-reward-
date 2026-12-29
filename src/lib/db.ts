import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { pgConfig } from "./pg-config";

const globalForDb = globalThis as unknown as { prisma?: PrismaClient };

function create() {
  return new PrismaClient({ adapter: new PrismaPg(pgConfig()) });
}

export const db = globalForDb.prisma ?? create();
if (process.env.NODE_ENV !== "production") globalForDb.prisma = db;

export type Tx = Prisma.TransactionClient;
