import Image from "next/image";
import { IMG } from "@/assets/images";
import Link from "next/link";
import { CheckList, PageHero } from "@/components/site-chrome";
import { MISSION_POINTS, VALUES } from "@/lib/content";

export const metadata = { title: "About Us" };

export default function AboutPage() {
  return (
    <>
      <PageHero title="About Us" kicker="Nana Bene I Foundation" />

      <section className="section">
        <div className="container-page grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="mx-auto w-full max-w-sm rounded-3xl bg-sand p-8">
            <Image src={IMG.aboutLogo} alt="The Nana Bene I IT Foundation Scholarship Program logo, with the words “Get Trained, Get Certified!”" className="h-auto w-full" />
          </div>
          <div>
            <p className="kicker">Our purpose</p>
            <h2 className="h-section">Opening pathways to technology education</h2>
            <p className="copy mt-5">The Foundation works to reduce the barriers that keep underserved learners out of education, with a focus on technology and related fields.</p>
            <p className="copy mt-4">Those fields include cybersecurity, infrastructure and cloud, artificial intelligence, data analytics, and software development.</p>
            <Link href="/donate" className="btn btn-primary mt-8">
              Support a student
            </Link>
          </div>
        </div>
      </section>

      <section className="section bg-sand">
        <div className="container-page grid items-center gap-12 lg:grid-cols-2">
          <Image src={IMG.learners} alt="A young learner in a Foundation-branded shirt working on a laptop in a classroom." sizes="(min-width: 1024px) 520px, 100vw" className="h-auto w-full rounded-3xl shadow-sm" />
          <div>
            <p className="kicker">Our mission</p>
            <h2 className="h-section">The Nana Bene I IT Foundation Scholarship Programme aims to:</h2>
            <p className="copy mt-5">Our mission is to reduce financial barriers, promote inclusion, and support technology talent through learning, mentorship, and career development.</p>
            <div className="mt-7">
              <CheckList items={MISSION_POINTS} />
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container-page">
          <p className="kicker">Our values</p>
          <h2 className="h-section">What guides our work</h2>
          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((v, i) => (
              <li key={v.title} className="card">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-gold font-heading text-lg font-bold text-charcoal" aria-hidden="true">
                  {i + 1}
                </span>
                <h3 className="mt-5 text-xl">{v.title}</h3>
                <p className="mt-3 leading-relaxed text-neutral-700">{v.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="on-dark bg-plum text-white">
        <div className="container-page flex flex-col items-start gap-6 py-14 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="kicker">Help create opportunity</p>
            <h2 className="mt-3 text-3xl sm:text-4xl">Support a student</h2>
            <p className="mt-3 max-w-xl text-lg text-neutral-100">Your support helps expand access to learning and technology skills.</p>
          </div>
          <Link href="/donate" className="btn btn-gold">
            Support a student
          </Link>
        </div>
      </section>
    </>
  );
}
