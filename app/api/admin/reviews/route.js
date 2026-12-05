import { requireAppRole } from "../../../../lib/auth/user";
import { prisma } from "../../../../lib/db";

const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const access = await requireAppRole(["ADMIN", "SUPER_ADMIN"]);
  if (access.status !== 200) return reply({ error: "You are not authorised to manage reviews." }, access.status);
  const reviews = await prisma.customerReview.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 200,
    include: {
      customer: { select: { fullName: true, email: true } },
      product: { select: { name: true, slug: true } },
      order: { select: { orderNumber: true, status: true } },
    },
  });
  return reply({ reviews });
}

export async function PATCH(request) {
  const access = await requireAppRole(["ADMIN", "SUPER_ADMIN"]);
  if (access.status !== 200) return reply({ error: "You are not authorised to moderate reviews." }, access.status);
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const status = body?.status;
  if (!id || !["PUBLISHED", "HIDDEN"].includes(status)) return reply({ error: "Choose a review and a valid moderation action." }, 400);
  const existing = await prisma.customerReview.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!existing) return reply({ error: "Review not found." }, 404);
  const review = await prisma.customerReview.update({
    where: { id },
    data: { status, moderatedAt: new Date(), moderatedBy: access.user.id, publishedAt: status === "PUBLISHED" ? new Date() : null },
    select: { id: true, status: true },
  });
  await prisma.adminAuditLog.create({
    data: { actorId: access.user.id, action: status === "PUBLISHED" ? "CUSTOMER_REVIEW_PUBLISHED" : "CUSTOMER_REVIEW_HIDDEN", entityType: "CustomerReview", entityId: id, metadata: { previousStatus: existing.status, status } },
  });
  return reply({ review, message: status === "PUBLISHED" ? "Review published." : "Review hidden." });
}

export async function DELETE(request) {
  const access = await requireAppRole(["ADMIN", "SUPER_ADMIN"]);
  if (access.status !== 200) return reply({ error: "You are not authorised to remove reviews." }, access.status);
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) return reply({ error: "A review ID is required." }, 400);
  const existing = await prisma.customerReview.findUnique({ where: { id }, select: { id: true, status: true, reviewType: true } });
  if (!existing) return reply({ error: "Review not found." }, 404);
  await prisma.$transaction([
    prisma.adminAuditLog.create({ data: { actorId: access.user.id, action: "CUSTOMER_REVIEW_REMOVED", entityType: "CustomerReview", entityId: id, metadata: { previousStatus: existing.status, reviewType: existing.reviewType } } }),
    prisma.customerReview.delete({ where: { id } }),
  ]);
  return reply({ message: "Review removed." });
}
