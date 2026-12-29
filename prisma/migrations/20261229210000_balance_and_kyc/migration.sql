-- CreateEnum
CREATE TYPE "KycStatus" AS ENUM ('SUBMITTED', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "BalanceType" AS ENUM ('TOPUP', 'PAYOUT', 'REVERSAL', 'RETURN');

-- AlterTable
ALTER TABLE "Merchant" ADD COLUMN     "balancePaise" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Payment" ALTER COLUMN "planTier" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Redemption" ADD COLUMN     "fromBalance" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "BalanceEntry" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "type" "BalanceType" NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "dedupeKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BalanceEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MerchantKyc" (
    "merchantId" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "businessType" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "gstin" TEXT,
    "panSealed" TEXT NOT NULL,
    "panEnd" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "accountSealed" TEXT NOT NULL,
    "accountEnd" TEXT NOT NULL,
    "ifsc" TEXT NOT NULL,
    "status" "KycStatus" NOT NULL DEFAULT 'SUBMITTED',
    "reason" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "MerchantKyc_pkey" PRIMARY KEY ("merchantId")
);

-- CreateIndex
CREATE UNIQUE INDEX "BalanceEntry_dedupeKey_key" ON "BalanceEntry"("dedupeKey");

-- CreateIndex
CREATE INDEX "BalanceEntry_merchantId_createdAt_idx" ON "BalanceEntry"("merchantId", "createdAt");

-- CreateIndex
CREATE INDEX "MerchantKyc_status_idx" ON "MerchantKyc"("status");

-- AddForeignKey
ALTER TABLE "BalanceEntry" ADD CONSTRAINT "BalanceEntry_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantKyc" ADD CONSTRAINT "MerchantKyc_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Closed to Supabase's web API, like every other table (see the lock_data_api migration)
ALTER TABLE "BalanceEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MerchantKyc" ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON TABLE "BalanceEntry", "MerchantKyc" FROM %I', r);
    END IF;
  END LOOP;
END $$;
