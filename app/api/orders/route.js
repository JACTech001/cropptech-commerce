import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { decryptBankAccountNumber } from "../../../lib/security/bank-account-encryption";
import { requireAppRole } from "../../../lib/auth/user";
import { prisma } from "../../../lib/db";
import { BESPOKE_PRODUCT_TYPES, getProductPrice } from "../../../lib/product-pricing";

const text = (value, max = 250) => typeof value === "string" ? value.trim().slice(0, max) : "";
function jsonError(message, status) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request) {
  const access = await requireAppRole(["CUSTOMER"]);
  if (access.status !== 200) return jsonError(access.status === 401 ? "Sign in to place your order." : "Your account cannot place orders.", access.status);

  let body;
  try { body = await request.json(); } catch { return jsonError("Please check the checkout form and try again.", 400); }

  if (!body || typeof body !== "object" || Array.isArray(body)) return jsonError("Invalid checkout details.", 400);

  const recipientName = text(body.recipientName, 120);
  const recipientPhone = text(body.recipientPhone, 40);
  const state = text(body.state, 100);
  const city = text(body.city, 100);
  const locality = text(body.locality, 120);
  const deliveryAddress = text(body.deliveryAddress, 500);
  const deliveryLandmark = text(body.deliveryLandmark, 250);
  const customerNote = text(body.customerNote, 1000);
  const items = Array.isArray(body.items) ? body.items : [];

  if (!recipientName || !recipientPhone || !/^[+0-9()\\s-]{8,24}$/.test(recipientPhone) || !state || !city || !deliveryAddress) {
    return jsonError("Complete your name, phone number and Nigerian delivery address.", 400);
  }
  if (text(body.country, 40).toLowerCase() !== "nigeria") return jsonError("We currently deliver within Nigeria only.", 400);
  if (!items.length || items.length > 20) return jsonError("Your order must contain between 1 and 20 different items.", 400);

  const normalizedItems = [];
  for (const item of items) {
    const slug = text(item?.slug, 160);
    const size = text(item?.size, 30);
    const colour = text(item?.colour, 60);
    const quantity = Number(item?.quantity);
    if (!slug || !size || !colour || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return jsonError("One or more cart items have invalid size, colour or quantity. Return to your cart and review them.", 400);
    }
    const custom = item?.customization;
    if (!custom || typeof custom !== "object" || Array.isArray(custom) ||
        !custom.measurements || typeof custom.measurements !== "object" || Array.isArray(custom.measurements) ||
        !custom.selectedOptions || typeof custom.selectedOptions !== "object" || Array.isArray(custom.selectedOptions) ||
        !["CM","IN"].includes(custom.measurementUnit)) {
      return jsonError("Every bespoke cart item must include its required measurements and design choices. Return to the design form and complete it.", 400);
    }
    const measurements = {};
    for (const [key, raw] of Object.entries(custom.measurements)) {
      const amount = Number(raw);
      if (!/^[a-zA-Z]+$/.test(key) || !Number.isFinite(amount) || amount <= 0 || amount > 500) {
        return jsonError("One or more bespoke measurements are invalid. Please review the design form.", 400);
      }
      measurements[key] = amount;
    }
    const customerDesignNote = text(custom.customerNote, 2000);
    if (!Object.keys(measurements).length && !customerDesignNote) {
      return jsonError("Enter at least one measurement or describe the change you want made to this design.", 400);
    }
    normalizedItems.push({
      slug, size, colour, quantity,
      variantId: text(item?.variantId, 100),
      customization: {
        measurements,
        measurementUnit: custom.measurementUnit,
        selectedOptions: custom.selectedOptions,
        customerNote: customerDesignNote,
      },
    });
  }

  const idempotencyKey = request.headers.get("idempotency-key") || "";
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(idempotencyKey)) return jsonError("Checkout session expired. Refresh checkout and try again.", 400);
  const requestHash = createHash("sha256").update(JSON.stringify({ recipientName, recipientPhone, state, city, locality, deliveryAddress, deliveryLandmark, customerNote, items: normalizedItems })).digest("hex");
  const scope = "CUSTOMER_ORDER_CREATE";
  const existingRequest = await prisma.idempotencyRecord.findUnique({ where: { customerId_scope_key: { customerId: access.user.id, scope, key: idempotencyKey } } });
  if (existingRequest) {
    if (existingRequest.requestHash !== requestHash) return jsonError("This checkout key was already used with different order details. Please refresh checkout and submit the updated order again.", 409);
    if (existingRequest.response) return Response.json(existingRequest.response, { status: 201, headers: { "Cache-Control": "no-store", "Idempotency-Replayed": "true" } });
    return jsonError("Your order is still being processed. Please wait a moment and check your orders before retrying.", 409);
  }

  if (!process.env.BANK_ACCOUNT_ENCRYPTION_KEY) {
    return jsonError("Online order placement is temporarily unavailable while payment settings are being configured. Please try again later.", 503);
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.idempotencyRecord.create({ data: { customerId: access.user.id, scope, key: idempotencyKey, requestHash } });
      // Nationwide delivery is free. Keep a zero shipping amount on the order snapshot.
      const shippingFee = new Prisma.Decimal(0);

      const bankAccounts = await tx.bankAccount.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" } });
      if (bankAccounts.length !== 1) throw new Error(bankAccounts.length === 0 ? "PAYMENT_ACCOUNT_NOT_CONFIGURED" : "PAYMENT_ACCOUNT_AMBIGUOUS");
      const bankAccount = bankAccounts[0];
      let accountNumber;
      try { accountNumber = decryptBankAccountNumber(bankAccount.accountNumberEncrypted); }
      catch { throw new Error("BANK_ACCOUNT_ENCRYPTION_INVALID"); }

      const products = await tx.product.findMany({
        where: { slug: { in: [...new Set(normalizedItems.map((item) => item.slug))] }, status: "ACTIVE", productType: { in: BESPOKE_PRODUCT_TYPES } },
        include: {
          variants: { where: { isActive: true } },
          images: true,
          customizationOptions: { where: { isActive: true } },
        },
      });

      const resolved = normalizedItems.map((item) => {
        const product = products.find((entry) => entry.slug === item.slug);
        if (!product) throw new Error("PRODUCT_UNAVAILABLE");
        if (!product.images.length) throw new Error("PRODUCT_IMAGE_UNAVAILABLE");
        const variant = product.variants.find((entry) =>
          (item.variantId ? entry.id === item.variantId : true) &&
          entry.size.toLowerCase() === item.size.toLowerCase() &&
          entry.colour.toLowerCase() === item.colour.toLowerCase()
        );
        if (!variant) throw new Error("VARIANT_UNAVAILABLE");

        const audience = product.category === "MEN" ? "Men" : product.category === "WOMEN" ? "Women" : "Unisex";
        if (product.productType === "SETS" && !["TROUSERS", "SHORTS"].includes(String(item.customization.selectedOptions?.setBottom || "").toUpperCase())) throw new Error("SET_BOTTOM_REQUIRED");
        const measurementProfileFields = getMeasurementFields(product.productType, audience, { ...(product.measurementConfig || {}), setBottom: item.customization.selectedOptions?.setBottom });
        const allowedMeasurements = measurementProfileFields.map(([key]) => key);
        if (!Object.keys(item.customization.measurements).length && !item.customization.customerNote) {
          throw new Error("BESPOKE_MEASUREMENTS_REQUIRED");
        }
        if (Object.keys(item.customization.measurements).some(key => !allowedMeasurements.includes(key))) {
          throw new Error("BESPOKE_MEASUREMENTS_INVALID");
        }

        const configuredOptions = new Map(product.customizationOptions.map(option => [option.key, option]));
        const selectedOptions = item.customization.selectedOptions;
        for (const option of product.customizationOptions) {
          const value = selectedOptions[option.key];
          if (option.isRequired && (value === undefined || value === "" || (Array.isArray(value) && !value.length))) {
            throw new Error("BESPOKE_OPTIONS_REQUIRED");
          }
          if (value === undefined) continue;
          const choices = Array.isArray(option.configuration?.choices) ? option.configuration.choices : [];
          if (option.type === "SINGLE_SELECT" && (typeof value !== "string" || !choices.includes(value))) throw new Error("BESPOKE_OPTIONS_INVALID");
          if (option.type === "MULTI_SELECT" && (!Array.isArray(value) || value.some(choice => !choices.includes(choice)))) throw new Error("BESPOKE_OPTIONS_INVALID");
          if (option.type === "NUMBER" && !Number.isFinite(Number(value))) throw new Error("BESPOKE_OPTIONS_INVALID");
          if (option.type === "TEXT" && typeof value !== "string") throw new Error("BESPOKE_OPTIONS_INVALID");
        }
        if (Object.keys(selectedOptions).some(key => !(product.productType === "SETS" && key === "setBottom") && !configuredOptions.has(key))) throw new Error("BESPOKE_OPTIONS_INVALID");
        return { product, variant, quantity: item.quantity, customization: item.customization };
      });

      const orderNumber = `CTS-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(4).toString("hex").toUpperCase()}`;
      let subtotal = new Prisma.Decimal(0);
      const orderItems = [];
      for (const line of resolved) {
        const resolvedPrice = getProductPrice(line.product.productType, line.variant.price, line.customization.selectedOptions);
        if (resolvedPrice === null) throw new Error("PRODUCT_PRICING_NOT_CONFIGURED");
        const unitPrice = new Prisma.Decimal(resolvedPrice);
        const lineTotal = unitPrice.mul(line.quantity);
        subtotal = subtotal.add(lineTotal);
        orderItems.push({
          productId: line.product.id,
          variantId: line.variant.id,
          productName: line.product.name,
          productSlug: line.product.slug,
          sku: line.variant.sku,
          size: line.variant.size,
          colour: line.variant.colour,
          quantity: line.quantity,
          unitPrice,
          lineTotal,
          productionJob: {
            create: {
              method: "BESPOKE_REQUEST",
              quoteStatus: "NOT_REQUIRED",
              productionStatus: "AWAITING_REVIEW",
              customizationSnapshot: line.customization.selectedOptions,
              measurementSnapshot: {
                measurements: line.customization.measurements,
                unit: line.customization.measurementUnit,
                profile: {
                  productType: line.product.productType,
                  audience: line.product.category === "MEN" ? "Men" : line.product.category === "WOMEN" ? "Women" : "Unisex",
                  configuration: line.product.measurementConfig || {},
                  fields: getMeasurementFields(line.product.productType, line.product.category === "MEN" ? "Men" : line.product.category === "WOMEN" ? "Women" : "Unisex", { ...(line.product.measurementConfig || {}), setBottom: line.customization.selectedOptions?.setBottom }).filter(([key]) => Object.prototype.hasOwnProperty.call(line.customization.measurements, key)).map(([key, label]) => ({ key, label })),
                },
              },
              customerRequest: line.customization.customerNote || null,
            },
          },
        });
      }

      const total = subtotal;
      const order = await tx.order.create({
        data: {
          orderNumber,
          customerId: access.user.id,
          status: "AWAITING_PAYMENT",
          paymentStatus: "UNPAID",
          currency: "NGN",
          subtotal,
          shippingFee,
          discountTotal: 0,
          total,
          recipientName,
          recipientPhone,
          deliveryState: state,
          deliveryCity: city,
          deliveryLocality: locality || null,
          deliveryAddress,
          deliveryLandmark: deliveryLandmark || null,
          customerNote: customerNote || null,
          items: { create: orderItems },
          statusHistory: { create: { fromStatus: null, toStatus: "AWAITING_PAYMENT", note: "Order placed by customer." } },
          payment: {
            create: {
              customerId: access.user.id,
              status: "UNPAID",
              amountDue: total,
              amountPaid: 0,
              currency: "NGN",
              bankNameSnapshot: bankAccount.bankName,
              accountNameSnapshot: bankAccount.accountName,
              accountNumberSnapshotEncrypted: bankAccount.accountNumberEncrypted,
              paymentInstructionsSnapshot: bankAccount.instructions,
              bankAccountId: bankAccount.id,
            },
          },

        },
        include: { items: true, payment: true },
      });

      await tx.customerNotification.create({
        data: {
          userId: access.user.id,
          channel: "IN_APP",
          subject: "Order received",
          message: "Your order " + orderNumber + " has been placed successfully. Complete your bank transfer and submit the payment details for verification.",
          status: "QUEUED",
        },
      });

      const admins = await tx.user.findMany({
        where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true },
        select: { id: true },
      });
      if (admins.length) {
        await tx.adminNotification.createMany({
          data: admins.map(admin => ({
            userId: admin.id,
            eventKey: "BESPOKE_ORDER_PLACED:" + order.id,
            category: "orders",
            title: "New bespoke order received",
            message: orderNumber + " · " + resolved.length + " bespoke design(s)",
            href: "/admin/production",
          })),
          skipDuplicates: true,
        });
      }

      const responsePayload = { order: { orderNumber: order.orderNumber, status: order.status, paymentStatus: order.paymentStatus, subtotal: order.subtotal.toString(), shippingFee: order.shippingFee.toString(), total: order.total.toString(), currency: order.currency, items: order.items.map((item) => ({ name: item.productName, size: item.size, colour: item.colour, quantity: item.quantity, lineTotal: item.lineTotal.toString() })) } };
      await tx.idempotencyRecord.update({ where: { customerId_scope_key: { customerId: access.user.id, scope, key: idempotencyKey } }, data: { response: responsePayload } });
      return { responsePayload };
    });

    return Response.json(result.responsePayload, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error?.code === "P2002") {
      const replay = await prisma.idempotencyRecord.findUnique({ where: { customerId_scope_key: { customerId: access.user.id, scope, key: idempotencyKey } } });
      if (replay) {
        if (replay.requestHash !== requestHash) return jsonError("This checkout key was already used with different order details. Please refresh checkout and submit the updated order again.", 409);
        if (replay.response) return Response.json(replay.response, { status: 201, headers: { "Cache-Control": "no-store", "Idempotency-Replayed": "true" } });
      }
    }
    const known = {
      PAYMENT_ACCOUNT_NOT_CONFIGURED: [503, "The store has not configured a payment account yet. Please try again later."],
      PAYMENT_ACCOUNT_AMBIGUOUS: [503, "The store payment settings need review. Please try again later."],
      BANK_ACCOUNT_ENCRYPTION_INVALID: [503, "The store payment account is not configured correctly. Please contact the store."],
      PRODUCT_UNAVAILABLE: [409, "One of the selected products is not currently available. Please return to the shop and refresh your cart."],
      PRODUCT_PRICING_NOT_CONFIGURED: [409, "The price for one of the selected designs is not configured. Please contact the store."],
      PRODUCT_IMAGE_UNAVAILABLE: [409, "A selected product is waiting for an approved product photo. Please contact the store before ordering."],
      VARIANT_UNAVAILABLE: [409, "One of the selected sizes or colours is not currently available. Please update your cart."],
      BESPOKE_MEASUREMENTS_REQUIRED: [400, "Enter at least one measurement or describe the change you want made to this design."],
      BESPOKE_MEASUREMENTS_INVALID: [400, "The measurements submitted do not match this garment. Return to the design form and check them."],
      BESPOKE_OPTIONS_REQUIRED: [400, "Complete every required design option before placing the order."],
      BESPOKE_OPTIONS_INVALID: [400, "One or more design choices are no longer valid. Refresh the design and try again."],
      SET_BOTTOM_REQUIRED: [400, "Choose whether your complete set includes trousers or shorts."],
    };
    const mapped = known[error?.message];
    if (mapped) return jsonError(mapped[1], mapped[0]);
    console.error("Order creation failed:", error);
    return jsonError("We could not place your order. Your cart has not been cleared. Please try again.", 500);
  }
}
