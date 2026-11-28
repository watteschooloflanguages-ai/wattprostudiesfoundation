import { asc, eq } from "drizzle-orm";
import Image from "next/image";
import { IMG } from "@/assets/images";
import Link from "next/link";
import type { ReactNode } from "react";
import { ActionForm, CheckField, Field, FieldError, PasswordField, SubmitButton } from "@/components/forms";
import { CheckList, Notice, PageHero, StatusBadge } from "@/components/site-chrome";
import { db } from "@/db";
import { volunteerRoles, volunteers } from "@/db/schema";
import { applyVolunteerAction } from "@/lib/actions/volunteer";
import { getCurrentUser, getSettings } from "@/lib/auth";
import {
  GHANA_REGIONS,
  SITE_NAME,
  VOLUNTEER_AVAILABILITY,
  VOLUNTEER_BACKGROUNDS,
  VOLUNTEER_DECLARATION,
  VOLUNTEER_DIGITAL_SKILLS,
  VOLUNTEER_EXPERTISE,
  VOLUNTEER_GENDERS,
  VOLUNTEER_NOTE,
  VOLUNTEER_QUALIFICATIONS,
  VOLUNTEER_SERVICE_AREAS,
  VOLUNTEER_SKILL_LEVELS,
  VOLUNTEER_TRAINING,
} from "@/lib/content";
import { VOLUNTEER_STATUS_HELP, formatDate } from "@/lib/rules";

export const metadata = { title: "Our Volunteers" };

/*
 * The wording on this page is the Foundation's programme document. Three things were adapted to the
 * rest of the site: the Foundation's name is written as it is everywhere else here; the learning
 * platforms are described as the training partner's (the Foundation does not operate them); and
 * "persons with disabilities" is used, as on every other page.
 */
const ABOUT = [
  `${SITE_NAME} recruits and places passionate, driven young Ghanaians in rural, urban, and underserved communities across the country, enabling them to serve and make meaningful contributions within their own communities.`,
  "Through this initiative, Volunteers have the opportunity to apply their educational knowledge, strengthen their critical-thinking and problem-solving abilities, explore new perspectives, and step outside their comfort zones. They gain a deeper understanding of the communities they serve while developing valuable personal and professional skills.",
  "Volunteers play an important role in mobilizing schools, individuals, and corporate organizations to join the Foundation's tailored membership programmes and access the digital learning platforms offered through our training partner. They also help identify, recruit, and support beneficiaries seeking to acquire in-demand IT skills through self-paced e-learning.",
];
const OPPORTUNITY = [
  `Joining ${SITE_NAME} as a Volunteer offers more than an opportunity to serve. It provides practical field experience, professional exposure, leadership development, networking opportunities, and the chance to contribute directly to digital inclusion and community empowerment.`,
  "By combining structured training with hands-on community engagement, our Volunteers become catalysts for positive change, helping young Ghanaians, underserved populations and persons with disabilities access opportunities in technology and digital careers.",
];

const opts = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));
const star = (
  <span className="text-coral-dark" aria-hidden="true">
    *
  </span>
);

function FormSection({ letter, title, children }: { letter: string; title: string; children: ReactNode }) {
  return (
    <section id={`form-section-${letter}`} aria-labelledby={`section-${letter}`} className="grid scroll-mt-28 gap-5 border-t border-neutral-200 pt-7 first:border-t-0 first:pt-0">
      <h3 id={`section-${letter}`} className="text-xl">
        <span className="text-coral-dark">Section {letter}:</span> {title}
      </h3>
      {children}
    </section>
  );
}

function CheckGroup({ legend, name, options, required, wide }: { legend: string; name: string; options: { value: string; label: string }[]; required?: boolean; wide?: boolean }) {
  return (
    <fieldset>
      <legend className="label">
        {legend} {required && star} <span className="font-normal text-neutral-600">(select all that apply)</span>
      </legend>
      <div className={`grid gap-2 sm:grid-cols-2 ${wide ? "lg:grid-cols-3" : ""}`}>
        {options.map((o) => (
          <CheckField key={o.value} name={name} value={o.value} hideError>
            {o.label}
          </CheckField>
        ))}
      </div>
      <FieldError name={name} />
    </fieldset>
  );
}

export default async function VolunteerPage() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  const roles = await db.select().from(volunteerRoles).where(eq(volunteerRoles.active, true)).orderBy(asc(volunteerRoles.sortOrder), asc(volunteerRoles.id));
  const [mine] = user ? await db.select().from(volunteers).where(eq(volunteers.userId, user.id)).limit(1) : [];
  const open = settings.volunteer_open === "true";
  const canApply = open && user?.role !== "admin" && (!mine || mine.status === "inactive");

  return (
    <>
      <PageHero title="Volunteer Recruitment and Community Development Programme" kicker="Our Volunteers">
        <p>Serve in your own community and help young Ghanaians and underserved learners reach opportunities in technology.</p>
        <p className="mt-6">
          <a href="#register" className="btn btn-gold">
            Apply to volunteer
          </a>
        </p>
      </PageHero>

      <section className="section">
        <div className="container-page">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="kicker">Nana Bene I Foundation</p>
              <h2 className="h-section">About our volunteer programme</h2>
              {ABOUT.map((paragraph) => (
                <p key={paragraph} className="copy mt-5">
                  {paragraph}
                </p>
              ))}
            </div>
            <Image
              src={IMG.volunteerCommunity}
              alt="Illustration: a volunteer holding a tablet talks with community members outside a community building. Among them are an older man, a mother with her child, a teenager and a young woman who uses a wheelchair."
              sizes="(min-width: 1024px) 520px, 100vw"
              className="h-auto w-full rounded-3xl shadow-sm"
            />
          </div>
          <div className="card mt-12">
            <h3 className="text-xl text-plum">Volunteer assignments</h3>
            {roles.length === 0 ? (
              <p className="mt-4 text-neutral-700">The Foundation has not listed volunteer assignments yet. Please contact us.</p>
            ) : (
              <div className="mt-5">
                <CheckList className="sm:grid-cols-2 lg:grid-cols-4" items={roles.map((r) => (r.confirmed ? r.label : `${r.label} (to be confirmed)`))} />
              </div>
            )}
            <p className="mt-6 max-w-[85ch] text-[0.95rem] leading-relaxed text-neutral-700">
              Volunteers introduce people and organisations to the Foundation. Joining works the same way for everyone: members join and pay on this website, and beneficiaries are enrolled by an approved affiliate organisation. Volunteers do not collect membership fees or donations.
            </p>
          </div>
        </div>
      </section>

      <section className="section bg-sand">
        <div className="container-page">
          <p className="kicker">Eligibility</p>
          <h2 className="h-section">Who can become a Volunteer?</h2>
          <p className="copy mt-4">Our Volunteers come from diverse educational and professional backgrounds, including:</p>
          <ul className="mt-6 flex flex-wrap gap-2.5">
            {VOLUNTEER_BACKGROUNDS.map((b) => (
              <li key={b} className="rounded-full bg-white px-4 py-2 font-semibold text-charcoal ring-1 ring-black/10">
                {b}
              </li>
            ))}
            <li className="px-2 py-2 text-neutral-700">and other related disciplines.</li>
          </ul>
          <div className="mt-8 max-w-3xl">
            <Notice>
              <strong>Applicants must possess a college degree or demonstrate equivalent professional experience.</strong> Previous experience in the social development sector, particularly in project design, implementation, coordination, and monitoring, will be an added advantage.
            </Notice>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container-page grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="kicker">Preparing you to serve</p>
            <h2 className="h-section">Volunteer training and professional development</h2>
            <p className="copy mt-5">To equip Volunteers for success, {SITE_NAME} provides expert-led training in essential professional and community development skills, including:</p>
            <div className="card mt-7">
              <CheckList className="sm:grid-cols-2" items={VOLUNTEER_TRAINING} />
            </div>
          </div>
          {/* The Foundation's own photograph. On wide screens it sits to the left of the text. */}
          <Image
            src={IMG.volunteerTraining}
            alt="A man in a Nana Bene I IT Foundation polo shirt holding an open laptop in a computer classroom."
            sizes="(min-width: 640px) 384px, 90vw"
            className="mx-auto h-auto w-full max-w-sm rounded-3xl shadow-sm lg:order-first"
          />
        </div>
      </section>

      <section className="on-dark bg-plum text-white">
        <div className="container-page grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <p className="kicker">Why volunteer</p>
            <h2 className="mt-3 text-3xl sm:text-4xl">A life-changing opportunity</h2>
            {OPPORTUNITY.map((paragraph) => (
              <p key={paragraph} className="mt-5 max-w-[66ch] text-[1.0625rem] leading-relaxed text-neutral-100">
                {paragraph}
              </p>
            ))}
            <p className="mt-7 max-w-3xl font-heading text-xl font-bold text-gold">Together, we can bridge the digital divide, empower communities, and create pathways to sustainable opportunities through IT education.</p>
          </div>
          <Image
            src={IMG.volunteerLearning}
            alt="Illustration: a volunteer encourages two learners working on laptops at a table, a teenage girl and a young man who uses a wheelchair."
            sizes="(min-width: 1024px) 480px, 100vw"
            className="h-auto w-full rounded-3xl"
          />
        </div>
      </section>

      <section className="section bg-sand" id="register">
        <div className="container-page max-w-4xl">
          <p className="kicker">Apply</p>
          <h2 className="h-section">Volunteer Application Form</h2>
          <ol className="mt-5 list-decimal space-y-1.5 pl-6 leading-relaxed text-neutral-800">
            <li>Complete sections A to G below. This also creates a free account so you can follow your application.</li>
            <li>The Foundation reviews your application and may contact you and your two referees.</li>
            <li>Successful applicants are contacted about training and placement.</li>
          </ol>
          <div className="mt-6">
            <Notice tone="warning">{VOLUNTEER_NOTE}</Notice>
          </div>

          <div className="card mt-8">
            {mine && mine.status !== "inactive" ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-2xl">Your volunteer application</h3>
                  <StatusBadge status={mine.status} />
                </div>
                <p className="mt-3 leading-relaxed text-neutral-700">{VOLUNTEER_STATUS_HELP[mine.status]}</p>
                <Link href="/dashboard" className="btn btn-primary mt-6">
                  Open your dashboard
                </Link>
              </>
            ) : user?.role === "admin" ? (
              <>
                <h3 className="text-2xl">Volunteer applications</h3>
                <p className="mt-3 text-neutral-700">Administrator accounts cannot apply to volunteer. Review applications in the Admin-Dashboard.</p>
              </>
            ) : !open ? (
              <>
                <h3 className="text-2xl">Applications are closed at the moment</h3>
                <p className="mt-3 leading-relaxed text-neutral-700">The Foundation is not accepting volunteer applications right now. Please contact us if you would like to help.</p>
                <Link href="/contact" className="btn btn-outline mt-6">
                  Contact Us
                </Link>
              </>
            ) : (
              canApply && (
                <>
                  <p className="text-neutral-700">
                    Fields marked <span className="font-bold text-coral-dark">*</span> are required.
                  </p>
                  <ActionForm action={applyVolunteerAction} className="mt-6 grid gap-8">
                    <nav aria-label="Volunteer application sections" className="rounded-2xl bg-sand p-4">
                      <p className="text-sm font-semibold text-neutral-700">Jump to a section</p>
                      <ol className="mt-2 flex flex-wrap gap-2">
                        {[
                          ["A", "Personal"],
                          ["B", "Education"],
                          ["C", "Professional"],
                          ["D", "Interest"],
                          ["E", "Digital skills"],
                          ["F", "References"],
                          ["G", "Declaration"],
                        ].map(([letter, label]) => (
                          <li key={letter}><a href={`#form-section-${letter}`} className="btn-sm-outline">{letter}. {label}</a></li>
                        ))}
                      </ol>
                    </nav>
                    <FormSection letter="A" title="Personal information">
                      {user ? (
                        <>
                          <Notice>
                            You are applying with your existing account: <strong>{user.name}</strong> ({user.email}).
                          </Notice>
                          <Field label="Telephone number" name="phone" type="tel" required autoComplete="tel" inputMode="tel" defaultValue={user.phone ?? ""} placeholder="024 000 0000" />
                        </>
                      ) : (
                        <>
                          <p className="text-neutral-700">
                            Already have an account? <Link href="/login" className="link">Sign in first</Link>, then return to this form.
                          </p>
                          <Field label="Full name" name="name" required autoComplete="name" maxLength={120} />
                        </>
                      )}
                      <div className="grid gap-5 sm:grid-cols-3">
                        <Field label="Date of birth" name="dateOfBirth" type="date" required autoComplete="bday" />
                        <Field label="Gender" name="gender" required options={opts(VOLUNTEER_GENDERS)} />
                        <Field label="Nationality" name="nationality" required maxLength={80} placeholder="Ghanaian" />
                      </div>
                      <Field label="Residential address" name="address" required maxLength={300} autoComplete="street-address" />
                      <div className="grid gap-5 sm:grid-cols-3">
                        <Field label="Region" name="region" required options={opts([...GHANA_REGIONS, "Outside Ghana"])} />
                        <Field label="District/Municipality" name="district" required maxLength={120} />
                        <Field label="Community" name="community" required maxLength={120} />
                      </div>
                      <div className="grid gap-5 sm:grid-cols-2">
                        {!user && <Field label="Telephone number" name="phone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="024 000 0000" />}
                        <Field label="WhatsApp number" name="whatsapp" type="tel" inputMode="tel" note="if different" />
                      </div>
                      {!user && <Field label="Email address" name="email" type="email" required autoComplete="email" hint="You will sign in with this email address to follow your application." />}
                    </FormSection>

                    <FormSection letter="B" title="Educational background">
                      <Field label="Highest educational qualification" name="qualification" required options={opts(VOLUNTEER_QUALIFICATIONS)} hint="Applicants must possess a college degree or demonstrate equivalent professional experience." />
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field label="Name of institution" name="institution" maxLength={200} note="required for an academic qualification" />
                        <Field label="Course of study" name="course" maxLength={200} note="required for an academic qualification" />
                      </div>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field label="Year of completion" name="completionYear" inputMode="numeric" maxLength={4} placeholder="2019" note="required for an academic qualification" />
                        <Field label="Professional qualification" name="professionalQualification" maxLength={200} note="if applicable" />
                      </div>
                    </FormSection>

                    <FormSection letter="C" title="Professional background">
                      <div className="grid gap-5 sm:grid-cols-3">
                        <Field label="Current occupation" name="occupation" required maxLength={150} hint="Enter “None” if you are not working at present." />
                        <Field label="Employer/Organization" name="employer" maxLength={200} />
                        <Field label="Years of work experience" name="yearsExperience" required inputMode="numeric" maxLength={2} placeholder="0" />
                      </div>
                      <Field label="Previous volunteer or NGO experience" name="previousExperience" rows={3} maxLength={2000} hint="For example project design, implementation, coordination or monitoring." />
                      <CheckGroup legend="Areas of professional expertise" name="expertise" options={opts(VOLUNTEER_EXPERTISE)} required wide />
                      <Field label="Other area of expertise" name="expertiseOther" maxLength={120} />
                    </FormSection>

                    <FormSection letter="D" title="Volunteer interest and availability">
                      <Field label={`Why do you want to volunteer with ${SITE_NAME}?`} name="motivation" required rows={4} maxLength={2000} />
                      <CheckGroup legend="Preferred volunteer assignment" name="roleIds" options={roles.map((r) => ({ value: String(r.id), label: r.label }))} required />
                      <Field label="Other assignment" name="assignmentOther" maxLength={120} />
                      <CheckGroup legend="Preferred area of service" name="serviceAreas" options={opts(VOLUNTEER_SERVICE_AREAS)} required />
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field label="Preferred region" name="preferredRegion" required options={opts(["Any region", ...GHANA_REGIONS])} />
                      </div>
                      <CheckGroup legend="Availability" name="availability" options={opts(VOLUNTEER_AVAILABILITY)} required />
                    </FormSection>

                    <FormSection letter="E" title="Digital skills and IT knowledge">
                      <p className="text-neutral-700">Indicate your level of knowledge for each skill.</p>
                      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {VOLUNTEER_DIGITAL_SKILLS.map((skill, i) => (
                          <Field key={skill} label={skill} name={`skill_${i}`} required options={opts(VOLUNTEER_SKILL_LEVELS)} />
                        ))}
                      </div>
                    </FormSection>

                    <FormSection letter="F" title="References">
                      <p className="text-neutral-700">Two professional or academic references. Please tell them the Foundation may contact them.</p>
                      {[1, 2].map((n) => (
                        <fieldset key={n} className="grid gap-5 rounded-2xl bg-sand p-5">
                          <legend className="float-left mb-1 w-full font-heading text-lg font-bold">Professional/Academic Reference {n}</legend>
                          <div className="grid gap-5 sm:grid-cols-2">
                            <Field label="Name" name={`ref${n}Name`} required maxLength={120} />
                            <Field label="Organization" name={`ref${n}Org`} required maxLength={200} />
                            <Field label="Telephone" name={`ref${n}Phone`} type="tel" required inputMode="tel" />
                            <Field label="Email" name={`ref${n}Email`} type="email" />
                          </div>
                        </fieldset>
                      ))}
                    </FormSection>

                    {!user && (
                      <section aria-labelledby="section-account" className="grid gap-5 border-t border-neutral-200 pt-7">
                        <h3 id="section-account" className="text-xl">
                          Your password
                        </h3>
                        <p className="text-neutral-700">Choose a password so you can sign in later to follow your application and exchange messages with the Foundation.</p>
                        <div className="grid gap-5 sm:grid-cols-2">
                          <PasswordField label="Password" name="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." />
                          <PasswordField label="Confirm password" name="confirmPassword" autoComplete="new-password" />
                        </div>
                      </section>
                    )}

                    <FormSection letter="G" title="Declaration">
                      <ul className="grid gap-3 rounded-2xl bg-sand p-5 leading-relaxed text-neutral-800">
                        {VOLUNTEER_DECLARATION.map((statement) => (
                          <li key={statement}>{statement}</li>
                        ))}
                      </ul>
                      <CheckField name="declaration" required>
                        I have read this declaration and I agree to it. {star}
                      </CheckField>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field label="Signature (type your full name)" name="signature" required maxLength={120} hint="Typing your name here is your signature." />
                        <div>
                          <p className="label">Date</p>
                          <p className="rounded-xl bg-sand px-4 py-3 text-base">{formatDate(new Date())}</p>
                          <p className="hint">Recorded automatically when you submit.</p>
                        </div>
                      </div>
                    </FormSection>

                    <div>
                      <SubmitButton pendingLabel="Sending your application…">Submit application</SubmitButton>
                    </div>
                  </ActionForm>
                </>
              )
            )}
          </div>
        </div>
      </section>
    </>
  );
}
