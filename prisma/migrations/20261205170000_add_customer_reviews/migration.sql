CREATE TYPE "CustomerReviewType" AS ENUM ('PRODUCT', 'STORE');
CREATE TYPE "CustomerReviewStatus" AS ENUM ('PENDING', 'PUBLISHED', 'HIDDEN');

CREATE TABLE "CustomerReview" (
  "id" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "productId" TEXT,
  "reviewType" "CustomerReviewType" NOT NULL,
  "rating" INTEGER NOT NULL,
  "title" TEXT,
  "comment" TEXT NOT NULL,
  "status" "CustomerReviewStatus" NOT NULL DEFAULT 'PENDING',
  "publishedAt" TIMESTAMP(3),
  "moderatedAt" TIMESTAMP(3),
  "moderatedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomerReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CustomerReview_rating_check" CHECK ("rating" >= 1 AND "rating" <= 5),
  CONSTRAINT "CustomerReview_product_type_check" CHECK (
    ("reviewType" = 'PRODUCT' AND "productId" IS NOT NULL) OR
    ("reviewType" = 'STORE' AND "productId" IS NULL)
  )
);

CREATE INDEX "CustomerReview_reviewType_status_createdAt_idx" ON "CustomerReview"("reviewType", "status", "createdAt");
CREATE INDEX "CustomerReview_productId_status_createdAt_idx" ON "CustomerReview"("productId", "status", "createdAt");
CREATE INDEX "CustomerReview_customerId_createdAt_idx" ON "CustomerReview"("customerId", "createdAt");
CREATE INDEX "CustomerReview_orderId_reviewType_idx" ON "CustomerReview"("orderId", "reviewType");

ALTER TABLE "CustomerReview"
  ADD CONSTRAINT "CustomerReview_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "CustomerReview_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "CustomerReview_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Prevent duplicate reviews for the same purchased product/order and store/order.
CREATE UNIQUE INDEX "CustomerReview_product_order_unique"
  ON "CustomerReview"("customerId", "orderId", "productId")
  WHERE "reviewType" = 'PRODUCT';
CREATE UNIQUE INDEX "CustomerReview_store_order_unique"
  ON "CustomerReview"("customerId", "orderId")
  WHERE "reviewType" = 'STORE';
