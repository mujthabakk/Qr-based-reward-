-- AlterEnum
ALTER TYPE "PointsType" ADD VALUE 'REFUND';

-- AlterEnum
ALTER TYPE "RedemptionKind" ADD VALUE 'UPI';

-- AlterEnum
ALTER TYPE "RedemptionStatus" ADD VALUE 'REQUESTED';
ALTER TYPE "RedemptionStatus" ADD VALUE 'REJECTED';

-- AlterTable
ALTER TABLE "Redemption" ADD COLUMN "note" TEXT,
ADD COLUMN "upiId" TEXT;

-- CreateIndex
CREATE INDEX "Redemption_merchantId_status_idx" ON "Redemption"("merchantId", "status");
