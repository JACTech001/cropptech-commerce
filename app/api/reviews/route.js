import { randomUUID } from "node:crypto";
import { requireAppRole } from "../../../lib/auth/user";
import { prisma } from "../../../lib/db";

const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const clean = (value, max = 1000) => typeof value === "string" ? value.trim().slice(0, max) : "";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") === "STORE" ? "STORE" : "PRODUCT";
  const productId = clean(searchParams.get("productId"), 100);
  if (type === "PRODUCT" && !productId) return reply({ error: "A product is required." }, 400);
  const where = { reviewType: type, status: "PUBLISHED", ...(type === "PRODUCT" ? { productId } : {}) };
  const [reviews, aggregate, count] = await Promise.all([
    prisma.customerReview.findMany({
      where, orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }], take: 30,
      select: { id: true, rating: true, title: true, comment: true, publishedAt: true, createdAt: true, customer: { select: { fullName: true, firstName: true } } },
    }),
    prisma.customerReview.aggregate({ where, _avg: { rating: true } }),
    prisma.customerReview.count({ where }),
  ]);
  return reply({ reviews: reviews.map((item) => ({
    id: item.id, rating: item.rating, title: item.title, comment: item.comment,
    customerName: item.customer.fullName || item.customer.firstName || "CroppTech customer",
    date: (item.publishedAt || item.createdAt).toISOString(),
    verifiedPurchase: true,
  })), averageRating: aggregate._avg.rating ? Number(aggregate._avg.rating.toFixed(1)) : 0, reviewCount: count });
}

export async function POST(request) {
  const access = await requireAppRole(["CUSTOMER"]);
  if (access.status !== 200) return reply({ error: access.status === 401 ? "Sign in to submit a review." : "Your account cannot submit reviews." }, access.status);
  const body = await request.json().catch(() => null);
  const type = body?.type === "STORE" ? "STORE" : "PRODUCT";
  const productId = clean(body?.productId, 100);
  const orderNumber = clean(body?.orderNumber, 80);
  const rating = Number(body?.rating);
  const title = clean(body?.title, 100);
  const comment = clean(body?.comment, 2000);
  if (!orderNumber || !Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 10) {
    return reply({ error: "Enter your order number, choose 1–5 stars and write at least 10 characters." }, 400);
  }
  if (type === "PRODUCT" && !productId) return reply({ error: "Choose a product to review." }, 400);
  try {
    const order = await prisma.order.findFirst({
      where: { orderNumber, customerId: access.user.id, status: "DELIVERED" },
      include: { items: { select: { productId: true } } },
    });
    if (!order) return reply({ error: "Reviews are available after an order has been delivered. Check the order number and try again." }, 403);
    if (type === "PRODUCT" && !order.items.some((item) => item.productId === productId)) {
      return reply({ error: "That product is not part of the delivered order." }, 403);
    }
    const existing = await prisma.customerReview.findFirst({
      where: { customerId: access.user.id, orderId: order.id, reviewType: type, ...(type === "PRODUCT" ? { productId } : {}) },
      select: { id: true },
    });
    if (existing) return reply({ error: "You have already submitted this review for that order." }, 409);
    const review = await prisma.customerReview.create({
      data: { id: randomUUID(), customerId: access.user.id, orderId: order.id, productId: type === "PRODUCT" ? productId : null, reviewType: type, rating, title: title || null, comment, status: "PENDING" },
      select: { id: true, status: true },
    });
    return reply({ review, message: "Thank you. Your review has been submitted for moderation." }, 201);
  } catch (error) {
    if (error?.code === "P2002") return reply({ error: "You have already submitted this review for that order." }, 409);
    console.error("Customer review submission failed:", error);
    return reply({ error: "Your review could not be submitted right now. Please try again." }, 500);
  }
}
