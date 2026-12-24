ALTER TABLE "Payment"
  ALTER COLUMN "bankNameSnapshot" DROP NOT NULL,
  ALTER COLUMN "accountNameSnapshot" DROP NOT NULL,
  ALTER COLUMN "accountNumberSnapshotEncrypted" DROP NOT NULL;

ALTER TABLE "Payment"
  ADD COLUMN "gatewayProvider" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
  ADD COLUMN "gatewayReference" TEXT,
  ADD COLUMN "gatewayAuthorizationUrl" TEXT,
  ADD COLUMN "gatewayTransactionId" TEXT,
  ADD COLUMN "gatewayChannel" TEXT;

CREATE UNIQUE INDEX "Payment_gatewayReference_key" ON "Payment"("gatewayReference");
