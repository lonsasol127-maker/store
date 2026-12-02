import { LonSaLogo } from '@/components/LonSaLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import './authLanding.css';

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  page = 'login',
  formSize = 'default',
  badge,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  page?: 'login' | 'request';
  formSize?: 'default' | 'tall';
  badge?: string;
}) {
  const cardClass =
    formSize === 'tall' ? 'lonsa-auth-card lonsa-auth-card--tall' : 'lonsa-auth-card';
  const defaultBadge = page === 'login' ? 'Workspace sign-in' : 'Owner onboarding';

  return (
    <div className="lonsa-auth">
      <div className="lonsa-auth-orb o1" aria-hidden="true" />
      <div className="lonsa-auth-orb o2" aria-hidden="true" />
      <div className="lonsa-auth-orb o3" aria-hidden="true" />

      <header className="lonsa-auth-header">
        <div className="lonsa-auth-nav">
          <Link to="/" className="lonsa-auth-brand">
            <LonSaLogo size="md" />
            <div className="lonsa-auth-brand-word">
              <b>LonSa</b>
              <span className="lonsa-auth-badge">AI Salon OS</span>
            </div>
          </Link>

          <div className="lonsa-auth-actions">
            <ThemeToggle />
            <Link to="/" className="lonsa-auth-nav-link">
              Home
            </Link>
            {page === 'login' ? (
              <Link to="/request-access" className="lonsa-auth-btn-pk">
                Request access
              </Link>
            ) : (
              <Link to="/login" className="lonsa-auth-btn-pk">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="lonsa-auth-main">
        <aside className="lonsa-auth-hero">
          <span className="lonsa-auth-eyebrow">
            <span className="lonsa-auth-dot" />
            AI Salon OS &middot; Multi-Branch Workspace
          </span>

          <h2 className="lonsa-auth-headline">
            Run branches, calendar &amp; POS from{' '}
            <span className="lonsa-auth-underline-wrap">
              one login.
              <svg className="lonsa-auth-underline-svg" viewBox="0 0 180 18" fill="none" aria-hidden="true">
                <path
                  d="M4 13 C56 3, 128 3, 176 11"
                  stroke="url(#authUGrad)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <defs>
                  <linearGradient id="authUGrad" x1="0" y1="0" x2="180" y2="0" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#D13095" />
                    <stop offset="1" stopColor="#3598CB" />
                  </linearGradient>
                </defs>
              </svg>
            </span>
          </h2>

          <p className="lonsa-auth-lead">
            Owners onboard here; managers and stylists sign in after you add them in Staff. Sync GlowO bookings,
            GST POS, WhatsApp Cloud API, and Rhea AI in one place.
          </p>

          <div className="lonsa-auth-preview">
            <div className="lonsa-auth-preview-top">
              <strong style={{ color: 'var(--tx)' }}>LonSa &middot; Salon Workspace</strong>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#6ee7b7', fontWeight: 700 }}>
                <span
                  className="lonsa-auth-dot"
                  style={{ width: 6, height: 6, background: '#6ee7b7', boxShadow: '0 0 8px #6ee7b7' }}
                />
                Live OS
              </span>
            </div>
            <div className="lonsa-auth-kpis">
              <div className="lonsa-auth-kpi">
                <small>Customer App</small>
                <b style={{ color: '#7fd0fa' }}>GlowO</b>
              </div>
              <div className="lonsa-auth-kpi">
                <small>Owner App</small>
                <b style={{ color: '#ff8fd2' }}>DueñO</b>
              </div>
              <div className="lonsa-auth-kpi">
                <small>AI Frontdesk</small>
                <b style={{ color: '#ffbe85' }}>Rhea AI</b>
              </div>
            </div>
            <div className="lonsa-auth-pills">
              <span className="lonsa-auth-pill">Multi-branch calendars</span>
              <span className="lonsa-auth-pill">GST-ready POS</span>
              <span className="lonsa-auth-pill">WhatsApp Cloud API</span>
              <span className="lonsa-auth-pill">ZurO staff app</span>
            </div>
          </div>

          <div className="lonsa-auth-foot">
            <Sparkles size={15} style={{ color: 'var(--pink)', flexShrink: 0 }} strokeWidth={1.75} />
            <span>
              Built for Indian salons &mdash; GST-ready billing &amp; multi-branch CRM &middot;{' '}
              <Link to="/privacy-policy" style={{ color: 'var(--tx)', textDecoration: 'underline' }}>
                Privacy Policy
              </Link>
            </span>
          </div>
        </aside>

        <div>
          <div className={cardClass}>
            <header className="lonsa-auth-card-head">
              <p className="lonsa-auth-card-badge">{badge ?? defaultBadge}</p>
              <h1 className="lonsa-auth-card-title">{title}</h1>
              {subtitle ? <p className="lonsa-auth-card-subtitle">{subtitle}</p> : null}
            </header>
            <div className="auth-card-body">{children}</div>
            {footer ? <footer className="lonsa-auth-card-foot">{footer}</footer> : null}
          </div>
        </div>
      </main>
    </div>
  );
}
