import Image from "next/image";
import { IMG } from "@/assets/images";
import Link from "next/link";
import { Notice, PageHero } from "@/components/site-chrome";
import { getSettings } from "@/lib/auth";
import { NO_GUARANTEE } from "@/lib/content";
import { feeLabels, policyText } from "@/lib/settings";

export const metadata = { title: "Join Membership" };

export default async function MembershipPage() {
  const settings = await getSettings();
  const fees = feeLabels(settings);
  return (
    <>
      <PageHero title="Join Membership" kicker="Three separate paths">
        <p>Choose the path that fits you. Memberships run for one year and can be renewed online.</p>
      </PageHero>
      <section className="section bg-sand">
        <div className="container-page">
          <ul className="grid gap-6 lg:grid-cols-3">
            <li className="card flex flex-col">
              <Image src={IMG.bronzeMembership} alt="Medal graphic used to represent Bronze membership." className="h-24 w-24" />
              <h2 className="mt-5 text-2xl">Bronze Membership</h2>
              <p className="mt-1 font-semibold text-neutral-700">For individuals.</p>
              <p className="mt-4 text-3xl font-bold text-plum">{fees.bronze}</p>
              <p className="text-neutral-700">per year</p>
              <p className="mt-4 flex-1 leading-relaxed text-neutral-700">Register, pay securely online and manage your own membership, messages and learning-access requests.</p>
              <Link href="/membership/bronze" className="btn btn-primary mt-6">Bronze Membership</Link>
            </li>
            <li className="card flex flex-col">
              <Image src={IMG.affiliateMembership} alt="Handshake graphic labelled “Affiliate Membership”." className="h-24 w-auto self-start rounded-xl" />
              <h2 className="mt-5 text-2xl">Affiliate Membership</h2>
              <p className="mt-1 font-semibold text-neutral-700">For eligible NGOs and community organisations.</p>
              <p className="mt-4 text-3xl font-bold text-plum">{fees.affiliate}</p>
              <p className="text-neutral-700">per year</p>
              <p className="mt-4 flex-1 leading-relaxed text-neutral-700">Affiliate applications require administrative review. The fee is paid only after the Foundation approves your organisation.</p>
              <Link href="/membership/affiliate" className="btn btn-primary mt-6">Affiliate Membership</Link>
            </li>
            <li className="card flex flex-col">
              <span className="grid h-24 w-24 place-items-center rounded-full bg-[#f6eef8] font-heading text-4xl font-bold text-plum" aria-hidden="true">B</span>
              <h2 className="mt-5 text-2xl">Beneficiary Membership</h2>
              <p className="mt-1 font-semibold text-neutral-700">For a learner enrolled by an approved affiliate.</p>
              <p className="mt-4 text-3xl font-bold text-plum">{fees.beneficiary}</p>
              <p className="text-neutral-700">per person per year, paid by the affiliate</p>
              <p className="mt-4 flex-1 leading-relaxed text-neutral-700">The learner does not self-register. An approved affiliate with an active membership enrols the learner, who then sets up their own account.</p>
              <Link href="/membership/beneficiary" className="btn btn-outline mt-6">How enrolment works</Link>
            </li>
          </ul>

          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            <Notice>
              <strong>When membership begins and ends.</strong> {policyText(settings)}
            </Notice>
            <Notice tone="warning">{NO_GUARANTEE}</Notice>
          </div>
          <p className="mt-8 text-lg">
            Already have an account?{" "}
            <Link href="/login" className="link">Sign in</Link>
          </p>
        </div>
      </section>
    </>
  );
}
