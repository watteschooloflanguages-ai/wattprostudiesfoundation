"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Building2, Loader2, Upload } from "lucide-react";
import { PasswordInput } from "./PasswordInput";

export function AffiliateRegistrationForm({
  isSignedIn,
  existingUserEmail,
  csrfToken,
}: {
  isSignedIn: boolean;
  existingUserEmail?: string | null;
  csrfToken?: string | null;
}) {
  const router = useRouter();
  const [organisationName, setOrganisationName] = useState("");
  const [organisationType, setOrganisationType] = useState("ghanaian_ngo");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [organisationPhone, setOrganisationPhone] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [directoryConsent, setDirectoryConsent] = useState(true);

  // Account fields (when not signed in)
  const [accountFullName, setAccountFullName] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [accountPhone, setAccountPhone] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailExists, setEmailExists] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEmailExists(false);

    if (!isSignedIn && accountPassword !== confirmPassword) {
      setError("Account passwords do not match.");
      return;
    }

    if (logoFile && logoFile.size > 2 * 1024 * 1024) {
      setError("Organisation logo must be 2 MB or smaller.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("organisationName", organisationName);
      fd.append("organisationType", organisationType);
      fd.append("registrationNumber", registrationNumber);
      fd.append("location", location);
      fd.append("website", website);
      fd.append("organisationPhone", organisationPhone);
      fd.append("directoryConsent", directoryConsent ? "true" : "false");
      if (logoFile) fd.append("logo", logoFile);

      if (!isSignedIn) {
        fd.append("accountFullName", accountFullName);
        fd.append("accountEmail", accountEmail);
        fd.append("accountPhone", accountPhone);
        fd.append("accountPassword", accountPassword);
      }

      const res = await fetch("/api/auth/register/affiliate", {
        method: "POST",
        headers: csrfToken ? { "x-csrf-token": csrfToken } : {},
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "EMAIL_EXISTS") setEmailExists(true);
        setError(data.error || "Could not submit Affiliate application.");
        return;
      }

      router.push(data.redirectTo || "/dashboard/affiliate");
      router.refresh();
    } catch {
      setError("Network error submitting your application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
            <p>{error}</p>
          </div>
          {emailExists && (
            <div className="flex flex-wrap gap-3 pl-7 pt-1">
              <Link href="/login" className="font-bold underline text-coral-dark">
                Sign in to existing account
              </Link>
              <Link href="/forgot-password" className="font-bold underline text-plum">
                Reset password
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Organisation Details */}
      <div className="space-y-4">
        <h3 className="font-heading text-lg font-bold text-charcoal border-b border-neutral-200 pb-2">
          1. Organisation Details
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="aff-org-name" className="block text-sm font-semibold text-charcoal mb-1.5">
              Organisation Name <span className="text-coral">*</span>
            </label>
            <input
              id="aff-org-name"
              type="text"
              required
              value={organisationName}
              onChange={(e) => setOrganisationName(e.target.value)}
              placeholder="Official registered organisation name"
              className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-plum focus:ring-2 focus:ring-plum/20 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="aff-org-type" className="block text-sm font-semibold text-charcoal mb-1.5">
              Organisation Type <span className="text-coral">*</span>
            </label>
            <select
              id="aff-org-type"
              value={organisationType}
              onChange={(e) => setOrganisationType(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm focus:border-plum focus:ring-2 focus:ring-plum/20 focus:outline-none"
            >
              <option value="ghanaian_ngo">Ghanaian NGO</option>
              <option value="international_ngo_ghana">
                International NGO registered in Ghana
              </option>
              <option value="district_cbo">
                Community-based organisation registered with relevant district authorities
              </option>
            </select>
          </div>

          <div>
            <label htmlFor="aff-reg-num" className="block text-sm font-semibold text-charcoal mb-1.5">
              Registration Number <span className="text-coral">*</span>
            </label>
            <input
              id="aff-reg-num"
              type="text"
              required
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              placeholder="e.g. CG-NGO-2024-XXXX"
              className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-plum focus:ring-2 focus:ring-plum/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="aff-org-phone" className="block text-sm font-semibold text-charcoal mb-1.5">
              Organisation Phone <span className="text-coral">*</span>
            </label>
            <input
              id="aff-org-phone"
              type="tel"
              required
              value={organisationPhone}
              onChange={(e) => setOrganisationPhone(e.target.value)}
              placeholder="e.g. 024 323 9497"
              className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-plum focus:ring-2 focus:ring-plum/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="aff-location" className="block text-sm font-semibold text-charcoal mb-1.5">
              Location (Town / District / Region) <span className="text-coral">*</span>
            </label>
            <input
              id="aff-location"
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Adenta, Greater Accra"
              className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-plum focus:ring-2 focus:ring-plum/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="aff-website" className="block text-sm font-semibold text-charcoal mb-1.5">
              Website <span className="text-neutral-400 font-normal">(optional)</span>
            </label>
            <input
              id="aff-website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://your-organisation.org"
              className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-plum focus:ring-2 focus:ring-plum/20 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="aff-logo" className="block text-sm font-semibold text-charcoal mb-1.5">
              Organisation Logo{" "}
              <span className="text-neutral-400 font-normal">
                (optional — PNG, JPG, or WebP, max 2 MB)
              </span>
            </label>
            <label
              htmlFor="aff-logo"
              className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-neutral-300 bg-surface px-4 py-3 text-sm text-neutral-600 hover:border-plum cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Upload className="w-4 h-4 text-plum shrink-0" />
                <span className="truncate">
                  {logoFile ? logoFile.name : "Choose PNG, JPG, or WebP file (max 2 MB)"}
                </span>
              </span>
              <input
                id="aff-logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
              <span className="text-xs font-bold text-plum shrink-0">Browse</span>
            </label>
          </div>
        </div>
      </div>

      {/* Account Holder Details */}
      <div className="space-y-4">
        <h3 className="font-heading text-lg font-bold text-charcoal border-b border-neutral-200 pb-2">
          2. Account Contact & Sign-In Credentials
        </h3>

        {isSignedIn ? (
          <p className="rounded-xl bg-surface border border-neutral-200 p-4 text-sm text-neutral-700">
            This affiliate application will be attached to your signed-in account (
            <strong>{existingUserEmail}</strong>).
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="aff-acc-name" className="block text-sm font-semibold text-charcoal mb-1.5">
                Representative Full Name <span className="text-coral">*</span>
              </label>
              <input
                id="aff-acc-name"
                type="text"
                required
                value={accountFullName}
                onChange={(e) => setAccountFullName(e.target.value)}
                placeholder="Primary coordinator name"
                className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-plum focus:ring-2 focus:ring-plum/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="aff-acc-email" className="block text-sm font-semibold text-charcoal mb-1.5">
                Account Email <span className="text-coral">*</span>
              </label>
              <input
                id="aff-acc-email"
                type="email"
                required
                value={accountEmail}
                onChange={(e) => setAccountEmail(e.target.value)}
                placeholder="coordinator@organisation.org"
                className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-plum focus:ring-2 focus:ring-plum/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="aff-acc-phone" className="block text-sm font-semibold text-charcoal mb-1.5">
                Representative Phone <span className="text-coral">*</span>
              </label>
              <input
                id="aff-acc-phone"
                type="tel"
                required
                value={accountPhone}
                onChange={(e) => setAccountPhone(e.target.value)}
                placeholder="e.g. 020 000 0000"
                className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-plum focus:ring-2 focus:ring-plum/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="aff-acc-pass" className="block text-sm font-semibold text-charcoal mb-1.5">
                Password (min. 8 characters) <span className="text-coral">*</span>
              </label>
              <PasswordInput
                id="aff-acc-pass"
                value={accountPassword}
                onChange={setAccountPassword}
                minLength={8}
                autoComplete="new-password"
                placeholder="Create a secure password"
              />
            </div>

            <div>
              <label htmlFor="aff-acc-pass2" className="block text-sm font-semibold text-charcoal mb-1.5">
                Confirm Password <span className="text-coral">*</span>
              </label>
              <PasswordInput
                id="aff-acc-pass2"
                value={confirmPassword}
                onChange={setConfirmPassword}
                minLength={8}
                autoComplete="new-password"
                placeholder="Re-enter your password"
              />
            </div>
          </div>
        )}
      </div>

      {/* Directory Consent */}
      <div className="rounded-xl bg-surface border border-neutral-200 p-4 text-sm space-y-2">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={directoryConsent}
            onChange={(e) => setDirectoryConsent(e.target.checked)}
            className="mt-1 rounded border-neutral-300 text-plum focus:ring-plum"
          />
          <span className="text-neutral-700">
            <strong>Public Affiliate Directory consent (optional):</strong> If our
            organisation is approved and maintains an active Affiliate membership, display
            our organisation name, type, location, and contact details in the public
            Affiliate Directory so learners can find us.
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-plum hover:bg-charcoal disabled:opacity-60 text-white font-bold text-sm sm:text-base transition-colors cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Submitting Application...</span>
            </>
          ) : (
            <>
              <Building2 className="w-4 h-4" />
              <span>Submit Affiliate Application for Review</span>
            </>
          )}
        </button>

        <Link
          href="/login"
          className="text-sm font-semibold text-coral hover:text-coral-dark"
        >
          Already have an account? Sign in →
        </Link>
      </div>
    </form>
  );
}
