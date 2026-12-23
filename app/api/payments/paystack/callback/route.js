import { NextResponse } from "next/server";
import { completePaystackPayment } from "../../../../../lib/paystack";

export async function GET(request) {
  const reference = request.nextUrl.searchParams.get("reference") || "";
  let destination = "/account/orders";
  try {
    const result = await completePaystackPayment(reference);
    destination = "/orders/" + encodeURIComponent(result.orderNumber) + "?payment=success";
  } catch (error) {
    console.error("Paystack callback verification failed:", error);
    const safeReference = /^[A-Za-z0-9.=_-]{8,100}$/.test(reference) ? reference : "";
    if (safeReference) {
      const { prisma } = await import("../../../../../lib/db");
      const payment = await prisma.payment.findFirst({ where: { gatewayReference: safeReference }, select: { order: { select: { orderNumber: true } } } });
      if (payment?.order?.orderNumber) destination = "/orders/" + encodeURIComponent(payment.order.orderNumber) + "?payment=verification-pending";
    }
  }
  return NextResponse.redirect(new URL(destination, request.url));
}
