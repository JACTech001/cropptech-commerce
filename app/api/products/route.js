import { prisma } from "../../../lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const [records, featuredSetting] = await Promise.all([
    prisma.product.findMany({
      where: { status: "ACTIVE" },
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
  const sellableRecords = records.filter((product) => product.images.length > 0 && (
    (product.supportsReadyMade && product.variants.some((variant) => variant.stockQuantity > 0)) ||
    product.supportsMadeToOrder || product.supportsMadeToMeasure || product.supportsBespoke
  ));

  const products = sellableRecords.map((product) => {
    const prices = product.variants.map((variant) => Number(variant.price));
    const colours = [...new Set(product.variants.map((variant) => variant.colour))];
    const hasStock = product.supportsReadyMade
      ? product.variants.some((variant) => variant.stockQuantity > 0)
      : product.supportsMadeToOrder || product.supportsMadeToMeasure || product.supportsBespoke;
    const featured = configured ? selectedOrder.has(product.id) && hasStock : product.isFeatured;
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      category: product.productType === "SETS" ? "Co-ord sets" : product.productType.charAt(0) + product.productType.slice(1).toLowerCase(),
      audience: product.category === "MEN" ? "Men" : product.category === "WOMEN" ? "Women" : "Unisex",
      tone: colours[0] || "Natural",
      image: product.images[0].secureUrl,
      images: product.images.map((image) => ({ id: image.id, url: image.secureUrl, altText: image.altText })),
      tag: featured ? "FEATURED" : "FASHION COLLECTION",
      featured,
      featuredOrder: featured && configured ? selectedOrder.get(product.id) : null,
      supportsReadyMade: product.supportsReadyMade,
      supportsMadeToOrder: product.supportsMadeToOrder,
      supportsMadeToMeasure: product.supportsMadeToMeasure,
      supportsBespoke: product.supportsBespoke,
      quoteRequiredForCustomRequest: product.quoteRequiredForCustomRequest,
      productionLeadTimeMinDays: product.productionLeadTimeMinDays,
      productionLeadTimeMaxDays: product.productionLeadTimeMaxDays,
      price: prices.length ? Math.min(...prices) : null,
      availableSizes: [...new Set(product.variants.map((variant) => variant.size))],
      colours,
      variants: product.variants.map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        size: variant.size,
        colour: variant.colour,
        price: Number(variant.price),
        stockQuantity: variant.stockQuantity,
        isActive: variant.isActive,
      })),
    };
  });

  return Response.json({ products, featuredSelectionConfigured: configured }, {
    headers: { "Cache-Control": "no-store" },
  });
}
