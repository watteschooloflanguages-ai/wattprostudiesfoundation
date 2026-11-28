"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { createContext, useActionState, useContext, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import type { FormState } from "@/lib/validation";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

const FormCtx = createContext<{ errors: Record<string, string>; pending: boolean }>({ errors: {}, pending: false });

/**
 * Wraps a server action. Entered values are kept when validation fails, results are
 * announced to screen readers, and an optional confirmation guards sensitive changes.
 */
export function ActionForm({ action, children, className, confirm, resetOnSuccess, messageBelow }: { action: Action; children: ReactNode; className?: string; confirm?: string; resetOnSuccess?: boolean; messageBelow?: boolean }) {
  // serverState and formAction serve the plain-HTML path (JavaScript switched off, or not loaded yet).
  const [serverState, formAction] = useActionState(action, { ok: false } as FormState);
  // With JavaScript running, the action is called directly (see onSubmit) so that a request which
  // fails on the way can be caught. Otherwise the error would replace the whole page.
  const [clientState, setClientState] = useState<FormState | null>(null);
  const state = clientState ?? serverState;
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const messageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) formRef.current?.reset();
    if (state.message) messageRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [state, resetOnSuccess]);

  const message = state.message ? (
    <div ref={messageRef} role={state.ok ? "status" : "alert"} className={`mb-4 rounded-2xl border-l-4 px-4 py-3 text-[0.95rem] ${state.ok ? "border-green-700 bg-green-50 text-green-900" : "border-coral-dark bg-blush text-charcoal"} ${messageBelow ? "mt-4 mb-0" : ""}`}>
      <p className="font-semibold">{state.message}</p>
      {state.link && (
        <p className="mt-1">
          <Link className="link" href={state.link.href}>
            {state.link.label}
          </Link>
        </p>
      )}
      {state.secret && (
        <div className="mt-3">
          <label className="block text-sm">
            {state.secret.label}
            <input readOnly className="input mt-1 font-mono text-sm" value={state.secret.value} onFocus={(e) => e.currentTarget.select()} />
          </label>
        </div>
      )}
    </div>
  ) : null;

  return (
    // `action` makes this a real POST form in the served HTML. If someone submits before the page's
    // JavaScript has loaded (slow connection) or with JavaScript off, the fields are POSTed to the
    // server action instead of being appended to the address bar as a GET query string.
    <form
      ref={formRef}
      className={className}
      action={formAction}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        if (confirm && !window.confirm(confirm)) return;
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(async () => {
          try {
            setClientState(await action(state, fd));
          } catch (error) {
            // Redirects (for example to the payment page, or to Member Login when a session has
            // ended) arrive here as a special error that Next.js must be allowed to carry on with.
            unstable_rethrow(error);
            // Anything else means the request did not complete: no signal, a dropped connection,
            // or the server could not answer. The form stays exactly as it was typed.
            setClientState({
              ok: false,
              message: navigator.onLine
                ? "We could not confirm that this was sent, because the server did not answer. Nothing you typed has been lost. Please wait a moment and press the button again. If it keeps happening, reload the page."
                : "We could not confirm that this was sent, because your device appears to be offline. Nothing you typed has been lost. Check your connection and press the button again.",
            });
          }
        });
      }}
    >
      <FormCtx.Provider value={{ errors: state.errors ?? {}, pending }}>
        {!messageBelow && message}
        {children}
        {messageBelow && message}
      </FormCtx.Provider>
    </form>
  );
}

type FieldProps = {
  label: string;
  name: string;
  hint?: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  autoComplete?: string;
  placeholder?: string;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email" | "url";
  rows?: number;
  options?: { value: string; label: string }[];
  accept?: string;
  maxLength?: number;
  /** Shown in place of "optional" for fields that are only needed in some cases. */
  note?: string;
};

export function Field({ label, name, hint, type = "text", required, options, rows, note, ...rest }: FieldProps) {
  const id = useId();
  const { errors } = useContext(FormCtx);
  const error = errors[name];
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  const common = { id, name, required, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, className: "input" } as const;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label} {required ? <span className="text-coral-dark" aria-hidden="true">*</span> : <span className="font-normal text-neutral-600">({note ?? "optional"})</span>}
      </label>
      {options ? (
        <select {...common} defaultValue={rest.defaultValue ?? ""}>
          <option value="" disabled>
            Select…
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : rows ? (
        <textarea {...common} rows={rows} defaultValue={rest.defaultValue} placeholder={rest.placeholder} maxLength={rest.maxLength} />
      ) : (
        <input {...common} type={type} {...rest} />
      )}
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Password input with a show/hide "eye" toggle that is a real, labelled button. */
export function PasswordField({ label, name, hint, autoComplete = "current-password" }: { label: string; name: string; hint?: string; autoComplete?: string }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const { errors } = useContext(FormCtx);
  const error = errors[name];
  return (
    <div>
      <label htmlFor={id} className="label">
        {label} <span className="text-coral-dark" aria-hidden="true">*</span>
      </label>
      <div className="relative">
        <input id={id} name={name} type={visible ? "text" : "password"} required autoComplete={autoComplete} className="input pr-14" aria-invalid={error ? true : undefined} aria-describedby={[hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined} />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible} aria-label="Show password" title={visible ? "Hide password" : "Show password"} className="absolute inset-y-0 right-1 my-1 grid w-12 place-items-center rounded-lg text-neutral-700 hover:bg-neutral-100">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="M4 4l16 16" />}
          </svg>
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Shows a field's server-side error once, for groups of inputs that share a name. */
export function FieldError({ name }: { name: string }) {
  const { errors } = useContext(FormCtx);
  return errors[name] ? <p className="field-error" role="alert">{errors[name]}</p> : null;
}

export function CheckField({ name, children, required, defaultChecked, value, hideError }: { name: string; children: ReactNode; required?: boolean; defaultChecked?: boolean; value?: string; hideError?: boolean }) {
  const id = useId();
  const { errors } = useContext(FormCtx);
  const error = hideError ? undefined : errors[name];
  return (
    <div>
      <div className="flex items-start gap-3">
        <input id={id} name={name} type="checkbox" value={value} required={required} defaultChecked={defaultChecked} className="mt-1 h-5 w-5 shrink-0 accent-[#b92b28]" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
        <label htmlFor={id} className="text-[0.95rem] leading-relaxed text-neutral-800">
          {children}
        </label>
      </div>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ children, className = "btn btn-primary", name, value, pendingLabel = "Please wait…" }: { children: ReactNode; className?: string; name?: string; value?: string; pendingLabel?: string }) {
  const { pending } = useContext(FormCtx);
  return (
    <button type="submit" name={name} value={value} disabled={pending} className={className}>
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Staff title is only needed for staff applicants, so it appears when "Staff" is chosen. */
export function ApplicantStatusFields() {
  const [status, setStatus] = useState("");
  const { errors } = useContext(FormCtx);
  return (
    <>
      <fieldset>
        <legend className="label">
          Status <span className="text-coral-dark" aria-hidden="true">*</span>
        </legend>
        <div className="flex flex-wrap gap-3">
          {[
            ["student", "Student"],
            ["staff", "Staff"],
          ].map(([value, label]) => (
            <label key={value} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-neutral-400 bg-white px-4 py-2 has-[:checked]:border-2 has-[:checked]:border-plum has-[:checked]:bg-[#f6eef8]">
              <input type="radio" name="applicantStatus" value={value} required checked={status === value} onChange={() => setStatus(value)} className="h-4 w-4 accent-[#6c3477]" />
              {label}
            </label>
          ))}
        </div>
        {errors.applicantStatus && <p className="field-error">{errors.applicantStatus}</p>}
      </fieldset>
      {status === "staff" && <Field label="Staff title" name="staffTitle" required hint="Required for staff applicants, for example “ICT Tutor”." maxLength={120} />}
    </>
  );
}
