import { Link } from "react-router-dom";
import { Shield, ArrowLeft, CheckCircle2 } from "@/components/Icons";

export function PrivacyPolicy() {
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
          <Shield size={14} />
          <span>Official Legal Document</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-2">
          Privacy Policy
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Last Updated:{" "}
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {lastUpdated}
          </span>{" "}
          · Phased Compliance Implementation
        </p>
        <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          Pixel Minds (&quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) values your trust and is committed to protecting your personal data.
          This Privacy Policy explains how we collect, process, store, and safeguard your information when you access or use the Pixel Minds platform,
          in phased alignment with India&apos;s <strong>Digital Personal Data Protection Act, 2023 (&quot;DPDPA 2023&quot;)</strong> and its notified implementation timelines
          (including statutory transition milestones leading to substantive enforcement on May 13, 2027), alongside the{' '}
          <strong>Information Technology Act, 2000</strong> and applicable intermediary rules.
        </p>
      </header>

      <hr className="border-slate-200/80 dark:border-slate-800 my-8" />

      {/* Main Content */}
      <article className="space-y-10 text-sm sm:text-base leading-relaxed">
        {/* Section 1 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            1. Data Fiduciary Details &amp; Operator Identity
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            Pixel Minds acts as a <strong>Data Fiduciary</strong> in respect of personal data collected through our website and web applications.
          </p>
          <div className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-4 text-xs sm:text-sm space-y-1 font-mono text-slate-700 dark:text-slate-300">
            <div><strong className="text-slate-900 dark:text-white">Platform:</strong> Pixel Minds (https://pixel-minds.tech)</div>
            <div><strong className="text-slate-900 dark:text-white">Operating Entity:</strong> Pixel Minds Operations Team</div>
            <div><strong className="text-slate-900 dark:text-white">Grievance &amp; Compliance Contact:</strong> info.pixellminds@gmail.com</div>
            <div><strong className="text-slate-900 dark:text-white">Jurisdiction:</strong> Republic of India</div>
          </div>
        </section>

        {/* Section 2 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            2. Information We Collect
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            We collect only the personal data strictly necessary to operate our opportunity directory, authentication, community feed, and reputation features:
          </p>
          <ul className="space-y-2.5 text-sm">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-sky-500 shrink-0 mt-1" />
              <div>
                <strong className="text-slate-900 dark:text-white">Account &amp; Profile Information:</strong> Full name, chosen username, verified email address, uploaded profile avatar and banner images, biography, skills/interests, and external portfolio or social links you choose to provide.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-sky-500 shrink-0 mt-1" />
              <div>
                <strong className="text-slate-900 dark:text-white">Optional Academic Details:</strong> College/University name, course/degree (e.g., B.Tech, BCA), current year of study, and branch/department to help personalize student opportunities.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-sky-500 shrink-0 mt-1" />
              <div>
                <strong className="text-slate-900 dark:text-white">User Contributions &amp; Community Activity:</strong> Opportunity listings submitted for curation (titles, descriptions, organizers, official URLs, deadlines), community posts, uploaded post media, comments, likes, saved bookmarks, and moderation reports.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-sky-500 shrink-0 mt-1" />
              <div>
                <strong className="text-slate-900 dark:text-white">Application Tracker &amp; Notifications:</strong> Personal tracking logs of opportunities you bookmark or mark as applied, status updates, and in-app notification records. Clearing notifications hides them from your inbox without erasing delivery records. If you enable device alerts, we store the browser subscription endpoint and keys with your account and session. Your browser’s push service delivers encrypted previews that may appear on the lock screen. You can turn off alerts in Settings on each device.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-sky-500 shrink-0 mt-1" />
              <div>
                <strong className="text-slate-900 dark:text-white">Pixels &amp; Referral Records:</strong> Internal non-cash platform reputation points (&quot;Pixels&quot;), transaction history logs, and optional referral codes applied or shared.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-sky-500 shrink-0 mt-1" />
              <div>
                <strong className="text-slate-900 dark:text-white">Technical, Session &amp; Security Logs:</strong> Authentication session tokens (stored in browser local/session storage), IP-based and account-level rate-limiting counters, security audit logs (such as login, submission, and abuse-prevention events), device/user-agent metadata, and UI theme preferences.
              </div>
            </li>
          </ul>
        </section>

        {/* Section 3 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            3. Purpose of Processing &amp; Legal Basis
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            Under the DPDPA 2023, we process your personal data based on your explicit affirmative consent or legitimate platform security uses for the following purposes:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li>
              <strong className="text-slate-900 dark:text-white">Authentication &amp; Account Security:</strong> Verifying your email, managing sessions via PKCE OAuth, and enforcing role-based access controls.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Transactional Communications:</strong> Delivering account verification codes, password reset links, and opportunity submission status updates via our serverless email service.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Public Profiles &amp; Leaderboards:</strong> Displaying your public username, full name, avatar, banner, bio, rank, and Pixel balance. Your email address is never displayed publicly.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Platform Integrity &amp; Anti-Abuse:</strong> Rate-limiting automated requests, preventing referral or submission spam, investigating user reports, and enforcing account suspensions where policies are violated.
            </li>
          </ul>
        </section>

        {/* Section 4 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            4. Third-Party Infrastructure &amp; Processors
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            We do not sell, rent, or trade your personal data. We rely strictly on the following infrastructure providers to operate the service:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li>
              <strong className="text-slate-900 dark:text-white">Supabase Inc.:</strong> Provides user authentication, PostgreSQL database hosting with Row-Level Security (RLS), and access-controlled object storage for avatars, banners, and post media.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Vercel Inc.:</strong> Hosts the frontend web application and executes serverless API endpoints (including transactional email dispatch).
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Transactional Email Provider (SMTP / API):</strong> Processes recipient email addresses solely to deliver verification OTPs, password resets, and platform notifications.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Google LLC (Optional):</strong> Facilitates Google OAuth sign-in only when you explicitly choose to authenticate with Google.
            </li>
          </ul>
        </section>

        {/* Section 5 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            5. Browser Storage &amp; Advertising
          </h2>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            When advertising is enabled, Google AdSense may use cookies, device identifiers and your IP address to deliver and measure ads, prevent fraud and personalize ads where permitted. You can manage your preferences through the consent message where available or in <a className="underline" href="https://myadcenter.google.com/">My Ad Center</a>. Learn <a className="underline" href="https://policies.google.com/technologies/partner-sites">how Google uses information from partner sites</a>.
          </p>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            We use browser <code className="text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">localStorage</code> and <code className="text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">sessionStorage</code> strictly for essential functionality:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
            <li><strong>Authentication &amp; OAuth State:</strong> Supabase session tokens and temporary PKCE redirect paths (<code className="text-xs">pm_auth_redirect</code>) to keep you signed in securely.</li>
            <li><strong>Interface Preferences:</strong> Remembering your Light/Dark theme selection, navigation layout state, and gesture onboarding completion flags.</li>
          </ul>
        </section>

        {/* Section 6 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            6. Data Retention &amp; Your Rights (Under DPDPA 2023)
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            We retain your account and activity data for as long as your account remains active or as required to resolve disputes, prevent abuse, and comply with Indian law. Under the DPDPA 2023, you have the following rights:
          </p>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li><strong>Right to Access:</strong> You may review your profile details, submitted opportunities, bookmarks, and application logs directly within your Profile and Dashboard pages.</li>
            <li><strong>Right to Correction &amp; Updating (Section 12):</strong> You can update your name, bio, avatar, banner, and academic information anytime via your Settings page.</li>
            <li><strong>Right to Withdraw Consent &amp; Erasure (Section 6 &amp; Section 12):</strong> You may withdraw consent and request permanent deletion of your account and personal data at any time by emailing <a href="mailto:info.pixellminds@gmail.com" className="text-sky-600 dark:text-sky-400 underline">info.pixellminds@gmail.com</a> from your registered email address. Verified erasure requests are processed within statutory timelines.</li>
            <li><strong>Right of Grievance Redressal (Section 13):</strong> You have the right to accessible grievance redressal regarding how your personal data is handled.</li>
          </ul>
        </section>

        {/* Section 7 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            7. Grievance Redressal Officer
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            In accordance with Section 13 of the DPDPA 2023 and Rule 3(2) of the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, our Grievance Officer details are:
          </p>
          <div className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-4 text-xs sm:text-sm space-y-1.5 text-slate-700 dark:text-slate-300">
            <div><strong className="text-slate-900 dark:text-white">Designation:</strong> Grievance Redressal Officer (Data Protection &amp; Compliance)</div>
            <div><strong className="text-slate-900 dark:text-white">Operator:</strong> Pixel Minds Operations Team</div>
            <div><strong className="text-slate-900 dark:text-white">Email:</strong> <a href="mailto:info.pixellminds@gmail.com" className="text-sky-600 dark:text-sky-400 font-semibold underline">info.pixellminds@gmail.com</a></div>
            <div><strong className="text-slate-900 dark:text-white">Response Window:</strong> Acknowledged within 48 hours and resolved within applicable statutory timelines (up to 30 days).</div>
          </div>
        </section>

        {/* Section 8 */}
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            8. External Links &amp; Third-Party Organizers
          </h2>
          <p className="text-slate-600 dark:text-slate-300">
            Pixel Minds curates links to external websites hosting hackathons, internships, grants, and competitions.
            Clicking an official application link redirects you to an independent third-party domain governed by its own privacy policy.
            Always review the organizer&apos;s privacy notice before submitting personal or financial information on external sites.
          </p>
        </section>
      </article>

      {/* Footer Navigation Link */}
      <div className="mt-12 pt-6 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
        <Link
          to="/terms"
          className="text-sky-600 dark:text-sky-400 hover:underline font-bold"
        >
          View Terms &amp; Conditions &rarr;
        </Link>
        <span>Pixel Minds &copy; {currentYear}</span>
      </div>
    </div>
  );
}