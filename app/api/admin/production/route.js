import { requireAppRole } from "../../../../lib/auth/user";
import { prisma } from "../../../../lib/db";

const roles = ["ADMIN", "SUPER_ADMIN"];
const statuses = ["AWAITING_REVIEW", "AWAITING_QUOTE", "AWAITING_CUSTOMER_APPROVAL", "CONFIRMED", "IN_PROGRESS", "QUALITY_CHECK", "READY_FOR_DISPATCH", "DISPATCHED", "DELIVERED", "CANCELLED"];
const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const access = await requireAppRole(roles);
  if (access.status !== 200) return reply({ error: "You are not authorised to view production jobs." }, access.status);
  try {
    const jobs = await prisma.productionJob.findMany({
      orderBy: { updatedAt: "desc" },
      take: 150,
      include: {
        orderItem: {
          include: {
            order: { select: { id: true, orderNumber: true, status: true, paymentStatus: true, customer: { select: { fullName: true, email: true, phone: true } } } },
            product: { select: { name: true, slug: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { secureUrl: true } } } },
          },
        },
      },
    });
    return reply({ jobs: jobs.map(job => ({
      ...job,
      quoteAmount: job.quoteAmount?.toString() || null,
      targetCompletionAt: job.targetCompletionAt?.toISOString() || null,
      completedAt: job.completedAt?.toISOString() || null,
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
    })) });
  } catch (error) {
    console.error("Production jobs could not be loaded:", error);
    return reply({ error: "Production tracking is temporarily unavailable." }, 500);
  }
}

export async function PATCH(request) {
  const access = await requireAppRole(roles);
  if (access.status !== 200) return reply({ error: "You are not authorised to update production jobs." }, access.status);
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const productionStatus = body?.productionStatus;
  const internalNotes = typeof body?.internalNotes === "string" ? body.internalNotes.trim().slice(0, 4000) : "";
  const targetCompletionAt = body?.targetCompletionAt ? new Date(body.targetCompletionAt) : null;
  if (!id || !statuses.includes(productionStatus)) return reply({ error: "Choose a valid production status." }, 400);
  if (body?.targetCompletionAt && Number.isNaN(targetCompletionAt.getTime())) return reply({ error: "Enter a valid target completion date." }, 400);
  try {
    const existing = await prisma.productionJob.findUnique({ where: { id }, include: { orderItem: { include: { order: true } } } });
    if (!existing) return reply({ error: "Production job not found." }, 404);
    const updated = await prisma.$transaction(async tx => {
      const job = await tx.productionJob.update({
        where: { id },
        data: {
          productionStatus,
          internalNotes: internalNotes || null,
          targetCompletionAt,
          completedAt: productionStatus === "DELIVERED" ? new Date() : productionStatus === "CANCELLED" ? existing.completedAt : null,
        },
        select: { id: true, productionStatus: true, internalNotes: true, targetCompletionAt: true, completedAt: true },
      });
      if (existing.productionStatus !== productionStatus) {
        await tx.adminAuditLog.create({
          data: {
            actorId: access.user.id,
            action: "PRODUCTION_STATUS_UPDATED",
            entityType: "ProductionJob",
            entityId: id,
            metadata: { orderNumber: existing.orderItem.order.orderNumber, from: existing.productionStatus, to: productionStatus },
          },
        });
        await tx.customerNotification.create({
          data: {
            userId: existing.orderItem.order.customerId,
            channel: "IN_APP",
            subject: "Update on your custom fashion order",
            message: "Your custom fashion order " + existing.orderItem.order.orderNumber + " is now " + productionStatus.toLowerCase().replaceAll("_", " ") + ".",
            status: "QUEUED",
          },
        });
      }
      return job;
    });
    return reply({ job: { ...updated, targetCompletionAt: updated.targetCompletionAt?.toISOString() || null, completedAt: updated.completedAt?.toISOString() || null } });
  } catch (error) {
    console.error("Production job update failed:", error);
    return reply({ error: "The production update could not be saved." }, 500);
  }
}
