import { requireAppRole } from "../../../../../../lib/auth/user";
import { prisma } from "../../../../../../lib/db";

const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const statuses = ["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "RESOLVED", "CLOSED"];
const priorities = ["LOW", "NORMAL", "HIGH", "URGENT"];

export async function PATCH(request, { params }) {
  const access = await requireAppRole(["ADMIN", "SUPER_ADMIN"]);
  if (access.status !== 200) return reply({ error: "You are not authorised to manage support requests." }, access.status);
  const { ticketId } = await params;
  const body = await request.json().catch(() => null);
  const data = {};
  if (statuses.includes(body?.status)) {
    data.status = body.status;
    data.resolvedAt = body.status === "RESOLVED" ? new Date() : null;
    data.closedAt = body.status === "CLOSED" ? new Date() : null;
  }
  if (priorities.includes(body?.priority)) data.priority = body.priority;
  if (body?.assignToMe === true) data.assignedToId = access.user.id;
  if (body?.unassign === true) data.assignedToId = null;
  if (!Object.keys(data).length) return reply({ error: "No valid support update was provided." }, 400);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const ticket = await tx.customerSupportTicket.findUnique({
        where: { id: ticketId },
        select: { id: true, customerId: true, ticketNumber: true, status: true, priority: true, assignedToId: true },
      });
      if (!ticket) throw new Error("SUPPORT_TICKET_NOT_FOUND");

      const changes = {};
      if (data.status && data.status !== ticket.status) {
        changes.status = { from: ticket.status, to: data.status };
      }
      if (data.priority && data.priority !== ticket.priority) {
        changes.priority = { from: ticket.priority, to: data.priority };
      }
      if (Object.hasOwn(data, "assignedToId") && data.assignedToId !== ticket.assignedToId) {
        changes.assignedToId = { from: ticket.assignedToId, to: data.assignedToId };
      }
      if (!Object.keys(changes).length) {
        return await tx.customerSupportTicket.findUnique({ where: { id: ticketId } });
      }

      const updated = await tx.customerSupportTicket.update({ where: { id: ticketId }, data });
      await tx.adminAuditLog.create({
        data: {
          actorId: access.user.id,
          action: "SUPPORT_TICKET_UPDATED",
          entityType: "CustomerSupportTicket",
          entityId: ticket.id,
          metadata: { ticketNumber: ticket.ticketNumber, changes },
        },
      });
      if (changes.status) {
        await tx.customerNotification.create({
          data: {
            userId: ticket.customerId,
            channel: "IN_APP",
            subject: "Your support request was updated",
            message: ticket.ticketNumber + " status changed to " + data.status.toLowerCase().replaceAll("_", " ") + ".",
            status: "QUEUED",
          },
        });
      }
      return updated;
    }, { isolationLevel: "Serializable" });

    return reply({ ticket: result });
  } catch (error) {
    if (error?.message === "SUPPORT_TICKET_NOT_FOUND") return reply({ error: "Support request not found." }, 404);
    if (error?.code === "P2034") return reply({ error: "This support request changed in another session. Refresh and try again." }, 409);
    console.error("Support request update failed:", error);
    return reply({ error: "The support request could not be updated." }, 500);
  }
}
