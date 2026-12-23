import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db";

const stableStringify = (value) => {
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stableStringify(value[key])).join(",") + "}";
  return JSON.stringify(value);
};

export async function initializePaystack({ email, amountKobo, reference, callbackUrl, orderNumber, customerId }) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error("PAYSTACK_NOT_CONFIGURED");
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      amount: String(amountKobo),
      currency: "NGN",
      reference,
      callback_url: callbackUrl,
      channels: ["card", "bank_transfer"],
      metadata: { orderNumber, customerId, integration: "cropptech-commerce" },
    }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.status || !result?.data?.authorization_url || result.data.reference !== reference) {
    throw new Error("PAYSTACK_INITIALIZATION_FAILED");
  }
  return result.data;
}

export async function verifyPaystackTransaction(reference) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error("PAYSTACK_NOT_CONFIGURED");
  const response = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), {
    headers: { Authorization: "Bearer " + secret },
    cache: "no-store",
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.status || !result?.data) throw new Error("PAYSTACK_VERIFICATION_FAILED");
  return result.data;
}

export function isValidPaystackWebhook(rawBody, headers) {
  const secret = process.env.PAYSTACK_WEBHOOK_SECRET;
  const legacySecret = process.env.PAYSTACK_SECRET_KEY;
  const currentHeader = headers.get("paystack-signature");
  const legacyHeader = headers.get("x-paystack-signature");

  if (currentHeader && secret) {
    const parts = currentHeader.split(",");
    const timestamp = parts.find((part) => part.trim().startsWith("t="))?.trim().slice(2);
    const signatures = parts.filter((part) => part.trim().startsWith("v1=")).map((part) => part.trim().slice(3).split(":").at(-1));
    const seconds = Number(timestamp);
    if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300) return false;
    const expected = createHash("sha512");
    const digest = requireHmac(secret, timestamp + "." + rawBody);
    return signatures.some((signature) => safeHexEqual(digest, signature));
  }

  if (legacyHeader && legacySecret) {
    const digest = requireHmac(legacySecret, rawBody);
    return safeHexEqual(digest, legacyHeader);
  }
  return false;
}

function requireHmac(secret, value) {
  // Kept in a tiny helper so both supported Paystack signature formats use identical HMAC handling.
  return createHmacSha512(secret, value);
}

function createHmacSha512(secret, value) {
  return globalThis.__cropptechHmac
    ? globalThis.__cropptechHmac(secret, value)
    : hmacNode(secret, value);
}

function hmacNode(secret, value) {
  // Node's crypto module is imported lazily through the static helper below.
  return createHmacImpl(secret, value);
}

function safeHexEqual(expected, actual) {
  if (typeof actual !== "string" || !/^[0-9a-f]{128}$/i.test(actual) || expected.length !== actual.length) return false;
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(actual, "hex");
  return a.length === b.length && timingSafeEqualImpl(a, b);
}

import { createHmac as createHmacImpl, timingSafeEqual as timingSafeEqualImpl } from "node:crypto";

export async function completePaystackPayment(reference) {
  if (typeof reference !== "string" || !/^[A-Za-z0-9.=_-]{8,100}$/.test(reference)) throw new Error("INVALID_PAYSTACK_REFERENCE");
  const transaction = await verifyPaystackTransaction(reference);
  if (transaction.status !== "success" || transaction.reference !== reference) throw new Error("PAYSTACK_PAYMENT_NOT_SUCCESSFUL");

  const payment = await prisma.payment.findFirst({
    where: { gatewayProvider: "PAYSTACK", gatewayReference: reference },
    include: { order: { include: { customer: true, items: true } } },
  });
  if (!payment) throw new Error("PAYSTACK_PAYMENT_NOT_FOUND");
  const expectedAmount = Math.round(Number(payment.amountDue) * 100);
  if (!Number.isSafeInteger(expectedAmount) || Number(transaction.amount) !== expectedAmount || transaction.currency !== payment.currency) {
    throw new Error("PAYSTACK_AMOUNT_MISMATCH");
  }
  if (transaction.metadata?.orderNumber !== payment.order.orderNumber ||
      transaction.metadata?.customerId !== payment.customerId ||
      (transaction.customer?.email && transaction.customer.email.toLowerCase() !== payment.order.customer.email.toLowerCase())) {
    throw new Error("PAYSTACK_METADATA_MISMATCH");
  }

  return prisma.$transaction(async (tx) => {
    const current = await tx.payment.findUnique({ where: { id: payment.id }, include: { order: true } });
    if (!current) throw new Error("PAYSTACK_PAYMENT_NOT_FOUND");
    if (current.status === "PAID") return { orderNumber: payment.order.orderNumber, alreadyPaid: true };
    if (["CANCELLED", "EXPIRED"].includes(current.order.status)) throw new Error("PAYSTACK_ORDER_NOT_PAYABLE");

    const paidAt = transaction.paid_at ? new Date(transaction.paid_at) : new Date();
    await tx.payment.update({
      where: { id: current.id },
      data: {
        status: "PAID",
        amountPaid: current.amountDue,
        gatewayTransactionId: String(transaction.id),
        gatewayChannel: transaction.channel || null,
      },
    });
    if (current.order.status !== "CONFIRMED") {
      await tx.order.update({
        where: { id: current.orderId },
        data: { status: "CONFIRMED", paymentStatus: "PAID" },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: current.orderId,
          fromStatus: current.order.status,
          toStatus: "CONFIRMED",
          note: "Paystack confirmed the full order payment.",
        },
      });
    } else {
      await tx.order.update({ where: { id: current.orderId }, data: { paymentStatus: "PAID" } });
    }
    await tx.stockReservation.updateMany({
      where: { orderId: current.orderId, status: "ACTIVE" },
      data: { status: "CONSUMED" },
    });

    const receiptData = {
      storeName: "CROPPTECH COMMERCE STORE",
      slogan: "BUSINESS MOVES WITH COMMERCE.",
      receiptNumber: "CPS-" + paidAt.getFullYear() + "-" + randomBytes(8).toString("hex").toUpperCase(),
      orderNumber: payment.order.orderNumber,
      issuedAt: paidAt.toISOString(),
      paidAt: paidAt.toISOString(),
      customer: {
        name: payment.order.customer.fullName || [payment.order.customer.firstName, payment.order.customer.lastName].filter(Boolean).join(" ") || payment.order.recipientName,
        email: payment.order.customer.email,
      },
      payment: {
        method: "Paystack",
        bankName: "Paystack",
        transactionReference: reference,
        amountPaid: current.amountDue.toString(),
        currency: current.currency,
      },
      totals: {
        subtotal: payment.order.subtotal.toString(),
        delivery: payment.order.shippingFee.toString(),
        discount: payment.order.discountTotal.toString(),
        total: payment.order.total.toString(),
      },
      items: payment.order.items.map((item) => ({
        name: item.productName, sku: item.sku, size: item.size, colour: item.colour,
        quantity: item.quantity, unitPrice: item.unitPrice.toString(), lineTotal: item.lineTotal.toString(),
      })),
    };
    const snapshotHash = createHash("sha256").update(stableStringify(receiptData)).digest("hex");
    const receipt = await tx.paymentReceipt.findUnique({ where: { paymentId: current.id } });
    if (!receipt) {
      const created = await tx.paymentReceipt.create({
        data: {
          receiptNumber: receiptData.receiptNumber,
          paymentId: current.id,
          orderId: current.orderId,
          receiptData,
          snapshotHash,
          issuedAt: paidAt,
        },
      });
      await tx.adminAuditLog.create({
        data: {
          action: "PAYMENT_RECEIPT_ISSUED",
          entityType: "PaymentReceipt",
          entityId: created.id,
          metadata: { orderNumber: payment.order.orderNumber, receiptNumber: receiptData.receiptNumber, snapshotHash, provider: "PAYSTACK" },
        },
      });
    }
    await tx.adminAuditLog.create({
      data: {
        action: "PAYSTACK_PAYMENT_VERIFIED",
        entityType: "Payment",
        entityId: current.id,
        metadata: { orderNumber: payment.order.orderNumber, reference, transactionId: String(transaction.id), channel: transaction.channel || null },
      },
    });
    await tx.customerNotification.create({
      data: {
        userId: payment.customerId,
        channel: "IN_APP",
        subject: "Payment confirmed",
        message: "Your Paystack payment for order " + payment.order.orderNumber + " has been verified. Your order is confirmed.",
        status: "QUEUED",
      },
    });
    return { orderNumber: payment.order.orderNumber, alreadyPaid: false };
  }, { isolationLevel: "Serializable" });
}
