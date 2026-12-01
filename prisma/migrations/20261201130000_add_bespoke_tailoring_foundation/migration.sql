-- Additive foundation for made-to-measure and bespoke linen orders.
-- Existing products, variants, carts, orders and payment records remain intact.

CREATE TYPE "GarmentOrderMethod" AS ENUM ('STANDARD_SIZE', 'MADE_TO_MEASURE', 'BESPOKE_REQUEST');
CREATE TYPE "TailoringQuoteStatus" AS ENUM ('NOT_REQUIRED', 'PENDING_REVIEW', 'ISSUED', 'ACCEPTED', 'DECLINED');
CREATE TYPE "TailoringProductionStatus" AS ENUM ('AWAITING_REVIEW', 'AWAITING_QUOTE', 'AWAITING_CUSTOMER_APPROVAL', 'CONFIRMED', 'CUTTING', 'SEWING', 'FITTING_QUALITY_CHECK', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED', 'CANCELLED');
CREATE TYPE "CustomizationOptionType" AS ENUM ('SINGLE_SELECT', 'MULTI_SELECT', 'TEXT', 'NUMBER');

ALTER TABLE "Product"
  ADD COLUMN "supportsStandardSizing" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "supportsMadeToMeasure" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "supportsBespoke" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "quoteRequiredForBespoke" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "productionLeadTimeMinDays" INTEGER,
  ADD COLUMN "productionLeadTimeMaxDays" INTEGER;

CREATE TABLE "MeasurementProfile" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "unit" TEXT NOT NULL DEFAULT 'CM',
  "measurements" JSONB NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MeasurementProfile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProductCustomizationOption" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "type" "CustomizationOptionType" NOT NULL DEFAULT 'SINGLE_SELECT',
  "configuration" JSONB NOT NULL,
  "isRequired" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProductCustomizationOption_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TailoringJob" (
  "id" TEXT NOT NULL,
  "orderItemId" TEXT NOT NULL,
  "assignedToId" TEXT,
  "method" "GarmentOrderMethod" NOT NULL,
  "quoteStatus" "TailoringQuoteStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
  "productionStatus" "TailoringProductionStatus" NOT NULL DEFAULT 'CONFIRMED',
  "customizationSnapshot" JSONB NOT NULL,
  "measurementSnapshot" JSONB,
  "customerRequest" TEXT,
  "quoteAmount" DECIMAL(12,2),
  "quoteNote" TEXT,
  "quotedAt" TIMESTAMP(3),
  "acceptedAt" TIMESTAMP(3),
  "targetCompletionAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "internalNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TailoringJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductCustomizationOption_productId_key_key" ON "ProductCustomizationOption"("productId", "key");
CREATE INDEX "ProductCustomizationOption_productId_isActive_sortOrder_idx" ON "ProductCustomizationOption"("productId", "isActive", "sortOrder");
CREATE INDEX "MeasurementProfile_userId_updatedAt_idx" ON "MeasurementProfile"("userId", "updatedAt");
CREATE UNIQUE INDEX "TailoringJob_orderItemId_key" ON "TailoringJob"("orderItemId");
CREATE INDEX "TailoringJob_productionStatus_updatedAt_idx" ON "TailoringJob"("productionStatus", "updatedAt");
CREATE INDEX "TailoringJob_quoteStatus_createdAt_idx" ON "TailoringJob"("quoteStatus", "createdAt");
CREATE INDEX "TailoringJob_assignedToId_productionStatus_idx" ON "TailoringJob"("assignedToId", "productionStatus");
CREATE INDEX "TailoringJob_targetCompletionAt_idx" ON "TailoringJob"("targetCompletionAt");

ALTER TABLE "MeasurementProfile"
  ADD CONSTRAINT "MeasurementProfile_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProductCustomizationOption"
  ADD CONSTRAINT "ProductCustomizationOption_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TailoringJob"
  ADD CONSTRAINT "TailoringJob_orderItemId_fkey"
  FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "TailoringJob_assignedToId_fkey"
  FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
