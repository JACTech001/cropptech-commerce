import { requireAppRole } from "../../../../lib/auth/user";
import { prisma } from "../../../../lib/db";

const roles = ["ADMIN", "SUPER_ADMIN"];
const transitions = {
  AWAITING_REVIEW: ["AWAITING_QUOTE", "CONFIRMED", "CANCELLED"],
  AWAITING_QUOTE: ["AWAITING_CUSTOMER_APPROVAL", "CANCELLED"],
  AWAITING_CUSTOMER_APPROVAL: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["QUALITY_CHECK", "CANCELLED"],
  QUALITY_CHECK: ["IN_PROGRESS", "READY_FOR_DISPATCH", "CANCELLED"],
  READY_FOR_DISPATCH: ["DISPATCHED", "CANCELLED"],
  DISPATCHED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};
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
  const expectedStatus = typeof body?.expectedStatus === "string" ? body.expectedStatus : "";
  const expectedUpdatedAt = typeof body?.expectedUpdatedAt === "string" ? new Date(body.expectedUpdatedAt) : null;
  const productionStatus = body?.productionStatus;
  const internalNotes = typeof body?.internalNotes === "string" ? body.internalNotes.trim().slice(0, 4000) : "";
  const targetCompletionAt = body?.targetCompletionAt ? new Date(body.targetCompletionAt) : null;

  if (!id || !transitions[expectedStatus] || !expectedUpdatedAt || Number.isNaN(expectedUpdatedAt.getTime())) {
    return reply({ error: "This production record is out of date. Refresh the page and try again." }, 400);
  }
  if (productionStatus !== expectedStatus && !transitions[expectedStatus].includes(productionStatus)) {
    return reply({ error: "That production stage is not a valid next step. Refresh the record and choose an available stage." }, 409);
  }
  if (body?.targetCompletionAt && Number.isNaN(targetCompletionAt.getTime())) return reply({ error: "Enter a valid target completion date." }, 400);

  try {
    const updated = await prisma.$transaction(async tx => {
      const existing = await tx.productionJob.findUnique({
        where: { id },
        include: { orderItem: { include: { order: true } } },
      });
      if (!existing) throw new Error("PRODUCTION_JOB_NOT_FOUND");

      const claimed = await tx.productionJob.updateMany({
        where: { id, productionStatus: expectedStatus, updatedAt: expectedUpdatedAt },
        data: {
          productionStatus,
          internalNotes: internalNotes || null,
          targetCompletionAt,
          completedAt: productionStatus === "DELIVERED"
            ? (existing.productionStatus === "DELIVERED" ? existing.completedAt : new Date())
            : productionStatus === "CANCELLED" ? existing.completedAt : null,
        },
      });
      if (claimed.count !== 1) throw new Error("PRODUCTION_JOB_CHANGED");

      const job = await tx.productionJob.findUnique({
        where: { id },
        select: { id: true, productionStatus: true, internalNotes: true, targetCompletionAt: true, completedAt: true, updatedAt: true },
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
    }, { isolationLevel: "Serializable" });

    return reply({ job: {
      ...updated,
      targetCompletionAt: updated.targetCompletionAt?.toISOString() || null,
      completedAt: updated.completedAt?.toISOString() || null,
      updatedAt: updated.updatedAt.toISOString(),
    } });
  } catch (error) {
    if (error?.message === "PRODUCTION_JOB_NOT_FOUND") return reply({ error: "Production job not found." }, 404);
    if (error?.message === "PRODUCTION_JOB_CHANGED" || error?.code === "P2034") {
      return reply({ error: "Another admin has updated this production job. Refresh it before saving again." }, 409);
    }
    console.error("Production job update failed:", error);
    return reply({ error: "The production update could not be saved." }, 500);
  }
}
