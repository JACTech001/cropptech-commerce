export const BESPOKE_PRODUCT_TYPES = Object.freeze(["SHIRTS", "TROUSERS", "SHORTS", "SETS", "DRESSES", "SKIRTS", "JACKETS", "BAGS", "SCARVES", "HATS", "BELTS", "JEWELLERY", "ACCESSORIES", "OTHER"]);

export const FIXED_GARMENT_PRICES = Object.freeze({
  SHIRTS: 40000,
  SHORTS: 40000,
  TROUSERS: 40000,
  SETS: 80000,
});

export function getFixedGarmentPrice(productType) {
  const price = FIXED_GARMENT_PRICES[String(productType || "").trim().toUpperCase()];
  return Number.isFinite(price) ? price : null;
}

export function getProductPrice(productType, fallbackPrice = null) {
  const fixedPrice = getFixedGarmentPrice(productType);
  if (fixedPrice !== null) return fixedPrice;

  const fallback = Number(fallbackPrice);
  return Number.isFinite(fallback) && fallback > 0 ? fallback : null;
}
