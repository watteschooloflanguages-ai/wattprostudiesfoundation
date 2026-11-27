"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Info, Loader2, Send } from "lucide-react";
import { APPLICATION_COURSE_CATEGORIES } from "@/lib/domain";
import type { SubscriptionOptionConfig } from "@/lib/settings";

export function ApplicationForm({
  subscriptionOptions,
}: {
  subscriptionOptions: SubscriptionOptionConfig[];
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [courseCategories, setCourseCategories] = useState<string[]>([]);
  const [courseNames, setCourseNames] = useState("");
  const [institution, setInstitution] = useState("");
  const [applicantStatus, setApplicantStatus] = useState<"student" | "staff">("student");
  const [staffTitle, setStaffTitle] = useState("");
  const [subscriptionOption, setSubscriptionOption] = useState(
    subscriptionOptions[0]?.label || ""
  );
  const [rulesAcknowledged, setRulesAcknowledged] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successRef, setSuccessRef] = useState<string | null>(null);

  function toggleCategory(cat: string) {
    setCourseCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (courseCategories.length === 0) {
      setError("Please select at least one course category.");
      return;
    }
    if (applicantStatus === "staff" && staffTitle.trim().length < 2) {
      setError("Staff title is required for staff applicants.");
      return;
    }
    if (!rulesAcknowledged) {
      setError(
        "Please acknowledge that you have read the rules and consent to the Foundation using this information to review your application."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          email,
          courseCategories,
          courseNames,
          institution: institution.trim() || "None",
          applicantStatus,
          staffTitle: applicantStatus === "staff" ? staffTitle : "",
          subscriptionOption,
          rulesAcknowledged,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit your application.");
        return;
      }
      setSuccessRef(data.reference);
    } catch {
      setError("Network error while recording your application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (successRef) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-7 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-2">
            <h3 className="font-heading text-2xl font-bold text-emerald-950">
              Application Recorded for Review
            </h3>
            <p className="text-sm text-emerald-900">
              Reference number: <strong className="font-mono">{successRef}</strong>
            </p>
            <p className="text-sm text-emerald-900 leading-relaxed">
              This local form records your application for Foundation review. It does not
              collect payment or guarantee a scholarship or training place. The Foundation
              will contact you about next steps.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setSuccessRef(null);
            setFullName("");
            setPhone("");
            setEmail("");
            setCourseCategories([]);
            setCourseNames("");
            setInstitution("");
            setStaffTitle("");
            setRulesAcknowledged(false);
          }}
          className="px-4 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-sm font-bold hover:bg-emerald-100 cursor-pointer"
        >
          Submit another application
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
          <p>{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label htmlFor="app-name" className="block text-sm font-semibold text-charcoal mb-1.5">
            Full Name <span className="text-coral">*</span>
          </label>
          <input
            id="app-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full legal name"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="app-phone" className="block text-sm font-semibold text-charcoal mb-1.5">
            Phone Number <span className="text-coral">*</span>
          </label>
          <input
            id="app-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 024 323 9497"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="app-email" className="block text-sm font-semibold text-charcoal mb-1.5">
            Email Address <span className="text-coral">*</span>
          </label>
          <input
            id="app-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
        </div>
      </div>

      {/* Course Categories Multi-select */}
      <fieldset className="space-y-2.5">
        <legend className="text-sm font-semibold text-charcoal">
          Course Categories <span className="text-coral">*</span>{" "}
          <span className="font-normal text-neutral-500">(select one or more)</span>
        </legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {APPLICATION_COURSE_CATEGORIES.map((category) => {
            const checked = courseCategories.includes(category);
            return (
              <label
                key={category}
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-sm cursor-pointer transition-colors ${
                  checked
                    ? "border-coral bg-coral/6 text-charcoal font-semibold"
                    : "border-neutral-200 bg-white hover:border-neutral-300 text-neutral-700"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCategory(category)}
                  className="mt-0.5 rounded border-neutral-300 text-coral focus:ring-coral"
                />
                <span>{category}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="app-courses" className="block text-sm font-semibold text-charcoal mb-1.5">
          Course Name(s) <span className="text-coral">*</span>
        </label>
        <textarea
          id="app-courses"
          required
          rows={3}
          value={courseNames}
          onChange={(e) => setCourseNames(e.target.value)}
          placeholder="List the specific course name(s) or topic areas you are applying for"
          className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="app-institution" className="block text-sm font-semibold text-charcoal mb-1.5">
            Institution or Organisation <span className="text-coral">*</span>
          </label>
          <input
            id="app-institution"
            type="text"
            required
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            placeholder='School, institution, or type "None"'
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
          <p className="mt-1 text-xs text-neutral-500">
            Enter “None” if not currently affiliated with an institution or organisation.
          </p>
        </div>

        <div>
          <span className="block text-sm font-semibold text-charcoal mb-1.5">
            Applicant Status <span className="text-coral">*</span>
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {(["student", "staff"] as const).map((st) => (
              <label
                key={st}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 px-3 text-sm font-semibold cursor-pointer ${
                  applicantStatus === st
                    ? "border-coral bg-coral/8 text-coral"
                    : "border-neutral-300 text-charcoal hover:border-neutral-400"
                }`}
              >
                <input
                  type="radio"
                  name="applicantStatus"
                  value={st}
                  checked={applicantStatus === st}
                  onChange={() => setApplicantStatus(st)}
                  className="text-coral focus:ring-coral"
                />
                <span className="capitalize">{st}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {applicantStatus === "staff" && (
        <div>
          <label htmlFor="app-staff-title" className="block text-sm font-semibold text-charcoal mb-1.5">
            Staff Title <span className="text-coral">*</span>
          </label>
          <input
            id="app-staff-title"
            type="text"
            required
            value={staffTitle}
            onChange={(e) => setStaffTitle(e.target.value)}
            placeholder="e.g. ICT Instructor, Administrative Officer, Coordinator"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
          />
        </div>
      )}

      {/* Editable Subscription Option */}
      <div className="space-y-2.5">
        <label htmlFor="app-option" className="block text-sm font-semibold text-charcoal">
          Subscription Option <span className="text-coral">*</span>
        </label>
        <select
          id="app-option"
          value={subscriptionOption}
          onChange={(e) => setSubscriptionOption(e.target.value)}
          className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm text-charcoal focus:border-coral focus:ring-2 focus:ring-coral/20 focus:outline-none"
        >
          {subscriptionOptions.map((opt) => (
            <option key={opt.id} value={opt.label}>
              {opt.label}
            </option>
          ))}
        </select>

        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950 flex items-start gap-2">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            <strong>For Foundation Confirmation:</strong> The listed options, fees,
            certificate terms, and institutional eligibility are editable by administrators
            and subject to final Foundation and external provider confirmation before
            launch. No payment is collected on this form.
          </span>
        </div>
      </div>

      {/* Acknowledgement */}
      <label className="flex items-start gap-3 rounded-xl bg-surface border border-neutral-200 p-4 text-sm cursor-pointer">
        <input
          type="checkbox"
          required
          checked={rulesAcknowledged}
          onChange={(e) => setRulesAcknowledged(e.target.checked)}
          className="mt-1 rounded border-neutral-300 text-coral focus:ring-coral"
        />
        <span className="text-neutral-700">
          I acknowledge that I have read the Foundation’s rules and consent to Nana Bene I
          Foundation using the information submitted in this form to review my
          application. I understand that submitting this application does not guarantee a
          scholarship or training place. <span className="text-coral">*</span>
        </span>
      </label>

      {/* Required Local Form Notice */}
      <div className="rounded-xl bg-plum/8 border border-plum/20 p-4 text-sm font-medium text-charcoal">
        This local form records your application for Foundation review. It does not
        collect payment or guarantee a scholarship or training place. The Foundation will
        contact you about next steps.
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-coral hover:bg-coral-dark disabled:opacity-60 text-white font-bold text-sm sm:text-base shadow-sm transition-colors cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Recording application...</span>
          </>
        ) : (
          <>
            <Send className="w-4 h-4" />
            <span>Submit Application for Review</span>
          </>
        )}
      </button>
    </form>
  );
}
