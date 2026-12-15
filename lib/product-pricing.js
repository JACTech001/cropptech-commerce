export const BESPOKE_PRODUCT_TYPES = Object.freeze(["SHIRTS", "TROUSERS", "SHORTS", "SETS", "DRESSES", "SKIRTS", "JACKETS", "BAGS", "SCARVES", "HATS", "BELTS", "JEWELLERY", "ACCESSORIES", "OTHER"]);

export const FIXED_GARMENT_PRICES = Object.freeze({
  SHIRTS: 45000,
  SHORTS: 40000,
  TROUSERS: 55000,
  SETS: 85000,
});

export function getFixedGarmentPrice(productType, selectedOptions = {}) {
  const type = String(productType || "").trim().toUpperCase();
  if (type === "SETS") {
    const bottom = String(selectedOptions?.setBottom || "").trim().toUpperCase();
    if (bottom === "TROUSERS") return 100000;
    if (bottom === "SHORTS") return 85000;
    return FIXED_GARMENT_PRICES.SETS;
  }
  const price = FIXED_GARMENT_PRICES[type];
  return Number.isFinite(price) ? price : null;
}

export function getProductPrice(productType, fallbackPrice = null, selectedOptions = {}) {
  const fixedPrice = getFixedGarmentPrice(productType, selectedOptions);
  if (fixedPrice !== null) return fixedPrice;

  const fallback = Number(fallbackPrice);
  return Number.isFinite(fallback) && fallback > 0 ? fallback : null;
}
