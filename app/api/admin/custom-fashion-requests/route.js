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
    const existing = await prisma.customFashionRequest.findUnique({ where: { id }, include: { product: { select: { name: true } } } });
    if (!existing) return reply({ error: "This custom request could not be found." }, 404);
    if (existing.status !== "PENDING_REVIEW" && existing.status !== "QUOTED") return reply({ error: "This request is no longer awaiting review." }, 409);

    if (action === "ISSUE_QUOTE") {
      const amount = Number(body.quoteAmount);
      const note = typeof body.quoteNote === "string" ? body.quoteNote.trim().slice(0, 2000) : "";
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) return reply({ error: "Enter a valid quotation amount." }, 400);
      const updated = await prisma.customFashionRequest.update({
        where: { id },
        data: { status: "QUOTED", quoteAmount: amount, quoteNote: note || null, quotedAt: new Date(), respondedAt: null },
        select: { id: true, requestNumber: true, status: true, quoteAmount: true },
      });
      await prisma.customerNotification.create({
        data: { userId: existing.customerId, channel: "IN_APP", subject: "Your custom design quotation is ready", message: "CroppTech has prepared a quotation for request " + existing.requestNumber + " (" + existing.product.name + "). Review it in your account before deciding whether to proceed.", status: "QUEUED" },
      });
      return reply({ request: { ...updated, quoteAmount: updated.quoteAmount.toString() } });
    }

    const updated = await prisma.customFashionRequest.update({ where: { id }, data: { status: "DECLINED", respondedAt: new Date(), quoteNote: typeof body.note === "string" ? body.note.trim().slice(0, 2000) || null : null }, select: { id: true, requestNumber: true, status: true } });
    await prisma.customerNotification.create({
      data: { userId: existing.customerId, channel: "IN_APP", subject: "Update on your custom design request", message: "CroppTech has updated request " + existing.requestNumber + ". Please check your account or contact our team if you need clarification.", status: "QUEUED" },
    });
    return reply({ request: updated });
  } catch (error) {
    console.error("Custom fashion request could not be updated:", error);
    return reply({ error: "The request could not be updated. Please try again." }, 500);
  }
}
