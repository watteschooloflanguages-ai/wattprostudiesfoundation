"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Bell,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Gift,
  GraduationCap,
  Heart,
  History,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  Users,
} from "lucide-react";
import { formatGhs, ORGANISATION_TYPE_LABELS } from "@/lib/domain";
import type { SiteSettingsMap } from "@/lib/settings";

type AdminTab =
  | "overview"
  | "members"
  | "messages"
  | "affiliates"
  | "applications"
  | "learning"
  | "payments"
  | "complimentary"
  | "settings"
  | "audit";

interface AdminOverviewData {
  csrfToken: string;
  metrics: {
    activeBronze: number;
    activeAffiliates: number;
    beneficiaries: number;
    pendingAffiliates: number;
    pendingApplications: number;
    pendingPayments: number;
    verifiedPayments: number;
    paidMembershipRevenueGhs: number;
    verifiedDonationsCount: number;
    verifiedDonationTotalGhs: number;
    complimentaryGrants: number;
    expiredOrSuspended: number;
    pendingLearningAccess: number;
    unreadMemberMessages: number;
  };
  members: Array<{
    id: number;
    fullName: string;
    email: string;
    phone: string | null;
    role: string;
    smsConsent: boolean;
    createdAt: string;
    latestMembership: {
      id: number;
      category: string;
      fundingType: string;
      status: string;
      expiresAt: string | null;
      feeGhs: string;
    } | null;
  }>;
  affiliates: Array<{
    id: number;
    organisationName: string;
    organisationType: string;
    registrationNumber: string;
    location: string;
    website: string | null;
    logoPath: string | null;
    organisationPhone: string;
    directoryConsent: boolean;
    approvalStatus: "pending" | "approved" | "rejected";
    reviewNotes: string | null;
    ownerName: string;
    ownerEmail: string;
    membershipStatus: string;
    beneficiaryCount: number;
  }>;
  applications: Array<{
    id: number;
    reference: string;
    fullName: string;
    email: string;
    phone: string;
    courseCategories: string[];
    courseNames: string;
    institution: string;
    applicantStatus: string;
    staffTitle: string | null;
    subscriptionOption: string;
    reviewStatus: "pending" | "reviewing" | "accepted" | "rejected";
    adminNotes: string | null;
    createdAt: string;
  }>;
  learningAccess: Array<{
    id: number;
    userId: number;
    platformKey: "bonjour" | "watt_eschool";
    status: "pending" | "approved" | "submitted" | "confirmed" | "rejected" | "suspended";
    selectedCourses: string | null;
    externalAccountEmail: string | null;
    adminNotes: string | null;
    requestedAt: string;
    providerConfirmedAt: string | null;
    userFullName: string;
    userEmail: string;
    membershipCategory: string;
    membershipStatus: string;
  }>;
  payments: Array<{
    id: number;
    reference: string;
    purpose: string;
    amountGhs: string;
    status: string;
    providerReference: string | null;
    verifiedVia: string | null;
    userEmail: string;
    userFullName: string;
    paidAt: string | null;
    createdAt: string;
  }>;
  donations: Array<{
    id: number;
    reference: string;
    donorName: string | null;
    donorEmail: string;
    amountGhs: string;
    campaignSlug: string;
    status: string;
    providerReference: string | null;
    verifiedVia: string | null;
    paidAt: string | null;
    createdAt: string;
  }>;
  messages: Array<{
    id: number;
    threadUserId: number;
    senderRole: string;
    subject: string;
    body: string;
    isReadByAdmin: boolean;
    smsStatus: string;
    smsDetail: string | null;
    emailStatus: string;
    memberName: string;
    memberEmail: string;
    memberSmsConsent: boolean;
    createdAt: string;
  }>;
  faqs: Array<{
    id: number;
    slug: string;
    question: string;
    answer: string;
    needsConfirmation: boolean;
  }>;
  inquiries: Array<{
    id: number;
    fullName: string;
    email: string;
    phone: string | null;
    topic: string;
    message: string;
    status: string;
    createdAt: string;
  }>;
  notificationLogs: Array<{
    id: number;
    channel: string;
    recipient: string;
    eventType: string;
    status: string;
    providerDetail: string | null;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: number;
    actorEmail: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
    details: Record<string, unknown>;
    createdAt: string;
  }>;
  settings: SiteSettingsMap;
}

const TABS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "members", label: "Members", icon: Users },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "affiliates", label: "Affiliates", icon: Building2 },
  { id: "applications", label: "Applications", icon: FileText },
  { id: "learning", label: "Learning Access", icon: GraduationCap },
  { id: "payments", label: "Payments & Donations", icon: CreditCard },
  { id: "complimentary", label: "Complimentary", icon: Gift },
  { id: "settings", label: "Settings & FAQs", icon: Settings },
  { id: "audit", label: "Audit Logs", icon: History },
];

export function AdminDashboardClient() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [memberQuery, setMemberQuery] = useState("");
  const [appQuery, setAppQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState<"all" | "bonjour" | "watt_eschool">("all");

  // Messages form
  const [msgMemberId, setMsgMemberId] = useState<number>(0);
  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [msgSendEmail, setMsgSendEmail] = useState(true);
  const [msgSendSms, setMsgSendSms] = useState(false);
  const [msgSending, setMsgSending] = useState(false);

  // Complimentary grant form
  const [compEmail, setCompEmail] = useState("");
  const [compCategory, setCompCategory] = useState<"bronze" | "affiliate" | "beneficiary">("bronze");
  const [compFunding, setCompFunding] = useState<"complimentary" | "sponsored">("complimentary");
  const [compReason, setCompReason] = useState("");
  const [compSubmitting, setCompSubmitting] = useState(false);

  // Settings local draft
  const [settingsDraft, setSettingsDraft] = useState<SiteSettingsMap | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Inline note drafts keyed by record ID
  const [affNotes, setAffNotes] = useState<Record<number, string>>({});
  const [appNotes, setAppNotes] = useState<Record<number, string>>({});
  const [accessNotes, setAccessNotes] = useState<Record<number, string>>({});

  // FAQ editor selection
  const [editingFaqId, setEditingFaqId] = useState<number | null>(null);
  const [faqQ, setFaqQ] = useState("");
  const [faqA, setFaqA] = useState("");
  const [faqNeedsConfirm, setFaqNeedsConfirm] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Could not load Admin-Dashboard.");
        return;
      }
      const json = (await res.json()) as AdminOverviewData;
      setData(json);
      setSettingsDraft(json.settings);
      if (json.members.length > 0) {
        const firstNonAdmin = json.members.find((m) => m.role !== "admin") || json.members[0];
        setMsgMemberId((prev) => (prev === 0 ? firstNonAdmin.id : prev));
      }
    } catch {
      setError("Network error loading admin data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/overview", { cache: "no-store" });
        if (cancelled) return;
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          setError(d.error || "Could not load Admin-Dashboard.");
          return;
        }
        const json = (await res.json()) as AdminOverviewData;
        if (cancelled) return;
        setData(json);
        setSettingsDraft(json.settings);
        if (json.members.length > 0) {
          const firstNonAdmin = json.members.find((m) => m.role !== "admin") || json.members[0];
          setMsgMemberId((prev) => (prev === 0 ? firstNonAdmin.id : prev));
        }
      } catch {
        if (!cancelled) setError("Network error loading admin data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleMarkMessageRead(messageId: number) {
    if (!data) return;
    const res = await fetch("/api/admin/messages", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({ messageId }),
    });
    if (res.ok) {
      await load();
    }
  }

  function notify(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 5000);
  }

  async function handleMemberStatusChange(membershipId: number, status: string, name: string) {
    if (!data) return;
    if (!window.confirm(`Confirm changing membership status for ${name} to "${status}"?`)) {
      return;
    }
    const res = await fetch("/api/admin/members", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({ membershipId, status }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Could not update status.");
      return;
    }
    notify(`Membership status updated to ${status}.`);
    await load();
  }

  async function handleAffiliateDecision(
    affiliateId: number,
    approvalStatus: "approved" | "rejected" | "pending"
  ) {
    if (!data) return;
    const res = await fetch("/api/admin/affiliates", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({
        affiliateId,
        approvalStatus,
        reviewNotes: affNotes[affiliateId] || "",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to update affiliate.");
      return;
    }
    notify(`Affiliate application marked ${approvalStatus}.`);
    await load();
  }

  async function handleApplicationUpdate(
    applicationId: number,
    reviewStatus: "pending" | "reviewing" | "accepted" | "rejected",
    notifyApplicant = false
  ) {
    if (!data) return;
    const res = await fetch("/api/admin/applications", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({
        applicationId,
        reviewStatus,
        adminNotes: appNotes[applicationId] ?? "",
        notifyApplicant,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to update application.");
      return;
    }
    notify(`Application updated to ${reviewStatus}.`);
    await load();
  }

  async function handleLearningAccessUpdate(
    accessId: number,
    status: "pending" | "approved" | "submitted" | "confirmed" | "rejected" | "suspended",
    platformName: string
  ) {
    if (!data) return;
    if (
      status === "confirmed" &&
      !window.confirm(
        `Confirm that the external provider (${platformName}) has confirmed this learner's account exists? This will unlock the "${platformName}" launch button strictly for this platform.`
      )
    ) {
      return;
    }
    const res = await fetch("/api/admin/learning-access", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({
        accessId,
        status,
        adminNotes: accessNotes[accessId] ?? "",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to update platform access.");
      return;
    }
    notify(`${platformName} record updated to ${status}. Other platforms remain unaffected.`);
    await load();
  }

  async function handleSendAdminMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !msgMemberId) return;
    setMsgSending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({
          mode: "single",
          memberUserId: msgMemberId,
          subject: msgSubject,
          body: msgBody,
          sendEmail: msgSendEmail,
          sendSmsCopy: msgSendSms,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not send message.");
        return;
      }
      setMsgSubject("");
      setMsgBody("");
      notify(
        `On-site message delivered! Email: ${json.delivery.email.status}, SMS: ${json.delivery.sms.status}.`
      );
      await load();
    } finally {
      setMsgSending(false);
    }
  }

  async function handleTriggerRenewalReminders() {
    if (!data) return;
    const res = await fetch("/api/admin/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({ mode: "renewal_reminders", sendSmsCopy: true }),
    });
    const json = await res.json();
    if (res.ok) {
      notify(json.message);
      await load();
    }
  }

  async function handleGrantComplimentary(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setCompSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/complimentary", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({
          email: compEmail,
          category: compCategory,
          fundingType: compFunding,
          reason: compReason,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not grant complimentary membership.");
        return;
      }
      setCompEmail("");
      setCompReason("");
      notify("Complimentary / sponsored membership granted (recorded as non-revenue & audited).");
      await load();
    } finally {
      setCompSubmitting(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !settingsDraft) return;
    setSavingSettings(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({
          bronzeFeeGhs: Number(settingsDraft.bronzeFeeGhs),
          affiliateFeeGhs: Number(settingsDraft.affiliateFeeGhs),
          beneficiaryFeeGhs: Number(settingsDraft.beneficiaryFeeGhs),
          donationMinGhs: Number(settingsDraft.donationMinGhs),
          donationMaxGhs: Number(settingsDraft.donationMaxGhs),
          donationButtonText: settingsDraft.donationButtonText,
          renewalPolicy: settingsDraft.renewalPolicy,
          commencementDate: settingsDraft.commencementDate,
          renewalReminderDays: Number(settingsDraft.renewalReminderDays),
          whatsappNumber: settingsDraft.whatsappNumber,
          wattProStudiesUrl: settingsDraft.wattProStudiesUrl,
          bonjourUrl: settingsDraft.bonjourUrl,
          wattEschoolUrl: settingsDraft.wattEschoolUrl,
          paystackMode: settingsDraft.paystackMode,
          paystackPublicKey: settingsDraft.paystackPublicKey,
          smsEnabled: settingsDraft.smsEnabled,
          smsSenderId: settingsDraft.smsSenderId,
          applicationSubscriptionOptions: settingsDraft.applicationSubscriptionOptions,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not save settings.");
        return;
      }
      notify("Site settings updated and applied immediately across the website.");
      await load();
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveFaq(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !editingFaqId) return;
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({
        faqUpdate: {
          id: editingFaqId,
          question: faqQ,
          answer: faqA,
          needsConfirmation: faqNeedsConfirm,
        },
      }),
    });
    if (res.ok) {
      setEditingFaqId(null);
      notify("FAQ entry updated.");
      await load();
    }
  }

  if (loading) {
    return (
      <div className="min-h-[65vh] bg-surface flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-coral" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-[65vh] bg-surface py-16 px-4 text-center text-red-700">
        {error || "Unable to load Admin-Dashboard."}
      </div>
    );
  }

  const m = data.metrics;
  const filteredMembers = data.members.filter(
    (u) =>
      u.fullName.toLowerCase().includes(memberQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(memberQuery.toLowerCase())
  );
  const filteredApps = data.applications.filter(
    (a) =>
      a.fullName.toLowerCase().includes(appQuery.toLowerCase()) ||
      a.email.toLowerCase().includes(appQuery.toLowerCase()) ||
      a.reference.toLowerCase().includes(appQuery.toLowerCase())
  );
  const filteredLearning = data.learningAccess.filter(
    (rec) => platformFilter === "all" || rec.platformKey === platformFilter
  );

  return (
    <div className="min-h-screen bg-surface pb-16">
      {/* Header */}
      <div className="bg-charcoal text-white border-b border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-coral text-white flex items-center justify-center shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-gold">
                Role-Restricted Administration
              </p>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold">
                Admin-Dashboard
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/25 hover:bg-white/10 text-sm font-semibold cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh Data</span>
          </button>
        </div>

        {/* Scrollable Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-x-auto">
          <div className="flex gap-1 pb-0.5 min-w-max">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-3 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer ${
                    active
                      ? "border-gold text-gold bg-white/5"
                      : "border-transparent text-neutral-300 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                  {t.id === "messages" && m.unreadMemberMessages > 0 && (
                    <span className="ml-1 rounded-full bg-coral px-1.5 py-0.2 text-[10px] text-white">
                      {m.unreadMemberMessages}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {toast && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toast}</span>
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Active Bronze Members", value: m.activeBronze, color: "text-coral" },
                { label: "Active Affiliates", value: m.activeAffiliates, color: "text-plum" },
                { label: "Enrolled Beneficiaries", value: m.beneficiaries, color: "text-charcoal" },
                { label: "Complimentary (Non-Revenue)", value: m.complimentaryGrants, color: "text-plum" },
                { label: "Pending Affiliate Reviews", value: m.pendingAffiliates, color: "text-amber-700" },
                { label: "Pending Applications", value: m.pendingApplications, color: "text-amber-700" },
                { label: "Pending Platform Requests", value: m.pendingLearningAccess, color: "text-coral" },
                { label: "Expired / Suspended", value: m.expiredOrSuspended, color: "text-red-700" },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl bg-white border border-neutral-200 p-5 shadow-2xs"
                >
                  <p className="text-xs font-semibold text-neutral-500">{card.label}</p>
                  <p className={`font-heading text-3xl font-bold mt-1 ${card.color}`}>
                    {card.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-3xl bg-white border border-neutral-200 p-6 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Paid Membership Revenue (Excludes Donations & Complimentary)
                </p>
                <p className="font-heading text-3xl font-bold text-charcoal">
                  {formatGhs(m.paidMembershipRevenueGhs)}
                </p>
                <p className="text-xs text-neutral-600">
                  Verified payments: <strong>{m.verifiedPayments}</strong> · Pending
                  payments: <strong>{m.pendingPayments}</strong>
                </p>
              </div>

              <div className="rounded-3xl bg-white border border-coral/30 p-6 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-coral flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5" />
                  <span>Voluntary Donations Ledger (Recorded Separately)</span>
                </p>
                <p className="font-heading text-3xl font-bold text-coral">
                  {formatGhs(m.verifiedDonationTotalGhs)}
                </p>
                <p className="text-xs text-neutral-600">
                  Verified donations: <strong>{m.verifiedDonationsCount}</strong>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MEMBERS */}
        {tab === "members" && (
          <div className="rounded-3xl bg-white border border-neutral-200 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-heading text-xl font-bold text-charcoal">
                Members & Accounts ({filteredMembers.length})
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="Search name or email..."
                  className="w-full rounded-xl border border-neutral-300 pl-9 pr-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-neutral-200 text-xs uppercase text-neutral-500">
                  <tr>
                    <th className="py-2.5 pr-4">Member</th>
                    <th className="py-2.5 pr-4">Role / SMS Consent</th>
                    <th className="py-2.5 pr-4">Membership & Funding</th>
                    <th className="py-2.5 pr-4">Expiry</th>
                    <th className="py-2.5">Change Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredMembers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-charcoal">{u.fullName}</p>
                        <p className="text-xs text-neutral-500">{u.email}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        <span className="font-bold uppercase text-plum">{u.role}</span>
                        <p className="text-neutral-500">
                          SMS opt-in: {u.smsConsent ? "Yes" : "No"}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {u.latestMembership ? (
                          <>
                            <p className="font-bold capitalize text-charcoal">
                              {u.latestMembership.category} (
                              {u.latestMembership.fundingType.replaceAll("_", " ")})
                            </p>
                            <p className="text-neutral-500 uppercase">
                              {u.latestMembership.status.replaceAll("_", " ")}
                            </p>
                          </>
                        ) : (
                          <span className="text-neutral-400">No membership</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs text-neutral-600">
                        {u.latestMembership?.expiresAt
                          ? new Date(u.latestMembership.expiresAt).toLocaleDateString("en-GH")
                          : "—"}
                      </td>
                      <td className="py-3">
                        {u.latestMembership ? (
                          <select
                            aria-label={`Change membership status for ${u.fullName}`}
                            value={u.latestMembership.status}
                            onChange={(e) =>
                              handleMemberStatusChange(
                                u.latestMembership!.id,
                                e.target.value,
                                u.fullName
                              )
                            }
                            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                          >
                            <option value="pending_payment">pending_payment</option>
                            <option value="active">active</option>
                            <option value="expired">expired</option>
                            <option value="suspended">suspended</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: MESSAGES & RENEWAL REMINDERS */}
        {tab === "messages" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-3xl bg-white border border-neutral-200 p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-bold text-charcoal">
                  Send Message to Member
                </h2>
                <button
                  type="button"
                  onClick={handleTriggerRenewalReminders}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold/30 hover:bg-gold/50 text-charcoal text-xs font-bold cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Send Renewal Reminders</span>
                </button>
              </div>

              <form onSubmit={handleSendAdminMessage} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Recipient Member
                  </label>
                  <select
                    value={msgMemberId}
                    onChange={(e) => setMsgMemberId(Number(e.target.value))}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    {data.members.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.email}) — SMS:{" "}
                        {u.smsConsent ? "Consented" : "No Consent"}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    value={msgSubject}
                    onChange={(e) => setMsgSubject(e.target.value)}
                    placeholder="Subject line"
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Message Body
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={msgBody}
                    onChange={(e) => setMsgBody(e.target.value)}
                    placeholder="Message delivered to the member's on-site inbox..."
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="space-y-2 text-xs text-neutral-700 bg-surface p-3 rounded-xl border border-neutral-200">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={msgSendEmail}
                      onChange={(e) => setMsgSendEmail(e.target.checked)}
                    />
                    <span>Send email notification copy (if SMTP is configured)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={msgSendSms}
                      onChange={(e) => setMsgSendSms(e.target.checked)}
                    />
                    <span>
                      Send optional SMS copy (ONLY sent if member explicitly opted in;
                      honest status logged)
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={msgSending}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm cursor-pointer"
                >
                  {msgSending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>Send Message</span>
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 rounded-3xl bg-white border border-neutral-200 p-6 space-y-4">
              <h2 className="font-heading text-lg font-bold text-charcoal">
                Two-Way Member Message Feed ({data.messages.length})
              </h2>
              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {data.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-2xl border p-4 space-y-2 text-sm ${
                      msg.senderRole === "member"
                        ? "border-plum/35 bg-plum/5"
                        : "border-neutral-200 bg-surface"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            msg.senderRole === "member"
                              ? "bg-plum text-white"
                              : "bg-charcoal text-white"
                          }`}
                        >
                          {msg.senderRole === "member" ? "From Member" : "Admin Sent"}
                        </span>
                        <strong className="text-charcoal">{msg.memberName}</strong>
                        <span className="text-xs text-neutral-500">({msg.memberEmail})</span>
                      </div>
                      <span className="text-[11px] text-neutral-500">
                        {new Date(msg.createdAt).toLocaleString("en-GH")}
                      </span>
                    </div>
                    <p className="font-bold text-charcoal">{msg.subject}</p>
                    <p className="text-neutral-700 whitespace-pre-line text-xs leading-relaxed">
                      {msg.body}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-neutral-500">
                      <span>
                        Email: <strong>{msg.emailStatus}</strong> · SMS:{" "}
                        <strong>{msg.smsStatus}</strong>
                        {msg.smsDetail ? ` (${msg.smsDetail})` : ""}
                      </span>
                      {msg.senderRole === "member" && (
                        <div className="flex items-center gap-3">
                          {!msg.isReadByAdmin && (
                            <button
                              type="button"
                              onClick={() => handleMarkMessageRead(msg.id)}
                              className="font-bold text-plum hover:underline cursor-pointer"
                            >
                              Mark as read
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setMsgMemberId(msg.threadUserId);
                              setMsgSubject(`Re: ${msg.subject}`);
                            }}
                            className="font-bold text-coral hover:underline cursor-pointer"
                          >
                            Reply to {msg.memberName}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Public Contact Us Form Inquiries */}
              <div className="pt-5 border-t border-neutral-200 space-y-3">
                <h3 className="font-heading text-base font-bold text-charcoal">
                  Public Contact Us Form Inquiries ({data.inquiries.length})
                </h3>
                {data.inquiries.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No public contact form submissions yet.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {data.inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="rounded-xl border border-neutral-200 bg-surface p-3.5 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-charcoal">
                            {inq.fullName} ({inq.email})
                            {inq.phone ? ` · ${inq.phone}` : ""}
                          </span>
                          <span className="text-[11px] text-neutral-500">
                            {new Date(inq.createdAt).toLocaleString("en-GH")}
                          </span>
                        </div>
                        <p className="font-semibold text-plum">{inq.topic}</p>
                        <p className="text-neutral-700 whitespace-pre-line">{inq.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: AFFILIATES */}
        {tab === "affiliates" && (
          <div className="space-y-4">
            {data.affiliates.map((aff) => (
              <div
                key={aff.id}
                className="rounded-3xl bg-white border border-neutral-200 p-6 shadow-2xs grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
              >
                <div className="lg:col-span-7 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-xl font-bold text-charcoal">
                      {aff.organisationName}
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                        aff.approvalStatus === "approved"
                          ? "bg-emerald-50 text-emerald-800"
                          : aff.approvalStatus === "rejected"
                            ? "bg-red-50 text-red-800"
                            : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {aff.approvalStatus}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600">
                    {ORGANISATION_TYPE_LABELS[aff.organisationType] || aff.organisationType}{" "}
                    · Reg No: <strong>{aff.registrationNumber}</strong> · {aff.location}
                  </p>
                  <p className="text-xs text-neutral-600">
                    Contact: {aff.ownerName} ({aff.ownerEmail}) · Org Phone:{" "}
                    {aff.organisationPhone}
                  </p>
                  <p className="text-xs text-neutral-600">
                    Directory Consent: <strong>{aff.directoryConsent ? "Yes" : "No"}</strong>{" "}
                    · Membership: <strong className="uppercase">{aff.membershipStatus}</strong>{" "}
                    · Beneficiaries: <strong>{aff.beneficiaryCount}</strong>
                  </p>
                </div>

                <div className="lg:col-span-5 space-y-2.5">
                  <input
                    type="text"
                    value={affNotes[aff.id] ?? aff.reviewNotes ?? ""}
                    onChange={(e) =>
                      setAffNotes((prev) => ({ ...prev, [aff.id]: e.target.value }))
                    }
                    placeholder="Admin review notes..."
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleAffiliateDecision(aff.id, "approved")}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Approve Affiliate
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAffiliateDecision(aff.id, "rejected")}
                      className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAffiliateDecision(aff.id, "pending")}
                      className="px-3 py-2 rounded-xl border border-neutral-300 text-charcoal text-xs font-semibold cursor-pointer"
                    >
                      Set Pending
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 5: SCHOLARSHIP APPLICATIONS */}
        {tab === "applications" && (
          <div className="rounded-3xl bg-white border border-neutral-200 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-heading text-xl font-bold text-charcoal">
                Scholarship & Training Applications ({filteredApps.length})
              </h2>
              <input
                type="search"
                value={appQuery}
                onChange={(e) => setAppQuery(e.target.value)}
                placeholder="Search applicant name, email, or ref..."
                className="w-full sm:w-72 rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="space-y-4">
              {filteredApps.map((app) => (
                <div
                  key={app.id}
                  className="rounded-2xl border border-neutral-200 bg-surface p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-heading text-lg font-bold text-charcoal">
                        {app.fullName}{" "}
                        <span className="font-mono text-xs font-normal text-neutral-500">
                          ({app.reference})
                        </span>
                      </p>
                      <p className="text-xs text-neutral-600">
                        {app.email} · {app.phone} · Institution: {app.institution} · Status:{" "}
                        <strong className="uppercase">{app.applicantStatus}</strong>
                        {app.staffTitle ? ` (${app.staffTitle})` : ""}
                      </p>
                    </div>
                    <span className="rounded-full bg-white border border-neutral-300 px-3 py-1 text-xs font-bold uppercase text-charcoal">
                      {app.reviewStatus}
                    </span>
                  </div>

                  <div className="text-xs text-neutral-700 space-y-1">
                    <p>
                      <strong>Categories:</strong> {app.courseCategories.join(", ")}
                    </p>
                    <p>
                      <strong>Courses:</strong> {app.courseNames}
                    </p>
                    <p>
                      <strong>Option Indicated (no payment collected):</strong>{" "}
                      {app.subscriptionOption}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      type="text"
                      value={appNotes[app.id] ?? app.adminNotes ?? ""}
                      onChange={(e) =>
                        setAppNotes((prev) => ({ ...prev, [app.id]: e.target.value }))
                      }
                      placeholder="Private admin review notes..."
                      className="flex-1 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {(["pending", "reviewing", "accepted", "rejected"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleApplicationUpdate(app.id, st, st !== "pending")}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                            app.reviewStatus === st
                              ? "bg-coral text-white"
                              : "bg-white border border-neutral-300 text-charcoal hover:border-coral"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: LEARNING ACCESS (STRICTLY PER-PLATFORM!) */}
        {tab === "learning" && (
          <div className="rounded-3xl bg-white border border-neutral-200 p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-xl font-bold text-charcoal">
                  Independent Learning Platform Access Requests
                </h2>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Each row controls ONE platform only. Confirming Bonjour NEVER approves
                  WATT E-School, and vice versa. Mark <strong>confirmed</strong> only after
                  the external provider confirms the learner’s account exists.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={platformFilter}
                  onChange={(e) =>
                    setPlatformFilter(e.target.value as "all" | "bonjour" | "watt_eschool")
                  }
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-bold"
                >
                  <option value="all">All Platforms</option>
                  <option value="bonjour">Bonjour E-Learning Only</option>
                  <option value="watt_eschool">WATT E-School Only</option>
                </select>
                <a
                  href={`/api/admin/learning-access?platform=${platformFilter}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-charcoal hover:bg-coral text-white text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Eligible CSV</span>
                </a>
              </div>
            </div>

            <div className="space-y-4">
              {filteredLearning.map((rec) => {
                const pName =
                  rec.platformKey === "bonjour" ? "Bonjour E-Learning" : "WATT E-School";
                return (
                  <div
                    key={rec.id}
                    className="rounded-2xl border border-neutral-200 bg-surface p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase mr-2 ${
                            rec.platformKey === "bonjour"
                              ? "bg-coral/15 text-coral"
                              : "bg-plum/15 text-plum"
                          }`}
                        >
                          {pName}
                        </span>
                        <strong className="text-charcoal">{rec.userFullName}</strong>
                        <span className="text-xs text-neutral-500 ml-2">
                          ({rec.userEmail} · Membership: {rec.membershipCategory}/
                          {rec.membershipStatus})
                        </span>
                      </div>
                      <span className="rounded-full bg-white border border-neutral-300 px-3 py-0.5 text-xs font-bold uppercase">
                        {rec.status}
                      </span>
                    </div>

                    <div className="text-xs text-neutral-700 space-y-1">
                      <p>
                        <strong>External Account Email:</strong>{" "}
                        {rec.externalAccountEmail || rec.userEmail}
                      </p>
                      <p>
                        <strong>Selected Courses:</strong> {rec.selectedCourses || "—"}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={accessNotes[rec.id] ?? rec.adminNotes ?? ""}
                        onChange={(e) =>
                          setAccessNotes((prev) => ({ ...prev, [rec.id]: e.target.value }))
                        }
                        placeholder="Admin notes for this specific platform..."
                        className="flex-1 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            "pending",
                            "approved",
                            "submitted",
                            "confirmed",
                            "rejected",
                            "suspended",
                          ] as const
                        ).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleLearningAccessUpdate(rec.id, st, pName)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                              rec.status === st
                                ? st === "confirmed"
                                  ? "bg-emerald-600 text-white"
                                  : "bg-charcoal text-white"
                                : "bg-white border border-neutral-300 text-charcoal hover:border-coral"
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 7: PAYMENTS & SEPARATE DONATIONS */}
        {tab === "payments" && (
          <div className="space-y-6">
            <div className="rounded-3xl bg-white border border-neutral-200 p-6 space-y-4">
              <h2 className="font-heading text-xl font-bold text-charcoal">
                Membership & Beneficiary Payments ({data.payments.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-neutral-200 uppercase text-neutral-500">
                    <tr>
                      <th className="py-2 pr-3">Reference</th>
                      <th className="py-2 pr-3">Member</th>
                      <th className="py-2 pr-3">Purpose</th>
                      <th className="py-2 pr-3">Amount</th>
                      <th className="py-2 pr-3">Verified Via / Provider Ref</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {data.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-mono font-bold">{p.reference}</td>
                        <td className="py-2.5 pr-3">
                          {p.userFullName} ({p.userEmail})
                        </td>
                        <td className="py-2.5 pr-3 capitalize">
                          {p.purpose.replaceAll("_", " ")}
                        </td>
                        <td className="py-2.5 pr-3 font-bold">{formatGhs(p.amountGhs)}</td>
                        <td className="py-2.5 pr-3 font-mono text-neutral-500">
                          {p.verifiedVia || "—"} / {p.providerReference || "—"}
                        </td>
                        <td className="py-2.5 font-bold uppercase">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-coral/30 p-6 space-y-4">
              <h2 className="font-heading text-xl font-bold text-coral">
                Voluntary Donations Ledger — Separate From Membership Revenue (
                {data.donations.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-neutral-200 uppercase text-neutral-500">
                    <tr>
                      <th className="py-2 pr-3">Reference</th>
                      <th className="py-2 pr-3">Donor</th>
                      <th className="py-2 pr-3">Campaign</th>
                      <th className="py-2 pr-3">Amount</th>
                      <th className="py-2 pr-3">Provider Ref</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {data.donations.map((d) => (
                      <tr key={d.id}>
                        <td className="py-2.5 pr-3 font-mono font-bold">{d.reference}</td>
                        <td className="py-2.5 pr-3">
                          {d.donorName || "Anonymous"} ({d.donorEmail})
                        </td>
                        <td className="py-2.5 pr-3">{d.campaignSlug}</td>
                        <td className="py-2.5 pr-3 font-bold text-coral">
                          {formatGhs(d.amountGhs)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-neutral-500">
                          {d.providerReference || "—"}
                        </td>
                        <td className="py-2.5 font-bold uppercase">{d.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 8: COMPLIMENTARY NON-REVENUE GRANTS */}
        {tab === "complimentary" && (
          <div className="max-w-2xl rounded-3xl bg-white border border-neutral-200 p-7 space-y-5">
            <div>
              <h2 className="font-heading text-2xl font-bold text-charcoal">
                Grant Complimentary / Sponsored Membership
              </h2>
              <p className="text-sm text-neutral-600 mt-1">
                Activates a membership for an existing user account without creating a
                paid payment record. Strictly counted as <strong>non-revenue (GHS 0.00)</strong>{" "}
                and recorded in the audit log.
              </p>
            </div>

            <form onSubmit={handleGrantComplimentary} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-charcoal mb-1">
                  Existing Member Email
                </label>
                <input
                  type="email"
                  required
                  value={compEmail}
                  onChange={(e) => setCompEmail(e.target.value)}
                  placeholder="member@example.com"
                  className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-charcoal mb-1">
                    Membership Category
                  </label>
                  <select
                    value={compCategory}
                    onChange={(e) =>
                      setCompCategory(e.target.value as "bronze" | "affiliate" | "beneficiary")
                    }
                    className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm"
                  >
                    <option value="bronze">Bronze Membership</option>
                    <option value="affiliate">Affiliate Membership</option>
                    <option value="beneficiary">Beneficiary Membership</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-charcoal mb-1">
                    Non-Revenue Classification
                  </label>
                  <select
                    value={compFunding}
                    onChange={(e) =>
                      setCompFunding(e.target.value as "complimentary" | "sponsored")
                    }
                    className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm"
                  >
                    <option value="complimentary">Complimentary (Non-Revenue)</option>
                    <option value="sponsored">Sponsored (Non-Revenue)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-charcoal mb-1">
                  Audit Reason (Required)
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={compReason}
                  onChange={(e) => setCompReason(e.target.value)}
                  placeholder="Document why this complimentary or sponsored membership is granted..."
                  className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={compSubmitting}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-plum hover:bg-charcoal text-white font-bold text-sm cursor-pointer"
              >
                {compSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Gift className="w-4 h-4" />
                )}
                <span>Grant Non-Revenue Membership</span>
              </button>
            </form>
          </div>
        )}

        {/* TAB 9: SETTINGS & EDITABLE FAQS */}
        {tab === "settings" && settingsDraft && (
          <div className="space-y-8">
            <form
              onSubmit={handleSaveSettings}
              className="rounded-3xl bg-white border border-neutral-200 p-7 space-y-6"
            >
              <div>
                <h2 className="font-heading text-2xl font-bold text-charcoal">
                  Foundation Site Settings
                </h2>
                <p className="text-xs text-neutral-600 mt-1">
                  All public fees, donation bounds, provider URLs, WhatsApp link, and
                  renewal terms read dynamically from these settings. Secret API keys live
                  only in server environment variables.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Bronze Annual Fee (GHS)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={settingsDraft.bronzeFeeGhs}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        bronzeFeeGhs: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Affiliate Annual Fee (GHS)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={settingsDraft.affiliateFeeGhs}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        affiliateFeeGhs: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Beneficiary Annual Fee (GHS)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={settingsDraft.beneficiaryFeeGhs}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        beneficiaryFeeGhs: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Renewal Policy
                  </label>
                  <select
                    value={settingsDraft.renewalPolicy}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        renewalPolicy: e.target.value as "calendar_year" | "rolling_year",
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm"
                  >
                    <option value="calendar_year">Calendar Year (Jan 1 – Dec 31)</option>
                    <option value="rolling_year">Rolling 12 Months from Payment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Commencement Date
                  </label>
                  <input
                    type="date"
                    value={settingsDraft.commencementDate}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        commencementDate: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Renewal Reminder Window (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={settingsDraft.renewalReminderDays}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        renewalReminderDays: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Donation Min (GHS)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={settingsDraft.donationMinGhs}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        donationMinGhs: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Donation Max (GHS)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={settingsDraft.donationMaxGhs}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        donationMaxGhs: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Donate Button Text
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.donationButtonText}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        donationButtonText: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    WhatsApp Number (digits with country code)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.whatsappNumber}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        whatsappNumber: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    WATT Professional Studies URL
                  </label>
                  <input
                    type="url"
                    value={settingsDraft.wattProStudiesUrl}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        wattProStudiesUrl: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Bonjour E-Learning Provider URL
                  </label>
                  <input
                    type="url"
                    value={settingsDraft.bonjourUrl}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        bonjourUrl: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    WATT E-School Provider URL
                  </label>
                  <input
                    type="url"
                    value={settingsDraft.wattEschoolUrl}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        wattEschoolUrl: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-neutral-100">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Paystack Mode
                  </label>
                  <select
                    value={settingsDraft.paystackMode}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        paystackMode: e.target.value as "test" | "live",
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm"
                  >
                    <option value="test">Test / Sandbox</option>
                    <option value="live">Live (requires env PAYSTACK_SECRET_KEY)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    SMS Sender ID
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.smsSenderId}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        smsSenderId: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-charcoal cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.smsEnabled}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          smsEnabled: e.target.checked,
                        })
                      }
                    />
                    <span>Enable Optional External SMS Gateway</span>
                  </label>
                </div>
              </div>

              {/* Editable Application Subscription Options (Section 8) */}
              <div className="pt-4 border-t border-neutral-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-heading text-base font-bold text-charcoal">
                      Application Page Subscription Options (Editable Before Launch)
                    </h3>
                    <p className="text-xs text-neutral-500">
                      Edit labels and Foundation confirmation notes displayed in the
                      Scholarship & Training Application dropdown.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsDraft({
                        ...settingsDraft,
                        applicationSubscriptionOptions: [
                          ...settingsDraft.applicationSubscriptionOptions,
                          {
                            id: `opt_${Date.now()}`,
                            label: "New training option — subject to confirmation",
                            feeNote: "Terms subject to Foundation confirmation.",
                            needsConfirmation: true,
                          },
                        ],
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-plum/30 text-plum hover:bg-plum/8 text-xs font-bold cursor-pointer"
                  >
                    + Add Option
                  </button>
                </div>

                <div className="space-y-2.5">
                  {settingsDraft.applicationSubscriptionOptions.map((opt, idx) => (
                    <div
                      key={opt.id}
                      className="rounded-xl bg-surface border border-neutral-200 p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        aria-label={`Option ${idx + 1} label`}
                        value={opt.label}
                        onChange={(e) => {
                          const next = [...settingsDraft.applicationSubscriptionOptions];
                          next[idx] = { ...opt, label: e.target.value };
                          setSettingsDraft({
                            ...settingsDraft,
                            applicationSubscriptionOptions: next,
                          });
                        }}
                        className="sm:col-span-6 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold"
                      />
                      <input
                        type="text"
                        aria-label={`Option ${idx + 1} confirmation note`}
                        value={opt.feeNote}
                        onChange={(e) => {
                          const next = [...settingsDraft.applicationSubscriptionOptions];
                          next[idx] = { ...opt, feeNote: e.target.value };
                          setSettingsDraft({
                            ...settingsDraft,
                            applicationSubscriptionOptions: next,
                          });
                        }}
                        className="sm:col-span-5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={settingsDraft.applicationSubscriptionOptions.length <= 1}
                        onClick={() => {
                          const next = settingsDraft.applicationSubscriptionOptions.filter(
                            (_, i) => i !== idx
                          );
                          setSettingsDraft({
                            ...settingsDraft,
                            applicationSubscriptionOptions: next,
                          });
                        }}
                        className="sm:col-span-1 text-xs font-bold text-red-600 hover:underline disabled:opacity-40 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm cursor-pointer"
              >
                {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Save All Settings</span>
              </button>
            </form>

            {/* Editable FAQs */}
            <div className="rounded-3xl bg-white border border-neutral-200 p-7 space-y-4">
              <h3 className="font-heading text-xl font-bold text-charcoal">
                Editable FAQ Items ({data.faqs.length})
              </h3>
              {editingFaqId && (
                <form
                  onSubmit={handleSaveFaq}
                  className="rounded-2xl bg-surface border-2 border-plum/30 p-5 space-y-3"
                >
                  <input
                    type="text"
                    value={faqQ}
                    onChange={(e) => setFaqQ(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm font-bold"
                  />
                  <textarea
                    rows={4}
                    value={faqA}
                    onChange={(e) => setFaqA(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm"
                  />
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={faqNeedsConfirm}
                      onChange={(e) => setFaqNeedsConfirm(e.target.checked)}
                    />
                    <span>Show “subject to Foundation confirmation” notice on public FAQ</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-plum text-white text-xs font-bold cursor-pointer"
                    >
                      Save FAQ
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingFaqId(null)}
                      className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-neutral-100">
                {data.faqs.map((f) => (
                  <div
                    key={f.id}
                    className="py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-charcoal">{f.question}</p>
                      {f.needsConfirmation && (
                        <span className="text-[11px] font-bold text-plum">
                          Needs Foundation confirmation
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFaqId(f.id);
                        setFaqQ(f.question);
                        setFaqA(f.answer);
                        setFaqNeedsConfirm(f.needsConfirmation);
                      }}
                      className="text-xs font-bold text-coral hover:underline shrink-0 cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 10: AUDIT & NOTIFICATION LOGS */}
        {tab === "audit" && (
          <div className="space-y-6">
            <div className="rounded-3xl bg-white border border-neutral-200 p-6 space-y-4">
              <h2 className="font-heading text-xl font-bold text-charcoal">
                Security & Administrative Audit Log ({data.auditLogs.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-neutral-200 uppercase text-neutral-500">
                    <tr>
                      <th className="py-2 pr-3">Timestamp</th>
                      <th className="py-2 pr-3">Actor</th>
                      <th className="py-2 pr-3">Action</th>
                      <th className="py-2 pr-3">Entity</th>
                      <th className="py-2">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {data.auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 pr-3 whitespace-nowrap text-neutral-500">
                          {new Date(log.createdAt).toLocaleString("en-GH")}
                        </td>
                        <td className="py-2 pr-3 font-medium">{log.actorEmail || "system"}</td>
                        <td className="py-2 pr-3 font-mono font-bold text-plum">
                          {log.action}
                        </td>
                        <td className="py-2 pr-3">
                          {log.entityType} #{log.entityId || "—"}
                        </td>
                        <td className="py-2 font-mono text-[11px] text-neutral-600 max-w-xs truncate">
                          {JSON.stringify(log.details)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-neutral-200 p-6 space-y-4">
              <h2 className="font-heading text-xl font-bold text-charcoal">
                Email & SMS Confirmation Delivery Log ({data.notificationLogs.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-neutral-200 uppercase text-neutral-500">
                    <tr>
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Channel</th>
                      <th className="py-2 pr-3">Recipient</th>
                      <th className="py-2 pr-3">Event</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {data.notificationLogs.map((n) => (
                      <tr key={n.id}>
                        <td className="py-2 pr-3 whitespace-nowrap text-neutral-500">
                          {new Date(n.createdAt).toLocaleString("en-GH")}
                        </td>
                        <td className="py-2 pr-3 uppercase font-bold">{n.channel}</td>
                        <td className="py-2 pr-3">{n.recipient}</td>
                        <td className="py-2 pr-3">{n.eventType}</td>
                        <td className="py-2 pr-3 font-bold uppercase">{n.status}</td>
                        <td className="py-2 text-neutral-600">{n.providerDetail || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
