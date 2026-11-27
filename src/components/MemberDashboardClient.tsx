"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  GraduationCap,
  Inbox,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import { formatGhs } from "@/lib/domain";

interface MemberDashboardData {
  user: {
    id: number;
    fullName: string;
    email: string;
    phone: string | null;
    role: string;
    smsConsent: boolean;
  };
  csrfToken: string;
  membership: {
    id: number;
    category: string;
    fundingType: string;
    status: string;
    feeGhs: string;
    startsAt: string | null;
    expiresAt: string | null;
    complimentaryReason: string | null;
  } | null;
  enrolledByAffiliateName: string | null;
  affiliateApprovalStatus: "pending" | "approved" | "rejected" | null;
  isMembershipActive: boolean;
  renewalCountdown: {
    state: "active" | "expiring_soon" | "expired" | "pending_payment" | "inactive";
    daysRemaining: number | null;
    percentElapsed: number;
    message: string;
  };
  payments: Array<{
    id: number;
    reference: string;
    purpose: string;
    amountGhs: string;
    status: string;
    paidAt: string | null;
    createdAt: string;
  }>;
  messages: Array<{
    id: number;
    senderRole: string;
    subject: string;
    body: string;
    isReadByMember: boolean;
    smsStatus: string;
    createdAt: string;
  }>;
  unreadCount: number;
  platforms: Array<{
    platformKey: "bonjour" | "watt_eschool";
    platformName: string;
    launchUrl: string | null;
    record: {
      id: number;
      status: string;
      selectedCourses: string | null;
      externalAccountEmail: string | null;
      adminNotes: string | null;
      requestedAt: string;
      providerConfirmedAt: string | null;
      lastStudiedAt: string | null;
      studySessionCount: number;
    } | null;
  }>;
  studyGoals: Array<{
    id: number;
    platformKey: string;
    courseTitle: string;
    progressStatus: "planned" | "in_progress" | "completed";
    notes: string | null;
    lastStudiedAt: string;
  }>;
  applications: Array<{
    id: number;
    reference: string;
    courseCategories: string[];
    subscriptionOption: string;
    reviewStatus: string;
    createdAt: string;
  }>;
  fees: {
    bronzeFeeGhs: number;
    affiliateFeeGhs: number;
    beneficiaryFeeGhs: number;
  };
  renewalPolicy: string;
  supportContact: {
    email: string;
    phone: string;
    whatsappNumber: string;
  };
}

const PLATFORM_STATUS_META: Record<
  string,
  { label: string; badgeClass: string; helper: string }
> = {
  not_requested: {
    label: "Not Requested",
    badgeClass: "bg-neutral-100 text-neutral-700 border-neutral-200",
    helper: "Submit a separate request for this platform when your membership is active.",
  },
  pending: {
    label: "Pending Review",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    helper: "Your request is queued for Foundation eligibility review.",
  },
  approved: {
    label: "Approved — Awaiting Provider",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    helper: "Approved by Foundation. Awaiting submission & confirmation from the external provider.",
  },
  submitted: {
    label: "Submitted to Provider",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
    helper: "Details sent to provider; launch button unlocks once provider confirms your account.",
  },
  confirmed: {
    label: "Confirmed — Ready to Study",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    helper: "Provider confirmed your external account exists. Click below to open this platform.",
  },
  rejected: {
    label: "Not Approved",
    badgeClass: "bg-red-50 text-red-800 border-red-200",
    helper: "See admin notes below or message Foundation Admin for guidance.",
  },
  suspended: {
    label: "Suspended",
    badgeClass: "bg-red-50 text-red-800 border-red-200",
    helper: "Access is currently paused. Message Foundation Admin for assistance.",
  },
};

export function MemberDashboardClient({
  isAffiliate,
  isAdmin,
}: {
  isAffiliate: boolean;
  isAdmin: boolean;
}) {
  const [data, setData] = useState<MemberDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Payment action state
  const [paying, setPaying] = useState(false);

  // Platform request modal/inline state
  const [requestingPlatform, setRequestingPlatform] = useState<
    "bonjour" | "watt_eschool" | null
  >(null);
  const [reqCourses, setReqCourses] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqSubmitting, setReqSubmitting] = useState(false);

  // Study goal form state
  const [goalPlatform, setGoalPlatform] = useState<"bonjour" | "watt_eschool">("bonjour");
  const [goalTitle, setGoalTitle] = useState("");
  const [goalNotes, setGoalNotes] = useState("");
  const [goalSaving, setGoalSaving] = useState(false);

  // Message Admin composer state
  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [msgSending, setMsgSending] = useState(false);

  // Preferences state
  const [phoneInput, setPhoneInput] = useState("");
  const [smsConsentInput, setSmsConsentInput] = useState(false);
  const [prefSaving, setPrefSaving] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/member/dashboard", { cache: "no-store" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Could not load your Member-Dashboard.");
        return;
      }
      const json = (await res.json()) as MemberDashboardData;
      setData(json);
      setPhoneInput(json.user.phone || "");
      setSmsConsentInput(json.user.smsConsent);
      setReqEmail(json.user.email);
    } catch {
      setError("Network error loading dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/member/dashboard", { cache: "no-store" });
        if (cancelled) return;
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          setError(d.error || "Could not load your Member-Dashboard.");
          return;
        }
        const json = (await res.json()) as MemberDashboardData;
        if (cancelled) return;
        setData(json);
        setPhoneInput(json.user.phone || "");
        setSmsConsentInput(json.user.smsConsent);
        setReqEmail(json.user.email);
      } catch {
        if (!cancelled) setError("Network error loading dashboard.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function showNotice(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 5000);
  }

  async function handlePayOrRenew() {
    if (!data) return;
    setPaying(true);
    setError(null);
    try {
      const category = data.membership?.category || "bronze";
      const isPending = data.membership?.status === "pending_payment";
      const purpose =
        category === "affiliate"
          ? isPending
            ? "affiliate_membership"
            : "affiliate_renewal"
          : isPending
            ? "bronze_membership"
            : "bronze_renewal";

      const res = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({
          membershipId: data.membership?.id,
          purpose,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not initialize payment.");
        return;
      }
      if (json.authorizationUrl) {
        window.location.href = json.authorizationUrl;
      }
    } finally {
      setPaying(false);
    }
  }

  async function handleRequestPlatform(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !requestingPlatform) return;
    setReqSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/member/learning-access", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({
          platformKey: requestingPlatform,
          selectedCourses: reqCourses,
          externalAccountEmail: reqEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not submit platform access request.");
        return;
      }
      setRequestingPlatform(null);
      setReqCourses("");
      showNotice(
        `Access request submitted for ${
          requestingPlatform === "bonjour" ? "Bonjour E-Learning" : "WATT E-School"
        }.`
      );
      await loadDashboard();
    } finally {
      setReqSubmitting(false);
    }
  }

  async function handleLaunchPlatform(
    platformKey: "bonjour" | "watt_eschool",
    launchUrl: string
  ) {
    if (!data) return;
    window.open(launchUrl, "_blank", "noopener,noreferrer");
    await fetch("/api/member/learning-access", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({ platformKey }),
    }).catch(() => {});
    loadDashboard();
  }

  async function handleAddStudyGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !goalTitle.trim()) return;
    setGoalSaving(true);
    try {
      const res = await fetch("/api/member/study-goals", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({
          platformKey: goalPlatform,
          courseTitle: goalTitle,
          notes: goalNotes,
        }),
      });
      if (res.ok) {
        setGoalTitle("");
        setGoalNotes("");
        showNotice("Course added to your study plan.");
        await loadDashboard();
      }
    } finally {
      setGoalSaving(false);
    }
  }

  async function handleUpdateGoalStatus(
    id: number,
    progressStatus: "planned" | "in_progress" | "completed"
  ) {
    if (!data) return;
    await fetch("/api/member/study-goals", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({ id, progressStatus }),
    });
    await loadDashboard();
  }

  async function handleDeleteGoal(id: number) {
    if (!data) return;
    await fetch("/api/member/study-goals", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({ id }),
    });
    await loadDashboard();
  }

  async function handleSendMessageToAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setMsgSending(true);
    setError(null);
    try {
      const res = await fetch("/api/member/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({ subject: msgSubject, body: msgBody }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not send message.");
        return;
      }
      setMsgSubject("");
      setMsgBody("");
      showNotice("Your message has been sent to the Foundation administration team.");
      await loadDashboard();
    } finally {
      setMsgSending(false);
    }
  }

  async function handleToggleRead(messageId: number, isRead: boolean) {
    if (!data) return;
    await fetch("/api/member/messages", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({ messageId, isRead }),
    });
    await loadDashboard();
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setPrefSaving(true);
    try {
      const res = await fetch("/api/member/preferences", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({
          phone: phoneInput,
          smsConsent: smsConsentInput,
        }),
      });
      if (res.ok) {
        showNotice("Communication preferences updated.");
        await loadDashboard();
      }
    } finally {
      setPrefSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[65vh] bg-surface flex items-center justify-center">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-coral mx-auto" />
          <p className="text-sm text-neutral-600">Loading your Member-Dashboard...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-[65vh] bg-surface py-16 px-4 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
        <p className="text-neutral-700">{error || "Unable to load Member-Dashboard."}</p>
      </div>
    );
  }

  const mem = data.membership;
  const countdown = data.renewalCountdown;
  const isUnapprovedAffiliate =
    mem?.category === "affiliate" && data.affiliateApprovalStatus !== "approved";
  const canSelfPay =
    !isUnapprovedAffiliate &&
    (!mem ||
      (mem.category !== "beneficiary" &&
        (mem.status === "pending_payment" ||
          countdown.state === "expired" ||
          countdown.state === "expiring_soon")));

  const currentFee =
    mem?.category === "affiliate" ? data.fees.affiliateFeeGhs : data.fees.bronzeFeeGhs;

  return (
    <div className="min-h-screen bg-surface pb-16">
      {/* Top Welcome Banner */}
      <div className="bg-charcoal text-white border-b border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-gold">
              Member-Dashboard
            </p>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold mt-1">
              Welcome back, {data.user.fullName}
            </h1>
            <p className="text-sm text-neutral-300 mt-1">
              {data.user.email} · Learning today. Building tomorrow.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {isAffiliate && (
              <Link
                href="/dashboard/affiliate"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-plum hover:bg-plum/90 text-white text-sm font-bold"
              >
                <Building2 className="w-4 h-4" />
                <span>Affiliate-Dashboard</span>
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/dashboard/admin"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold text-charcoal text-sm font-bold"
              >
                <Shield className="w-4 h-4" />
                <span>Admin-Dashboard</span>
              </Link>
            )}
            <Link
              href="/contact-us"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-white/25 hover:bg-white/10 text-white text-sm font-semibold"
            >
              <Mail className="w-4 h-4" />
              <span>Contact Support</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {toast && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 font-medium flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Renewal Reminder & Membership Summary Banner */}
        <section className="rounded-3xl bg-white border border-neutral-200 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Membership Status
                </span>
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-bold uppercase border ${
                    countdown.state === "active"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : countdown.state === "expiring_soon"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : countdown.state === "pending_payment"
                          ? "bg-blue-50 text-blue-800 border-blue-200"
                          : "bg-red-50 text-red-800 border-red-200"
                  }`}
                >
                  {mem ? mem.status.replaceAll("_", " ") : "No Membership"}
                </span>
                {mem && (
                  <span className="rounded-full bg-surface border border-neutral-200 px-3 py-0.5 text-xs font-semibold text-charcoal capitalize">
                    {mem.category} · {mem.fundingType.replaceAll("_", " ")}
                  </span>
                )}
              </div>

              <h2 className="font-heading text-xl sm:text-2xl font-bold text-charcoal flex items-center gap-2">
                <Bell
                  className={`w-5 h-5 shrink-0 ${
                    countdown.state === "expiring_soon" || countdown.state === "expired"
                      ? "text-coral"
                      : "text-plum"
                  }`}
                />
                <span>{countdown.message}</span>
              </h2>

              {data.enrolledByAffiliateName && (
                <p className="text-sm text-plum font-medium">
                  Enrolled as Beneficiary by approved Affiliate:{" "}
                  <strong>{data.enrolledByAffiliateName}</strong>
                </p>
              )}
              {mem?.complimentaryReason && (
                <p className="text-xs text-neutral-600">
                  Complimentary / Sponsored grant note (non-revenue):{" "}
                  {mem.complimentaryReason}
                </p>
              )}
            </div>

            {canSelfPay ? (
              <button
                type="button"
                disabled={paying}
                onClick={handlePayOrRenew}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-coral hover:bg-coral-dark disabled:opacity-60 text-white font-bold text-sm shadow-sm shrink-0 cursor-pointer"
              >
                {paying ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CreditCard className="w-4 h-4" />
                )}
                <span>
                  {mem?.status === "pending_payment"
                    ? `Complete Payment (${formatGhs(currentFee)})`
                    : `Renew Membership Online (${formatGhs(currentFee)})`}
                </span>
              </button>
            ) : isUnapprovedAffiliate ? (
              <Link
                href="/dashboard/affiliate"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-plum hover:bg-charcoal text-white font-bold text-xs sm:text-sm shrink-0"
              >
                <Building2 className="w-4 h-4" />
                <span>View Affiliate Review Status</span>
              </Link>
            ) : null}
          </div>

          {/* Membership Year Progress & Key Dates */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-neutral-100 text-sm">
            <div>
              <p className="text-xs text-neutral-500">Category</p>
              <p className="font-bold text-charcoal capitalize mt-0.5">
                {mem?.category || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Funding Type</p>
              <p className="font-bold text-charcoal capitalize mt-0.5">
                {mem?.fundingType?.replaceAll("_", " ") || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Start Date</p>
              <p className="font-bold text-charcoal mt-0.5">
                {mem?.startsAt ? new Date(mem.startsAt).toLocaleDateString("en-GH") : "Pending"}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Renewal / Expiry Date</p>
              <p className="font-bold text-charcoal mt-0.5">
                {mem?.expiresAt
                  ? new Date(mem.expiresAt).toLocaleDateString("en-GH")
                  : "Pending"}
              </p>
            </div>
          </div>

          {mem?.expiresAt && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-neutral-600">
                <span>Membership term progress</span>
                <span className="font-bold">
                  {countdown.daysRemaining !== null
                    ? `${countdown.daysRemaining} day(s) left`
                    : ""}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    countdown.state === "expired"
                      ? "bg-red-500"
                      : countdown.state === "expiring_soon"
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                  }`}
                  style={{ width: `${Math.min(100, Math.max(4, countdown.percentElapsed))}%` }}
                />
              </div>
            </div>
          )}
        </section>

        {/* Unambiguous Learning Platforms Hub — Bonjour & WATT E-School STRICTLY SEPARATE */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-plum">
                Study Hub & Learning Platform Status
              </p>
              <h2 className="font-heading text-2xl font-bold text-charcoal">
                Your Learning Platforms (Tracked Separately)
              </h2>
            </div>
            <p className="text-xs text-neutral-600 max-w-md">
              Approval for Bonjour E-Learning never grants automatic access to WATT
              E-School, or vice versa. Each platform button activates only after the
              external provider confirms your account.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {data.platforms.map((p) => {
              const statusKey = p.record?.status || "not_requested";
              const meta =
                PLATFORM_STATUS_META[statusKey] || PLATFORM_STATUS_META.pending;
              const isConfirmed = statusKey === "confirmed" && Boolean(p.launchUrl);
              const canRequest =
                data.isMembershipActive &&
                (statusKey === "not_requested" || statusKey === "rejected");

              return (
                <div
                  key={p.platformKey}
                  className="rounded-3xl bg-white border border-neutral-200 p-6 shadow-xs flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                            p.platformKey === "bonjour"
                              ? "bg-coral/12 text-coral"
                              : "bg-plum/12 text-plum"
                          }`}
                        >
                          <GraduationCap className="w-6 h-6" />
                        </div>
                        <div>
                          <h3 className="font-heading text-xl font-bold text-charcoal">
                            {p.platformName}
                          </h3>
                          <p className="text-xs text-neutral-500">
                            Independent External Provider
                          </p>
                        </div>
                      </div>
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-bold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <p className="text-sm text-neutral-700">{meta.helper}</p>

                    {p.record && (
                      <div className="rounded-xl bg-surface border border-neutral-200 p-3.5 text-xs space-y-1.5 text-neutral-700">
                        {p.record.externalAccountEmail && (
                          <p>
                            <span className="text-neutral-500">Platform Account Email:</span>{" "}
                            <strong className="text-charcoal">
                              {p.record.externalAccountEmail}
                            </strong>
                          </p>
                        )}
                        {p.record.selectedCourses && (
                          <p>
                            <span className="text-neutral-500">Requested Courses:</span>{" "}
                            <span>{p.record.selectedCourses}</span>
                          </p>
                        )}
                        {p.record.adminNotes && (
                          <p>
                            <span className="text-neutral-500">Foundation Note:</span>{" "}
                            <span className="font-medium text-plum">{p.record.adminNotes}</span>
                          </p>
                        )}
                        {p.record.providerConfirmedAt && (
                          <p>
                            <span className="text-neutral-500">Provider Confirmed:</span>{" "}
                            <span>
                              {new Date(p.record.providerConfirmedAt).toLocaleDateString("en-GH")}
                            </span>
                            {p.record.studySessionCount > 0 && (
                              <span className="ml-2 font-bold text-emerald-700">
                                · {p.record.studySessionCount} study visit(s) logged
                              </span>
                            )}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons — NEVER generic URL; ONLY confirmed platform gets launch button */}
                  <div className="pt-2 border-t border-neutral-100 flex flex-wrap gap-3">
                    {isConfirmed && p.launchUrl ? (
                      <button
                        type="button"
                        onClick={() => handleLaunchPlatform(p.platformKey, p.launchUrl!)}
                        className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white font-bold text-sm shadow-xs transition-colors cursor-pointer ${
                          p.platformKey === "bonjour"
                            ? "bg-coral hover:bg-coral-dark"
                            : "bg-plum hover:bg-charcoal"
                        }`}
                      >
                        <BookOpen className="w-4 h-4" />
                        <span>Open {p.platformName}</span>
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    ) : canRequest ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRequestingPlatform(p.platformKey);
                          setReqEmail(data.user.email);
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-charcoal hover:bg-coral text-white font-bold text-sm transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Request {p.platformName} Access</span>
                      </button>
                    ) : !data.isMembershipActive ? (
                      <p className="text-xs text-amber-800 font-medium">
                        Activate or renew your membership above to request {p.platformName} access.
                      </p>
                    ) : (
                      <p className="text-xs text-neutral-500 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          Launch button unlocks only after Foundation marks this provider
                          account Confirmed.
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inline Platform Request Form */}
          {requestingPlatform && (
            <form
              onSubmit={handleRequestPlatform}
              className="rounded-3xl bg-white border-2 border-coral/40 p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-lg font-bold text-charcoal">
                  Request Access:{" "}
                  {requestingPlatform === "bonjour"
                    ? "Bonjour E-Learning"
                    : "WATT E-School"}
                </h3>
                <button
                  type="button"
                  onClick={() => setRequestingPlatform(null)}
                  className="text-xs font-bold text-neutral-500 hover:text-charcoal cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Email to use on{" "}
                    {requestingPlatform === "bonjour" ? "Bonjour" : "WATT E-School"}
                  </label>
                  <input
                    type="email"
                    required
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    Selected Courses / Topics (up to 5 for Bronze where eligible)
                  </label>
                  <input
                    type="text"
                    required
                    value={reqCourses}
                    onChange={(e) => setReqCourses(e.target.value)}
                    placeholder="e.g. Cybersecurity, AI Fundamentals, Microsoft Office"
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={reqSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-coral hover:bg-coral-dark text-white font-bold text-sm cursor-pointer"
              >
                {reqSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Submit Separate Platform Request</span>
              </button>
            </form>
          )}
        </section>

        {/* Study Goals / Keep Coming Back to Study Tracker */}
        <section className="rounded-3xl bg-white border border-neutral-200 p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-gold" />
              <div>
                <h2 className="font-heading text-xl font-bold text-charcoal">
                  My Study Plan & Course Tracker
                </h2>
                <p className="text-xs text-neutral-600">
                  Keep track of the courses you are studying on Bonjour E-Learning or WATT
                  E-School so you can pick up right where you left off.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleAddStudyGoal} className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <select
              value={goalPlatform}
              onChange={(e) => setGoalPlatform(e.target.value as "bonjour" | "watt_eschool")}
              aria-label="Select learning platform for study goal"
              className="md:col-span-3 rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="bonjour">Bonjour E-Learning</option>
              <option value="watt_eschool">WATT E-School</option>
            </select>
            <input
              type="text"
              required
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Course name or module to study next..."
              className="md:col-span-4 rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={goalNotes}
              onChange={(e) => setGoalNotes(e.target.value)}
              placeholder="Next milestone or study note (optional)"
              className="md:col-span-3 rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={goalSaving}
              className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-charcoal hover:bg-coral text-white font-bold text-sm px-4 py-2.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Goal</span>
            </button>
          </form>

          {data.studyGoals.length === 0 ? (
            <p className="text-sm text-neutral-500 italic">
              No study goals saved yet. Add a course above to track your progress!
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.studyGoals.map((g) => (
                <div
                  key={g.id}
                  className="rounded-2xl bg-surface border border-neutral-200 p-4 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-plum">
                      {g.platformKey === "bonjour" ? "Bonjour E-Learning" : "WATT E-School"}
                    </span>
                    <p className="font-heading font-bold text-charcoal">{g.courseTitle}</p>
                    {g.notes && <p className="text-xs text-neutral-600">{g.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`Progress status for ${g.courseTitle}`}
                      value={g.progressStatus}
                      onChange={(e) =>
                        handleUpdateGoalStatus(
                          g.id,
                          e.target.value as "planned" | "in_progress" | "completed"
                        )
                      }
                      className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs font-semibold"
                    >
                      <option value="planned">Planned</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(g.id)}
                      aria-label="Remove study goal"
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Two-Way Foundation Inbox & Message Admin + SMS Preferences */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Foundation Inbox + Compose to Admin */}
          <section className="lg:col-span-7 rounded-3xl bg-white border border-neutral-200 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Inbox className="w-5 h-5 text-coral" />
                <h2 className="font-heading text-xl font-bold text-charcoal">
                  Foundation Inbox & Admin Messages
                </h2>
              </div>
              {data.unreadCount > 0 && (
                <span className="rounded-full bg-coral text-white px-2.5 py-0.5 text-xs font-bold">
                  {data.unreadCount} unread
                </span>
              )}
            </div>

            {/* Compose message directly to Admin */}
            <form
              onSubmit={handleSendMessageToAdmin}
              className="rounded-2xl bg-surface border border-neutral-200 p-4 space-y-3"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-plum flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Message Foundation Admin</span>
              </p>
              <input
                type="text"
                required
                value={msgSubject}
                onChange={(e) => setMsgSubject(e.target.value)}
                placeholder="Subject (e.g. Learning platform confirmation, Renewal question)"
                className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm"
              />
              <textarea
                required
                rows={3}
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                placeholder="Write your message to the Foundation team..."
                className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={msgSending}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-plum hover:bg-charcoal text-white text-xs font-bold cursor-pointer"
              >
                {msgSending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Send Message to Admin</span>
              </button>
            </form>

            {/* Message History */}
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {data.messages.length === 0 ? (
                <p className="text-sm text-neutral-500">
                  No messages yet. Use the form above anytime to contact Foundation Admin.
                </p>
              ) : (
                data.messages.map((m) => {
                  const fromAdmin = m.senderRole === "admin";
                  return (
                    <div
                      key={m.id}
                      className={`rounded-2xl border p-4 space-y-2 ${
                        fromAdmin && !m.isReadByMember
                          ? "border-coral/50 bg-coral/4"
                          : fromAdmin
                            ? "border-neutral-200 bg-white"
                            : "border-plum/25 bg-plum/4"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              fromAdmin
                                ? "bg-charcoal text-white"
                                : "bg-plum text-white"
                            }`}
                          >
                            {fromAdmin ? "Foundation Admin" : "You"}
                          </span>
                          <span className="font-heading font-bold text-sm text-charcoal">
                            {m.subject}
                          </span>
                        </div>
                        <span className="text-[11px] text-neutral-500">
                          {new Date(m.createdAt).toLocaleString("en-GH")}
                        </span>
                      </div>
                      <p className="text-sm text-neutral-700 whitespace-pre-line leading-relaxed">
                        {m.body}
                      </p>
                      {fromAdmin && (
                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() => handleToggleRead(m.id, !m.isReadByMember)}
                            className="text-xs font-bold text-plum hover:text-coral cursor-pointer"
                          >
                            {m.isReadByMember ? "Mark as unread" : "Mark as read"}
                          </button>
                          {m.smsStatus && m.smsStatus !== "not_requested" && (
                            <span className="text-[11px] text-neutral-500">
                              SMS copy: {m.smsStatus.replaceAll("_", " ")}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* SMS Preferences & Payment History */}
          <div className="lg:col-span-5 space-y-6">
            {/* Optional SMS Consent Card */}
            <section className="rounded-3xl bg-white border border-neutral-200 p-6 shadow-xs space-y-4">
              <h2 className="font-heading text-lg font-bold text-charcoal">
                Optional SMS-Copy Preferences
              </h2>
              <form onSubmit={handleSavePreferences} className="space-y-4">
                <div>
                  <label htmlFor="pref-phone" className="block text-xs font-bold text-charcoal mb-1">
                    Mobile Phone Number
                  </label>
                  <input
                    id="pref-phone"
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="e.g. 024 000 0000"
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <label className="flex items-start gap-2.5 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={smsConsentInput}
                    onChange={(e) => setSmsConsentInput(e.target.checked)}
                    className="mt-0.5 rounded border-neutral-300 text-coral focus:ring-coral"
                  />
                  <span>
                    I explicitly consent to receive optional SMS copies of Foundation
                    admin messages, payment confirmations, and renewal reminders at the
                    number above. (Standard network rates may apply; you may opt out
                    anytime.)
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={prefSaving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-charcoal hover:bg-coral text-white text-xs font-bold cursor-pointer"
                >
                  {prefSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Preferences</span>
                </button>
              </form>
            </section>

            {/* Payment History */}
            <section className="rounded-3xl bg-white border border-neutral-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg font-bold text-charcoal">
                  Payment History
                </h2>
                <button
                  type="button"
                  onClick={loadDashboard}
                  aria-label="Refresh dashboard"
                  className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
              {data.payments.length === 0 ? (
                <p className="text-sm text-neutral-500">
                  No paid transactions recorded on this account yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="border-b border-neutral-200 text-neutral-500 uppercase">
                      <tr>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Category / Ref</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {data.payments.map((pay) => (
                        <tr key={pay.id}>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            {new Date(pay.paidAt || pay.createdAt).toLocaleDateString("en-GH")}
                          </td>
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-charcoal capitalize">
                              {pay.purpose.replaceAll("_", " ")}
                            </p>
                            <p className="font-mono text-[11px] text-neutral-500">
                              {pay.reference}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3 font-bold whitespace-nowrap">
                            {formatGhs(pay.amountGhs)}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 font-bold uppercase text-[10px] ${
                                pay.status === "verified"
                                  ? "bg-emerald-50 text-emerald-800"
                                  : pay.status === "pending"
                                    ? "bg-amber-50 text-amber-800"
                                    : "bg-red-50 text-red-800"
                              }`}
                            >
                              {pay.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Scholarship / Training Applications (Separate Process) */}
            <section className="rounded-3xl bg-white border border-neutral-200 p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-bold text-charcoal">
                  Scholarship & Training Applications
                </h2>
                <Link
                  href="/application"
                  className="text-xs font-bold text-coral hover:underline"
                >
                  Apply →
                </Link>
              </div>
              {data.applications.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  No scholarship applications linked to this account yet. Membership and
                  scholarship applications are separate processes.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.applications.map((app) => (
                    <div
                      key={app.id}
                      className="rounded-xl bg-surface border border-neutral-200 p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-charcoal">
                          {app.reference}
                        </span>
                        <span className="rounded-full bg-white border border-neutral-300 px-2 py-0.5 font-bold uppercase text-[10px]">
                          {app.reviewStatus}
                        </span>
                      </div>
                      <p className="text-neutral-600">{app.courseCategories.join(", ")}</p>
                      <p className="text-[11px] text-neutral-500">{app.subscriptionOption}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
