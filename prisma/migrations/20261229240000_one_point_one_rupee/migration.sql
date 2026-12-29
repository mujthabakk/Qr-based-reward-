-- New shops start at 1 point = ₹1. Existing shops keep their own rate.
ALTER TABLE "Merchant" ALTER COLUMN "conversionPoints" SET DEFAULT 1,
ALTER COLUMN "conversionPaise" SET DEFAULT 100,
ALTER COLUMN "minRedeemPoints" SET DEFAULT 100;
