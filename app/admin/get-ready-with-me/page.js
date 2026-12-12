import { notFound, redirect } from "next/navigation";
import AdminShell from "../../../components/AdminShell";
import { getCurrentAppUser } from "../../../lib/auth/user";
import GetReadyWithMeManager from "../../../components/GetReadyWithMeManager";
export const dynamic = "force-dynamic";
export default async function GetReadyWithMeAdminPage(){const user=await getCurrentAppUser();if(!user)redirect("/auth/sign-in?redirectTo=%2Fadmin%2Fget-ready-with-me");if(!["ADMIN","SUPER_ADMIN"].includes(user.role)||!user.isActive)notFound();return <AdminShell email={user.email} adminName={user.fullName||user.email.split("@")[0]} isSuperAdmin={user.role==="SUPER_ADMIN"}><GetReadyWithMeManager/></AdminShell>;}
