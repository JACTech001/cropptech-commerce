-- Generic fashion customisation and on-demand production foundation.
-- Additive only: existing products, variants, carts, orders and payment records remain intact.

CREATE TYPE "CustomOrderMethod" AS ENUM ('READY_MADE', 'MADE_TO_ORDER', 'MADE_TO_MEASURE', 'BESPOKE_REQUEST');
CREATE TYPE "CustomQuoteStatus" AS ENUM ('NOT_REQUIRED', 'PENDING_REVIEW', 'ISSUED', 'ACCEPTED', 'DECLINED');
CREATE TYPE "ProductionStatus" AS ENUM ('AWAITING_REVIEW', 'AWAITING_QUOTE', 'AWAITING_CUSTOMER_APPROVAL', 'CONFIRMED', 'IN_PROGRESS', 'QUALITY_CHECK', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED', 'CANCELLED');
CREATE TYPE "CustomizationOptionType" AS ENUM ('SINGLE_SELECT', 'MULTI_SELECT', 'TEXT', 'NUMBER');

ALTER TABLE "Product"
  ADD COLUMN "supportsReadyMade" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "supportsMadeToOrder" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "supportsMadeToMeasure" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "supportsBespoke" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "quoteRequiredForCustomRequest" BOOLEAN NOT NULL DEFAULT true,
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

CREATE TABLE "ProductionJob" (
  "id" TEXT NOT NULL,
  "orderItemId" TEXT NOT NULL,
  "assignedToId" TEXT,
  "method" "CustomOrderMethod" NOT NULL,
  "quoteStatus" "CustomQuoteStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
  "productionStatus" "ProductionStatus" NOT NULL DEFAULT 'CONFIRMED',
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
  CONSTRAINT "ProductionJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductCustomizationOption_productId_key_key" ON "ProductCustomizationOption"("productId", "key");
CREATE INDEX "ProductCustomizationOption_productId_isActive_sortOrder_idx" ON "ProductCustomizationOption"("productId", "isActive", "sortOrder");
CREATE INDEX "MeasurementProfile_userId_updatedAt_idx" ON "MeasurementProfile"("userId", "updatedAt");
CREATE UNIQUE INDEX "ProductionJob_orderItemId_key" ON "ProductionJob"("orderItemId");
CREATE INDEX "ProductionJob_productionStatus_updatedAt_idx" ON "ProductionJob"("productionStatus", "updatedAt");
CREATE INDEX "ProductionJob_quoteStatus_createdAt_idx" ON "ProductionJob"("quoteStatus", "createdAt");
CREATE INDEX "ProductionJob_assignedToId_productionStatus_idx" ON "ProductionJob"("assignedToId", "productionStatus");
CREATE INDEX "ProductionJob_targetCompletionAt_idx" ON "ProductionJob"("targetCompletionAt");

ALTER TABLE "MeasurementProfile"
  ADD CONSTRAINT "MeasurementProfile_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProductCustomizationOption"
  ADD CONSTRAINT "ProductCustomizationOption_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProductionJob"
  ADD CONSTRAINT "ProductionJob_orderItemId_fkey"
  FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ProductionJob_assignedToId_fkey"
  FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TYPE "CustomRequestStatus" AS ENUM ('PENDING_REVIEW', 'QUOTED', 'ACCEPTED', 'DECLINED', 'CONVERTED_TO_ORDER');

CREATE TABLE "CustomFashionRequest" (
  "id" TEXT NOT NULL,
  "requestNumber" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "status" "CustomRequestStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  "method" "CustomOrderMethod" NOT NULL DEFAULT 'BESPOKE_REQUEST',
  "selectedOptions" JSONB NOT NULL,
  "measurementData" JSONB,
  "measurementUnit" TEXT,
  "customerNote" TEXT,
  "quoteAmount" DECIMAL(12,2),
  "quoteNote" TEXT,
  "quotedAt" TIMESTAMP(3),
  "respondedAt" TIMESTAMP(3),
  "convertedOrderId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomFashionRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CustomFashionRequest_requestNumber_key" ON "CustomFashionRequest"("requestNumber");
CREATE INDEX "CustomFashionRequest_customerId_createdAt_idx" ON "CustomFashionRequest"("customerId", "createdAt");
CREATE INDEX "CustomFashionRequest_productId_createdAt_idx" ON "CustomFashionRequest"("productId", "createdAt");
CREATE INDEX "CustomFashionRequest_status_createdAt_idx" ON "CustomFashionRequest"("status", "createdAt");

ALTER TABLE "CustomFashionRequest"
  ADD CONSTRAINT "CustomFashionRequest_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "CustomFashionRequest_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
