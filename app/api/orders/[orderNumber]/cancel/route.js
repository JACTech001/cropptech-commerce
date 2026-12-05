import { createHash } from "node:crypto";
import { requireAppRole } from "../../../../../lib/auth/user";
import { prisma } from "../../../../../lib/db";
import { canCustomerCancelOrder } from "../../../../../lib/order-cancellation.js";

const fail = (message, status) => Response.json(
  { error: message },
  { status, headers: { "Cache-Control": "no-store" } }
);

export async function POST(request, { params }) {
  const access = await requireAppRole(["CUSTOMER"]);
  if (access.status !== 200) return fail("Sign in to cancel your order.", access.status);

  const { orderNumber } = await params;
  const idempotencyKey = request.headers.get("idempotency-key") || "";
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(idempotencyKey)) {
    return fail("Cancellation session expired. Refresh the order page and try again.", 400);
  }

  const scope = "CUSTOMER_ORDER_CANCEL:" + orderNumber;
  const requestHash = createHash("sha256").update(orderNumber).digest("hex");
  const existing = await prisma.idempotencyRecord.findUnique({
    where: { customerId_scope_key: { customerId: access.user.id, scope, key: idempotencyKey } },
  });
  if (existing) {
    if (existing.requestHash !== requestHash) return fail("This cancellation key was already used for a different request.", 409);
    if (existing.response) return Response.json(existing.response, { headers: { "Cache-Control": "no-store", "Idempotency-Replayed": "true" } });
    return fail("Your cancellation is still being processed. Refresh the order page to check its status.", 409);
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.idempotencyRecord.create({
        data: { customerId: access.user.id, scope, key: idempotencyKey, requestHash },
      });

      const order = await tx.order.findFirst({
        where: { orderNumber, customerId: access.user.id },
        include: { payment: { include: { submissions: { select: { id: true } } } } },
      });
      if (!order) throw new Error("ORDER_NOT_FOUND");
      if (!canCustomerCancelOrder(order)) {
        throw new Error(order.payment?.submissions?.length ? "PAYMENT_EVIDENCE_EXISTS" : "ORDER_NOT_CANCELLABLE");
      }

      const changed = await tx.order.updateMany({
        where: {
          id: order.id,
          customerId: access.user.id,
          status: "AWAITING_PAYMENT",
          paymentStatus: "UNPAID",
        },
        data: { status: "CANCELLED", paymentStatus: "EXPIRED" },
      });
      if (changed.count !== 1) throw new Error("ORDER_NOT_CANCELLABLE");

      const paymentChanged = await tx.payment.updateMany({
        where: { id: order.payment.id, status: "UNPAID" },
        data: { status: "EXPIRED" },
      });
      if (paymentChanged.count !== 1) throw new Error("PAYMENT_EVIDENCE_EXISTS");

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: "AWAITING_PAYMENT",
          toStatus: "CANCELLED",
          changedById: access.user.id,
          note: "Customer cancelled the order before submitting payment evidence.",
        },
      });

      await tx.adminAuditLog.create({
        data: {
          actorId: access.user.id,
          action: "CUSTOMER_ORDER_CANCELLED",
          entityType: "Order",
          entityId: order.id,
          metadata: { orderNumber, reason: "Customer cancellation before payment evidence submission." },
        },
      });

      await tx.customerNotification.create({
        data: {
          userId: access.user.id,
          channel: "IN_APP",
          subject: "Order cancelled",
          message: "Your order " + orderNumber + " has been cancelled successfully.",
          status: "QUEUED",
        },
      });

      const admins = await tx.user.findMany({
        where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true },
        select: { id: true },
      });
      if (admins.length) {
        await tx.adminNotification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            eventKey: "CUSTOMER_ORDER_CANCELLED:" + order.id,
            category: "orders",
            title: "Customer cancelled an unpaid order",
            message: orderNumber + " was cancelled before payment evidence was submitted.",
            href: "/admin/orders",
          })),
          skipDuplicates: true,
        });
      }

      const response = { message: "Your unpaid order has been cancelled.", orderNumber, status: "CANCELLED" };
      await tx.idempotencyRecord.update({
        where: { customerId_scope_key: { customerId: access.user.id, scope, key: idempotencyKey } },
        data: { response },
      });
      return response;
    }, { isolationLevel: "Serializable" });

    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error?.code === "P2002" || error?.code === "P2034") {
      const replay = await prisma.idempotencyRecord.findUnique({
        where: { customerId_scope_key: { customerId: access.user.id, scope, key: idempotencyKey } },
      });
      if (replay?.requestHash === requestHash && replay.response) {
        return Response.json(replay.response, { headers: { "Cache-Control": "no-store", "Idempotency-Replayed": "true" } });
      }
      if (error?.code === "P2034") return fail("Payment or order activity changed at the same time. Refresh the order and check its status.", 409);
      if (error?.code === "P2002") return fail("This cancellation is already being processed. Refresh the order and check its status.", 409);
    }
    const known = {
      ORDER_NOT_FOUND: [404, "Order not found."],
      ORDER_NOT_CANCELLABLE: [409, "Only an unpaid order with no submitted payment evidence can be cancelled."],
      PAYMENT_EVIDENCE_EXISTS: [409, "This order cannot be cancelled because payment evidence has already been submitted."],
    };
    const mapped = known[error?.message];
    if (mapped) return fail(mapped[1], mapped[0]);
    console.error("Customer order cancellation failed:", error);
    return fail("We could not cancel this order. Refresh the page and try again.", 500);
  }
}
