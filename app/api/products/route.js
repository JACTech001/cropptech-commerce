import { prisma } from "../../../lib/db";
import { BESPOKE_PRODUCT_TYPES, getProductPrice } from "../../../lib/product-pricing";

export const dynamic = "force-dynamic";

export async function GET() {
  const [records, featuredSetting] = await Promise.all([
    prisma.product.findMany({
      where: { status: "ACTIVE", productType: { in: BESPOKE_PRODUCT_TYPES } },
      orderBy: [{ isFeatured: "desc" }, { updatedAt: "desc" }],
      include: {
        variants: { where: { isActive: true }, orderBy: [{ colour: "asc" }, { size: "asc" }] },
        images: { orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.storeSetting.findUnique({ where: { key: "homepage_featured_products" } }),
  ]);

  const configured = Boolean(featuredSetting);
  const selectedIds = Array.isArray(featuredSetting?.value?.productIds)
    ? featuredSetting.value.productIds.filter((id) => typeof id === "string")
    : [];
  const selectedOrder = new Map(selectedIds.map((id, index) => [id, index]));
  const sellableRecords = records.filter((product) => product.images.length > 0);

  const products = sellableRecords.map((product) => {
    const colours = [...new Set(product.variants.map((variant) => variant.colour))];
    const featured = configured ? selectedOrder.has(product.id) : product.isFeatured;
    const displayMode = String(product.measurementConfig?.getReadyWithMeDisplayMode ?? product.measurementConfig?.readyWithMeDisplayMode ?? product.measurementConfig?.videoDisplayMode ?? "").trim().toUpperCase().replace(/[ -]+/g, "_");
    const isVideoOnly = product.supportsReadyMade === true && ["VIDEO_ONLY", "VIDEO", "VIDEOONLY"].includes(displayMode);
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      category: product.productType === "SETS" ? "Full set" : product.productType.charAt(0) + product.productType.slice(1).toLowerCase(),
      audience: product.category === "MEN" ? "Men" : product.category === "WOMEN" ? "Women" : "Unisex",
      tone: colours[0] || "Natural",
      image: product.images[0].secureUrl,
      images: product.images.map((image) => ({ id: image.id, url: image.secureUrl, altText: image.altText, resourceType: image.secureUrl.includes("/video/upload/") ? "video" : "image" })),
      hasVideo: product.images.some((image) => image.secureUrl.includes("/video/upload/")),
      tag: featured ? "FEATURED" : "FASHION COLLECTION",
      featured,
      featuredOrder: featured && configured ? selectedOrder.get(product.id) : null,
      supportsReadyMade: product.supportsReadyMade === true,
      getReadyWithMeDisplayMode: isVideoOnly ? "VIDEO_ONLY" : "PRODUCT",
      isVideoOnly,
      supportsMadeToOrder: false,
      supportsMadeToMeasure: false,
      supportsBespoke: product.supportsBespoke === true,
      quoteRequiredForCustomRequest: product.quoteRequiredForCustomRequest,
      productionLeadTimeMinDays: product.productionLeadTimeMinDays,
      productionLeadTimeMaxDays: product.productionLeadTimeMaxDays,
      price: isVideoOnly ? null : getProductPrice(product.productType, product.variants.reduce((lowest, variant) => {
        const amount = Number(variant.price);
        return Number.isFinite(amount) && amount > 0 ? (lowest === null ? amount : Math.min(lowest, amount)) : lowest;
      }, null)),
      availableSizes: [...new Set(product.variants.map((variant) => variant.size))],
      colours,
      hasValidActiveVariantPrice: product.variants.some((variant) => Number(variant.price) > 0),
      variants: product.variants.map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        size: variant.size,
        colour: variant.colour,
        price: getProductPrice(product.productType, variant.price),
        stockQuantity: variant.stockQuantity,
        isActive: variant.isActive,
      })),
    };
  }).filter((product) => !product.isVideoOnly && !/get ready with me/i.test(product.name));

  return Response.json({ products, featuredSelectionConfigured: configured }, {
    headers: { "Cache-Control": "no-store" },
  });
}
