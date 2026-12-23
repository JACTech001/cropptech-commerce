import { randomBytes } from "node:crypto";
import { requireAppRole } from "../../../../../lib/auth/user";
import { prisma } from "../../../../../lib/db";
import { initializePaystack, verifyPaystackTransaction, completePaystackPayment } from "../../../../../lib/paystack";

const fail = (message, status) => Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(_request, { params }) {
  const access = await requireAppRole(["CUSTOMER"]);
  if (access.status !== 200) return fail("Sign in to continue to payment.", access.status);
  const { orderNumber } = await params;
  const order = await prisma.order.findFirst({
    where: { orderNumber, customerId: access.user.id },
    include: { payment: true, customer: true },
  });
  if (!order?.payment || order.payment.gatewayProvider !== "PAYSTACK") return fail("This order is not configured for Paystack payment.", 404);
  if (order.payment.status === "PAID" || order.paymentStatus === "PAID") return fail("This order has already been paid.", 409);
  if (["CANCELLED", "EXPIRED", "DELIVERED"].includes(order.status)) return fail("This order is no longer available for payment.", 409);
  if (!process.env.PAYSTACK_SECRET_KEY) return fail("Online payment is temporarily unavailable. Please contact the store.", 503);

  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://cropptech-stores.vercel.app").replace(/\/$/, "");
  try {
    if (order.payment.gatewayReference && order.payment.gatewayAuthorizationUrl) {
      const previous = await verifyPaystackTransaction(order.payment.gatewayReference);
      if (previous.status === "success") {
        await completePaystackPayment(order.payment.gatewayReference);
        return fail("This order has already been paid. Refresh the order page to see the confirmation.", 409);
      }
      if (["pending", "ongoing", "processing"].includes(previous.status)) {
        return Response.json({ authorizationUrl: order.payment.gatewayAuthorizationUrl }, { headers: { "Cache-Control": "no-store" } });
      }
    }
    const reference = "CTS-" + order.orderNumber + "-" + randomBytes(8).toString("hex").toUpperCase();
    const initialized = await initializePaystack({
      email: order.customer.email,
      amountKobo: Math.round(Number(order.payment.amountDue) * 100),
      reference,
      callbackUrl: baseUrl + "/api/payments/paystack/callback",
      orderNumber: order.orderNumber,
      customerId: access.user.id,
    });
    await prisma.payment.update({
      where: { id: order.payment.id },
      data: { gatewayProvider: "PAYSTACK", gatewayReference: reference, gatewayAuthorizationUrl: initialized.authorization_url },
    });
    return Response.json({ authorizationUrl: initialized.authorization_url }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Paystack initialization failed:", error);
    return fail(error?.message === "PAYSTACK_NOT_CONFIGURED" ? "Online payment is not configured yet." : "We could not start Paystack checkout. Please try again.", 502);
  }
}
