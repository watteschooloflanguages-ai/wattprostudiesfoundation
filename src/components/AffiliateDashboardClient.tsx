"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  LayoutDashboard,
  Loader2,
  Lock,
  UserPlus,
  Users,
} from "lucide-react";
import { formatGhs, ORGANISATION_TYPE_LABELS } from "@/lib/domain";

interface AffiliateDashboardData {
  csrfToken: string;
  affiliate: {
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
  };
  membership: {
    id: number;
    status: string;
    startsAt: string | null;
    expiresAt: string | null;
  } | null;
  renewalCountdown: {
    state: string;
    daysRemaining: number | null;
    message: string;
  };
  canEnrolBeneficiaries: boolean;
  enrolmentBlockedReason: string | null;
  directoryVisible: boolean;
  beneficiaries: Array<{
    membershipId: number;
    userId: number;
    fullName: string;
    email: string;
    phone: string | null;
    mustSetPassword: boolean;
    status: string;
    expiresAt: string | null;
  }>;
  fees: {
    affiliateFeeGhs: number;
    beneficiaryFeeGhs: number;
  };
}

export function AffiliateDashboardClient() {
  const [data, setData] = useState<AffiliateDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Beneficiary form
  const [benName, setBenName] = useState("");
  const [benEmail, setBenEmail] = useState("");
  const [benPhone, setBenPhone] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const [createdInvite, setCreatedInvite] = useState<{
    fullName: string;
    email: string;
    inviteUrl: string;
    checkoutUrl: string | null;
  } | null>(null);

  const [payingAffiliate, setPayingAffiliate] = useState(false);
  const [payingBenId, setPayingBenId] = useState<number | null>(null);
  const [resendingUserId, setResendingUserId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/affiliate/dashboard", { cache: "no-store" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Could not load Affiliate-Dashboard.");
        return;
      }
      setData(await res.json());
    } catch {
      setError("Network error loading Affiliate-Dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/affiliate/dashboard", { cache: "no-store" });
        if (cancelled) return;
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          setError(d.error || "Could not load Affiliate-Dashboard.");
          return;
        }
        const json = await res.json();
        if (!cancelled) setData(json);
      } catch {
        if (!cancelled) setError("Network error loading Affiliate-Dashboard.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleResendInvite(beneficiaryUserId: number) {
    if (!data) return;
    setResendingUserId(beneficiaryUserId);
    setError(null);
    try {
      const res = await fetch("/api/affiliate/beneficiaries", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({ beneficiaryUserId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not regenerate invite link.");
        return;
      }
      setCreatedInvite({
        fullName: json.fullName,
        email: json.email,
        inviteUrl: json.inviteUrl,
        checkoutUrl: null,
      });
      setToast(`Fresh 72-hour activation link generated for ${json.fullName}.`);
      setTimeout(() => setToast(null), 5000);
    } finally {
      setResendingUserId(null);
    }
  }

  async function handlePayAffiliateMembership() {
    if (!data) return;
    setPayingAffiliate(true);
    setError(null);
    try {
      const isPending = !data.membership || data.membership.status === "pending_payment";
      const res = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({
          membershipId: data.membership?.id,
          purpose: isPending ? "affiliate_membership" : "affiliate_renewal",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not start affiliate payment.");
        return;
      }
      if (json.authorizationUrl) window.location.href = json.authorizationUrl;
    } finally {
      setPayingAffiliate(false);
    }
  }

  async function handlePayBeneficiaryFee(membershipId: number) {
    if (!data) return;
    setPayingBenId(membershipId);
    setError(null);
    try {
      const res = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({
          membershipId,
          purpose: "beneficiary_enrolment",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not start beneficiary payment.");
        return;
      }
      if (json.authorizationUrl) window.location.href = json.authorizationUrl;
    } finally {
      setPayingBenId(null);
    }
  }

  async function handleEnrolBeneficiary(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setEnrolling(true);
    setError(null);
    setCreatedInvite(null);
    try {
      const res = await fetch("/api/affiliate/beneficiaries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": data.csrfToken,
        },
        body: JSON.stringify({
          fullName: benName,
          email: benEmail,
          phone: benPhone,
          payNow: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not enrol beneficiary.");
        return;
      }
      setCreatedInvite({
        fullName: json.beneficiary.fullName,
        email: json.beneficiary.email,
        inviteUrl: json.inviteUrl,
        checkoutUrl: json.checkoutUrl,
      });
      setBenName("");
      setBenEmail("");
      setBenPhone("");
      await load();
    } finally {
      setEnrolling(false);
    }
  }

  async function handleToggleDirectoryConsent() {
    if (!data) return;
    const nextVal = !data.affiliate.directoryConsent;
    const res = await fetch("/api/affiliate/profile", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": data.csrfToken,
      },
      body: JSON.stringify({ directoryConsent: nextVal }),
    });
    if (res.ok) {
      setToast(
        nextVal
          ? "Public Affiliate Directory opt-in enabled."
          : "Public Affiliate Directory listing turned off."
      );
      setTimeout(() => setToast(null), 4000);
      await load();
    }
  }

  if (loading) {
    return (
      <div className="min-h-[65vh] bg-surface flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-plum" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-[65vh] bg-surface py-16 px-4 text-center">
        <p className="text-red-700">{error || "Could not load Affiliate-Dashboard."}</p>
      </div>
    );
  }

  const aff = data.affiliate;
  const mem = data.membership;
  const needsAffiliatePayment =
    aff.approvalStatus === "approved" &&
    (!mem ||
      mem.status === "pending_payment" ||
      data.renewalCountdown.state === "expired" ||
      data.renewalCountdown.state === "expiring_soon");

  return (
    <div className="min-h-screen bg-surface pb-16">
      <div className="bg-plum text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center overflow-hidden shrink-0">
              {aff.logoPath ? (
                <img
                  src={aff.logoPath}
                  alt={`${aff.organisationName} logo`}
                  className="w-full h-full object-contain bg-white p-1"
                />
              ) : (
                <Building2 className="w-7 h-7 text-gold" />
              )}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-gold">
                Affiliate-Dashboard
              </p>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold">
                {aff.organisationName}
              </h1>
              <p className="text-xs sm:text-sm text-neutral-200">
                {ORGANISATION_TYPE_LABELS[aff.organisationType] || aff.organisationType} ·
                Reg: {aff.registrationNumber}
              </p>
            </div>
          </div>

          <Link
            href="/dashboard/member"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-charcoal hover:bg-neutral-100 text-sm font-bold shrink-0"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Open Member-Dashboard</span>
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {toast && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 font-medium">
            {toast}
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

        {/* Status Summary Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-2">
            <p className="text-xs font-bold uppercase text-neutral-500">
              Application Approval Status
            </p>
            <p className="font-heading text-2xl font-bold capitalize text-charcoal">
              {aff.approvalStatus}
            </p>
            {aff.reviewNotes && (
              <p className="text-xs text-neutral-600">Review note: {aff.reviewNotes}</p>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-2">
            <p className="text-xs font-bold uppercase text-neutral-500">
              Affiliate Membership Status
            </p>
            <p className="font-heading text-2xl font-bold capitalize text-charcoal">
              {mem ? mem.status.replaceAll("_", " ") : "Pending"}
            </p>
            <p className="text-xs text-neutral-600">
              {mem?.expiresAt
                ? `Expires: ${new Date(mem.expiresAt).toLocaleDateString("en-GH")}`
                : data.renewalCountdown.message}
            </p>
            {needsAffiliatePayment && (
              <button
                type="button"
                disabled={payingAffiliate}
                onClick={handlePayAffiliateMembership}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-coral hover:bg-coral-dark text-white text-xs font-bold cursor-pointer"
              >
                {payingAffiliate ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CreditCard className="w-3.5 h-3.5" />
                )}
                <span>Pay Affiliate Fee ({formatGhs(data.fees.affiliateFeeGhs)})</span>
              </button>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-2">
            <p className="text-xs font-bold uppercase text-neutral-500">
              Public Directory Visibility
            </p>
            <p className="font-heading text-lg font-bold text-charcoal flex items-center gap-2">
              {data.directoryVisible ? (
                <>
                  <Eye className="w-5 h-5 text-emerald-600" />
                  <span>Visible in Directory</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-5 h-5 text-neutral-400" />
                  <span>Not Publicly Listed</span>
                </>
              )}
            </p>
            <p className="text-xs text-neutral-600">
              {data.directoryVisible
                ? "Approved, active, and opted in."
                : "Appears publicly only when approved, active, and opted in."}
            </p>
            <button
              type="button"
              onClick={handleToggleDirectoryConsent}
              className="text-xs font-bold text-plum hover:text-coral cursor-pointer"
            >
              {aff.directoryConsent
                ? "Turn off directory opt-in"
                : "Opt in to Public Affiliate Directory"}
            </button>
          </div>
        </div>

        {/* Beneficiary Enrolment Gate */}
        {!data.canEnrolBeneficiaries ? (
          <section className="rounded-3xl bg-amber-50 border-2 border-amber-200 p-6 sm:p-8 flex items-start gap-4">
            <Lock className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h2 className="font-heading text-xl font-bold text-amber-950">
                Beneficiary Enrolment Currently Locked
              </h2>
              <p className="text-sm text-amber-900 leading-relaxed">
                {data.enrolmentBlockedReason}
              </p>
            </div>
          </section>
        ) : (
          <section className="rounded-3xl bg-white border border-neutral-200 p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-xl font-bold text-charcoal flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-coral" />
                  <span>Enrol an Eligible Beneficiary</span>
                </h2>
                <p className="text-xs text-neutral-600 mt-1">
                  Configured Beneficiary fee: {formatGhs(data.fees.beneficiaryFeeGhs)} /
                  person / year. Passwords are never generated in plaintext — the learner
                  receives a secure one-time set-password link.
                </p>
              </div>
            </div>

            {createdInvite && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-sm text-emerald-950">
                    <p className="font-bold">
                      Beneficiary Account Created for {createdInvite.fullName} (
                      {createdInvite.email})
                    </p>
                    <p className="text-xs">
                      Share this one-time secure account activation link with the learner
                      (valid 72 hours; no plaintext password is ever stored or emailed):
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    readOnly
                    value={createdInvite.inviteUrl}
                    className="flex-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-mono text-charcoal"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(createdInvite.inviteUrl);
                      setToast("Activation link copied to clipboard.");
                      setTimeout(() => setToast(null), 3000);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-charcoal text-white text-xs font-bold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Invite Link</span>
                  </button>
                  {createdInvite.checkoutUrl && (
                    <a
                      href={createdInvite.checkoutUrl}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-coral hover:bg-coral-dark text-white text-xs font-bold"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Pay {formatGhs(data.fees.beneficiaryFeeGhs)} Now</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            <form
              onSubmit={handleEnrolBeneficiary}
              className="grid grid-cols-1 md:grid-cols-4 gap-3"
            >
              <input
                type="text"
                required
                value={benName}
                onChange={(e) => setBenName(e.target.value)}
                placeholder="Beneficiary full name"
                className="rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="email"
                required
                value={benEmail}
                onChange={(e) => setBenEmail(e.target.value)}
                placeholder="Beneficiary email"
                className="rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="tel"
                required
                value={benPhone}
                onChange={(e) => setBenPhone(e.target.value)}
                placeholder="Beneficiary phone"
                className="rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={enrolling}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-plum hover:bg-charcoal disabled:opacity-60 text-white font-bold text-sm px-4 py-2.5 cursor-pointer"
              >
                {enrolling ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>Enrol Beneficiary</span>
              </button>
            </form>
          </section>
        )}

        {/* Enrolled Beneficiaries List */}
        <section className="rounded-3xl bg-white border border-neutral-200 p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-xl font-bold text-charcoal flex items-center gap-2">
              <Users className="w-5 h-5 text-plum" />
              <span>Enrolled Beneficiaries ({data.beneficiaries.length})</span>
            </h2>
          </div>

          {data.beneficiaries.length === 0 ? (
            <p className="text-sm text-neutral-500">
              No beneficiaries have been enrolled by your organisation yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-neutral-200 text-xs uppercase text-neutral-500">
                  <tr>
                    <th className="py-2.5 pr-4">Beneficiary</th>
                    <th className="py-2.5 pr-4">Account Setup</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Expiry</th>
                    <th className="py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {data.beneficiaries.map((b) => (
                    <tr key={b.membershipId}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-charcoal">{b.fullName}</p>
                        <p className="text-xs text-neutral-500">{b.email}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {b.mustSetPassword ? (
                          <span className="text-amber-700 font-semibold">
                            Awaiting first-login password setup
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">
                            Account active
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                            b.status === "active"
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {b.status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-neutral-600">
                        {b.expiresAt
                          ? new Date(b.expiresAt).toLocaleDateString("en-GH")
                          : "—"}
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {b.status === "pending_payment" && data.canEnrolBeneficiaries && (
                            <button
                              type="button"
                              disabled={payingBenId === b.membershipId}
                              onClick={() => handlePayBeneficiaryFee(b.membershipId)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-coral hover:bg-coral-dark text-white text-xs font-bold cursor-pointer"
                            >
                              {payingBenId === b.membershipId ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <CreditCard className="w-3 h-3" />
                              )}
                              <span>Pay {formatGhs(data.fees.beneficiaryFeeGhs)}</span>
                            </button>
                          )}
                          {b.mustSetPassword && data.canEnrolBeneficiaries && (
                            <button
                              type="button"
                              disabled={resendingUserId === b.userId}
                              onClick={() => handleResendInvite(b.userId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-plum/35 text-plum hover:bg-plum/8 text-xs font-bold cursor-pointer"
                            >
                              {resendingUserId === b.userId ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : null}
                              <span>Resend Invite Link</span>
                            </button>
                          )}
                          {!(b.status === "pending_payment" && data.canEnrolBeneficiaries) &&
                            !(b.mustSetPassword && data.canEnrolBeneficiaries) && (
                              <span className="text-xs text-neutral-400">—</span>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
