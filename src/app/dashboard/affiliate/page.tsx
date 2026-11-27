import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentSession } from "@/lib/auth";
import { AffiliateDashboardClient } from "@/components/AffiliateDashboardClient";
import { Building2 } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Affiliate-Dashboard",
};

export default async function AffiliateDashboardPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login?next=/dashboard/affiliate");
  }

  if (!session.user.hasAffiliateProfile && session.user.role !== "affiliate") {
    return (
      <div className="min-h-[65vh] bg-surface py-16 px-4 flex items-center justify-center">
        <div className="max-w-lg rounded-3xl bg-white border border-neutral-200 p-8 text-center space-y-4 shadow-xs">
          <Building2 className="w-10 h-10 text-plum mx-auto" />
          <h1 className="font-heading text-2xl font-bold text-charcoal">
            Affiliate-Dashboard Access Restricted
          </h1>
          <p className="text-sm text-neutral-600">
            Your signed-in account does not have an Affiliate organisation profile. If
            you represent an eligible Ghanaian NGO, registered international NGO, or
            district-registered CBO, submit an Affiliate application first.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/membership/affiliate"
              className="px-5 py-2.5 rounded-xl bg-plum text-white text-sm font-bold"
            >
              Apply for Affiliate Membership
            </Link>
            <Link
              href="/dashboard/member"
              className="px-5 py-2.5 rounded-xl border border-neutral-300 text-charcoal text-sm font-semibold"
            >
              Return to Member-Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <AffiliateDashboardClient />;
}
