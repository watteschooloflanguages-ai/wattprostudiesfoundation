import Image from "next/image";
import { IMG } from "@/assets/images";
import Link from "next/link";
import { Icon, Notice } from "@/components/site-chrome";
import { YouTubeEmbed } from "@/components/youtube-embed";
import { getCurrentUser, getSettings } from "@/lib/auth";
import { NO_GUARANTEE, TAGLINE, VIDEOS } from "@/lib/content";

const HERO_ALT = "Students sharing a laptop in a classroom, beside an illustration of a wheelchair user working at a computer.";

const PATHS = [
  { who: "Supporters", text: "Give towards technology learning and training for underserved learners.", href: "/donate", cta: "Donate" },
  { who: "Individual members", text: "Join as a Bronze member and manage your own membership online.", href: "/membership/bronze", cta: "Bronze membership" },
  { who: "Partner organisations", text: "Eligible NGOs and community organisations can apply to become affiliates.", href: "/membership/affiliate", cta: "Affiliate membership" },
  { who: "Partnerships", text: "Schools, government institutions, NGOs and foundations can propose a partnership.", href: "/partnership", cta: "Partnership opportunity" },
  { who: "Learners", text: "Apply for scholarship and training opportunities. Applications are reviewed.", href: "/application", cta: "Application" },
  { who: "Volunteers", text: "Serve in your community and help people reach digital learning. Applications are reviewed.", href: "/volunteer", cta: "Volunteer" },
];

export default async function HomePage() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  const accountAction = !user ? { href: "/membership", label: "Become a member" } : user.role === "admin" ? { href: "/admin", label: "Open Admin-Dashboard" } : { href: "/dashboard", label: "Open Member-Dashboard" };

  return (
    <>
      <section className="on-dark relative isolate overflow-hidden bg-charcoal text-white">
        {/*
          One image element for every screen size, so the photograph is downloaded once.
          Phones and tablets: it sits above the copy, whole and uncropped.
          Wide screens: it becomes the hero background, anchored right at its own proportions so the
          learners and the wheelchair user stay visible. The dark overlay sits only behind the copy,
          and the buttons never overlap anyone in the picture.
        */}
        <Image
          src={IMG.homeBackground}
          alt={HERO_ALT}
          priority
          sizes="(min-width: 1280px) 62vw, (min-width: 768px) 768px, 100vw"
          className="h-auto w-full md:mx-auto md:mt-10 md:max-w-3xl md:rounded-3xl xl:absolute xl:inset-y-0 xl:right-0 xl:-z-10 xl:mx-0 xl:mt-0 xl:h-full xl:w-[62%] xl:max-w-none xl:rounded-none xl:object-cover xl:object-[center_25%]"
        />
        <div className="absolute inset-y-0 right-0 -z-10 hidden w-[62%] bg-linear-to-r from-charcoal via-charcoal/70 via-30% to-transparent to-60% xl:block" />
        <div className="container-page py-12 sm:py-16 xl:flex xl:min-h-[min(41vw,800px)] xl:items-center xl:py-12">
          <div className="max-w-xl">
            <p className="kicker">Help create opportunity</p>
            <h1 className="mt-4 text-4xl sm:text-5xl xl:text-[2.75rem]">Support access to IT learning for girls and people with disabilities.</h1>
            <p className="mt-6 text-lg leading-relaxed text-neutral-100">Your support can help widen access to IT education, practical training and learning resources for underserved learners in Ghana.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/donate" className="btn btn-primary">
                {settings.donate_button_text}
              </Link>
              <Link href={accountAction.href} className="btn btn-light">
                {accountAction.label}
              </Link>
            </div>
            {!user && (
              <p className="mt-5 text-neutral-100">
                Already a member?{" "}
                <Link href="/login" className="link">
                  Member Login
                </Link>
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="section bg-sand">
        <div className="container-page">
          <p className="kicker">Get involved</p>
          <h2 className="h-section max-w-2xl">Learning can open pathways to employment and opportunity.</h2>
          <p className="copy mt-4">We want digital education to be more inclusive and accessible. Whoever you are, there is a clear way to take part.</p>
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PATHS.map((p) => (
              <li key={p.who} className="card flex flex-col">
                <h3 className="text-xl text-plum">{p.who}</h3>
                <p className="mt-3 flex-1 leading-relaxed text-neutral-700">{p.text}</p>
                <Link href={p.href} className="link mt-5 inline-flex items-center gap-2">
                  {p.cta} <Icon name="arrow" className="h-4 w-4" />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <Notice>{NO_GUARANTEE}</Notice>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container-page">
          <p className="kicker">Our work</p>
          <h2 className="h-section">Education opens doors to opportunity.</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {VIDEOS.map((v) => (
              <YouTubeEmbed key={v.id} id={v.id} title={v.title} />
            ))}
          </div>
        </div>
      </section>

      <section className="section bg-sand">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="kicker">Questions</p>
            <h2 className="h-section">Learn, apply and get involved.</h2>
            <p className="copy mt-4">Course availability and eligibility must be confirmed with the Foundation. Applications are reviewed, and submitting an application does not guarantee a place.</p>
            <Link href="/faqs" className="btn btn-outline mt-7">
              Read all FAQs
            </Link>
          </div>
          <div className="grid content-start gap-3">
            <details className="faq">
              <summary>Who does the Foundation support?</summary>
              <div>Girls, young people, persons with disabilities and other underserved learners in Ghana.</div>
            </details>
            <details className="faq">
              <summary>What learning opportunities are available?</summary>
              <div>The focus is technology learning in fields such as cybersecurity, artificial intelligence, software development, data analytics, and infrastructure and cloud, alongside other professional courses on our training partner&apos;s platforms. Course availability and eligibility must be confirmed before you enrol.</div>
            </details>
            <details className="faq">
              <summary>How do I apply for a programme?</summary>
              <div>
                Complete the <Link className="link" href="/application">Application form</Link>. The Foundation reviews every application and will contact you about next steps. Submitting an application does not guarantee a place.
              </div>
            </details>
            <details className="faq">
              <summary>How can I support a learner?</summary>
              <div>
                You can <Link className="link" href="/donate">make a donation</Link> towards technology learning and training, or join as a member. Donations and membership fees are recorded separately.
              </div>
            </details>
            <details className="faq">
              <summary>Where can I learn about membership?</summary>
              <div>
                The <Link className="link" href="/membership">Join Membership</Link> page explains Bronze, Affiliate and Beneficiary membership, with current fees. Membership is separate from scholarship applications.
              </div>
            </details>
          </div>
        </div>
      </section>

      <section className="on-dark bg-plum text-white">
        <div className="container-page flex flex-col items-start gap-6 py-14 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-accent text-4xl text-gold">{TAGLINE}</p>
            <p className="mt-2 max-w-xl text-lg text-neutral-100">Your support helps expand access to learning and technology skills.</p>
          </div>
          <Link href="/donate" className="btn btn-gold">
            {settings.donate_button_text}
          </Link>
        </div>
      </section>
    </>
  );
}
