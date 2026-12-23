import { isValidPaystackWebhook, completePaystackPayment } from "../../../../../lib/paystack";

export const runtime = "nodejs";

export async function POST(request) {
  const rawBody = await request.text();
  if (!isValidPaystackWebhook(rawBody, request.headers)) {
    return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
  }
  let event;
  try { event = JSON.parse(rawBody); } catch { return Response.json({ error: "Invalid webhook payload." }, { status: 400 }); }
  if (event?.event !== "charge.success" || !event?.data?.reference) {
    return Response.json({ received: true }, { status: 200 });
  }
  try {
    await completePaystackPayment(String(event.data.reference));
    return Response.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error("Paystack webhook processing failed:", error);
    return Response.json({ error: "Payment verification could not be completed." }, { status: 500 });
  }
}
