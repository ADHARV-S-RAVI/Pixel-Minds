import { Link } from 'react-router-dom';
import { Scale, ArrowLeft, CheckCircle2, AlertTriangle } from '@/components/Icons';

export function Terms() {
  const lastUpdated = 'November 29, 2026';
  const currentYear = 2026;

  return (
    <div className="py-6 sm:py-10 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto text-slate-800 dark:text-slate-200">
      {/* Back to Home Link */}
      <div className="mb-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-500 transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Back to Home</span>
        </Link>
      </div>

      {/* Header */}
      <header className="mb-8">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400 mb-2.5">
          <Scale size={14} />
          <span>User Agreement</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-2">
          Terms and Conditions
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Last Updated: <span className="font-medium text-slate-700 dark:text-slate-300">{lastUpdated}</span> · Effective Immediately
        </p>
        <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          Welcome to Pixel Minds. By accessing, browsing, registering for, or using our website and services, you agree to be bound by these{' '}
          Terms and Conditions (&quot;Terms&quot;). If you do not agree with these Terms, please discontinue use of the platform.
        </p>
      </header>

      <hr className="border-slate-200/80 dark:border-slate-800 my-8" />

      {/* Main Content */}
      <article className="space-y-10 text-sm sm:text-base leading-relaxed">
        {/* Section 1 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            1. Eligibility and Account Registration
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            To create an account on Pixel Minds, you must meet the following requirements:
          </p>
          <ul className="space-y-2 text-slate-600 dark:text-slate-300 text-sm">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-sky-500 shrink-0 mt-0.5" />
              <span>
                <strong>Age &amp; Legal Capacity:</strong> You must be at least 18 years of age (the age of majority in India). If you are between 13 and 17 years of age, you may register and use the platform only with the verifiable consent and supervision of a parent or lawful guardian in accordance with Section 9 of the Digital Personal Data Protection Act, 2023. Individuals under 13 years of age are strictly prohibited from creating an account.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-sky-500 shrink-0 mt-0.5" />
              <span>Provide accurate, truthful, and current profile information without impersonating another person or organization.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-sky-500 shrink-0 mt-0.5" />
              <span>Maintain the security of your login credentials and promptly report any unauthorized account access.</span>
            </li>
          </ul>
        </section>

        {/* Section 2 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            2. Nature of Platform &amp; Opportunity Directory
          </h2>
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-start gap-3">
            <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
            <div>
              <strong>Important Platform Notice:</strong> Pixel Minds is a curation, aggregation, and community discovery platform. Unless explicitly stated in writing, Pixel Minds is <strong>NOT</strong> the official organizer, sponsor, or hiring employer for opportunities listed on the platform.
            </div>
          </div>
          <p className="text-slate-600 dark:text-slate-300">
            When you explore or apply for an opportunity:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300 text-sm">
            <li>Official links redirect you to external portals operated by the respective hackathon organizers, companies, or institutions.</li>
            <li>We do not guarantee the availability, accuracy, prize fulfillment, or deadline changes of third-party events.</li>
            <li>You are solely responsible for verifying official rules, eligibility criteria, and participation terms on the organizer&apos;s website.</li>
          </ul>
        </section>

        {/* Section 3 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            3. Applications Tracker Disclaimer
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            The Pixel Minds &quot;Applications Tracker&quot; is a personal productivity log designed to help you organize opportunities you intend to apply for or have applied to.
            Logging an opportunity in your tracker does <strong>not</strong> submit an official application to the external organizer,
            nor does it guarantee shortlisting, acceptance, or employment.
          </p>
        </section>

        {/* Section 4 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            4. Pixels Rewards &amp; Referral Rules
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            &quot;Pixels&quot; are internal platform reputation points awarded for verified community contributions and optional referrals.
          </p>
          <ul className="list-disc pl-5 space-y-2 text-slate-600 dark:text-slate-300 text-sm">
            <li><strong>No Monetary Value:</strong> Pixels are not cryptocurrency, financial instruments, or legal tender. They carry zero cash value and cannot be redeemed, sold, or exchanged for currency.</li>
            <li><strong>Non-Transferable:</strong> Pixels are tied strictly to your individual account and cannot be transferred to other users.</li>
            <li><strong>Anti-Abuse Enforcement:</strong> Creating duplicate/fake accounts, self-referring, automating requests, or submitting spam listings will result in immediate revocation of Pixels and account suspension.</li>
          </ul>
        </section>

        {/* Section 5 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            5. User-Generated Content, Licensing &amp; Moderation
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            You retain ownership of the original posts, comments, and opportunity details you submit to Pixel Minds. By posting content on the platform, you grant Pixel Minds a worldwide, non-exclusive, royalty-free license to host, display, format, and distribute that content within the platform. You agree not to submit:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-600 dark:text-slate-300 text-sm">
            <li>Misleading, fraudulent, malicious, or phishing URLs (only valid <code className="text-xs">http://</code> or <code className="text-xs">https://</code> destination links are permitted).</li>
            <li>Hate speech, harassment, defamation, or unlawful content under Indian law (including the Information Technology Act, 2000 and the Intermediary Guidelines Rules, 2021).</li>
            <li>Unsolicited commercial spam, pyramid schemes, or automated bot submissions.</li>
            <li>Content that infringes third-party copyrights, trademarks, or privacy rights.</li>
          </ul>
          <p className="text-slate-600 dark:text-slate-300 text-sm pt-1">
            <strong>Reporting &amp; Account Suspension:</strong> Community members may report policy violations, and Pixel Minds reserves the right to remove content, enforce rate limits, or suspend/terminate accounts that violate these Terms or pose security risks to the community.
          </p>
        </section>

        {/* Section 6 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            6. Limitation of Liability
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            To the fullest extent permitted by applicable law, Pixel Minds and its operators shall not be liable for any direct, indirect, incidental,
            consequential, or special damages arising from your use of the platform, participation in external events, or reliance on third-party opportunity listings.
          </p>
        </section>

        {/* Section 7 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            7. Governing Law and Jurisdiction
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            These Terms are governed by and construed in accordance with the laws of the <strong>Republic of India</strong>.
            Any disputes arising out of or relating to these Terms or the platform shall be subject to the exclusive jurisdiction of the competent courts in India.
          </p>
        </section>

        {/* Section 8 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            8. Contact &amp; Legal Notices
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            For questions, takedown requests, or legal notices regarding these Terms, contact us at:
          </p>
          <div className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-4 text-xs sm:text-sm font-mono text-slate-700 dark:text-slate-300">
            Email: <a href="mailto:info.pixellminds@gmail.com" className="text-sky-600 dark:text-sky-400 underline font-semibold">info.pixellminds@gmail.com</a>
          </div>
        </section>
      </article>

      {/* Footer Navigation Link */}
      <div className="mt-12 pt-6 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
        <Link to="/privacy-policy" className="text-sky-600 dark:text-sky-400 hover:underline font-bold">
          &larr; View Privacy Policy
        </Link>
        <span>Pixel Minds &copy; {currentYear}</span>
      </div>
    </div>
  );
}