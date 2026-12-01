import { redirect, notFound } from "next/navigation";
import { getCurrentAppUser } from "../../../lib/auth/user";
import { prisma } from "../../../lib/db";
import AdminShell from "../../../components/AdminShell";
import AdminCustomFashionRequests from "../../../components/AdminCustomFashionRequests";

export const dynamic = "force-dynamic";

export default async function AdminCustomRequestsPage() {
  const user = await getCurrentAppUser();
  if (!user) redirect("/auth/sign-in?redirectTo=%2Fadmin%2Fcustom-requests");
  if (!user.isActive || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) notFound();

  const records = await prisma.customFashionRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      customer: { select: { fullName: true, email: true, phone: true } },
      product: { select: { name: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { secureUrl: true } } } },
    },
  });
  const requests = records.map(item => ({
    ...item,
    quoteAmount: item.quoteAmount?.toString() || null,
    createdAt: item.createdAt.toISOString(),
    quotedAt: item.quotedAt?.toISOString() || null,
    respondedAt: item.respondedAt?.toISOString() || null,
  }));

  return (
    <AdminShell email={user.email} adminName={user.fullName || [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email.split("@")[0]} isSuperAdmin={user.role === "SUPER_ADMIN"}>
      <main className="admin-page admin-route-page">
        <div className="admin-wrap">
          <div className="admin-heading"><p className="eyebrow">STORE OPERATIONS / CUSTOM FASHION</p><h1>Custom design <em>requests.</em></h1><p>Review designs customers selected, understand their requested changes and issue quotations before accepting production.</p></div>
          <AdminCustomFashionRequests initialRequests={requests}/>
        </div>
      </main>
    </AdminShell>
  );
}
