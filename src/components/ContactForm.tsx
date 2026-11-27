"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";

export function ContactForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("Membership Enquiry");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, phone, topic, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send message.");
        return;
      }
      setSentMessage(data.message);
      setFullName("");
      setEmail("");
      setPhone("");
      setMessage("");
    } catch {
      setError("Network error sending message. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-sm text-red-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <p>{error}</p>
        </div>
      )}

      {sentMessage && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
          <p>{sentMessage}</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="contact-name" className="block text-sm font-semibold text-charcoal mb-1.5">
            Full Name <span className="text-coral">*</span>
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="contact-email" className="block text-sm font-semibold text-charcoal mb-1.5">
            Email Address <span className="text-coral">*</span>
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="contact-phone" className="block text-sm font-semibold text-charcoal mb-1.5">
            Phone Number <span className="text-neutral-400 font-normal">(optional)</span>
          </label>
          <input
            id="contact-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 024 323 9497"
            className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="contact-topic" className="block text-sm font-semibold text-charcoal mb-1.5">
            Topic
          </label>
          <select
            id="contact-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm focus:border-coral focus:outline-none"
          >
            <option>Membership Enquiry</option>
            <option>Scholarship / Training Application</option>
            <option>Affiliate Partnership</option>
            <option>Learning Platform Access Support</option>
            <option>Donations & Fundraising</option>
            <option>General Support</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="contact-msg" className="block text-sm font-semibold text-charcoal mb-1.5">
          Message <span className="text-coral">*</span>
        </label>
        <textarea
          id="contact-msg"
          required
          rows={4}
          minLength={10}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="How can the Foundation team assist you?"
          className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-coral focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-coral hover:bg-coral-dark disabled:opacity-60 text-white font-bold text-sm cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Sending...</span>
          </>
        ) : (
          <>
            <Send className="w-4 h-4" />
            <span>Send Message</span>
          </>
        )}
      </button>
    </form>
  );
}
