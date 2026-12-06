import { LonSaLogo } from '@/components/LonSaLogo';
import { useTheme } from '@/context/ThemeContext';
import '@/features/home/homeLanding.css';
import { Briefcase, Code2, Mail, Megaphone, MessageCircle, Phone, TrendingUp } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';

type RoleItem = {
  id: string;
  title: string;
  department: string;
  location: string;
  type: string;
  icon: typeof Code2;
  summary: string;
  highlights: string[];
};

const ROLES: RoleItem[] = [
  {
    id: 'software-developer',
    title: 'Software Developer (Full-Stack)',
    department: 'Engineering',
    location: 'Bengaluru / Remote · India',
    type: 'Full-time',
    icon: Code2,
    summary:
      'Build fast, reliable web & mobile-first salon software across React, TypeScript, Node.js, and Supabase — from real-time booking calendars and POS billing to AI voice & WhatsApp workflows.',
    highlights: [
      'React, TypeScript, Vite, Tailwind CSS & Node.js/Express',
      'Postgres / Supabase schema design, real-time sync & APIs',
      'Ship user-facing features directly with founders',
    ],
  },
  {
    id: 'business-development',
    title: 'Business Development Executive',
    department: 'Growth & Partnerships',
    location: 'Bengaluru / Hybrid · India',
    type: 'Full-time',
    icon: Briefcase,
    summary:
      'Partner with salon owners, spa chains, and beauty studios across India to launch their LonSa AI Salon OS, Guest Smart Link, and WhatsApp automation.',
    highlights: [
      'Identify and onboard multi-chair salons & premium studios',
      'Run live product demos of AI Voice Calling & Staff App',
      'Build long-term salon owner & industry partnerships',
    ],
  },
  {
    id: 'marketing',
    title: 'Marketing Specialist',
    department: 'Marketing',
    location: 'Bengaluru / Remote · India',
    type: 'Full-time',
    icon: Megaphone,
    summary:
      'Own LonSa’s brand voice across Instagram, LinkedIn, Facebook, YouTube Shorts, SEO, and performance campaigns to make LonSa the #1 AI salon software in India.',
    highlights: [
      'Create product reels, salon case studies & social campaigns',
      'Drive organic search (SEO) and inbound demo requests',
      'Collaborate on Meta & WhatsApp growth playbooks',
    ],
  },
  {
    id: 'sales',
    title: 'Sales Executive (SaaS)',
    department: 'Sales',
    location: 'Bengaluru / Field & Inside Sales',
    type: 'Full-time',
    icon: TrendingUp,
    summary:
      'Convert inbound salon leads and field demos into happy paying LonSa salons with clear ROI around fewer no-shows, faster billing, and automated retention.',
    highlights: [
      'Manage end-to-end salon demos, trials & onboarding handoff',
      'Exceed monthly recurring revenue (MRR) targets',
      'Strong communication in English, Hindi, or regional languages',
    ],
  },
];

export function CareersPage() {
  const { resolved, toggle } = useTheme();

  useEffect(() => {
    const prev = document.title;
    document.title = 'Careers at LonSa — Software, Business Development, Marketing & Sales';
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

      <main style={{ padding: '48px 0 64px', position: 'relative', zIndex: 2 }}>
        <div className="wrap" style={{ maxWidth: 960 }}>
          <div style={{ marginBottom: 28 }}>
            <span className="eyebrow">
              <span className="live-dot" /> 4 Open Roles · India
            </span>
            <h1 style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 800, marginTop: 14, lineHeight: 1.15 }}>
              Build the Future of AI Salon Software at LonSa
            </h1>
            <p style={{ color: 'var(--mute)', fontSize: 16, lineHeight: 1.65, marginTop: 12, maxWidth: 720 }}>
              We’re building India’s AI Salon Operating System — combining 24/7 AI Voice Calling, WhatsApp
              automation, Guest booking apps, and Staff &amp; Owner CRM. Join a small, high-ownership team shipping
              directly to salons every week.
            </p>
          </div>

          <div style={{ display: 'grid', gap: 18 }}>
            {ROLES.map((role) => {
              const Icon = role.icon;
              const subject = encodeURIComponent(`Application for ${role.title} — LonSa`);
              const waText = encodeURIComponent(`Hi LonSa team, I would like to apply for the ${role.title} role.`);
              return (
                <article
                  key={role.id}
                  style={{
                    background: 'var(--card)',
                    border: '1px solid var(--line)',
                    borderRadius: 22,
                    padding: '24px 26px',
                    backdropFilter: 'blur(14px)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        display: 'grid',
                        placeItems: 'center',
                        background: 'rgba(209, 48, 149, 0.14)',
                        color: 'var(--pink)',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={20} />
                    </span>
                    <div style={{ flex: 1, minWidth: 220 }}>
                      <h2 style={{ fontSize: 19, fontWeight: 800 }}>{role.title}</h2>
                      <p style={{ fontSize: 12.5, color: 'var(--mute)', marginTop: 3 }}>
                        {role.department} · {role.location} · {role.type}
                      </p>
                    </div>
                  </div>

                  <p style={{ color: 'var(--mute)', fontSize: 14.5, lineHeight: 1.6, marginTop: 14 }}>
                    {role.summary}
                  </p>

                  <ul style={{ marginTop: 12, paddingLeft: 20, color: 'var(--mute)', fontSize: 13.5, lineHeight: 1.7 }}>
                    {role.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                    <a href={`mailto:admin@lonsa.in?subject=${subject}`} className="btn pk sm">
                      <Mail size={14} /> Apply via Email
                    </a>
                    <a
                      href={`https://wa.me/919606796570?text=${waText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn sm"
                      style={{
                        background: 'var(--bg)',
                        color: 'var(--ink)',
                        border: '1px solid var(--line)',
                        boxShadow: 'none',
                      }}
                    >
                      <MessageCircle size={14} /> Apply on WhatsApp
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          <footer style={{ marginTop: 48, paddingTop: 24, borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ display: 'flex', gap: 18, fontSize: 13, color: 'var(--mute)', flexWrap: 'wrap' }}>
              <Link to="/">Home</Link>
              <Link to="/careers">Careers</Link>
              <Link to="/contact">Contact Us</Link>
              <Link to="/privacy-policy">Privacy</Link>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <a
                href="https://www.facebook.com/profile.php?id=61597291226826"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                title="Facebook"
                className="icon-btn"
                style={{ width: 36, height: 36, borderRadius: '999px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5H16.7V5c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.5v3h2.8v8h3.2z" />
                </svg>
              </a>
              <a
                href="https://www.youtube.com/@lonsa-AISalonOS"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                title="YouTube"
                className="icon-btn"
                style={{ width: 36, height: 36, borderRadius: '999px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M21.6 7.2a2.8 2.8 0 0 0-2-2C17.9 4.7 12 4.7 12 4.7s-5.9 0-7.6.5a2.8 2.8 0 0 0-2 2C2 8.9 2 12 2 12s0 3.1.4 4.8a2.8 2.8 0 0 0 2 2c1.7.5 7.6.5 7.6.5s5.9 0 7.6-.5a2.8 2.8 0 0 0 2-2c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15.2V8.8l5.5 3.2-5.5 3.2z" />
                </svg>
              </a>
              <a
                href="tel:+919606796570"
                aria-label="Phone +91 96067 96570"
                title="+91 96067 96570"
                className="icon-btn"
                style={{ width: 36, height: 36, borderRadius: '999px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Phone size={16} />
              </a>
              <a
                href="mailto:admin@lonsa.in"
                aria-label="Email admin@lonsa.in"
                title="admin@lonsa.in"
                className="icon-btn"
                style={{ width: 36, height: 36, borderRadius: '999px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Mail size={16} />
              </a>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
