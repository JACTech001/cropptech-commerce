import { notFound, redirect } from "next/navigation";
import { getCurrentAppUser } from "../../../lib/auth/user";
import AdminShell from "../../../components/AdminShell";
import AdminNotificationsPage from "../../../components/AdminNotificationsPage";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsRoute() {
  const user = await getCurrentAppUser();
  if (!user) redirect("/auth/sign-in?redirectTo=%2Fadmin%2Fnotifications");
  if (!user.isActive || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) notFound();

  return <AdminShell email={user.email} adminName={user.fullName || [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email.split("@")[0]} isSuperAdmin={user.role === "SUPER_ADMIN"}>
    <main className="admin-page admin-route-page">
      <div className="admin-wrap">
        <div className="admin-heading">
          <p className="eyebrow">STORE OPERATIONS / ACTIVITY</p>
          <h1>Admin <em>notifications.</em></h1>
          <p>Stay on top of new orders, payment reviews, returns and store alerts.</p>
        </div>
        <AdminNotificationsPage />
      </div>
    </main>
  </AdminShell>;
}
