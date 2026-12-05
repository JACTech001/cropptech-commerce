import { requireAppRole } from "../../../../lib/auth/user";
import { prisma } from "../../../../lib/db";

const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const access = await requireAppRole(["ADMIN", "SUPER_ADMIN"]);
  if (access.status !== 200) return reply({ error: "You are not authorised to view custom requests." }, access.status);
  try {
    const requests = await prisma.customFashionRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        customer: { select: { id: true, fullName: true, email: true, phone: true } },
        product: { select: { id: true, name: true, slug: true, productType: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { secureUrl: true } } } },
      },
    });
    return reply({ requests });
  } catch (error) {
    console.error("Custom fashion requests could not be loaded:", error);
    return reply({ error: "Custom requests are temporarily unavailable." }, 500);
  }
}

export async function PATCH(request) {
  const access = await requireAppRole(["ADMIN", "SUPER_ADMIN"]);
  if (access.status !== 200) return reply({ error: "You are not authorised to update custom requests." }, access.status);
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const action = body?.action;
  if (!id || !["ISSUE_QUOTE", "DECLINE"].includes(action)) return reply({ error: "Choose a valid request action." }, 400);

  try {
    const existing = await prisma.customFashionRequest.findUnique({
      where: { id },
      include: { product: { select: { name: true } } },
    });
    if (!existing) return reply({ error: "This custom request could not be found." }, 404);
    if (existing.status !== "PENDING_REVIEW" && existing.status !== "QUOTED") {
      return reply({ error: "This request is no longer awaiting review." }, 409);
    }

    const now = new Date();
    let nextStatus;
    let quoteAmount;
    let quoteNote;
    if (action === "ISSUE_QUOTE") {
      quoteAmount = Number(body.quoteAmount);
      quoteNote = typeof body.quoteNote === "string" ? body.quoteNote.trim().slice(0, 2000) : "";
      if (!Number.isFinite(quoteAmount) || quoteAmount <= 0 || quoteAmount > 100000000) {
        return reply({ error: "Enter a valid quotation amount." }, 400);
      }
      nextStatus = "QUOTED";
    } else {
      quoteNote = typeof body.note === "string" ? body.note.trim().slice(0, 2000) : "";
      nextStatus = "DECLINED";
    }

    const result = await prisma.$transaction(async (tx) => {
      const changed = await tx.customFashionRequest.updateMany({
        where: { id, status: existing.status },
        data: action === "ISSUE_QUOTE"
          ? { status: "QUOTED", quoteAmount, quoteNote: quoteNote || null, quotedAt: now, respondedAt: null }
          : { status: "DECLINED", respondedAt: now, quoteNote: quoteNote || null },
      });
      if (changed.count !== 1) throw new Error("REQUEST_ALREADY_UPDATED");

      const updated = await tx.customFashionRequest.findUnique({
        where: { id },
        select: { id: true, requestNumber: true, status: true, quoteAmount: true },
      });
      await tx.adminAuditLog.create({
        data: {
          actorId: access.user.id,
          action: action === "ISSUE_QUOTE" ? "CUSTOM_REQUEST_QUOTE_ISSUED" : "CUSTOM_REQUEST_DECLINED",
          entityType: "CustomFashionRequest",
          entityId: id,
          metadata: {
            requestNumber: existing.requestNumber,
            fromStatus: existing.status,
            toStatus: nextStatus,
            ...(action === "ISSUE_QUOTE" ? { quoteAmount: quoteAmount.toFixed(2) } : {}),
          },
        },
      });
      await tx.customerNotification.create({
        data: action === "ISSUE_QUOTE"
          ? {
              userId: existing.customerId,
              channel: "IN_APP",
              subject: "Your custom design quotation is ready",
              message: "CroppTech has prepared a quotation for request " + existing.requestNumber + " (" + existing.product.name + "). Review it in your account before deciding whether to proceed.",
              status: "QUEUED",
            }
          : {
              userId: existing.customerId,
              channel: "IN_APP",
              subject: "Update on your custom design request",
              message: "CroppTech has updated request " + existing.requestNumber + ". Please check your account or contact our team if you need clarification.",
              status: "QUEUED",
            },
      });
      return updated;
    }, { isolationLevel: "Serializable" });

    return reply({
      request: {
        ...result,
        ...(result.quoteAmount !== null ? { quoteAmount: result.quoteAmount.toString() } : {}),
      },
    });
  } catch (error) {
    if (error?.message === "REQUEST_ALREADY_UPDATED" || error?.code === "P2034") {
      return reply({ error: "This request was updated in another session. Refresh and try again." }, 409);
    }
    console.error("Custom fashion request could not be updated:", error);
    return reply({ error: "The request could not be updated. Please try again." }, 500);
  }
}
