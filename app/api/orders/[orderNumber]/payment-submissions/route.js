import { createHash } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { Prisma } from "@prisma/client";
import { requireAppRole } from "../../../../../lib/auth/user";
import { prisma } from "../../../../../lib/db";
import { hasValidReceiptSignature } from "../../../../../lib/security/receipt-signature";
import { destroyReceiptIfUnreferenced } from "../../../../../lib/security/receipt-cleanup";

export const runtime = "nodejs";

function error(message, status) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function uploadReceipt(buffer, resourceType) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      folder: "cropptech/payment-receipts",
      resource_type: resourceType,
      type: "authenticated",
      unique_filename: true,
      overwrite: false,
    }, (uploadError, result) => uploadError ? reject(uploadError) : resolve(result));
    stream.end(buffer);
  });
}

export async function POST(request, { params }) {
  const access = await requireAppRole(["CUSTOMER"]);
  if (access.status !== 200) return error("Sign in to submit payment details.", access.status);

  const { orderNumber } = await params;
  const form = await request.formData();
  const accountNameUsed = String(form.get("accountName") || "").trim().slice(0, 120);
  const amountRaw = String(form.get("amountTransferred") || "").trim();
  const bankName = String(form.get("bankName") || "").trim().slice(0, 120);
  const transactionReference = String(form.get("transactionReference") || "").trim().slice(0, 120);
  const customerNote = String(form.get("customerNote") || "").trim().slice(0, 1000);
  const receipt = form.get("receipt");

  if (!accountNameUsed || !bankName || !transactionReference || !/^(?:\d+)(?:\.\d{1,2})?$/.test(amountRaw) || Number(amountRaw) <= 0) {
    return error("Complete the account name, amount, bank and transaction reference.", 400);
  }
  if (!receipt || typeof receipt.arrayBuffer !== "function" || receipt.size < 1 || receipt.size > 5 * 1024 * 1024) {
    return error("Upload a receipt image or PDF no larger than 5 MB.", 400);
  }
  const mime = receipt.type;
  const resourceType = mime === "application/pdf" ? "raw" : "image";
  const allowed = resourceType === "raw"
    ? ["application/pdf"]
    : ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(mime)) return error("Receipt must be a PDF, JPG, PNG or WEBP file.", 400);

  const idempotencyKey = request.headers.get("idempotency-key") || "";
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(idempotencyKey)) return error("Payment submission session expired. Refresh the page and try again.", 400);
  let buffer;
  try {
    buffer = Buffer.from(await receipt.arrayBuffer());
  } catch {
    return error("We could not read the receipt file. Please choose it again and retry.", 400);
  }
  if (buffer.length < 1 || buffer.length > 5 * 1024 * 1024 || buffer.length !== receipt.size) {
    return error("The receipt file is invalid or exceeds the 5 MB limit.", 400);
  }
  if (!hasValidReceiptSignature(buffer, mime)) {
    return error("The receipt file content does not match its file type. Upload a genuine PDF, JPG, PNG or WEBP file.", 400);
  }
  const receiptHash = createHash("sha256").update(buffer).digest("hex");
  const scope = "CUSTOMER_PAYMENT_SUBMISSION:" + orderNumber;
  const requestHash = createHash("sha256").update(JSON.stringify({
    accountNameUsed, amountRaw, bankName, transactionReference, customerNote, receiptHash,
  })).digest("hex");
  const existingRequest = await prisma.idempotencyRecord.findUnique({
    where: { customerId_scope_key: { customerId: access.user.id, scope, key: idempotencyKey } },
  });
  if (existingRequest) {
    if (existingRequest.requestHash !== requestHash) return error("This payment submission key was already used with different details. Refresh the page and try again.", 409);
    if (existingRequest.response) return Response.json(existingRequest.response, { status: 201, headers: { "Cache-Control": "no-store", "Idempotency-Replayed": "true" } });
    return error("Your payment submission is still being processed. Please check the order before trying again.", 409);
  }

  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return error("Receipt upload is not configured yet. Please contact the store before submitting payment.", 503);
  }

  const order = await prisma.order.findFirst({
    where: { orderNumber, customerId: access.user.id },
    include: { payment: true },
  });
  if (!order?.payment) return error("We could not find this order in your account.", 404);
  if (["CANCELLED", "EXPIRED", "DELIVERED"].includes(order.status) || order.paymentStatus === "PAID") {
    return error("Payment submissions are not available for this order.", 409);
  }

  const existingPending = await prisma.paymentSubmission.findFirst({
    where: { paymentId: order.payment.id, status: "PENDING" },
    select: { id: true },
  });
  if (existingPending) return error("Your previous payment submission is still awaiting review. Please wait for the store's response.", 409);

  let uploaded;
  try {
    uploaded = await uploadReceipt(buffer, resourceType);
  } catch (uploadError) {
    console.error("Receipt upload failed:", uploadError);
    return error("We could not upload your receipt. Please check the file and try again.", 502);
  }

  try {
    const amountTransferred = new Prisma.Decimal(amountRaw);
    const responsePayload = { message: "Your payment details and receipt have been submitted. We will update your order after verification." };
    await prisma.$transaction(async (tx) => {
      await tx.idempotencyRecord.create({
        data: { customerId: access.user.id, scope, key: idempotencyKey, requestHash },
      });
      const currentOrder = await tx.order.findFirst({
        where: { id: order.id, customerId: access.user.id },
        include: { payment: true },
      });
      if (!currentOrder?.payment || ["CANCELLED", "EXPIRED", "DELIVERED"].includes(currentOrder.status) || currentOrder.paymentStatus === "PAID") {
        throw new Error("ORDER_NOT_PAYABLE");
      }
      const pending = await tx.paymentSubmission.findFirst({ where: { paymentId: order.payment.id, status: "PENDING" }, select: { id: true } });
      if (pending) throw new Error("PAYMENT_ALREADY_PENDING");
      const createdSubmission = await tx.paymentSubmission.create({
        data: {
          paymentId: order.payment.id,
          submittedById: access.user.id,
          accountNameUsed,
          amountTransferred,
          bankName,
          transactionReference,
          receiptStorageProvider: "cloudinary",
          receiptStorageKey: resourceType + ":" + (uploaded.format || (resourceType === "raw" ? "pdf" : "jpg")) + ":" + uploaded.public_id,
          customerNote: customerNote || null,
          status: "PENDING",
        },
        select: { id: true },
      });
      const admins = await tx.user.findMany({
        where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true },
        select: { id: true },
      });
      if (admins.length) {
        await tx.adminNotification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            eventKey: "PAYMENT_PENDING:" + createdSubmission.id,
            category: "payment",
            title: "Payment awaiting review",
            message: "A transfer was submitted for order " + order.orderNumber + ".",
            href: "/admin/payments",
          })),
          skipDuplicates: true,
        });
      }
      const orderChanged = await tx.order.updateMany({
        where: {
          id: order.id,
          customerId: access.user.id,
          status: currentOrder.status,
          paymentStatus: currentOrder.paymentStatus,
        },
        data: { status: "PAYMENT_UNDER_REVIEW", paymentStatus: "SUBMITTED" },
      });
      if (orderChanged.count !== 1) throw new Error("ORDER_STATE_CHANGED");
      const paymentChanged = await tx.payment.updateMany({
        where: { id: order.payment.id, status: currentOrder.payment.status },
        data: { status: "SUBMITTED" },
      });
      if (paymentChanged.count !== 1) throw new Error("ORDER_STATE_CHANGED");
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: currentOrder.status,
          toStatus: "PAYMENT_UNDER_REVIEW",
          note: "Customer submitted bank-transfer details for review.",
        },
      });
      await tx.customerNotification.create({
        data: {
          userId: access.user.id,
          channel: "IN_APP",
          subject: "Payment submitted",
          message: `Your transfer details for order ${order.orderNumber} have been received. The store will verify the payment before processing your order.`,
          status: "QUEUED",
        },
      });
      await tx.idempotencyRecord.update({
        where: { customerId_scope_key: { customerId: access.user.id, scope, key: idempotencyKey } },
        data: { response: responsePayload },
      });
    }, { isolationLevel: "Serializable" });
    return Response.json(responsePayload, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (submitError) {
    await destroyReceiptIfUnreferenced({
      prisma,
      uploader: cloudinary.uploader,
      uploaded,
      resourceType,
    });
    if (submitError?.code === "P2002") {
      const replay = await prisma.idempotencyRecord.findUnique({
        where: { customerId_scope_key: { customerId: access.user.id, scope, key: idempotencyKey } },
      });
      if (replay?.requestHash === requestHash && replay.response) {
        return Response.json(replay.response, { status: 201, headers: { "Cache-Control": "no-store", "Idempotency-Replayed": "true" } });
      }
    }
    if (submitError?.message === "ORDER_NOT_PAYABLE") return error("This order is no longer available for payment.", 409);
    if (submitError?.message === "ORDER_STATE_CHANGED" || submitError?.message === "PAYMENT_ALREADY_PENDING" || submitError?.code === "P2034") return error("The order or payment status changed while your submission was being processed. Refresh the order and check its status.", 409);
    if (submitError?.code === "P2002") return error("This bank transaction reference has already been submitted. Check the reference and try again.", 409);
    console.error("Payment submission failed:", submitError);
    return error("We could not save your payment submission. Please try again.", 500);
  }
}
