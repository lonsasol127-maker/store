import { LonSaLogo } from '@/components/LonSaLogo';
import { useTheme } from '@/context/ThemeContext';
import '@/features/home/homeLanding.css';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';

export function ContactPage() {
  const { resolved, toggle } = useTheme();

  useEffect(() => {
    const prev = document.title;
    document.title = 'Contact Us — LonSa AI Salon OS';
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
              <span className="live-dot" /> Contact LonSa
            </span>
            <h1 style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 800, marginTop: 14, lineHeight: 1.15 }}>
              We’re Ready, Let’s Talk
            </h1>
            <p style={{ color: 'var(--mute)', fontSize: 16, lineHeight: 1.65, marginTop: 12, maxWidth: 680 }}>
              Reach out for a live salon demo, WhatsApp &amp; AI Voice setup, onboarding, or partnerships.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
            <div style={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 22, padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 16 }}>
                <Mail size={18} color="#d13095" /> Email
              </div>
              <p style={{ color: 'var(--mute)', fontSize: 13, marginTop: 6 }}>
                Demos, onboarding &amp; business inquiries
              </p>
              <a href="mailto:admin@lonsa.in" style={{ display: 'inline-block', marginTop: 10, fontWeight: 700, color: 'var(--blue)' }}>
                admin@lonsa.in
              </a>
            </div>

            <div style={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 22, padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 16 }}>
                <Phone size={18} color="#3598cb" /> Phone &amp; WhatsApp
              </div>
              <p style={{ color: 'var(--mute)', fontSize: 13, marginTop: 6 }}>
                Mon–Sat · 10:00 AM – 7:00 PM IST
              </p>
              <div style={{ display: 'flex', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
                <a href="tel:+919606796570" style={{ fontWeight: 700, color: 'var(--blue)' }}>
                  +91 96067 96570
                </a>
                <a
                  href="https://wa.me/919606796570"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, color: '#12A594' }}
                >
                  <MessageCircle size={15} /> WhatsApp
                </a>
              </div>
            </div>

            <div style={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 22, padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 16 }}>
                <MapPin size={18} color="#d13095" /> Location
              </div>
              <p style={{ color: 'var(--mute)', fontSize: 14, marginTop: 8 }}>
                Bengaluru, India · Serving salons nationwide
              </p>
            </div>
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
