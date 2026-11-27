import { redirect } from "next/navigation";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getCurrentSession } from "@/lib/auth";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin-Dashboard",
};

export default async function AdminDashboardPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login?next=/dashboard/admin");
  }

  if (session.user.role !== "admin") {
    return (
      <div className="min-h-[65vh] bg-surface py-16 px-4 flex items-center justify-center">
        <div className="max-w-lg rounded-3xl bg-white border border-red-200 p-8 text-center space-y-4 shadow-xs">
          <ShieldAlert className="w-10 h-10 text-red-600 mx-auto" />
          <h1 className="font-heading text-2xl font-bold text-charcoal">
            Administrator Access Required
          </h1>
          <p className="text-sm text-neutral-600">
            Your signed-in account does not hold administrator privileges. Protected
            administrative actions are strictly enforced on the server.
          </p>
          <Link
            href="/dashboard/member"
            className="inline-block px-5 py-2.5 rounded-xl bg-charcoal text-white text-sm font-bold"
          >
            Return to Member-Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <AdminDashboardClient />;
}
