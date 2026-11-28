import Image from "next/image";
import { IMG } from "@/assets/images";
import Link from "next/link";
import { ExternalButton, Notice, PageHero } from "@/components/site-chrome";
import { YouTubeEmbed } from "@/components/youtube-embed";
import { getSettings } from "@/lib/auth";
import { IT_TOPICS, LANGUAGE_TOPICS, ORG_TYPES, VALUES } from "@/lib/content";
import { feeLabels } from "@/lib/settings";

export const metadata = { title: "Training Partner" };

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-black/10">
      <h4 className="text-lg text-plum">{title}</h4>
      <p className="mt-2 leading-relaxed text-neutral-700">{children}</p>
    </div>
  );
}

export default async function TrainingPartnerPage() {
  const settings = await getSettings();
  const fees = feeLabels(settings);

  return (
    <>
      <PageHero title="Training partner" kicker="Learning platforms and membership">
        <p>The learning platforms described on this page are run by independent providers, not by the Foundation. Course availability, prices and access terms are set by each provider.</p>
      </PageHero>

      <section className="section bg-sand">
        <div className="container-page grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="kicker">Important video</p>
            <h2 className="h-section">A must-watch opportunity to learn</h2>
            <p className="copy mt-5">Knowledge creates opportunities, inspires change and opens doors. Take a few minutes to watch and discover something worth knowing.</p>
          </div>
          <YouTubeEmbed id="A42-YzZdO6U" title="A must-watch opportunity to learn" />
        </div>
      </section>

      <section className="section">
        <div className="container-page max-w-4xl">
          <h2 className="h-section mt-0">Training partner</h2>
          <p className="mt-5 text-xl leading-relaxed text-neutral-800">Bridging the digital divide through education, innovation and opportunity. We work to make technology education, professional training and career development more accessible to Ghanaian youth, girls and persons with disabilities.</p>
          <Link href="/membership" className="btn btn-primary mt-8">
            Explore membership options
          </Link>
        </div>
      </section>

      <section className="section bg-sand">
        <div className="container-page grid items-start gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <Image src={IMG.foundationPartner} alt="A person in traditional Ghanaian kente dress seated in a community setting." sizes="(min-width: 1024px) 420px, 100vw" className="mx-auto h-auto w-full max-w-md rounded-3xl shadow-sm" />
          <div>
            <p className="kicker">The Foundation</p>
            <h2 className="h-section">Our overview</h2>
            <p className="copy mt-5">Our sponsorship programmes aim to reduce the financial barriers learners face in IT and related fields, and to support learning, mentorship and professional development.</p>
            <div className="mt-8 grid gap-5">
              <div className="card">
                <h3 className="text-xl text-plum">Our vision</h3>
                <p className="mt-3 leading-relaxed text-neutral-800">To help break barriers to employment through IT career sponsorship and learning opportunities for Ghanaian youth, especially girls and persons with disabilities.</p>
              </div>
              <div className="card">
                <h3 className="text-xl text-plum">Our mission</h3>
                <p className="mt-3 leading-relaxed text-neutral-800">We aim to empower underserved learners by widening access to education, supporting inclusion, fostering technology skills and encouraging mentorship and career development.</p>
              </div>
            </div>
          </div>
        </div>
        <div className="container-page mt-12">
          <h3 className="text-2xl">Our core values</h3>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((v) => (
              <li key={v.title} className="rounded-2xl bg-white p-5 ring-1 ring-black/10">
                <h4 className="text-lg">{v.title}</h4>
                <p className="mt-2 leading-relaxed text-neutral-700">{v.short}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" aria-labelledby="watt-heading">
        <div className="container-page grid items-center gap-12 lg:grid-cols-2">
          <Image src={IMG.wattPartner} alt="Learners gathered around a laptop in a lecture hall." sizes="(min-width: 1024px) 520px, 100vw" className="h-auto w-full rounded-3xl shadow-sm" />
          <div>
            <p className="kicker">Official training partner</p>
            <h2 id="watt-heading" className="h-section">WATT Professional Studies</h2>
            <p className="copy mt-5">WATT Professional Studies is the Foundation&apos;s official training partner. It supports our educational mission through online learning and professional development.</p>
            <ExternalButton href={settings.watt_url} className="btn btn-outline mt-8">
              Learn more about WATT
            </ExternalButton>
          </div>
        </div>
      </section>

      <section className="section bg-sand" aria-labelledby="bonjour-heading">
        <div className="container-page">
          <p className="kicker">Provider platform</p>
          <h2 id="bonjour-heading" className="h-section">Bonjour e-learning</h2>
          <Image src={IMG.bonjourBanner} alt="Bonjour e-learning banner reading “Interactive E-Learning Courses to Help Advance Your Business”." sizes="(min-width: 1152px) 1088px, 100vw" className="mt-8 h-auto w-full rounded-3xl shadow-sm" />
          <p className="copy mt-8">The provider advertises a catalogue of more than 2,500 courses. Availability and prices may change, so please confirm them with the provider before you enrol.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <InfoCard title="Accreditation and certification">Certificates depend on the provider&apos;s course and arrangements. Check what a course offers before you start.</InfoCard>
            <InfoCard title="Affordable learning">Any promotional prices shown by the provider may change. Please confirm the current price with the provider.</InfoCard>
          </div>
          <ExternalButton href={settings.bonjour_url} className="btn btn-primary mt-8">
            Explore Bonjour courses
          </ExternalButton>
        </div>
      </section>

      <section className="section" aria-labelledby="bronze-heading">
        <div className="container-page">
          <div className="card grid items-center gap-8 md:grid-cols-[auto_1fr]">
            <Image src={IMG.bronzeMembership} alt="Medal graphic used to represent Bronze membership." className="mx-auto h-36 w-36" />
            <div>
              <p className="kicker">For individuals</p>
              <h2 id="bronze-heading" className="h-section">Bronze membership</h2>
              <p className="mt-4 text-2xl font-bold text-plum">
                {fees.bronze} <span className="text-base font-semibold text-neutral-700">per year</span>
              </p>
              <p className="copy mt-4">Eligible Bronze members may select five courses under the programme, subject to current programme and provider terms. The medal is a membership graphic only; it is not an award, certificate or scholarship.</p>
              <Link href="/membership/bronze" className="btn btn-primary mt-7">
                Join as a Bronze member
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section bg-sand" aria-labelledby="eschool-heading">
        <div className="container-page">
          <p className="kicker">Provider platform</p>
          <h2 id="eschool-heading" className="h-section">WATT E-School</h2>
          <figure className="mt-8">
            <Image src={IMG.wattEschoolBanner} alt="WATT E-School banner reading “Start learning from the best platform”, shown alongside a Microsoft logo." sizes="(min-width: 1152px) 1088px, 100vw" className="h-auto w-full rounded-3xl shadow-sm" />
            <figcaption className="mt-3 text-sm text-neutral-600">Banner supplied by the provider. Microsoft is a trademark of its owner; its appearance here does not mean Microsoft endorses the Foundation or this programme.</figcaption>
          </figure>
          <p className="copy mt-8">Online courses can be taken at your own pace. Course availability and access terms are controlled by the provider.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <InfoCard title="Languages">{LANGUAGE_TOPICS}</InfoCard>
            <InfoCard title="IT career training">{IT_TOPICS}</InfoCard>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <InfoCard title="Flexible learning">Study online, at a pace that suits you.</InfoCard>
            <InfoCard title="Course offers">The provider may run promotions. Any offer depends on the provider&apos;s current terms.</InfoCard>
            <InfoCard title="Access terms">How long you keep access to a course depends on the provider&apos;s current terms. Please check before you enrol.</InfoCard>
          </div>
          <ExternalButton href={settings.watt_eschool_url} className="btn btn-primary mt-8">
            Visit WATT E-School
          </ExternalButton>
        </div>
      </section>

      <section className="section" aria-labelledby="affiliate-heading">
        <div className="container-page grid items-start gap-12 lg:grid-cols-[0.7fr_1.3fr]">
          <Image src={IMG.affiliateMembership} alt="Handshake graphic labelled “Affiliate Membership”." sizes="(min-width: 1024px) 380px, 100vw" className="mx-auto h-auto w-full max-w-sm rounded-3xl" />
          <div>
            <p className="kicker">For organisations</p>
            <h2 id="affiliate-heading" className="h-section">Affiliate membership and beneficiaries</h2>
            <p className="copy mt-5">The affiliate programme is for eligible organisations that support the Foundation&apos;s mission and enrol beneficiaries. Every application is reviewed.</p>
            <h3 className="mt-7 text-xl">Eligible organisation types</h3>
            <ul className="mt-3 list-disc space-y-1.5 pl-6 leading-relaxed text-neutral-800">
              {ORG_TYPES.map((t) => (
                <li key={t.key}>{t.plural}</li>
              ))}
            </ul>
            <dl className="mt-7 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-sand p-5">
                <dt className="font-semibold text-neutral-700">Annual affiliate fee</dt>
                <dd className="mt-1 text-2xl font-bold text-plum">{fees.affiliate}</dd>
              </div>
              <div className="rounded-2xl bg-sand p-5">
                <dt className="font-semibold text-neutral-700">Beneficiary fee</dt>
                <dd className="mt-1 text-2xl font-bold text-plum">
                  {fees.beneficiary} <span className="text-base font-semibold text-neutral-700">per person per year</span>
                </dd>
              </div>
            </dl>
            <p className="copy mt-6">Approved affiliates with an active membership can enrol eligible beneficiaries. Learning areas are the same as those described above: languages and IT career training on the provider platforms, subject to provider terms.</p>
            <div className="mt-6">
              <Notice>Individual learners do not self-register for beneficiary membership. If you are a learner, please ask your school, NGO or an approved affiliate to enrol you.</Notice>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/membership/affiliate" className="btn btn-primary">
                Affiliate Registration
              </Link>
              <Link href="/partnership" className="btn btn-outline">
                Partnership Opportunity
              </Link>
              <Link href="/affiliates" className="btn btn-outline">
                Affiliate Directory
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="on-dark bg-charcoal text-white">
        <div className="container-page py-16 sm:py-20">
          <p className="kicker">Be part of the digital transformation</p>
          <h2 className="mt-3 max-w-3xl text-3xl sm:text-4xl">Help create learning opportunities for Ghanaian youth, girls, persons with disabilities and underserved communities.</h2>
          <p className="mt-4 font-accent text-3xl text-gold">Start your learning journey today</p>
          <ul className="mt-10 grid gap-5 md:grid-cols-3">
            <li className="rounded-3xl bg-white p-6 text-charcoal">
              <h3 className="text-xl">Bronze membership</h3>
              <p className="mt-1 font-bold text-plum">{fees.bronze} per year</p>
              <p className="mt-3 leading-relaxed text-neutral-700">For individuals who register and pay for their own membership.</p>
              <Link href="/membership/bronze" className="btn-sm mt-5">Join as a Bronze member</Link>
            </li>
            <li className="rounded-3xl bg-white p-6 text-charcoal">
              <h3 className="text-xl">Affiliate membership</h3>
              <p className="mt-1 font-bold text-plum">{fees.affiliate} per year</p>
              <p className="mt-3 leading-relaxed text-neutral-700">For eligible NGOs and community organisations. Applications are reviewed.</p>
              <Link href="/membership/affiliate" className="btn-sm mt-5">Apply as an affiliate</Link>
            </li>
            <li className="rounded-3xl bg-white p-6 text-charcoal">
              <h3 className="text-xl">Beneficiary membership</h3>
              <p className="mt-1 font-bold text-plum">{fees.beneficiary} per person per year</p>
              <p className="mt-3 leading-relaxed text-neutral-700">Affiliate-led: an approved affiliate enrols the learner. Learners cannot register themselves.</p>
              <Link href="/membership/beneficiary" className="btn-sm-outline mt-5">How enrolment works</Link>
            </li>
          </ul>
          <p className="mt-8 text-lg">
            Already a member?{" "}
            <Link href="/login" className="link">
              Sign in to your account.
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
