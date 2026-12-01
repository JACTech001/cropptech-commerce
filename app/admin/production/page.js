import { redirect, notFound } from "next/navigation";
import { getCurrentAppUser } from "../../../lib/auth/user";
import { prisma } from "../../../lib/db";
import AdminShell from "../../../components/AdminShell";
import AdminProductionManager from "../../../components/AdminProductionManager";

export const dynamic = "force-dynamic";

export default async function AdminProductionPage() {
  const user = await getCurrentAppUser();
  if (!user) redirect("/auth/sign-in?redirectTo=%2Fadmin%2Fproduction");
  if (!user.isActive || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) notFound();
  const records = await prisma.productionJob.findMany({
    orderBy: { updatedAt: "desc" },
    take: 150,
    include: {
      orderItem: {
        include: {
          order: { select: { id: true, orderNumber: true, status: true, paymentStatus: true, customer: { select: { fullName: true, email: true, phone: true } } } },
          product: { select: { name: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { secureUrl: true } } } },
        },
      },
    },
  });
  const jobs = records.map(job => ({
    ...job,
    quoteAmount: job.quoteAmount?.toString() || null,
    targetCompletionAt: job.targetCompletionAt?.toISOString() || null,
    completedAt: job.completedAt?.toISOString() || null,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  }));
  return <AdminShell email={user.email} adminName={user.fullName || [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email.split("@")[0]} isSuperAdmin={user.role === "SUPER_ADMIN"}>
    <main className="admin-page admin-route-page"><div className="admin-wrap">
      <div className="admin-heading"><p className="eyebrow">STORE OPERATIONS / PRODUCTION</p><h1>Production <em>tracking.</em></h1><p>Track accepted custom orders from review through making, quality checks and dispatch.</p></div>
      <AdminProductionManager initialJobs={jobs}/>
    </div></main>
  </AdminShell>;
}
