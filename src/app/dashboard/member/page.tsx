import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { MemberDashboardClient } from "@/components/MemberDashboardClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Member-Dashboard",
};

export default async function MemberDashboardPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login?next=/dashboard/member");
  }

  return (
    <MemberDashboardClient
      isAffiliate={session.user.role === "affiliate" || session.user.hasAffiliateProfile}
      isAdmin={session.user.role === "admin"}
    />
  );
}
