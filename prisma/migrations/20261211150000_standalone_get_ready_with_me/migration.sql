CREATE TABLE "GetReadyWithMeVideo" (
  "id" TEXT NOT NULL,
  "cloudinaryPublicId" TEXT NOT NULL,
  "secureUrl" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GetReadyWithMeVideo_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GetReadyWithMeVideo_cloudinaryPublicId_key" ON "GetReadyWithMeVideo"("cloudinaryPublicId");
CREATE INDEX "GetReadyWithMeVideo_status_sortOrder_idx" ON "GetReadyWithMeVideo"("status", "sortOrder");

-- Preserve Cloudinary assets while detaching them from legacy product records.
INSERT INTO "GetReadyWithMeVideo" ("id", "cloudinaryPublicId", "secureUrl", "status", "sortOrder", "createdAt", "updatedAt")
SELECT 'grwm_' || substr(md5(pi."cloudinaryPublicId"), 1, 20), pi."cloudinaryPublicId", pi."secureUrl",
       CASE WHEN p."status" = 'ACTIVE' THEN 'ACTIVE' ELSE 'DRAFT' END, pi."sortOrder", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "ProductImage" pi JOIN "Product" p ON p."id" = pi."productId"
WHERE p."supportsReadyMade" = true AND (pi."secureUrl" LIKE '%/video/upload/%' OR lower(coalesce(pi."format", '')) IN ('mp4','mov','webm'))
ON CONFLICT ("cloudinaryPublicId") DO NOTHING;

-- Delete only legacy video-only products with no transactional/customer history.
DELETE FROM "ProductCustomizationOption"
WHERE "productId" IN (
 SELECT p."id" FROM "Product" p
 WHERE p."supportsReadyMade" = true AND NOT p."supportsBespoke"
 AND EXISTS (SELECT 1 FROM "ProductImage" pi WHERE pi."productId"=p."id" AND (pi."secureUrl" LIKE '%/video/upload/%' OR lower(coalesce(pi."format", '')) IN ('mp4','mov','webm')))
 AND NOT EXISTS (SELECT 1 FROM "OrderItem" oi WHERE oi."productId"=p."id")
 AND NOT EXISTS (SELECT 1 FROM "CustomFashionRequest" cr WHERE cr."productId"=p."id")
 AND NOT EXISTS (SELECT 1 FROM "CustomerReview" r WHERE r."productId"=p."id")
 AND NOT EXISTS (SELECT 1 FROM "ProductVariant" pv WHERE pv."productId"=p."id")
);
DELETE FROM "Product" p
WHERE p."supportsReadyMade" = true AND NOT p."supportsBespoke"
 AND EXISTS (SELECT 1 FROM "ProductImage" pi WHERE pi."productId"=p."id" AND (pi."secureUrl" LIKE '%/video/upload/%' OR lower(coalesce(pi."format", '')) IN ('mp4','mov','webm')))
 AND NOT EXISTS (SELECT 1 FROM "OrderItem" oi WHERE oi."productId"=p."id")
 AND NOT EXISTS (SELECT 1 FROM "CustomFashionRequest" cr WHERE cr."productId"=p."id")
 AND NOT EXISTS (SELECT 1 FROM "CustomerReview" r WHERE r."productId"=p."id")
 AND NOT EXISTS (SELECT 1 FROM "ProductVariant" pv WHERE pv."productId"=p."id");
