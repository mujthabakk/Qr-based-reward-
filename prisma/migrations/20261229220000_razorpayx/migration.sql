-- AlterTable
ALTER TABLE "Redemption" ADD COLUMN     "payoutAttempt" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "payoutError" TEXT,
ADD COLUMN     "payoutFundId" TEXT,
ADD COLUMN     "payoutId" TEXT,
ADD COLUMN     "payoutSentAt" TIMESTAMP(3),
ADD COLUMN     "payoutStatus" TEXT;
