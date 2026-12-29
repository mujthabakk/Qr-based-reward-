-- CreateEnum
CREATE TYPE "MerchantKind" AS ENUM ('PRODUCT', 'SERVICE');

-- AlterTable: every existing shop stays a product brand
ALTER TABLE "Merchant" ADD COLUMN     "kind" "MerchantKind" NOT NULL DEFAULT 'PRODUCT';

-- AlterTable
ALTER TABLE "PointsEntry" ADD COLUMN     "purchaseQrId" TEXT;

-- CreateTable
CREATE TABLE "PurchaseQr" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "name" TEXT,
    "amountPaise" INTEGER NOT NULL,
    "points" INTEGER NOT NULL,
    "nonce" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseQr_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseQr_nonce_key" ON "PurchaseQr"("nonce");

-- CreateIndex
CREATE INDEX "PurchaseQr_merchantId_amountPaise_idx" ON "PurchaseQr"("merchantId", "amountPaise");

-- CreateIndex
CREATE INDEX "PointsEntry_purchaseQrId_createdAt_idx" ON "PointsEntry"("purchaseQrId", "createdAt");

-- AddForeignKey
ALTER TABLE "PurchaseQr" ADD CONSTRAINT "PurchaseQr_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointsEntry" ADD CONSTRAINT "PointsEntry_purchaseQrId_fkey" FOREIGN KEY ("purchaseQrId") REFERENCES "PurchaseQr"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Closed to Supabase's public API, like every other table
ALTER TABLE "PurchaseQr" ENABLE ROW LEVEL SECURITY;
