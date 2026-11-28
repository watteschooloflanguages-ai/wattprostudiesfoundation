import Link from "next/link";
import { PageHero } from "@/components/site-chrome";
import { getSettings, requireAdmin } from "@/lib/auth";
import { AccessTab, AuditTab, ComplimentaryTab, ContentTab, PaymentsTab, SettingsTab } from "./tabs-ops";
import { AffiliatesTab, ApplicationsTab, MembersTab, MessagesTab, OverviewTab, PartnershipsTab } from "./tabs-people";
import { VolunteersTab } from "./tabs-volunteers";

export const metadata = { title: "Admin-Dashboard", robots: { index: false } };

const TABS = [
  ["overview", "Overview"],
  ["members", "Members"],
  ["messages", "Messages"],
  ["affiliates", "Affiliates"],
  ["applications", "Applications"],
  ["partnerships", "Partnerships"],
  ["volunteers", "Volunteers"],
  ["access", "Learning access"],
  ["payments", "Payments & donations"],
  ["complimentary", "Complimentary"],
  ["content", "Content"],
  ["settings", "Settings"],
  ["audit", "Audit log"],
] as const;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; to?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.some(([key]) => key === sp.tab) ? sp.tab! : "overview";
  // Server-side role check. Non-administrators are redirected before any admin data is loaded.
  const admin = await requireAdmin(`/admin?tab=${tab}`);
  const settings = await getSettings();
  const q = (sp.q ?? "").trim().slice(0, 100);

  return (
    <>
      <PageHero title="Admin-Dashboard" kicker={`Signed in as ${admin.name}`} />
      <section className="bg-sand pb-20 pt-8">
        <div className="container-page">
          <nav aria-label="Admin sections" className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
            <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
              {TABS.map(([key, label]) => (
                <li key={key}>
                  <Link href={`/admin?tab=${key}`} aria-current={tab === key ? "page" : undefined} className="block whitespace-nowrap rounded-full bg-white px-4 py-2.5 text-sm font-bold text-charcoal ring-1 ring-black/10 hover:ring-2 hover:ring-plum aria-[current=page]:bg-plum aria-[current=page]:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-8 grid gap-8">
            {tab === "overview" && <OverviewTab />}
            {tab === "members" && <MembersTab q={q} />}
            {tab === "messages" && <MessagesTab to={(sp.to ?? "").slice(0, 200)} settings={settings} />}
            {tab === "affiliates" && <AffiliatesTab />}
            {tab === "applications" && <ApplicationsTab q={q} />}
            {tab === "partnerships" && <PartnershipsTab q={q} />}
            {tab === "volunteers" && <VolunteersTab q={q} settings={settings} />}
            {tab === "access" && <AccessTab />}
            {tab === "payments" && <PaymentsTab />}
            {tab === "complimentary" && <ComplimentaryTab />}
            {tab === "content" && <ContentTab />}
            {tab === "settings" && <SettingsTab settings={settings} />}
            {tab === "audit" && <AuditTab />}
          </div>
        </div>
      </section>
    </>
  );
}
