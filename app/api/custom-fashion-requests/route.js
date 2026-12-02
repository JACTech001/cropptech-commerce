import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { decryptBankAccountNumber } from "../../../lib/security/bank-account-encryption";
import { requireAppRole } from "../../../lib/auth/user";
import { prisma } from "../../../lib/db";

const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const clean = (value, max = 500) => typeof value === "string" ? value.trim().slice(0, max) : "";

function validMeasurements(value) {
  if (value === undefined || value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entries = Object.entries(value);
  if (entries.length > 30) return undefined;
  const result = {};
  for (const [key, raw] of entries) {
    const label = clean(key, 50);
    const amount = Number(raw);
    if (!label || !Number.isFinite(amount) || amount <= 0 || amount > 500) return undefined;
    result[label] = amount;
  }
  return result;
}

export async function GET() {
  const access = await requireAppRole(["CUSTOMER"]);
  if (access.status !== 200) return reply({ error: "Sign in to view your custom design requests." }, access.status);
  try {
    const requests = await prisma.customFashionRequest.findMany({
      where: { customerId: access.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { product: { select: { name: true, slug: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { secureUrl: true } } } } },
    });
    return reply({ requests: requests.map(item => ({ ...item, quoteAmount: item.quoteAmount?.toString() || null })) });
  } catch (error) {
    console.error("Customer custom requests could not be loaded:", error);
    return reply({ error: "Your custom requests are temporarily unavailable." }, 500);
  }
}

export async function PATCH(request) {
  const access = await requireAppRole(["CUSTOMER"]);
  if (access.status !== 200) return reply({ error: "Sign in to respond to a quotation." }, access.status);
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const action = body?.action;
  if (!id || !["ACCEPT_QUOTE", "DECLINE_QUOTE"].includes(action)) return reply({ error: "Choose a valid quotation response." }, 400);

  try {
    const result = await prisma.$transaction(async tx => {
      const existing = await tx.customFashionRequest.findFirst({
        where: { id, customerId: access.user.id },
        include: { product: { select: { id: true, name: true, slug: true } } },
      });
      if (!existing) throw new Error("CUSTOM_REQUEST_NOT_FOUND");

      if (action === "DECLINE_QUOTE") {
        if (existing.status !== "QUOTED") throw new Error("QUOTE_NOT_AVAILABLE");
        const changed = await tx.customFashionRequest.updateMany({
          where: { id, customerId: access.user.id, status: "QUOTED", convertedOrderId: null },
          data: { status: "DECLINED", respondedAt: new Date() },
        });
        if (changed.count !== 1) throw new Error("QUOTE_ALREADY_PROCESSED");
        const admins = await tx.user.findMany({ where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true }, select: { id: true } });
        if (admins.length) await tx.adminNotification.createMany({
          data: admins.map(admin => ({
            userId: admin.id, eventKey: "CUSTOM_FASHION_RESPONSE:" + id, category: "orders",
            title: "Customer declined a custom quotation",
            message: existing.requestNumber + " · " + existing.product.name, href: "/admin/custom-requests",
          })), skipDuplicates: true,
        });
        return { request: { id, requestNumber: existing.requestNumber, status: "DECLINED" } };
      }

      if (existing.status === "ACCEPTED" && existing.convertedOrderId) {
        const order = await tx.order.findUnique({ where: { id: existing.convertedOrderId }, select: { id: true, orderNumber: true, status: true, paymentStatus: true, total: true } });
        return { request: { id, requestNumber: existing.requestNumber, status: "ACCEPTED", convertedOrderId: existing.convertedOrderId }, order: order ? { ...order, total: order.total.toString() } : null, replayed: true };
      }
      if (existing.status !== "QUOTED" || !existing.quoteAmount) throw new Error("QUOTE_NOT_AVAILABLE");
      if (!process.env.BANK_ACCOUNT_ENCRYPTION_KEY) throw new Error("PAYMENT_ACCOUNT_NOT_CONFIGURED");

      const address = await tx.customerAddress.findFirst({
        where: { userId: access.user.id },
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      });
      if (!address) throw new Error("DELIVERY_ADDRESS_REQUIRED");

      const matchingLocations = await tx.shippingZoneLocation.findMany({
        where: {
          state: { equals: address.state, mode: "insensitive" },
          OR: [{ city: { equals: address.city, mode: "insensitive" } }, { city: null }],
        },
        include: { zone: { include: { rates: { where: { isActive: true } } } } },
      });
      const rates = matchingLocations.filter(location => location.zone.isActive).flatMap(location => location.zone.rates);
      const uniqueRates = [...new Map(rates.map(rate => [rate.id, rate])).values()];
      if (uniqueRates.length !== 1) throw new Error(uniqueRates.length ? "DELIVERY_RATE_AMBIGUOUS" : "DELIVERY_NOT_CONFIGURED");
      const shippingRate = uniqueRates[0];

      const bankAccounts = await tx.bankAccount.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" } });
      if (bankAccounts.length !== 1) throw new Error(bankAccounts.length ? "PAYMENT_ACCOUNT_AMBIGUOUS" : "PAYMENT_ACCOUNT_NOT_CONFIGURED");
      const bankAccount = bankAccounts[0];
      try { decryptBankAccountNumber(bankAccount.accountNumberEncrypted); }
      catch { throw new Error("BANK_ACCOUNT_ENCRYPTION_INVALID"); }

      const subtotal = new Prisma.Decimal(existing.quoteAmount);
      const total = subtotal.add(shippingRate.fee);
      const orderNumber = "CTS-" + new Date().toISOString().slice(0, 10).replaceAll("-", "") + "-" + randomBytes(4).toString("hex").toUpperCase();
      const order = await tx.order.create({
        data: {
          orderNumber,
          customerId: access.user.id,
          customerAddressId: address.id,
          shippingRateId: shippingRate.id,
          status: "AWAITING_PAYMENT",
          paymentStatus: "UNPAID",
          currency: "NGN",
          subtotal,
          shippingFee: shippingRate.fee,
          discountTotal: 0,
          total,
          recipientName: address.recipientName,
          recipientPhone: address.phone,
          deliveryState: address.state,
          deliveryCity: address.city,
          deliveryLocality: address.locality,
          deliveryAddress: address.streetAddress,
          deliveryLandmark: address.landmark,
          customerNote: "Custom fashion request " + existing.requestNumber + ". " + (existing.customerNote || ""),
          items: {
            create: {
              productId: existing.productId,
              variantId: null,
              productName: existing.product.name,
              productSlug: existing.product.slug,
              sku: "CUSTOM-" + existing.requestNumber,
              size: "Custom",
              colour: "As requested",
              quantity: 1,
              unitPrice: subtotal,
              lineTotal: subtotal,
              productionJob: {
                create: {
                  method: existing.method,
                  quoteStatus: "ACCEPTED",
                  productionStatus: "AWAITING_REVIEW",
                  customizationSnapshot: existing.selectedOptions,
                  measurementSnapshot: existing.measurementData || Prisma.JsonNull,
                  customerRequest: existing.customerNote,
                  quoteAmount: subtotal,
                  quoteNote: existing.quoteNote,
                  quotedAt: existing.quotedAt,
                  acceptedAt: new Date(),
                },
              },
            },
          },
          statusHistory: { create: { fromStatus: null, toStatus: "AWAITING_PAYMENT", note: "Custom design quotation accepted. Awaiting bank transfer." } },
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
        select: { id: true, orderNumber: true, status: true, paymentStatus: true, total: true },
      });

      const changed = await tx.customFashionRequest.updateMany({
        where: { id, customerId: access.user.id, status: "QUOTED", convertedOrderId: null },
        data: { status: "ACCEPTED", respondedAt: new Date(), convertedOrderId: order.id },
      });
      if (changed.count !== 1) throw new Error("QUOTE_ALREADY_PROCESSED");

      await tx.customerNotification.create({
        data: {
          userId: access.user.id, channel: "IN_APP", subject: "Your custom order is ready for payment",
          message: "Your quotation for " + existing.product.name + " has been accepted and order " + orderNumber + " is ready. Review the order to complete payment.",
          status: "QUEUED",
        },
      });
      const admins = await tx.user.findMany({ where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true }, select: { id: true } });
      if (admins.length) await tx.adminNotification.createMany({
        data: admins.map(admin => ({
          userId: admin.id, eventKey: "CUSTOM_FASHION_CONVERTED:" + id, category: "orders",
          title: "Custom quotation accepted and order created",
          message: orderNumber + " · " + existing.product.name, href: "/admin/orders",
        })), skipDuplicates: true,
      });

      return { request: { id, requestNumber: existing.requestNumber, status: "ACCEPTED", convertedOrderId: order.id }, order: { ...order, total: order.total.toString() } };
    });

    return reply(result);
  } catch (error) {
    const known = {
      CUSTOM_REQUEST_NOT_FOUND: [404, "This custom request could not be found."],
      QUOTE_NOT_AVAILABLE: [409, "This quotation is no longer available to respond to."],
      QUOTE_ALREADY_PROCESSED: [409, "This quotation has already been processed. Refresh your account to see the latest status."],
      DELIVERY_ADDRESS_REQUIRED: [409, "Add a delivery address to your account before accepting this quotation."],
      DELIVERY_NOT_CONFIGURED: [409, "Delivery is not configured for your saved address. Contact CroppTech before accepting this quotation."],
      DELIVERY_RATE_AMBIGUOUS: [409, "The delivery fee for your saved address needs store review. Please contact CroppTech."],
      PAYMENT_ACCOUNT_NOT_CONFIGURED: [503, "The store payment account is not configured yet. Please try again later."],
      PAYMENT_ACCOUNT_AMBIGUOUS: [503, "The store payment settings need review. Please contact CroppTech."],
      BANK_ACCOUNT_ENCRYPTION_INVALID: [503, "The store payment account is not configured correctly. Please contact CroppTech."],
    };
    if (known[error?.message]) return reply({ error: known[error.message][1] }, known[error.message][0]);
    console.error("Customer quotation response failed:", error);
    return reply({ error: "Your response could not be saved. Please try again." }, 500);
  }
}

export async function POST(request) {
  const access = await requireAppRole(["CUSTOMER"]);
  if (access.status !== 200) return reply({ error: access.status === 401 ? "Sign in to submit a custom design request." : "Your account cannot submit this request." }, access.status);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ error: "Invalid custom design request." }, 400);

  const productId = clean(body.productId, 80);
  const method = ["MADE_TO_ORDER", "MADE_TO_MEASURE", "BESPOKE_REQUEST"].includes(body.method) ? body.method : "BESPOKE_REQUEST";
  const note = clean(body.customerNote, 3000);
  const unit = body.measurementUnit === "IN" ? "IN" : "CM";
  const measurements = validMeasurements(body.measurements);
  if (measurements === undefined) return reply({ error: "Check your measurements. Enter positive numbers only." }, 400);
  const options = body.selectedOptions && typeof body.selectedOptions === "object" && !Array.isArray(body.selectedOptions)
    ? body.selectedOptions : {};
  const entries = Object.entries(options);
  if (entries.length > 30) return reply({ error: "Please reduce the number of customisation choices." }, 400);
  const safeOptions = {};
  for (const [key, value] of entries) {
    const label = clean(key, 60);
    if (!label) return reply({ error: "One of your customisation choices is invalid." }, 400);
    if (Array.isArray(value)) {
      if (value.length > 30 || value.some(item => typeof item !== "string")) return reply({ error: "One of your customisation choices is invalid." }, 400);
      safeOptions[label] = value.map(item => clean(item, 250)).filter(Boolean);
    } else if (["string", "number", "boolean"].includes(typeof value)) {
      safeOptions[label] = typeof value === "string" ? clean(value, 250) : value;
    } else return reply({ error: "One of your customisation choices is invalid." }, 400);
  }
  if (!productId) return reply({ error: "The selected design could not be identified. Return to the product and try again." }, 400);
  if (!Object.keys(safeOptions).length && !note && !measurements) return reply({ error: "Tell us at least one change or preference for this design." }, 400);

  try {
    const product = await prisma.product.findFirst({
      where: { id: productId, status: "ACTIVE" },
      select: { id: true, name: true, slug: true, supportsMadeToMeasure: true, supportsMadeToOrder: true, supportsBespoke: true, customizationOptions: { where: { isActive: true }, select: { key: true, label: true, type: true, configuration: true, isRequired: true } } },
    });
    if (!product) return reply({ error: "This design is no longer available." }, 404);
    if (method === "MADE_TO_MEASURE" && !product.supportsMadeToMeasure) return reply({ error: "Made-to-measure is not available for this design." }, 400);
    if (method === "MADE_TO_ORDER" && !product.supportsMadeToOrder) return reply({ error: "Made-to-order is not available for this design." }, 400);
    if (method === "BESPOKE_REQUEST" && !product.supportsBespoke) return reply({ error: "Bespoke requests are not available for this design." }, 400);
    if (measurements && method !== "MADE_TO_MEASURE") return reply({ error: "Measurements can only be submitted for a made-to-measure request." }, 400);
    const configured = new Map(product.customizationOptions.map(option => [option.key, option]));
    for (const option of product.customizationOptions) {
      const value = safeOptions[option.key];
      if (option.isRequired && (value === undefined || value === "" || (Array.isArray(value) && !value.length))) return reply({ error: "Please complete the required option: " + option.label + "." }, 400);
      if (value === undefined) continue;
      const choices = Array.isArray(option.configuration?.choices) ? option.configuration.choices : [];
      if (option.type === "SINGLE_SELECT" && (typeof value !== "string" || !choices.includes(value))) return reply({ error: "Choose a valid option for " + option.label + "." }, 400);
      if (option.type === "MULTI_SELECT" && (!Array.isArray(value) || value.some(item => !choices.includes(item)))) return reply({ error: "Choose valid options for " + option.label + "." }, 400);
      if (option.type === "NUMBER" && (typeof value !== "number" && (typeof value !== "string" || !Number.isFinite(Number(value))))) return reply({ error: "Enter a valid number for " + option.label + "." }, 400);
      if (option.type === "TEXT" && typeof value !== "string") return reply({ error: "Enter text for " + option.label + "." }, 400);
    }
    for (const key of Object.keys(safeOptions)) if (!["colour", "fabric", "fit", "changes"].includes(key) && !configured.has(key)) return reply({ error: "One of your customisation options is no longer available. Refresh the page and try again." }, 400);

    const requestNumber = "CF-" + new Date().toISOString().slice(0, 10).replaceAll("-", "") + "-" + randomBytes(3).toString("hex").toUpperCase();
    const created = await prisma.$transaction(async (tx) => {
      const customRequest = await tx.customFashionRequest.create({
        data: {
          requestNumber,
          customerId: access.user.id,
          productId: product.id,
          method,
          selectedOptions: safeOptions,
          measurementData: measurements || undefined,
          measurementUnit: measurements ? unit : null,
          customerNote: note || null,
        },
        select: { id: true, requestNumber: true, status: true, createdAt: true },
      });
      const admins = await tx.user.findMany({ where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true }, select: { id: true } });
      if (admins.length) {
        await tx.adminNotification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            eventKey: "CUSTOM_FASHION_REQUEST:" + customRequest.id,
            category: "orders",
            title: "New custom design request",
            message: customRequest.requestNumber + " · " + product.name,
            href: "/admin/custom-requests",
          })),
          skipDuplicates: true,
        });
      }
      return customRequest;
    });
    return reply({ request: { ...created, productName: product.name } }, 201);
  } catch (error) {
    console.error("Custom fashion request could not be created:", error);
    return reply({ error: "Your custom design request could not be submitted. Please try again." }, 500);
  }
}
