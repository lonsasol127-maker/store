import { LonSaLogo } from '@/components/LonSaLogo';
import { useTheme } from '@/context/ThemeContext';
import '@/features/home/homeLanding.css';
import { ArrowLeft, Lock, ShieldCheck, MessageCircle, Trash2, Mail } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';

const LAST_UPDATED = 'December 2, 2026';

export function PrivacyPolicyPage() {
  const { resolved, toggle } = useTheme();

  useEffect(() => {
    const prev = document.title;
    document.title = 'Privacy Policy — LonSa';
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <div className="lonsa-home" style={{ minHeight: '100dvh' }}>
      <div className="orb o1" aria-hidden="true" />
      <div className="orb o2" aria-hidden="true" />
      <div className="orb o3" aria-hidden="true" />

      <div className="util-bar">
        <div className="wrap util-inner">
          <a className="util-sales" href="https://wa.me/919606796570" target="_blank" rel="noopener noreferrer">
            Sales &amp; WhatsApp: +91 96067 96570
          </a>
          <div className="util-right">
            <Link to="/careers">Careers</Link>
            <span className="util-sep">|</span>
            <Link to="/contact">Contact Us</Link>
            <span className="util-sep">|</span>
            <Link to="/login">Admin Login</Link>
          </div>
        </div>
      </div>

      <header className="site-header">
        <div className="wrap nav-inner">
          <Link className="brand" to="/" aria-label="LonSa AI Salon OS Home">
            <LonSaLogo size="md" />
            <div className="brand-word">
              <b>LonSa</b>
              <span className="brand-badge">AI Salon OS</span>
            </div>
          </Link>
          <nav className="nav-links" aria-label="Main navigation">
            <Link to="/">Home</Link>
            <Link to="/careers">Careers</Link>
            <Link to="/contact">Contact Us</Link>
            <Link to="/privacy-policy">Privacy</Link>
          </nav>
          <div className="nav-actions">
            <button
              className="icon-btn"
              type="button"
              aria-label="Toggle light or dark mode"
              title="Toggle theme"
              onClick={toggle}
            >
              {resolved === 'light' ? '☾' : '☀'}
            </button>
            <Link className="btn pk sm nav-desktop-cta" to="/request-access">
              Start 14-day trial
            </Link>
          </div>
        </div>
      </header>

      <main style={{ padding: '40px 0 64px', position: 'relative', zIndex: 2 }}>
        <div className="wrap mx-auto max-w-4xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold transition-opacity hover:opacity-80"
              style={{ color: 'var(--pink)' }}
            >
              <ArrowLeft size={14} /> Back to LonSa Home
            </Link>
            <span
              className="rounded-full px-3 py-1 text-xs font-medium"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--line)',
                color: 'var(--mute)',
              }}
            >
              Last updated: {LAST_UPDATED}
            </span>
          </div>

          <section
            className="rounded-2xl p-6 sm:p-8"
            style={{
              background: 'var(--card)',
              border: '1px solid var(--line)',
              backdropFilter: 'blur(14px)',
            }}
          >
            <div className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold" style={{ background: 'rgba(209, 48, 149, 0.14)', color: 'var(--pink)' }}>
              <ShieldCheck size={14} /> Official Privacy Policy &amp; Meta Platform Compliance
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl" style={{ color: 'var(--ink)' }}>
              LonSa Privacy Policy
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              This Privacy Policy explains how <strong style={{ color: 'var(--ink)' }}>LonSa</strong> (accessible at{' '}
              <a href="https://lonsa.in" className="underline underline-offset-2" style={{ color: 'var(--accent)' }}>
                https://lonsa.in
              </a>
              ) collects, encrypts, uses, shares, and protects information when salons, staff members, and their
              customers use our salon CRM platform and WhatsApp Business Cloud API integration.
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div
                className="rounded-xl p-3.5"
                style={{ background: 'rgba(var(--accent-rgb), 0.06)', border: '1px solid var(--line)' }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                  <Lock size={14} style={{ color: 'var(--accent)' }} /> AES-256-GCM Credentials
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  WhatsApp API tokens are encrypted at the application layer before being stored in Supabase.
                </p>
              </div>
              <div
                className="rounded-xl p-3.5"
                style={{ background: 'rgba(var(--accent-rgb), 0.06)', border: '1px solid var(--line)' }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                  <MessageCircle size={14} style={{ color: 'var(--accent)' }} /> Official Meta Cloud API
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Used only for salon bookings, appointment reminders, receipts, and opt-in customer notifications.
                </p>
              </div>
              <div
                className="rounded-xl p-3.5"
                style={{ background: 'rgba(var(--accent-rgb), 0.06)', border: '1px solid var(--line)' }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                  <Trash2 size={14} style={{ color: 'var(--accent)' }} /> Deletion On Request
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Salons and customers can disconnect tokens or request full data deletion within 30 days.
                </p>
              </div>
            </div>
          </section>

          <article
            className="space-y-7 rounded-2xl p-6 text-sm leading-relaxed sm:p-8"
            style={{
              background: 'color-mix(in srgb, var(--bg-glass) 88%, transparent)',
              border: '1px solid var(--line)',
              color: 'var(--text-muted)',
            }}
          >
            <section>
              <h2 className="text-base font-bold sm:text-lg" style={{ color: 'var(--ink)' }}>
                1. Introduction
              </h2>
              <p className="mt-2">
                LonSa provides a multi-branch salon management and customer relationship management (CRM) Software-as-a-Service
                (SaaS) platform at <strong style={{ color: 'var(--ink)' }}>https://lonsa.in</strong>. Our services enable
                salons and wellness businesses to manage appointments, point-of-sale (POS) invoices, staff attendance and
                payroll, product inventory, loyalty tiers, and official WhatsApp customer communication.
              </p>
              <p className="mt-2">
                By accessing LonSa or connecting a WhatsApp Business Account through our platform, you agree to the
                collection and use of information strictly in accordance with this Privacy Policy.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold sm:text-lg" style={{ color: 'var(--ink)' }}>
                2. Information We Collect
              </h2>
              <p className="mt-2">Depending on how you use LonSa, we process the following categories of data:</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Salon &amp; Business Account Information:</strong> Salon name,
                  branch addresses, business contact numbers, GST/tax configuration, owner and staff names, role
                  assignments, and authentication credentials.
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Customer &amp; Appointment Information:</strong> Customer names,
                  phone numbers, optional email addresses, service bookings, visit history, membership/loyalty tiers,
                  stylist preferences, and billing/invoice records entered by the salon.
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>WhatsApp Integration &amp; Messaging Metadata:</strong> Meta
                  WhatsApp Business Account (WABA) IDs, Phone Number IDs, approved message templates, outbound notification
                  statuses (sent, delivered, read, failed), inbound webhook messages sent to the salon&apos;s connected
                  WhatsApp Business number, and encrypted API access tokens.
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Technical &amp; Security Logs:</strong> Essential diagnostic
                  metadata such as request timestamps, organization scope identifiers, and error diagnostics used to keep
                  the service reliable and secure.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold sm:text-lg" style={{ color: 'var(--ink)' }}>
                3. WhatsApp Integration &amp; Meta Platform Data
              </h2>
              <p className="mt-2">
                LonSa integrates directly with the official <strong style={{ color: 'var(--ink)' }}>Meta WhatsApp Cloud API</strong>.
                When an authorized salon administrator connects their WhatsApp Business Account:
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  Messages and approved templates are transmitted securely to Meta&apos;s Graph API solely on behalf of that
                  salon organization.
                </li>
                <li>
                  Incoming webhook events from Meta (such as customer replies to appointment confirmations or delivery
                  receipts) are routed exclusively to the matching salon workspace.
                </li>
                <li>
                  LonSa does <strong style={{ color: 'var(--ink)' }}>not</strong> access personal consumer WhatsApp chats,
                  does <strong style={{ color: 'var(--ink)' }}>not</strong> scrape contacts outside the salon CRM, and
                  uses Meta Platform Data strictly for authorized salon business messaging.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold sm:text-lg" style={{ color: 'var(--ink)' }}>
                4. How We Use Information
              </h2>
              <p className="mt-2">We use collected information strictly to operate, secure, and improve LonSa:</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>Scheduling salon appointments, managing walk-ins, and generating GST-ready POS bills and receipts.</li>
                <li>Sending transactional WhatsApp booking confirmations, reminders, invoice updates, and opt-in salon campaigns.</li>
                <li>Providing multi-branch CRM analytics, inventory tracking, loyalty programs, and staff payroll management.</li>
                <li>Authenticating authorized users, enforcing role-based permissions, and preventing fraud or unauthorized access.</li>
                <li>Troubleshooting delivery errors and complying with applicable tax or regulatory obligations.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold sm:text-lg" style={{ color: 'var(--ink)' }}>
                5. Data Sharing &amp; Service Providers
              </h2>
              <p className="mt-2">
                We do <strong style={{ color: 'var(--ink)' }}>not</strong> sell, rent, or trade personal information or
                WhatsApp messaging data to third-party advertisers or data brokers. Data is shared only with essential
                infrastructure and platform partners needed to provide the service:
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Meta Platforms, Inc. (WhatsApp Business Platform):</strong> Message
                  payloads, template parameters, and recipient phone numbers are processed via Meta Graph API when a salon
                  sends or receives WhatsApp messages, subject to Meta&apos;s Privacy Policy and WhatsApp Business Terms.
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Supabase &amp; Cloud Hosting Infrastructure:</strong> Workspace
                  CRM records and encrypted integration settings are stored in managed PostgreSQL infrastructure hosted
                  via Supabase and served over Vercel/Node cloud infrastructure with strict access controls.
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Legal &amp; Compliance Disclosures:</strong> Information may be
                  disclosed only if required by valid legal process, court order, or statutory tax authority.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold sm:text-lg" style={{ color: 'var(--ink)' }}>
                6. Data Security &amp; Credential Encryption
              </h2>
              <p className="mt-2">
                Protecting customer records and API credentials is foundational to LonSa&apos;s architecture:
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Application-Layer AES-256-GCM Encryption:</strong> All salon
                  WhatsApp Cloud API access tokens and integration credentials saved by users are encrypted at the
                  application layer using authenticated <strong style={{ color: 'var(--ink)' }}>AES-256-GCM</strong>{' '}
                  cryptography (unique random 96-bit initialization vectors and integrity authentication tags) before
                  being persisted into Supabase, and are never returned in plaintext to unauthorized clients.
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Encryption in Transit &amp; at Rest:</strong> All traffic between
                  browsers, LonSa API servers, Supabase databases, and Meta endpoints is protected using HTTPS / TLS.
                  Database storage is additionally encrypted at rest by our cloud database provider.
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Tenant Isolation &amp; RBAC:</strong> Every query is scoped to
                  an organization identifier and enforced via authenticated sessions and role-based access control so
                  unrelated salons cannot access each other&apos;s customer or credential records.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold sm:text-lg" style={{ color: 'var(--ink)' }}>
                7. Data Retention &amp; User Data Deletion
              </h2>
              <p className="mt-2">
                We retain salon workspace data only for as long as the salon maintains an active account or as required by
                statutory accounting/tax laws (such as GST invoicing retention requirements).
              </p>
              <p className="mt-2 font-semibold" style={{ color: 'var(--ink)' }}>
                How to Disconnect or Request Data Deletion (Meta User Data Deletion Instructions):
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Immediate Token Revocation:</strong> Salon administrators can
                  clear or rotate their stored WhatsApp access token at any time inside LonSa under{' '}
                  <strong style={{ color: 'var(--ink)' }}>Settings → WhatsApp Integration</strong>, or revoke app access
                  directly from Meta Business Settings.
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Customer Opt-Out / Erasure:</strong> End-customers wishing to
                  stop WhatsApp notifications or request deletion of their booking profile held by a salon may reply{' '}
                  <code className="rounded px-1.5 py-0.5 text-xs" style={{ background: 'rgba(var(--accent-rgb), 0.1)' }}>
                    STOP
                  </code>{' '}
                  to opt out or submit a deletion request directly to our privacy contact below.
                </li>
                <li>
                  <strong style={{ color: 'var(--ink)' }}>Full Account / Platform Data Deletion Request:</strong> Email{' '}
                  <a href="mailto:privacy@lonsa.in" className="font-semibold underline underline-offset-2" style={{ color: 'var(--accent)' }}>
                    privacy@lonsa.in
                  </a>{' '}
                  or{' '}
                  <a href="mailto:support@lonsa.in" className="font-semibold underline underline-offset-2" style={{ color: 'var(--accent)' }}>
                    support@lonsa.in
                  </a>{' '}
                  with the subject line <em>&quot;Data Deletion Request&quot;</em> along with your registered salon name
                  and phone number/email. Verified deletion requests are permanently purged from active databases and
                  integration records within <strong style={{ color: 'var(--ink)' }}>30 days</strong>, except where
                  retention is legally mandated.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold sm:text-lg" style={{ color: 'var(--ink)' }}>
                8. Policy Updates &amp; Contact Us
              </h2>
              <p className="mt-2">
                We may update this Privacy Policy from time to time to reflect security enhancements, feature updates, or
                Meta Platform Policy changes. Material changes will update the effective date at the top of this page.
              </p>
              <div
                className="mt-4 flex flex-col gap-2 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between"
                style={{ background: 'rgba(var(--accent-rgb), 0.07)', border: '1px solid var(--line)' }}
              >
                <div>
                  <p className="font-semibold" style={{ color: 'var(--ink)' }}>
                    LonSa Privacy &amp; Compliance Team
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Website: https://lonsa.in &middot; Privacy URL: https://lonsa.in/privacy-policy
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="mailto:privacy@lonsa.in"
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ background: 'var(--accent)' }}
                  >
                    <Mail size={13} /> privacy@lonsa.in
                  </a>
                  <a
                    href="mailto:support@lonsa.in"
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{ border: '1px solid var(--line)', color: 'var(--ink)' }}
                  >
                    support@lonsa.in
                  </a>
                </div>
              </div>
            </section>
          </article>

          <p className="public-footnote">
            LonSa Salon Operations &amp; CRM &middot; Official Public Privacy Policy (No login required) &middot;{' '}
            <Link to="/login" className="underline underline-offset-2" style={{ color: 'var(--accent)' }}>
              Staff Login
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
export default PrivacyPolicyPage;
