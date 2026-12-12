import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { requireAppRole } from "../../../../lib/auth/user";
import { prisma } from "../../../../lib/db";
import { BESPOKE_PRODUCT_TYPES, getFixedGarmentPrice } from "../../../../lib/product-pricing";

const roles = ["ADMIN", "SUPER_ADMIN"];
const categories = ["MEN", "WOMEN", "UNISEX"];
const statuses = ["DRAFT", "ACTIVE", "ARCHIVED"];
const productTypes = BESPOKE_PRODUCT_TYPES;
const clean = (value, max = 500) => typeof value === "string" ? value.trim().slice(0, max) : "";
const optionalDays = (value) => { if (value === "" || value === null || value === undefined) return null; const parsed = Number(value); return Number.isInteger(parsed) && parsed >= 0 ? parsed : null; };
const slugify = (value) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function error(message, status = 400) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function normalizeMeasurementConfig(value, productType) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const allowedSleeves = ["SHORT", "LONG", "SLEEVELESS"];
  const sleeveStyle = allowedSleeves.includes(String(source.sleeveStyle || "").toUpperCase()) ? String(source.sleeveStyle).toUpperCase() : "LONG";
  const topSleeveStyle = allowedSleeves.includes(String(source.topSleeveStyle || "").toUpperCase()) ? String(source.topSleeveStyle).toUpperCase() : "LONG";
  return productType === "SETS" ? { topSleeveStyle } : { sleeveStyle };
}

function normalizeVariants(value, productType) {
  if (!Array.isArray(value) || value.length > 100) throw new Error("Provide a valid list of product variants.");
  return value.map((variant) => {
    const size = clean(variant?.size, 30) || "Standard";
    const colour = clean(variant?.colour, 60) || "Standard";
    const sku = clean(variant?.sku, 80).toUpperCase() || "CT-" + randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
    const fixedPrice = getFixedGarmentPrice(productType);
    const priceText = String(variant?.price ?? "").trim();
    const price = fixedPrice ?? Number(priceText);
    const stockQuantity = Number(variant?.stockQuantity);
    if (!size || !colour || !Number.isFinite(price) || price <= 0 || !Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 100000) {
      throw new Error("Each variant needs a positive price and whole-number stock quantity. Use Standard for unspecified size or colour. SKUs are generated automatically when left blank.");
    }
    return { id: clean(variant?.id, 80) || undefined, size, colour, sku, price: new Prisma.Decimal(price.toFixed(2)), stockQuantity, isActive: variant?.isActive !== false };
  });
}

function normalizeCustomizationOptions(value) {
  if (!Array.isArray(value) || value.length > 30) throw new Error("Provide no more than 30 customisation options.");
  const seen = new Set();
  return value.map((option, index) => {
    const label = clean(option?.label, 80);
    const key = clean(option?.key, 60).toLowerCase().replace(/[^a-z0-9_-]/g, "_");
    const type = clean(option?.type, 30).toUpperCase();
    const allowed = ["SINGLE_SELECT", "MULTI_SELECT", "TEXT", "NUMBER"];
    const choices = Array.isArray(option?.configuration?.choices) ? option.configuration.choices.map(value => clean(value, 100)).filter(Boolean).slice(0, 40) : [];
    if (!label || !key || !allowed.includes(type) || seen.has(key)) throw new Error("Each customisation option needs a unique name and supported input type.");
    if ((type === "SINGLE_SELECT" || type === "MULTI_SELECT") && !choices.length) throw new Error("Add at least one choice for every select-type customisation option.");
    seen.add(key);
    return { id: clean(option?.id, 80) || undefined, key, label, type, configuration: { choices }, isRequired: option?.isRequired === true, isActive: option?.isActive !== false, sortOrder: index };
  });
}

function normalizeImages(value) {
  if (!Array.isArray(value) || value.length > 30) throw new Error("Provide a valid product image list.");
  return value.map((image, index) => {
    const cloudinaryPublicId = clean(image?.cloudinaryPublicId, 250);
    const secureUrl = clean(image?.secureUrl, 1000);
    if (!cloudinaryPublicId || !secureUrl.startsWith("https://res.cloudinary.com/") || secureUrl.includes("/video/upload/")) {
      throw new Error("Product images must be secure Cloudinary image assets. Get Ready With Me videos belong in the separate video library.");
    }
    return {
      cloudinaryPublicId,
      secureUrl,
      altText: clean(image?.altText, 250) || null,
      role: index === 0 ? "primary" : "gallery",
      sortOrder: index,
      width: Number.isInteger(image?.width) ? image.width : null,
      height: Number.isInteger(image?.height) ? image.height : null,
      format: clean(image?.format, 20) || null,
    };
  });
}

export async function GET() {
  const access = await requireAppRole(roles);
  if (access.status !== 200) return error("You are not authorised to manage the catalogue.", access.status);

  const products = await prisma.product.findMany({
    orderBy: [{ updatedAt: "desc" }],
    include: {
      variants: { orderBy: [{ colour: "asc" }, { size: "asc" }] },
      images: { orderBy: { sortOrder: "asc" } },
      customizationOptions: { orderBy: { sortOrder: "asc" } },
      _count: { select: { orderItems: true } },
    },
  });
  const pricedProducts = products.map((product) => {
    const fixedPrice = getFixedGarmentPrice(product.productType);
    return fixedPrice === null ? product : {
      ...product,
      variants: product.variants.map((variant) => ({ ...variant, price: new Prisma.Decimal(fixedPrice) })),
    };
  });
  return Response.json({ products: pricedProducts }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request) {
  const access = await requireAppRole(roles);
  if (access.status !== 200) return error("You are not authorised to manage the catalogue.", access.status);

  let body;
  try { body = await request.json(); } catch { return error("Invalid product details."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return error("Invalid product details.");

  const name = clean(body.name, 160);
  const slug = slugify(clean(body.slug, 180) || name);
  const description = clean(body.description, 5000);
  const category = clean(body.category, 20).toUpperCase();
  const productType = clean(body.productType, 30).toUpperCase();
  const status = clean(body.status, 20).toUpperCase();
  if (!name || !slug || !description || !categories.includes(category) || !productTypes.includes(productType) || !statuses.includes(status)) {
    return error("Complete the product name, description, category and status.");
  }

  let variants, images, customizationOptions, measurementConfig;
  try {
    variants = normalizeVariants(body.variants || [], productType);
    images = normalizeImages(body.images || []);
    customizationOptions = normalizeCustomizationOptions(body.customizationOptions || []);
    measurementConfig = normalizeMeasurementConfig(body.measurementConfig, productType);
  } catch (cause) { return error(cause.message); }
  if (new Set(variants.map((v) => v.sku)).size !== variants.length ||
      new Set(variants.map((v) => v.size.toLowerCase() + "|" + v.colour.toLowerCase())).size !== variants.length) {
    return error("Each size and colour combination and each SKU must be unique.");
  }
  if (status === "ACTIVE" && !images.length) {
    return error("A published bespoke design needs at least one product image.");
  }

  try {
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          name, slug, description, category, productType, measurementConfig, status,
          isFeatured: body.isFeatured === true,
          supportsReadyMade: false,
          supportsMadeToOrder: false,
          supportsMadeToMeasure: false,
          supportsBespoke: true,
          quoteRequiredForCustomRequest: body.quoteRequiredForCustomRequest !== false,
          productionLeadTimeMinDays: optionalDays(body.productionLeadTimeMinDays),
          productionLeadTimeMaxDays: optionalDays(body.productionLeadTimeMaxDays),
          archivedAt: status === "ARCHIVED" ? new Date() : null,
          variants: { create: variants.map(({ id, ...variant }) => variant) },
          images: { create: images },
          customizationOptions: { create: customizationOptions.map(({ id, ...option }) => option) },
        },
        include: { variants: true, images: true, customizationOptions: { orderBy: { sortOrder: "asc" } } },
      });
      const stockedVariants = created.variants.filter((variant) => variant.stockQuantity > 0);
      if (stockedVariants.length) {
        await tx.inventoryTransaction.createMany({
          data: stockedVariants.map((variant) => ({
            variantId: variant.id,
            adjustedById: access.user.id,
            type: "STOCK_ADDED",
            quantity: variant.stockQuantity,
            reason: "Initial stock entered in catalogue manager.",
          })),
        });
      }
      await tx.adminAuditLog.create({
        data: { actorId: access.user.id, action: "PRODUCT_CREATED", entityType: "Product", entityId: created.id, metadata: { name, status } },
      });
      return created;
    });
    return Response.json({ product }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    if (cause?.code === "P2002") return error("That product slug or SKU is already in use.", 409);
    console.error("Product creation failed:", cause);
    return error("The product could not be created. Check the details and try again.", 500);
  }
}

export async function PATCH(request) {
  const access = await requireAppRole(roles);
  if (access.status !== 200) return error("You are not authorised to manage the catalogue.", access.status);

  let body;
  try { body = await request.json(); } catch { return error("Invalid product details."); }
  const id = clean(body?.id, 80);
  if (!id) return error("Product ID is required.");

  const current = await prisma.product.findUnique({ where: { id }, include: { variants: true, images: true, customizationOptions: true } });
  if (!current) return error("Product not found.", 404);

  const name = clean(body.name, 160);
  const slug = slugify(clean(body.slug, 180) || name);
  const description = clean(body.description, 5000);
  const category = clean(body.category, 20).toUpperCase();
  const productType = clean(body.productType, 30).toUpperCase();
  const status = clean(body.status, 20).toUpperCase();
  if (!name || !slug || !description || !categories.includes(category) || !productTypes.includes(productType) || !statuses.includes(status)) {
    return error("Complete the product name, description, category and status.");
  }

  let variants, images, customizationOptions, measurementConfig;
  try {
    variants = normalizeVariants(body.variants || [], productType);
    images = normalizeImages(body.images || []);
    customizationOptions = normalizeCustomizationOptions(body.customizationOptions || []);
    measurementConfig = normalizeMeasurementConfig(body.measurementConfig ?? current.measurementConfig, productType);
  } catch (cause) { return error(cause.message); }

  if (new Set(variants.map((v) => v.sku)).size !== variants.length ||
      new Set(variants.map((v) => v.size.toLowerCase() + "|" + v.colour.toLowerCase())).size !== variants.length) {
    return error("Each size and colour combination and each SKU must be unique.");
  }
  const removeVariantIds = Array.isArray(body.removeVariantIds) ? body.removeVariantIds.filter((value) => typeof value === "string") : [];
  const removeImageIds = Array.isArray(body.removeImageIds) ? body.removeImageIds.filter((value) => typeof value === "string") : [];
  const resultingImages = images.length ? images : current.images.filter((image) => !removeImageIds.includes(image.id));
  if (status === "ACTIVE" && !resultingImages.length) {
    return error("A published bespoke design needs at least one product image.");
  }

  try {
    const product = await prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: {
          name, slug, description, category, productType, measurementConfig, status,
          isFeatured: body.isFeatured === true,
          supportsReadyMade: false,
          supportsMadeToOrder: false,
          supportsMadeToMeasure: false,
          supportsBespoke: true,
          quoteRequiredForCustomRequest: body.quoteRequiredForCustomRequest !== false,
          productionLeadTimeMinDays: Number.isInteger(Number(body.productionLeadTimeMinDays)) && Number(body.productionLeadTimeMinDays) >= 0 ? Number(body.productionLeadTimeMinDays) : null,
          productionLeadTimeMaxDays: Number.isInteger(Number(body.productionLeadTimeMaxDays)) && Number(body.productionLeadTimeMaxDays) >= 0 ? Number(body.productionLeadTimeMaxDays) : null,
          archivedAt: status === "ARCHIVED" ? current.archivedAt || new Date() : null,
        },
      });

      if (removeVariantIds.length) {
        await tx.productVariant.updateMany({
          where: { id: { in: removeVariantIds }, productId: id },
          data: { isActive: false },
        });
      }
      if (removeImageIds.length) {
        await tx.productImage.deleteMany({ where: { id: { in: removeImageIds }, productId: id } });
      }

      for (const variant of variants) {
        const { id: variantId, ...values } = variant;
        if (variantId) {
          const existing = current.variants.find((entry) => entry.id === variantId);
          if (!existing) throw new Error("VARIANT_NOT_FOUND");
          const stockDelta = values.stockQuantity - existing.stockQuantity;
          await tx.productVariant.update({ where: { id: variantId }, data: values });
          if (stockDelta !== 0) {
            await tx.inventoryTransaction.create({
              data: { variantId, adjustedById: access.user.id, type: "ADJUSTMENT", quantity: stockDelta, reason: "Stock updated from catalogue manager." },
            });
          }
        } else {
          const createdVariant = await tx.productVariant.create({ data: { ...values, productId: id } });
          if (values.stockQuantity > 0) {
            await tx.inventoryTransaction.create({
              data: { variantId: createdVariant.id, adjustedById: access.user.id, type: "STOCK_ADDED", quantity: values.stockQuantity, reason: "Initial stock entered in catalogue manager." },
            });
          }
        }
      }

      const incomingOptionIds = customizationOptions.map(option => option.id).filter(Boolean);
      await tx.productCustomizationOption.deleteMany({ where: { productId: id, ...(incomingOptionIds.length ? { id: { notIn: incomingOptionIds } } : {}) } });
      for (const option of customizationOptions) {
        const { id: optionId, ...values } = option;
        if (optionId) {
          if (!current.customizationOptions.some(item => item.id === optionId)) throw new Error("CUSTOMIZATION_OPTION_NOT_FOUND");
          await tx.productCustomizationOption.update({ where: { id: optionId }, data: values });
        } else {
          await tx.productCustomizationOption.create({ data: { ...values, productId: id } });
        }
      }

      for (const image of images) {
        await tx.productImage.upsert({
          where: { productId_cloudinaryPublicId: { productId: id, cloudinaryPublicId: image.cloudinaryPublicId } },
          create: { ...image, productId: id },
          update: { ...image },
        });
      }

      await tx.adminAuditLog.create({
        data: { actorId: access.user.id, action: "PRODUCT_UPDATED", entityType: "Product", entityId: id, metadata: { name, status, variantsChanged: variants.length, imagesAddedOrUpdated: images.length } },
      });
      return tx.product.findUnique({
        where: { id },
        include: { variants: { orderBy: [{ colour: "asc" }, { size: "asc" }] }, images: { orderBy: { sortOrder: "asc" } }, customizationOptions: { orderBy: { sortOrder: "asc" } } },
      });
    });
    return Response.json({ product }, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    if (cause?.code === "P2002") return error("That product slug, SKU or size/colour combination is already in use.", 409);
    if (cause?.message === "VARIANT_NOT_FOUND") return error("A selected variant does not belong to this product.", 400);
    if (cause?.message === "CUSTOMIZATION_OPTION_NOT_FOUND") return error("A selected customisation option does not belong to this product.", 400);
    console.error("Product update failed:", cause);
    return error("The product could not be updated. Check the details and try again.", 500);
  }
}

export async function DELETE(request) {
  const access = await requireAppRole(roles);
  if (access.status !== 200) return error("You are not authorised to manage the catalogue.", access.status);

  let body;
  try { body = await request.json(); } catch { return error("Invalid product request."); }
  const id = clean(body?.id, 80);
  if (!id) return error("Product ID is required.");

  const current = await prisma.product.findUnique({
    where: { id },
    include: {
      variants: { include: { _count: { select: { cartItems: true, orderItems: true, reservations: true, inventoryEvents: true } } } },
      _count: { select: { orderItems: true, customFashionRequests: true, reviews: true } },
    },
  });
  if (!current) return error("Product not found.", 404);

  const hasVariantHistory = current.variants.some((variant) =>
    variant._count.cartItems || variant._count.orderItems || variant._count.reservations || variant._count.inventoryEvents
  );
  if (current._count.orderItems || current._count.customFashionRequests || current._count.reviews || hasVariantHistory) {
    return error("This product has linked orders, customer requests, reviews, cart items or stock history. Archive it instead to preserve those records.", 409);
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.productVariant.deleteMany({ where: { productId: id } });
      await tx.productCustomizationOption.deleteMany({ where: { productId: id } });
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.product.delete({ where: { id } });
      await tx.adminAuditLog.create({
        data: { actorId: access.user.id, action: "PRODUCT_DELETED", entityType: "Product", entityId: id, metadata: { name: current.name } },
      });
    });
    return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    console.error("Product deletion failed:", cause);
    return error("The product could not be deleted. Archive it instead if it has related records.", 409);
  }
}
