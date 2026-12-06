import type { RefObject } from 'react';

type Props = {
  rootRef: RefObject<HTMLDivElement>;
  resolvedTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAdminLogin: () => void;
  onPrivacy: () => void;
};

export function HomeLandingView({
  rootRef,
  resolvedTheme,
  onToggleTheme,
  onAdminLogin,
  onPrivacy,
}: Props) {
  return (
    <div ref={rootRef} className="lonsa-home">
<div className="orb o1" aria-hidden="true"></div>
<div className="orb o2" aria-hidden="true"></div>
<div className="orb o3" aria-hidden="true"></div>

{/* 1. Utility Top Bar */}
<div className="util-bar">
  <div className="wrap util-inner">
    <a className="util-sales" href="https://wa.me/919606796570" target="_blank" rel="noopener">
      Sales &amp; WhatsApp: +91 96067 96570
    </a>
    <div className="util-right">
      <a href="mailto:admin@lonsa.in?subject=LonSa%20Support">Support</a>
      <span className="util-sep">|</span>
      <button className="u-link" type="button" id="adminLoginBtn" onClick={onAdminLogin}>Admin Login</button>
    </div>
  </div>
</div>

{/* Sticky Main Navbar */}
<header className="site-header">
  <div className="wrap nav-inner">
    <a className="brand" href="#top" aria-label="LonSa AI Salon OS Home">
      <img src="data:image/png;base64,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" alt="LonSa logo" />
      <div className="brand-word">
        <b>LonSa</b>
        <span className="brand-badge">AI Salon OS</span>
      </div>
    </a>
    <nav className="nav-links" aria-label="Main navigation">
      <a href="#features">Features</a>
      <a href="#solutions">Solutions</a>
      <a href="#preview">Live Preview</a>
      <a href="#pricing">Pricing</a>
      <a href="#story">Story</a>
      <a href="#faq">FAQ</a>
    </nav>
    <div className="nav-actions">
      <button className="icon-btn" id="themeBtn" type="button" aria-label="Toggle light or dark mode" title="Toggle theme" onClick={onToggleTheme}>{resolvedTheme === 'light' ? '☾' : '☀'}</button>
      <button className="btn pk sm nav-desktop-cta" type="button" data-open-modal="trial">Start 14-day trial</button>
      <button className="icon-btn menu-btn" id="menuBtn" type="button" aria-label="Open menu">☰</button>
    </div>
  </div>
</header>

{/* Mobile Drawer */}
<div className="mobile-nav" id="mobileNav" aria-hidden="true">
  <div className="mobile-drawer">
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
      <b style={{ fontSize: '18px' }}>LonSa · AI Salon OS</b>
      <button className="icon-btn" id="closeMenuBtn" type="button" aria-label="Close menu">✕</button>
    </div>
    <a className="m-link" href="#features">Features</a>
    <a className="m-link" href="#solutions">Solutions</a>
    <a className="m-link" href="#preview">Live Preview</a>
    <a className="m-link" href="#pricing">Pricing</a>
    <a className="m-link" href="#story">Story</a>
    <a className="m-link" href="#faq">FAQ</a>
    <button className="btn pk" style={{ marginTop: 'auto' }} type="button" data-open-modal="trial">Start 14-day trial</button>
    <button className="btn gh" type="button" data-open-modal="demo">Book Live Demo</button>
  </div>
</div>

<main id="top">
  {/* 2. 2-COLUMN HERO WITH MULTI-DEVICE PRODUCT STACK */}
  <section className="hero-sec">
    <div className="wrap">
      <div className="hero-grid">
        <div>
          <h1 className="hero-title">
            Grow your salon with<br />AI on your
            <span className="underline-wrap">
              team.
              <svg className="underline-svg" viewBox="0 0 180 18" fill="none" aria-hidden="true">
                <path d="M4 13 C56 3, 128 3, 176 11" stroke="url(#uGrad)" strokeWidth="5" strokeLinecap="round"/>
                <defs>
                  <linearGradient id="uGrad" x1="0" y1="0" x2="180" y2="0" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#D13095"/><stop offset="1" stopColor="#3598CB"/>
                  </linearGradient>
                </defs>
              </svg>
            </span>
          </h1>
          <p className="hero-sub">
            Get more bookings. Keep customers coming back.<br />Run your salon with less work.
          </p>

          <div className="hero-lead-in">Start Your <span className="grad-text">Growth</span> Today</div>

          {/* Pill Quick-Start Form */}
          <form className="pill-form" id="heroQuickForm">
            <input id="heroQuickInput" type="text" placeholder="Enter your WhatsApp number or Email" aria-label="Enter your WhatsApp number or Email" />
            <button className="btn pk" type="submit">Start 14-day trial</button>
          </form>

          <div className="hero-sub-ctas">
            <button className="btn gh" type="button" data-open-modal="demo">Book Live Demo</button>
            <a className="btn gh" href="#preview">▶ Try Live Preview</a>
          </div>
        </div>

        {/* Multi-Device Layered Product Stack */}
        <div>
          <div className="device-stage" aria-label="LonSa multi-device preview">
            {/* Desktop Dashboard */}
            <div className="desk-mock">
              <div className="mock-topbar">
                <div className="mac-dots"><span></span><span></span><span></span></div>
                <strong style={{ fontSize: '12px' }}>LonSa · Indiranagar</strong>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#6ee7b7', fontSize: '11px', fontWeight: '700' }}><span className="live-dot" style={{ width: '6px', height: '6px', background: '#6ee7b7', boxShadow: '0 0 8px #6ee7b7' }}></span>Live</span>
              </div>
              <div className="desk-kpis">
                <div className="dk-box"><small>Today's Revenue</small><b style={{ color: '#7fd0fa' }}>₹84,650</b></div>
                <div className="dk-box"><small>Bookings Today</small><b style={{ color: '#ff8fd2' }}>46</b></div>
                <div className="dk-box"><small>GlowO Online</small><b style={{ color: '#ffbe85' }}>19</b></div>
              </div>
              <div className="stylist-bars">
                <div className="s-bar-row"><span style={{ width: '74px' }}>Priya S.</span><div className="s-track"><div className="s-fill" style={{ width: '88%' }}></div></div><span>88%</span></div>
                <div className="s-bar-row"><span style={{ width: '74px' }}>Arjun R.</span><div className="s-track"><div className="s-fill" style={{ width: '74%' }}></div></div><span>74%</span></div>
                <div className="s-bar-row"><span style={{ width: '74px' }}>Kavya N.</span><div className="s-track"><div className="s-fill" style={{ width: '92%' }}></div></div><span>92%</span></div>
              </div>
              <div className="cal-strip">
                <div className="cal-chip"><b>4:30 PM</b><br />Haircut · Priya</div>
                <div className="cal-chip pk"><b>5:30 PM</b><br />Hair Spa · GlowO</div>
                <div className="cal-chip or"><b>6:30 PM</b><br />Facial · Rhea AI</div>
              </div>
            </div>

            {/* Bottom-Left Tablet: POS & Analytics */}
            <div className="tab-mock">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', marginBottom: '6px' }}>
                <b>POS &amp; Analytics</b>
                <span style={{ color: '#7fd0fa', fontWeight: '700' }}>18% GST Ready</span>
              </div>
              <svg viewBox="0 0 210 66" width="100%" height="62" fill="none" aria-hidden="true">
                <path d="M4 54 C36 48, 52 30, 86 34 C122 38, 146 14, 206 10 L206 64 L4 64 Z" fill="url(#revFill)"/>
                <path d="M4 54 C36 48, 52 30, 86 34 C122 38, 146 14, 206 10" stroke="url(#revCurve)" strokeWidth="3" strokeLinecap="round"/>
                <path d="M4 54 C36 48, 52 30, 86 34 C122 38, 146 14, 206 10" className="onto-flow" stroke="rgba(255,255,255,.55)" strokeWidth="1.5" strokeLinecap="round"/>
                <circle r="4" fill="#ff8fd2" filter="url(#posGlow)">
                  <animateMotion dur="3.4s" repeatCount="indefinite" path="M4 54 C36 48, 52 30, 86 34 C122 38, 146 14, 206 10"/>
                </circle>
                <defs>
                  <linearGradient id="revCurve" x1="4" y1="54" x2="206" y2="10" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#3598CB"/><stop offset="1" stopColor="#D13095"/>
                  </linearGradient>
                  <linearGradient id="revFill" x1="0" y1="10" x2="0" y2="64" gradientUnits="userSpaceOnUse">
                    <stop stopColor="rgba(53,152,203,.32)"/><stop offset="1" stopColor="rgba(53,152,203,0)"/>
                  </linearGradient>
                  <filter id="posGlow" x="-80%" y="-80%" width="260%" height="260%">
                    <feGaussianBlur stdDeviation="2.4" result="blur"/>
                    <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                  </filter>
                </defs>
              </svg>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: '#c9b9c3', borderTop: '1px solid rgba(255,255,255,.08)', paddingTop: '6px' }}>
                <span>INV-24871 · UPI</span><b style={{ color: '#fff' }}>₹2,773 incl. GST</b>
              </div>
            </div>

            {/* Center-Bottom Dark Glass Scan QR Standee */}
            <div className="qr-standee">
              <div style={{ fontSize: '10px', fontWeight: '800', letterSpacing: '.06em', color: '#ff8fd2' }}>GLOWO · SCAN QR</div>
              <div className="qr-box" aria-hidden="true">
                <div className="qr-scan-beam"></div>
                <svg viewBox="0 0 36 36" width="100%" height="100%">
                  <rect width="36" height="36" fill="#fff"/>
                  <rect x="2" y="2" width="10" height="10" rx="2" fill="#140b12"/><rect x="4" y="4" width="6" height="6" fill="#fff"/><rect x="5.5" y="5.5" width="3" height="3" fill="#3598CB"/>
                  <rect x="24" y="2" width="10" height="10" rx="2" fill="#140b12"/><rect x="26" y="4" width="6" height="6" fill="#fff"/><rect x="27.5" y="5.5" width="3" height="3" fill="#D13095"/>
                  <rect x="2" y="24" width="10" height="10" rx="2" fill="#140b12"/><rect x="4" y="26" width="6" height="6" fill="#fff"/><rect x="5.5" y="27.5" width="3" height="3" fill="#3598CB"/>
                  <rect x="15" y="4" width="3" height="3" fill="#140b12"/><rect x="19" y="8" width="3" height="3" fill="#140b12"/>
                  <rect x="15" y="15" width="6" height="6" rx="1" fill="#D13095"/><rect x="6" y="15" width="4" height="3" fill="#140b12"/>
                  <rect x="25" y="16" width="5" height="3" fill="#140b12"/><rect x="15" y="25" width="4" height="4" fill="#140b12"/>
                  <rect x="22" y="24" width="4" height="3" fill="#3598CB"/><rect x="28" y="26" width="4" height="6" fill="#140b12"/>
                  <rect x="21" y="30" width="5" height="3" fill="#140b12"/>
                </svg>
              </div>
              <div style={{ fontSize: '10px', color: '#d6c7d0', lineHeight: '1.3' }}><b>Scan to Book</b><br />Your Salon's Own App</div>
            </div>

            {/* Right Smartphone: GlowO Branded App */}
            <div className="phone-mock">
              <div className="phone-mock-in">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <b style={{ fontSize: '11.5px' }}>GlowO App</b>
                  <span style={{ fontSize: '9.5px', padding: '2px 6px', borderRadius: '99px', background: 'rgba(18,165,148,.22)', color: '#5eead4', fontWeight: '700' }}>Instant Booking</span>
                </div>
                <div className="pm-pill"><span>Haircut — Women</span><b>₹850</b></div>
                <div className="pm-pill on"><span>Hair Spa</span><b>₹1,500</b></div>
                <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px', color: '#c7b6c1' }}>
                  <span>Slot: <b style={{ color: '#fff' }}>6:30 PM</b></span>
                  <span style={{ color: '#ff8fd2', fontWeight: '700' }}>✓ Synced</span>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Clean Frosted Trust Pills */}
          <div className="trust-pills">
            <span className="trust-pill"><i>✦</i>14-Day Free Trial</span>
            <span className="trust-pill"><i>✓</i>18% GST &amp; UPI Ready</span>
            <span className="trust-pill"><i>❖</i>EN · हिन्दी · ಕನ್ನಡ</span>
            <span className="trust-pill"><i>◆</i>Your Own Branded App</span>
          </div>
        </div>
      </div>
    </div>
  </section>

  {/* 3. ECOSYSTEM STRIP + 3 BIG VALUE CARDS + PAIN-POINT EQUATION */}
  <section className="sec-space" id="features">
    <div className="wrap">
      <p className="eco-caption">Everything your salon needs — connected in one intelligent ecosystem.</p>

      <div className="eco-5">
        <div className="eco-item">
          <div className="eco-badge pk" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <rect x="6" y="3" width="12" height="18" rx="3"/>
              <path d="M12 8.5l.85 1.85 1.85.85-1.85.85L12 13.9l-.85-1.85-1.85-.85 1.85-.85L12 8.5z" fill="currentColor" stroke="none"/>
              <circle cx="12" cy="17.5" r=".8" fill="currentColor" stroke="none"/>
            </svg>
          </div>
          <b>GlowO</b>
          <span>Branded Customer App with your logo &amp; colours</span>
        </div>
        <div className="eco-item">
          <div className="eco-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="4" width="16" height="16" rx="3"/>
              <path d="M8 9h8M8 13h4"/>
              <path d="M14.5 15.5l1.5 1.5 3-3"/>
            </svg>
          </div>
          <b>ZurO</b>
          <span>Staff App for schedule, check-in &amp; commissions</span>
        </div>
        <div className="eco-item">
          <div className="eco-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9l4 3 4-5 4 5 4-3-1.5 9h-13L4 9z"/>
              <path d="M8 21h8"/>
            </svg>
          </div>
          <b>DueñO</b>
          <span>Owner App for live revenue, approvals &amp; branches</span>
        </div>
        <div className="eco-item">
          <div className="eco-badge pk" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 13a8 8 0 0 1 16 0"/>
              <rect x="3" y="13" width="3.5" height="5.5" rx="1.5"/>
              <rect x="17.5" y="13" width="3.5" height="5.5" rx="1.5"/>
              <path d="M12 10v4M9.5 11.5v1M14.5 11.5v1"/>
            </svg>
          </div>
          <b>Rhea</b>
          <span>AI Receptionist answering calls in EN, HI &amp; KN</span>
        </div>
        <div className="eco-item">
          <div className="eco-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3"/>
              <circle cx="5.5" cy="6.5" r="2"/>
              <circle cx="18.5" cy="6.5" r="2"/>
              <circle cx="5.5" cy="17.5" r="2"/>
              <circle cx="18.5" cy="17.5" r="2"/>
              <path d="M7.2 7.8l2.6 2.4M16.8 7.8l-2.6 2.4M7.2 16.2l2.6-2.4M16.8 16.2l-2.6-2.4"/>
            </svg>
          </div>
          <b>LonSa OS</b>
          <span>Calendar, GST POS, CRM &amp; WhatsApp</span>
        </div>
      </div>

      <div className="big-3">
        <div className="big-card">
          <div className="big-val grad-text">14 Days</div>
          <p>Free full-access salon trial</p>
        </div>
        <div className="big-card">
          <div className="big-val grad-text">4-in-1</div>
          <p>Owner, Staff, Customer App &amp; AI in one place</p>
        </div>
        <div className="big-card">
          <div className="big-val grad-text">100%</div>
          <p>Branded customer app included in every plan</p>
        </div>
      </div>

      {/* Bold Centered Pain-Point Equation */}
      <div className="equation-box">
        <div className="eq-line">Mishandled Appointments, Confused Customers, Disoriented Team, Outdated Marketing</div>
        <span className="eq-op grad-text">+</span>
        <div className="eq-line">Clunky Systems, Stressed Out Staff</div>
        <span className="eq-op grad-text">=</span>
        <div className="eq-line grad-text">Stagnant Growth, Frustrated Team</div>
      </div>
    </div>
  </section>

  {/* 4. "LET'S BE HONEST" HIGH-CONTRAST PAIN BAND + SWITCH BANNER */}
  <section className="pain-band">
    <div className="wrap">
      <div className="hairline-eyebrow">Let's be honest</div>
      <div className="pain-head">
        <h2>Your Salon Deserves Streamlined Operations, Not <span className="glow-u">Outdated</span> Pen and Paper.</h2>
        <p>Many salons still rely on disconnected tools, manual registers, or outdated billing systems. Small daily frictions quietly turn into missed bookings, stressed staff, and lost repeat customers.</p>
      </div>

      <div className="pain-4">
        <div className="pain-card">
          <div className="alert-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="10" cy="8" r="3.5"/>
              <path d="M4 19c0-3 2.7-5 6-5 1.3 0 2.5.3 3.5.9"/>
              <path d="M17 11.5a2 2 0 1 1 2.2 2c-.7.4-1.2.8-1.2 1.5"/>
              <circle cx="18" cy="18" r=".7" fill="currentColor" stroke="none"/>
            </svg>
          </div>
          <b>Lack of personalized service</b>
          <p>Without client history at the front desk, regulars feel like first-timers and spend less.</p>
        </div>
        <div className="pain-card">
          <div className="alert-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
              <path d="M9.5 11.5h.01M12.5 11.5h.01" opacity=".5"/>
              <path d="M15.5 11.5h.01"/>
            </svg>
          </div>
          <b>Under-nurtured customers</b>
          <p>Scattered WhatsApp broadcasts and forgotten follow-ups mean loyal guests quietly drift away.</p>
        </div>
        <div className="pain-card">
          <div className="alert-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>
              <path d="M15 4l5 5M20 4l-5 5"/>
            </svg>
          </div>
          <b>Calls &amp; leads slip away</b>
          <p>When the front desk is busy billing, unanswered calls turn into lost bookings.</p>
        </div>
        <div className="pain-card">
          <div className="alert-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="7" height="7" rx="1.5"/>
              <rect x="14" y="13" width="7" height="7" rx="1.5"/>
              <path d="M14 6l-4 12"/>
            </svg>
          </div>
          <b>Clunky, disconnected tools</b>
          <p>Separate registers, billing machines, and chat apps create daily friction for your whole team.</p>
        </div>
      </div>
    </div>
  </section>

  <div className="switch-band">
    <h2>Stop using clunky software that wasn't built for salon owners and managers.<br />Switch to <span className="glow-u">LonSa AI Salon OS</span> today!</h2>
    <div className="switch-btns">
      <button className="btn pk lg" type="button" data-open-modal="trial">Start 14-day free trial</button>
      <button className="btn gh lg" type="button" data-open-modal="demo">Book Live Demo</button>
    </div>
  </div>

  {/* 5. "SEAMLESS SOLUTIONS TO YOUR PROBLEMS" HUB-AND-SPOKE VISUAL */}
  <section className="sec-space" id="solutions">
    <div className="wrap">
      <div className="center-head">
        <h2>Seamless Solutions to Your Problems:</h2>
      </div>

      <div className="hub-grid">
        {/* Left Flanking Cards */}
        <div className="hub-side">
          <div className="sol-card">
            <div className="sol-ic" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect className="sol-bar" x="4" y="13" width="3.5" height="7" rx="1" fill="rgba(255,255,255,.25)"/>
                <rect className="sol-bar" x="10.25" y="9" width="3.5" height="11" rx="1" fill="rgba(255,255,255,.25)" style={{ animationDelay: '.4s' }}/>
                <rect className="sol-bar" x="16.5" y="5" width="3.5" height="15" rx="1" fill="rgba(255,255,255,.25)" style={{ animationDelay: '.8s' }}/>
              </svg>
            </div>
            <b>Intelligent CRM</b>
            <p>Know every client's past visits, favourite stylist, preferences, and reward points the moment they walk in.</p>
          </div>
          <div className="sol-card">
            <div className="sol-ic pk" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3.5" y="5" width="17" height="15.5" rx="3"/>
                <path d="M8 3v4M16 3v4M3.5 10h17"/>
                <path className="anim-sparkle-dot" d="M9.5 15l1.8 1.8 3.5-3.5"/>
              </svg>
            </div>
            <b>Appointment Management</b>
            <p>Eliminate double bookings, cut no-shows with WhatsApp reminders, and drag-and-drop slots across stylists.</p>
          </div>
        </div>

        {/* Center Tablet Visual + Floating Callouts */}
        <div className="hub-center">
          <div className="float-pop fp-tl">
            <div style={{ fontSize: '10px', color: '#7fd0fa', fontWeight: '800' }}>CLIENT PROFILE</div>
            <b>Ananya Rao</b>
            <div style={{ color: '#c4b5be', marginTop: '2px' }}>12 Visits · Platinum Member</div>
          </div>

          <div className="float-pop fp-tr">
            <div style={{ fontSize: '10px', color: '#ff8fd2', fontWeight: '800' }}>WHATSAPP OFFER</div>
            <div>“Hi Vidhya, enjoy 20% off Hair Spa this week at our studio!”</div>
          </div>

          <div className="hub-tablet">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b style={{ fontSize: '15px' }}>Business Today</b>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: '#7fd0fa', fontWeight: '700' }}><span className="live-dot" style={{ width: '6px', height: '6px', background: '#7fd0fa', boxShadow: '0 0 8px #7fd0fa' }}></span>LonSa Live Floor</span>
            </div>
            <div className="hub-kpis">
              <div className="hk"><b>18</b><span>Confirmed</span></div>
              <div className="hk"><b style={{ color: '#ff8fd2' }}>6</b><span>In Chair</span></div>
              <div className="hk"><b style={{ color: '#ffbe85' }}>46</b><span>Today's Bookings</span></div>
            </div>
            <div className="hub-sched">
              <div className="hs-item">
                <b style={{ width: '58px' }}>10:30 AM</b>
                <div><b>Ananya Rao</b><br /><span style={{ color: '#b9a9b3' }}>Haircut — Women · Priya S.</span></div>
              </div>
              <div className="hs-item pk">
                <b style={{ width: '58px' }}>11:45 AM</b>
                <div><b>Sneha Kulkarni</b><br /><span style={{ color: '#b9a9b3' }}>Hair Colour Global · Arjun R.</span></div>
              </div>
              <div className="hs-item or">
                <b style={{ width: '58px' }}>02:00 PM</b>
                <div><b>Lakshmi Pillai</b><br /><span style={{ color: '#b9a9b3' }}>Hydra Facial · Meera I.</span></div>
              </div>
            </div>
          </div>

          <div className="float-pop fp-bl">
            <div style={{ fontSize: '10px', color: '#c084fc', fontWeight: '800' }}>QUICK ACTIONS</div>
            <div>Check In · Generate GST Bill · Reschedule</div>
          </div>

          <div className="float-pop fp-br">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '10px', color: '#ffbe85', fontWeight: '800' }}>RHEA AI CALL</span>
              <svg width="24" height="10" viewBox="0 0 24 10" fill="none" aria-hidden="true">
                <rect className="sol-wave" x="1" y="2" width="2.5" height="6" rx="1.2" fill="#ffbe85"/>
                <rect className="sol-wave" x="6" y="1" width="2.5" height="8" rx="1.2" fill="#ff8fd2" style={{ animationDelay: '.2s' }}/>
                <rect className="sol-wave" x="11" y="2.5" width="2.5" height="5" rx="1.2" fill="#7fd0fa" style={{ animationDelay: '.4s' }}/>
                <rect className="sol-wave" x="16" y="1" width="2.5" height="8" rx="1.2" fill="#ffbe85" style={{ animationDelay: '.6s' }}/>
              </svg>
            </div>
            <div>AI Booked · Tomorrow 6:30 PM</div>
          </div>
        </div>

        {/* Right Flanking Cards */}
        <div className="hub-side">
          <div className="sol-card">
            <div className="sol-ic pk" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                <circle className="anim-sparkle-dot" cx="9" cy="12" r="1" fill="currentColor" stroke="none"/>
                <circle className="anim-sparkle-dot" cx="12.5" cy="12" r="1" fill="currentColor" stroke="none" style={{ animationDelay: '.35s' }}/>
                <circle className="anim-sparkle-dot" cx="16" cy="12" r="1" fill="currentColor" stroke="none" style={{ animationDelay: '.7s' }}/>
              </svg>
            </div>
            <b>WhatsApp Marketing</b>
            <p>Automated appointment reminders, birthday treats, win-back offers, and Google review nudges where clients actually reply.</p>
          </div>
          <div className="sol-card">
            <div className="sol-ic" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="6.5" y="3" width="11" height="18" rx="2.5"/>
                <path className="anim-sparkle" d="M12 8.2l.75 1.65 1.65.75-1.65.75L12 13l-.75-1.65-1.65-.75 1.65-.75L12 8.2z" fill="currentColor" stroke="none"/>
                <circle cx="12" cy="17.5" r=".7" fill="currentColor" stroke="none"/>
              </svg>
            </div>
            <b>Your Own Branded App</b>
            <p>Stand out with GlowO: your salon's logo, services, and colours on your clients' phones — with zero marketplace commission.</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  {/* 6. "COMBINE THE POWER OF AI + EASE OF USE" + 5 ALTERNATING DEEP-DIVES */}
  <section className="sec-space">
    <div className="wrap">
      <div className="center-head">
        <h2>Combine the power of <span className="grad-text">AI + ease of use.</span></h2>
      </div>

      <div className="ai-4">
        <div className="ai-4-card">
          <div className="ai-4-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path className="anim-sparkle" d="M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6-4.6-1.9 4.6-1.9L12 3.5z" fill="rgba(255,255,255,.2)"/>
              <circle className="anim-sparkle-dot" cx="19" cy="5.5" r="1.3" fill="currentColor" stroke="none"/>
              <circle className="anim-sparkle-dot" cx="5.5" cy="18" r="1" fill="currentColor" stroke="none" style={{ animationDelay: '.8s' }}/>
            </svg>
          </div>
          <p>AI-powered CRM, GST POS &amp; inventory in one screen</p>
        </div>
        <div className="ai-4-card">
          <div className="ai-4-ic" style={{ background: 'linear-gradient(135deg,var(--blue),var(--violet))', boxShadow: '0 8px 20px -6px rgba(53,152,203,.5)' }} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path className="anim-bolt" d="M13 2.5L4.5 13h6.5l-1.5 8.5L19.5 11H13l0-8.5z" fill="rgba(255,255,255,.18)"/>
            </svg>
          </div>
          <p>Fast onboarding — go live in hours, not weeks</p>
        </div>
        <div className="ai-4-card">
          <div className="ai-4-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle className="anim-prism-ring" cx="12" cy="12" r="9.5" stroke="rgba(255,255,255,.55)" strokeWidth="1.3"/>
              <path className="anim-prism" d="M12 5.5l5.5 6.5-5.5 6.5L6.5 12 12 5.5z" fill="rgba(255,255,255,.2)"/>
            </svg>
          </div>
          <p>Built so cleanly your staff learns it in minutes</p>
        </div>
        <div className="ai-4-card">
          <div className="ai-4-ic" style={{ background: 'linear-gradient(135deg,var(--blue),var(--emerald))', boxShadow: '0 8px 20px -6px rgba(18,165,148,.5)' }} aria-hidden="true">
            <span className="heart-ring"></span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path className="anim-heart" d="M12 20.2s-6.8-4.3-8.5-8.4C2.2 8.7 4.3 5.5 7.4 5.5c1.9 0 3.5 1.1 4.6 2.6 1.1-1.5 2.7-2.6 4.6-2.6 3.1 0 5.2 3.2 3.9 6.3-1.7 4.1-8.5 8.4-8.5 8.4z" fill="rgba(255,255,255,.22)"/>
            </svg>
          </div>
          <p>Branded customer booking app included in every tier</p>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginTop: '26px' }}>
        <button className="btn pk lg" type="button" data-open-modal="trial">Start 14-day free trial</button>
      </div>

      {/* 5 Alternating Feature Deep-Dives */}
      <div className="deep-list">
        {/* Row 1: Visual Left / Text Right */}
        <div className="deep-row">
          <div className="deep-vis">
            <div className="dot-grid" aria-hidden="true"></div>
            <div className="vis-frame">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '44px', height: '44px', borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: '800', background: 'linear-gradient(135deg,var(--pink),var(--violet))' }}>SR</div>
                  <div><b style={{ fontSize: '15.5px' }}>Sanjana Rao</b><br /><span style={{ fontSize: '12px', color: '#b9a9b3' }}>+91 98450 11223 · Indiranagar</span></div>
                </div>
                <span style={{ padding: '4px 10px', borderRadius: '99px', background: 'rgba(53,152,203,.2)', color: '#7fd0fa', fontSize: '11px', fontWeight: '700' }}>Platinum</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '8px', marginBottom: '14px' }}>
                <div className="dk-box"><small>Total Visits</small><b>14</b></div>
                <div className="dk-box"><small>Avg Ticket</small><b>₹2,450</b></div>
                <div className="dk-box"><small>Reward Pts</small><b style={{ color: '#ff8fd2' }}>680</b></div>
              </div>
              <div style={{ fontSize: '12px', color: '#d6c7d0', marginBottom: '6px' }}>Loyalty milestone · 680 / 1,000 pts</div>
              <div className="s-track"><div className="s-fill" style={{ width: '68%' }}></div></div>
            </div>
          </div>
          <div className="deep-copy">
            <span className="deep-kicker">Intelligent CRM</span>
            <h3>Say goodbye to generic visits and hello to personalized experiences.</h3>
            <ul className="deep-bullets">
              <li>Keep complete customer profiles, past services, favourite stylists, notes, and reward points at your front desk.</li>
              <li>Spot regulars who haven't visited in 45+ days and bring them back effortlessly with personalized offers.</li>
            </ul>
          </div>
        </div>

        {/* Row 2: Text Left / Visual Right */}
        <div className="deep-row rev">
          <div className="deep-vis">
            <div className="dot-grid" aria-hidden="true"></div>
            <div className="vis-frame" style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '12px', color: '#b9a9b3', fontWeight: '700', marginBottom: '16px' }}>AUTOMATED RETENTION CHANNELS</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px', marginBottom: '16px' }}>
                <span className="glow-pill">💬 WhatsApp Reminders</span>
                <span className="glow-pill bl">✨ Win-Back Offers</span>
                <span className="glow-pill bl">★ Google Reviews</span>
                <span className="glow-pill">🎁 Reward Points</span>
              </div>
              <div style={{ padding: '12px', borderRadius: '14px', background: 'rgba(255,255,255,.05)', fontSize: '12.5px', color: '#d8c9d2', textAlign: 'left' }}>
                <b style={{ color: '#5eead4' }}>Meta WhatsApp Cloud API Ready:</b> Send approved booking confirmations and festive offers directly from LonSa.
              </div>
            </div>
          </div>
          <div className="deep-copy">
            <span className="deep-kicker" style={{ color: 'var(--pink)' }}>Marketing Mastery</span>
            <h3>No more scattered campaigns. Bring clients back automatically.</h3>
            <ul className="deep-bullets">
              <li>Run targeted WhatsApp reminders, birthday wishes, and lapsed-client win-backs from one clean campaign screen.</li>
              <li>Collect feedback right after checkout and invite happy guests to leave a Google review automatically.</li>
            </ul>
          </div>
        </div>

        {/* Row 3: Visual Left / Text Right */}
        <div className="deep-row">
          <div className="deep-vis">
            <div className="dot-grid" aria-hidden="true"></div>
            <div className="vis-frame">
              <div style={{ padding: '12px 14px', borderRadius: '16px', background: 'rgba(18,165,148,.16)', border: '1px solid rgba(18,165,148,.45)', fontSize: '13px', marginBottom: '12px' }}>
                <b style={{ color: '#5eead4' }}>✓ Confirmed via GlowO App</b><br />
                Hi Meera, your appointment is locked in with Priya Sharma.
              </div>
              <div style={{ padding: '14px', borderRadius: '16px', background: 'rgba(255,255,255,.06)', borderLeft: '4px solid var(--blue)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <b style={{ fontSize: '14.5px' }}>Meera Nair · Haircut &amp; Spa</b>
                  <div style={{ fontSize: '12px', color: '#b9a9b3', marginTop: '2px' }}>Today · 5:30 PM – 6:45 PM · Chair 02</div>
                </div>
                <span style={{ padding: '5px 10px', borderRadius: '99px', background: 'rgba(53,152,203,.22)', color: '#7fd0fa', fontSize: '11px', fontWeight: '700' }}>Synced</span>
              </div>
            </div>
          </div>
          <div className="deep-copy">
            <span className="deep-kicker">Appointment Management</span>
            <h3>Effortless scheduling across every stylist and branch.</h3>
            <ul className="deep-bullets">
              <li>Online bookings from your branded GlowO customer app flow straight onto your stylist calendar with zero clash risk.</li>
              <li>Drag-and-drop rescheduling updates ZurO on your stylist's phone and notifies your client on WhatsApp.</li>
            </ul>
          </div>
        </div>

        {/* Row 4: Text Left / Visual Right */}
        <div className="deep-row rev">
          <div className="deep-vis">
            <div className="dot-grid" aria-hidden="true"></div>
            <div className="vis-frame">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', fontSize: '12px' }}>
                <b>DueñO Owner Intelligence</b>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#ff8fd2', fontWeight: '700' }}><span className="live-dot" style={{ width: '6px', height: '6px', background: '#ff8fd2', boxShadow: '0 0 8px #ff8fd2' }}></span>Live Branch View</span>
              </div>
              <svg viewBox="0 0 320 120" width="100%" height="115" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="duenoFill" x1="0" y1="18" x2="0" y2="112" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="rgba(53,152,203,.28)"/><stop offset="100%" stopColor="rgba(53,152,203,0)"/>
                  </linearGradient>
                  <filter id="duenoGlow" x="-80%" y="-80%" width="260%" height="260%">
                    <feGaussianBlur stdDeviation="2.5" result="blur"/>
                    <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                  </filter>
                </defs>
                {/* Subtle Grid Lines */}
                <line x1="10" y1="36" x2="310" y2="36" stroke="rgba(255,255,255,.06)" strokeDasharray="3 4"/>
                <line x1="10" y1="68" x2="310" y2="68" stroke="rgba(255,255,255,.06)" strokeDasharray="3 4"/>
                <line x1="10" y1="100" x2="310" y2="100" stroke="rgba(255,255,255,.08)"/>

                {/* Area Fill & Curves */}
                <path d="M10 98 C62 88, 95 54, 152 62 C208 70, 248 26, 310 18 L310 112 L10 112 Z" fill="url(#duenoFill)"/>
                <path d="M10 98 C62 88, 95 54, 152 62 C208 70, 248 26, 310 18" stroke="#3598CB" strokeWidth="3" strokeLinecap="round"/>
                <path d="M10 106 C70 96, 118 82, 174 72 C226 62, 260 50, 310 38" className="onto-flow" stroke="#D13095" strokeWidth="2.5" strokeLinecap="round"/>

                {/* Animated Data Pulses Along Curves */}
                <circle r="3.8" fill="#7fd0fa" filter="url(#duenoGlow)">
                  <animateMotion dur="3.4s" repeatCount="indefinite" path="M10 98 C62 88, 95 54, 152 62 C208 70, 248 26, 310 18"/>
                </circle>
                <circle r="3.2" fill="#ff8fd2" filter="url(#duenoGlow)">
                  <animateMotion dur="3.8s" begin="0.8s" repeatCount="indefinite" path="M10 106 C70 96, 118 82, 174 72 C226 62, 260 50, 310 38"/>
                </circle>

                {/* Milestone Nodes + Radar Ripples */}
                <circle className="dueno-ripple" cx="152" cy="62" r="5" stroke="#3598CB" strokeWidth="1.5"/>
                <circle cx="152" cy="62" r="4.5" fill="#3598CB"/>
                <circle className="dueno-ripple" cx="310" cy="18" r="5.5" stroke="#ff9a4d" strokeWidth="1.5" style={{ animationDelay: '1.1s' }}/>
                <circle cx="310" cy="18" r="5" fill="#ff9a4d"/>

                <text x="14" y="20" fill="#7fd0fa" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">— Total Sales</text>
                <text x="102" y="20" fill="#ff8fd2" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">--- Stylist Revenue</text>
              </svg>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '6px', marginTop: '8px' }}>
                <span className="dueno-pill"><span className="dueno-dot" style={{ background: '#3598CB' }}></span>Discount approvals</span>
                <span className="dueno-pill"><span className="dueno-dot" style={{ background: '#D13095', animationDelay: '.6s' }}></span>Low-stock alerts</span>
                <span className="dueno-pill"><span className="dueno-dot" style={{ background: '#ff9a4d', animationDelay: '1.2s' }}></span>Multi-branch pulse</span>
              </div>
            </div>
          </div>
          <div className="deep-copy">
            <span className="deep-kicker" style={{ color: 'var(--pink)' }}>Business Intelligence &amp; DueñO</span>
            <h3>Data-driven decisions from your phone, wherever you are.</h3>
            <ul className="deep-bullets">
              <li>Track live daily revenue, stylist utilisation, and GST billing across every branch right from the DueñO owner app.</li>
              <li>Approve discounts above your limit and catch low-stock products before colour tubes run out mid-appointment.</li>
            </ul>
          </div>
        </div>

        {/* Row 5: Visual Left / Text Right */}
        <div className="deep-row">
          <div className="deep-vis">
            <div className="dot-grid" aria-hidden="true"></div>
            <div className="vis-frame">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'radial-gradient(circle at 30% 30%,#fff,#3598CB 45%,#D13095 85%)', boxShadow: '0 0 18px rgba(209,48,149,.7)' }}></div>
                <div><b style={{ fontSize: '13.5px' }}>Rhea AI Receptionist</b><br /><span style={{ fontSize: '11px', color: '#5eead4' }}>● Active · EN / हिन्दी / ಕನ್ನಡ</span></div>
              </div>
              <div style={{ display: 'grid', gap: '8px', fontSize: '12.5px' }}>
                <div style={{ padding: '10px 12px', borderRadius: '12px', background: 'rgba(255,255,255,.06)' }}>
                  <span style={{ color: '#7fd0fa', fontWeight: '700' }}>Caller:</span> “Hi, do you have a haircut slot tomorrow evening?”
                </div>
                <div style={{ padding: '10px 12px', borderRadius: '12px', background: 'rgba(209,48,149,.16)', border: '1px solid rgba(209,48,149,.4)' }}>
                  <span style={{ color: '#ff8fd2', fontWeight: '700' }}>Rhea AI:</span> “Yes! Priya is free at 6:30 PM. I've locked it in and sent your WhatsApp confirmation.”
                </div>
              </div>
            </div>
          </div>
          <div className="deep-copy">
            <span className="deep-kicker">Rhea AI Receptionist</span>
            <h3>Convert more calls and inquiries without hiring extra front-desk staff.</h3>
            <ul className="deep-bullets">
              <li>Rhea answers incoming salon calls naturally in English, Kannada, and Hindi — checking real calendar availability in seconds.</li>
              <li>Every call automatically creates the booking inside LonSa and sends the confirmation straight to your customer's WhatsApp.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </section>

  {/* 7. INTERACTIVE "TRY IT LIVE" STUDIO (GLOWO + RHEA) */}
  <section className="sec-space" id="preview">
    <div className="wrap">
      <div className="center-head">
        <span className="eyebrow"><span className="live-dot"></span>See it before you decide</span>
        <h2>Try LonSa <span className="grad-text">live right here.</span></h2>
        <p>Customize a branded GlowO customer app with your own salon name, or play a simulated Rhea AI call in English, Kannada, or Hindi.</p>
      </div>

      <div className="studio-card">
        <div style={{ textAlign: 'center' }}>
          <div className="studio-tabs" role="tablist" aria-label="Interactive LonSa previews">
            <button className="on" type="button" role="tab" aria-selected="true" data-stab="glowo">1. Make It Your Salon (GlowO)</button>
            <button type="button" role="tab" aria-selected="false" data-stab="rhea">2. Hear Rhea AI Take a Booking</button>
          </div>
        </div>

        {/* TAB 1: Make It Your Salon */}
        <div className="studio-pane on" id="pane-glowo">
          <div style={{ display: 'grid', gap: '16px' }}>
            <div>
              <h3 style={{ fontSize: '23px', fontWeight: '800', marginBottom: '6px' }}>Preview your own branded customer app</h3>
              <p style={{ fontSize: '14.5px', color: 'var(--mute)' }}>Type your salon name and pick your brand colour — watch how your clients book in seconds from any phone browser.</p>
            </div>
            <div>
              <label className="lbl" htmlFor="sName">Your Salon Name</label>
              <input className="inp" id="sName" type="text" defaultValue="Aura Hair Studio" maxLength={32} />
            </div>
            <div>
              <label className="lbl" htmlFor="sArea">Branch / Area</label>
              <input className="inp" id="sArea" type="text" defaultValue="Indiranagar, Bengaluru" maxLength={34} />
            </div>
            <div>
              <label className="lbl">Brand Colour</label>
              <div className="swatches" id="sSwatches">
                <button className="swatch" type="button" style={{ background: '#3598CB', color: '#3598CB' }} data-col="#3598CB" aria-label="Sky Blue"></button>
                <button className="swatch on" type="button" style={{ background: '#D13095', color: '#D13095' }} data-col="#D13095" aria-label="Hot Pink"></button>
                <button className="swatch" type="button" style={{ background: '#8e4fd6', color: '#8e4fd6' }} data-col="#8e4fd6" aria-label="Violet"></button>
                <button className="swatch" type="button" style={{ background: '#ff9a4d', color: '#ff9a4d' }} data-col="#ff9a4d" aria-label="Warm Orange"></button>
                <button className="swatch" type="button" style={{ background: '#12A594', color: '#12A594' }} data-col="#12A594" aria-label="Teal"></button>
              </div>
            </div>
            <div>
              <label className="lbl">Quick Service Menu Toggle</label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }} id="svcPresetRow">
                <button className="btn sm" type="button" data-preset="salon">Hair &amp; Skin</button>
                <button className="btn gh sm" type="button" data-preset="bridal">Bridal &amp; Glow</button>
              </div>
            </div>
          </div>

          <div className="live-phone">
            <div className="live-phone-in" id="livePhone">
              <div style={{ display: 'flex', alignItems: 'center', gap: '11px', marginBottom: '14px' }}>
                <div id="lpMono" style={{ width: '40px', height: '40px', borderRadius: '12px', display: 'grid', placeItems: 'center', fontWeight: '800', fontSize: '15px', color: '#fff', background: 'var(--accent)', boxShadow: '0 0 18px -2px var(--accent)', flex: 'none' }}>AH</div>
                <div style={{ minWidth: '0' }}>
                  <div id="lpTitle" style={{ fontWeight: '800', fontSize: '15px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Aura Hair Studio</div>
                  <div id="lpArea" style={{ fontSize: '11.5px', color: '#b9a9b3', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Indiranagar, Bengaluru</div>
                </div>
              </div>

              <div style={{ fontSize: '10.5px', letterSpacing: '.08em', color: '#b9a9b3', fontWeight: '700', marginBottom: '8px' }}>CHOOSE A SERVICE</div>
              <div id="lpSvcList"></div>

              <div style={{ fontSize: '10.5px', letterSpacing: '.08em', color: '#b9a9b3', fontWeight: '700', marginTop: '10px' }}>AVAILABLE SLOTS TODAY</div>
              <div className="lp-slots" id="lpSlots">
                <button className="lp-slot" type="button" data-slot="4:30 PM">4:30 PM</button>
                <button className="lp-slot on" type="button" data-slot="5:30 PM">5:30 PM</button>
                <button className="lp-slot" type="button" data-slot="6:30 PM">6:30 PM</button>
              </div>

              <button className="btn sm" id="lpConfirmBtn" type="button" style={{ width: '100%', background: 'var(--accent)' }}>Confirm Demo Booking</button>
              <div style={{ textAlign: 'center', fontSize: '10.5px', color: '#b9a9b3', marginTop: '8px' }}>Powered by GlowO · Opens in any mobile browser</div>
            </div>
          </div>
        </div>

        {/* TAB 2: Hear Rhea AI Take a Booking */}
        <div className="studio-pane" id="pane-rhea">
          <div className="rhea-stage">
            <div className="lang-pills" id="rheaLangRow">
              <button className="on" type="button" data-lang="en">English</button>
              <button type="button" data-lang="kn">ಕನ್ನಡ</button>
              <button type="button" data-lang="hi">हिन्दी</button>
            </div>
            <div className="ai-orb" id="rheaOrb"></div>
            <div style={{ fontWeight: '800', fontSize: '17px', marginTop: '16px' }}>Rhea · AI Receptionist</div>
            <div id="rheaSub" style={{ fontSize: '13px', color: '#b9a9b3', marginTop: '4px' }}>Ready to simulate an incoming salon call</div>
            <div className="wave" id="rheaWave" aria-hidden="true">
              <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button className="btn pk sm" id="playCallBtn" type="button">▶ Play Sample Call</button>
              <button className="btn gh sm" type="button" data-open-modal="trial" data-plan="Elite">Try Elite Free (14 Days)</button>
            </div>
          </div>

          <div className="call-log" id="rheaLog">
            <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--mute)', fontSize: '14px', maxWidth: '340px' }}>
              Pick <b>English</b>, <b>ಕನ್ನಡ</b>, or <b>हिन्दी</b> and click <b>Play Sample Call</b> to watch Rhea book an appointment in real time.
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  {/* 8. "90% OF TOOLS ARE BUILT FOR BILLING ALONE" FOUNDER STORY */}
  <section className="sec-space" id="story">
    <div className="wrap">
      <div className="story-top">
        <h2>90% of tools are built for billing and appointments alone. <span className="grad-text">We're here to change that.</span></h2>
        <p>We started LonSa because the salon software industry had stopped innovating — everyone was building the same clunky billing registers while forgetting the customer experience. We set out to give every salon its own stunning customer app and AI-powered operations.</p>
      </div>

      <div className="story-body">
        {/* Unified Architecture Ontology Diagram */}
        <div className="onto-diagram">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div style={{ fontSize: '12px', fontWeight: '800', letterSpacing: '.08em', color: '#7fd0fa', textTransform: 'uppercase' }}>Unified Salon Architecture</div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '10.5px', fontWeight: '700', color: '#99f6e4', background: 'rgba(18,165,148,.14)', border: '1px solid rgba(18,165,148,.35)', padding: '3px 9px', borderRadius: '999px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#12A594', boxShadow: '0 0 8px #12A594', animation: 'pulse 1.8s infinite' }}></span>
              Live Sync
            </div>
          </div>
          <svg viewBox="0 0 460 236" width="100%" height="228" fill="none" aria-label="LonSa unified salon architecture diagram">
            <defs>
              <linearGradient id="hubG" x1="158" y1="84" x2="302" y2="148" gradientUnits="userSpaceOnUse">
                <stop stopColor="#3598CB"/><stop offset=".5" stopColor="#D13095"/><stop offset="1" stopColor="#ff9a4d"/>
              </linearGradient>
              <linearGradient id="hubFill" x1="163" y1="88" x2="297" y2="144" gradientUnits="userSpaceOnUse">
                <stop stopColor="rgba(53,152,203,.24)"/><stop offset=".5" stopColor="rgba(209,48,149,.22)"/><stop offset="1" stopColor="rgba(255,154,77,.24)"/>
              </linearGradient>
              <radialGradient id="hubGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(209,48,149,.35)"/><stop offset="100%" stopColor="rgba(209,48,149,0)"/>
              </radialGradient>
              <filter id="dotGlow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="2.2" result="blur"/>
                <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
              </filter>
            </defs>

            {/* Ambient Hub Glow */}
            <ellipse cx="230" cy="116" rx="108" ry="52" fill="url(#hubGlow)"/>

            {/* Flow Connectors (Background + Animated Dashed Overlay) */}
            <path id="path-salon-branch" d="M128 36 L171 36" stroke="rgba(53,152,203,.35)" strokeWidth="1.6"/>
            <path d="M128 36 L171 36" className="onto-flow" stroke="#7fd0fa" strokeWidth="1.6"/>

            <path id="path-branch-staff" d="M289 36 L332 36" stroke="rgba(53,152,203,.35)" strokeWidth="1.6"/>
            <path d="M289 36 L332 36" className="onto-flow" stroke="#7fd0fa" strokeWidth="1.6"/>

            <path id="path-branch-hub" d="M230 60 L230 88" stroke="rgba(53,152,203,.35)" strokeWidth="1.6"/>
            <path d="M230 60 L230 88" className="onto-flow" stroke="#7fd0fa" strokeWidth="1.6"/>

            <path id="path-staff-hub" d="M391 60 L391 74 L265 74 L265 88" stroke="rgba(53,152,203,.3)" strokeWidth="1.4"/>
            <path d="M391 60 L391 74 L265 74 L265 88" className="onto-flow" stroke="#7fd0fa" strokeWidth="1.4"/>

            <path id="path-rhea-hub" d="M128 116 L163 116" stroke="rgba(209,48,149,.35)" strokeWidth="1.6"/>
            <path d="M128 116 L163 116" className="onto-flow" stroke="#ff8fd2" strokeWidth="1.6"/>

            <path id="path-glowo-hub" d="M332 116 L297 116" stroke="rgba(18,165,148,.35)" strokeWidth="1.6"/>
            <path d="M332 116 L297 116" className="onto-flow" stroke="#5eead4" strokeWidth="1.6"/>

            <path id="path-hub-bill" d="M230 144 L230 174" stroke="rgba(255,154,77,.35)" strokeWidth="1.6"/>
            <path d="M230 144 L230 174" className="onto-flow" stroke="#ffbe85" strokeWidth="1.6"/>

            {/* Animated Live Data Pulses */}
            <circle r="3" fill="#ff8fd2" filter="url(#dotGlow)">
              <animateMotion dur="2.1s" repeatCount="indefinite" path="M128 116 L163 116"/>
            </circle>
            <circle r="3" fill="#5eead4" filter="url(#dotGlow)">
              <animateMotion dur="2.1s" begin="0.7s" repeatCount="indefinite" path="M332 116 L297 116"/>
            </circle>
            <circle r="2.8" fill="#7fd0fa" filter="url(#dotGlow)">
              <animateMotion dur="2.6s" begin="0.3s" repeatCount="indefinite" path="M391 60 L391 74 L265 74 L265 88"/>
            </circle>
            <circle r="2.8" fill="#7fd0fa" filter="url(#dotGlow)">
              <animateMotion dur="2.2s" begin="1.1s" repeatCount="indefinite" path="M230 60 L230 88"/>
            </circle>
            <circle r="3.2" fill="#ffbe85" filter="url(#dotGlow)">
              <animateMotion dur="1.9s" begin="0.5s" repeatCount="indefinite" path="M230 144 L230 174"/>
            </circle>

            {/* Top Row */}
            <g className="onto-node">
              <rect x="10" y="12" width="118" height="48" rx="13" fill="rgba(53,152,203,.14)" stroke="rgba(53,152,203,.75)"/>
              <circle cx="29" cy="36" r="10" fill="rgba(53,152,203,.24)"/>
              <path d="M25 38v-5l4-2 4 2v5h-8z" stroke="#7fd0fa" strokeWidth="1.3" strokeLinejoin="round"/>
              <text x="78" y="33" fill="#fff" fontSize="11.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">Salon</text>
              <text x="78" y="47" fill="#b9a9b3" fontSize="9" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">Your brand</text>
            </g>

            <g className="onto-node">
              <rect x="171" y="12" width="118" height="48" rx="13" fill="rgba(53,152,203,.14)" stroke="rgba(53,152,203,.75)"/>
              <circle cx="190" cy="36" r="10" fill="rgba(53,152,203,.24)"/>
              <path d="M190 30.5a3.2 3.2 0 0 1 3.2 3.2c0 2.4-3.2 5.8-3.2 5.8s-3.2-3.4-3.2-5.8a3.2 3.2 0 0 1 3.2-3.2z" stroke="#7fd0fa" strokeWidth="1.3"/>
              <text x="239" y="33" fill="#fff" fontSize="11.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">Branch</text>
              <text x="239" y="47" fill="#b9a9b3" fontSize="9" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">1 to 10+ locations</text>
            </g>

            <g className="onto-node">
              <rect x="332" y="12" width="118" height="48" rx="13" fill="rgba(53,152,203,.14)" stroke="rgba(53,152,203,.75)"/>
              <circle cx="351" cy="36" r="10" fill="rgba(53,152,203,.24)"/>
              <circle cx="351" cy="33.5" r="2.2" stroke="#7fd0fa" strokeWidth="1.3"/>
              <path d="M347 40c0-1.9 1.8-3 4-3s4 1.1 4 3" stroke="#7fd0fa" strokeWidth="1.3" strokeLinecap="round"/>
              <text x="401" y="33" fill="#fff" fontSize="11.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">Staff (ZurO)</text>
              <text x="401" y="47" fill="#b9a9b3" fontSize="9" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">Stylists &amp; desk</text>
            </g>

            {/* Middle Row */}
            <g className="onto-node">
              <rect x="10" y="92" width="118" height="48" rx="13" fill="rgba(209,48,149,.16)" stroke="rgba(209,48,149,.85)"/>
              <circle cx="29" cy="116" r="10" fill="rgba(209,48,149,.26)"/>
              <path d="M29 111v10M26 113.5v5M32 113.5v5" stroke="#ff8fd2" strokeWidth="1.4" strokeLinecap="round"/>
              <text x="79" y="113" fill="#fff" fontSize="11.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">Rhea AI Call</text>
              <text x="79" y="127" fill="#f7c0e1" fontSize="9" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">EN · HI · KN</text>
            </g>

            {/* Central Appointment Hub */}
            <g className="onto-node">
              <rect x="158" y="83" width="144" height="66" rx="17" className="onto-hub-halo" stroke="url(#hubG)" strokeOpacity=".45" strokeWidth="1.2"/>
              <rect x="163" y="88" width="134" height="56" rx="14" fill="url(#hubFill)" stroke="url(#hubG)" strokeWidth="2"/>
              <text x="230" y="113" fill="#fff" fontSize="12.5" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">Appointment Hub</text>
              <text x="230" y="130" fill="#ffbe85" fontSize="9.5" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">Core live event</text>
            </g>

            <g className="onto-node">
              <rect x="332" y="92" width="118" height="48" rx="13" fill="rgba(18,165,148,.16)" stroke="rgba(18,165,148,.85)"/>
              <circle cx="351" cy="116" r="10" fill="rgba(18,165,148,.26)"/>
              <rect x="347.5" y="110.5" width="7" height="11" rx="1.8" stroke="#5eead4" strokeWidth="1.3"/>
              <text x="401" y="113" fill="#fff" fontSize="11.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">Customer</text>
              <text x="401" y="127" fill="#99f6e4" fontSize="9" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">GlowO App</text>
            </g>

            {/* Bottom Row */}
            <g className="onto-node">
              <rect x="142" y="174" width="176" height="48" rx="13" fill="rgba(255,255,255,.07)" stroke="rgba(255,154,77,.55)"/>
              <circle cx="162" cy="198" r="10" fill="rgba(255,154,77,.22)"/>
              <path d="M158 194h8v8l-2-1.2-2 1.2-2-1.2-2 1.2v-8z" stroke="#ffbe85" strokeWidth="1.25" strokeLinejoin="round"/>
              <text x="241" y="195" fill="#fff" fontSize="11.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">GST Bill &amp; UPI Payment</text>
              <text x="241" y="209" fill="#b9a9b3" fontSize="9" fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">WhatsApp Invoice + Loyalty</text>
            </g>
          </svg>
          <div style={{ textAlign: 'center', fontSize: '12px', color: '#b9a9b3', marginTop: '8px' }}>One clean data model keeps GlowO, ZurO, DueñO, and Rhea perfectly in sync.</div>
        </div>

        {/* Two Stacked Contrast Cards */}
        <div className="contrast-stack">
          <div className="c-dark-card">
            Legacy salon software was built for desktop back-offices — clunky to navigate, hard to train staff on, and offering zero branded experience for modern clients.
          </div>
          <div className="c-glow-card">
            So we built LonSa AI Salon OS. Fast, dependable, visually effortless software with your own branded customer app at the center of every plan.
          </div>
        </div>
      </div>
    </div>
  </section>

  {/* 9. EXACT PRICING SECTION & COMPARISON TABLE (FROM lonsa-pricing.html) */}
  <section className="sec-space" id="pricing">
    <div className="wrap">
      <div className="pricing-hero">
        <span className="eyebrow">Pricing</span>
        <h2>Your salon. <span className="grad-text">Your own app.</span> One simple price.</h2>
        <p>Every LonSa package includes a branded customer app for your salon, with your logo, your services and your colours.</p>
        <p className="note"><b>Start with a 14-day free trial.</b> Billed yearly, per branch. GST at 18% is added at checkout.</p>
      </div>

      <div className="plans" id="plans">
        <article className="plan">
          <h3>Essential</h3>
          <p className="sub">Everything to run your salon, with your own customer app.</p>
          <div className="price">₹19,998<small> /year</small></div>
          <div className="eq">about ₹1,667 a month · ₹23,598 with GST</div>
          <button className="btn gh" type="button" data-open-modal="trial" data-plan="Essential">Start 14-day trial</button>
          <ul>
            <li>Your salon’s own branded customer app (GlowO), with your logo</li>
            <li>Online bookings flow straight into LonSa</li>
            <li>Calendar, billing and GST invoices</li>
            <li>Customer records</li>
            <li>ZurO staff app, unlimited staff</li>
          </ul>
        </article>

        <article className="plan hot">
          <span className="tag">Most popular</span>
          <h3>Signature</h3>
          <p className="sub">Run every branch from your phone and grow repeat visits.</p>
          <div className="price">₹29,998<small> /year</small></div>
          <div className="eq">about ₹2,500 a month · ₹35,398 with GST</div>
          <button className="btn" type="button" data-open-modal="trial" data-plan="Signature">Start 14-day trial</button>
          <ul>
            <li className="hd">Everything in Essential, plus:</li>
            <li>DueñO owner app: live revenue, approvals and branches</li>
            <li>WhatsApp reminders, campaigns and reviews</li>
            <li>Reward points for your clients</li>
            <li>Inventory and multi-branch view</li>
          </ul>
        </article>

        <article className="plan">
          <h3>Elite</h3>
          <p className="sub">Add Rhea, an AI receptionist that handles calls for you.</p>
          <div className="price">₹39,998<small> /year</small></div>
          <div className="eq">about ₹3,333 a month · ₹47,198 with GST</div>
          <button className="btn pk" type="button" data-open-modal="trial" data-plan="Elite">Start 14-day trial</button>
          <ul>
            <li className="hd">Everything in Signature, plus:</li>
            <li>Rhea AI receptionist, 50 call minutes a month</li>
            <li>Priority support</li>
            <li className="soon">iOS and Android versions of your customer app, coming soon</li>
          </ul>
        </article>
      </div>

      {/* Full Side-by-Side Comparison Table */}
      <div className="sub-sec" id="compare">
        <h3>Compare packages</h3>
        <p>Everything side by side. Prices are per branch, billed yearly, before GST.</p>
        <div className="tw">
          <table className="cmp">
            <thead>
              <tr>
                <th scope="col"></th>
                <th scope="col">Essential</th>
                <th scope="col" className="hl">Signature<span>Most popular</span></th>
                <th scope="col">Elite</th>
              </tr>
            </thead>
            <tbody>
              <tr className="pr"><th scope="row">Price per year</th><td>₹19,998</td><td className="hl">₹29,998</td><td>₹39,998</td></tr>
              <tr><th scope="row">Equal to per month</th><td>about ₹1,667</td><td className="hl">about ₹2,500</td><td>about ₹3,333</td></tr>
              <tr><th scope="row">With 18% GST</th><td>₹23,598</td><td className="hl">₹35,398</td><td>₹47,198</td></tr>
              <tr><th scope="row">Your salon’s own branded customer app (GlowO, web) with your logo</th><td><span className="ck" aria-label="Included">✓</span></td><td className="hl"><span className="ck" aria-label="Included">✓</span></td><td><span className="ck" aria-label="Included">✓</span></td></tr>
              <tr><th scope="row">Online bookings flow straight into LonSa</th><td><span className="ck" aria-label="Included">✓</span></td><td className="hl"><span className="ck" aria-label="Included">✓</span></td><td><span className="ck" aria-label="Included">✓</span></td></tr>
              <tr><th scope="row">Calendar, billing and GST, customers</th><td><span className="ck" aria-label="Included">✓</span></td><td className="hl"><span className="ck" aria-label="Included">✓</span></td><td><span className="ck" aria-label="Included">✓</span></td></tr>
              <tr><th scope="row">ZurO staff app, unlimited staff</th><td><span className="ck" aria-label="Included">✓</span></td><td className="hl"><span className="ck" aria-label="Included">✓</span></td><td><span className="ck" aria-label="Included">✓</span></td></tr>
              <tr><th scope="row">DueñO owner app (revenue, approvals, branches)</th><td><span className="no" aria-label="Not included">–</span></td><td className="hl"><span className="ck" aria-label="Included">✓</span></td><td><span className="ck" aria-label="Included">✓</span></td></tr>
              <tr><th scope="row">WhatsApp reminders, campaigns, reviews, rewards</th><td><span className="no" aria-label="Not included">–</span></td><td className="hl"><span className="ck" aria-label="Included">✓</span></td><td><span className="ck" aria-label="Included">✓</span></td></tr>
              <tr><th scope="row">Inventory and multi-branch view</th><td><span className="no" aria-label="Not included">–</span></td><td className="hl"><span className="ck" aria-label="Included">✓</span></td><td><span className="ck" aria-label="Included">✓</span></td></tr>
              <tr><th scope="row">Rhea AI receptionist</th><td><span className="no" aria-label="Not included">–</span></td><td className="hl"><span className="no" aria-label="Not included">–</span></td><td><span className="ck" aria-label="Included">✓</span><small>50 minutes a month</small></td></tr>
              <tr><th scope="row">iOS and Android versions of the customer app</th><td><span className="no" aria-label="Not included">–</span></td><td className="hl"><span className="no" aria-label="Not included">–</span></td><td><span className="soon">Coming soon</span></td></tr>
              <tr><th scope="row">Priority support</th><td><span className="no" aria-label="Not included">–</span></td><td className="hl"><span className="no" aria-label="Not included">–</span></td><td><span className="ck" aria-label="Included">✓</span></td></tr>
              <tr>
                <th scope="row"></th>
                <td><button className="btn gh" type="button" data-open-modal="trial" data-plan="Essential">Start 14-day trial</button></td>
                <td className="hl"><button className="btn" type="button" data-open-modal="trial" data-plan="Signature">Start 14-day trial</button></td>
                <td><button className="btn pk" type="button" data-open-modal="trial" data-plan="Elite">Start 14-day trial</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Simple Add-ons */}
      <div className="sub-sec">
        <h3>Simple add-ons</h3>
        <p>Pay only for what you use on top of your package.</p>
        <div className="adds">
          <div className="add">
            <b>Extra AI call minutes</b>
            <p>Your 50 Elite minutes reset every month. Need more? Buy prepaid top-ups any time.</p>
            <span className="pill">Prepaid</span>
          </div>
          <div className="add">
            <b>WhatsApp message credits</b>
            <p>Reminders and campaigns run on credit packs, so you always know what you spend.</p>
            <span className="pill">Credit packs</span>
          </div>
          <div className="add">
            <b>Native iOS and Android app</b>
            <p>Your own app in the App Store and Google Play. We’re preparing this and will price it separately.</p>
            <span className="pill">Coming soon</span>
          </div>
        </div>
      </div>
    </div>
  </section>

  {/* 10. 2-COLUMN EXPANDABLE FAQ GRID */}
  <section className="sec-space" id="faq">
    <div className="wrap">
      <div className="center-head">
        <h2>Still unsure? Find the answers you're looking for.</h2>
      </div>

      <div className="faq-grid">
        <details className="faq-card">
          <summary>How does the 14-day free trial work?</summary>
          <p>Reach out via the 14-day trial form and we set up your salon workspace, services, and branded GlowO web app so you and your team can run real appointments for 14 days before committing to a yearly plan.</p>
        </details>
        <details className="faq-card">
          <summary>What counts as a branch?</summary>
          <p>One physical salon location. Each branch has its own yearly package, and you can view and manage all your branches from a single LonSa owner account.</p>
        </details>
        <details className="faq-card">
          <summary>Is GST included in the prices?</summary>
          <p>No. Prices shown (₹19,998, ₹29,998, and ₹39,998) are before GST. We add 18% GST at checkout and display the exact total with GST on every plan card.</p>
        </details>
        <details className="faq-card">
          <summary>Do my customers need to install an app?</summary>
          <p>No. Your branded GlowO customer app opens instantly in any mobile browser from your WhatsApp link, Instagram bio, or front-desk QR code — no app-store friction.</p>
        </details>
        <details className="faq-card">
          <summary>How do Rhea's 50 AI call minutes work?</summary>
          <p>Elite includes 50 minutes of Rhea AI receptionist calls every month. Unused minutes reset each month, and if your salon needs more call volume, you can buy prepaid top-ups anytime.</p>
        </details>
        <details className="faq-card">
          <summary>Do I need to install software on a desktop computer?</summary>
          <p>No installation required. LonSa runs cleanly in Chrome, Edge, or Safari on any laptop, tablet, or mobile phone with an internet connection.</p>
        </details>
        <details className="faq-card">
          <summary>Can I switch between Essential, Signature, and Elite later?</summary>
          <p>Yes. You can upgrade your plan anytime as your salon grows and pay only the prorated difference for the remainder of your annual cycle.</p>
        </details>
        <details className="faq-card">
          <summary>Is there any setup fee to get started?</summary>
          <p>Zero setup fee. We help import your service menu, staff list, and salon branding so you can get up and running smoothly during your trial.</p>
        </details>
        <details className="faq-card">
          <summary>How do I train my salon staff on ZurO?</summary>
          <p>ZurO is designed to be self-explanatory — share one link on WhatsApp, give each stylist their Staff ID, and they can see their daily bookings and earnings in minutes.</p>
        </details>
        <details className="faq-card">
          <summary>Where is my salon data stored? Do you ever sell customer data?</summary>
          <p>Your salon's client records, invoices, and booking history stay securely isolated to your account in cloud infrastructure. We never sell or share your customer data with competitors or third-party marketers.</p>
        </details>
        <details className="faq-card">
          <summary>Do you charge any commission on customer bookings?</summary>
          <p>Never. You keep 100% of every booking that comes through your branded GlowO app, WhatsApp, or Rhea AI — zero marketplace commissions.</p>
        </details>
        <details className="faq-card">
          <summary>When will native iOS and Android apps be available?</summary>
          <p>Dedicated App Store and Google Play versions of your salon's branded customer app are marked Coming Soon and will be offered as an optional premium add-on once ready.</p>
        </details>
      </div>
    </div>
  </section>

  {/* 11. BOOTSTRAPPED MISSION + FINAL SPLIT CTA + FOOTER */}
  <section className="sec-space">
    <div className="wrap">
      <div className="mission-box">
        <span className="eyebrow">LonSa</span>
        <h2>Bootstrapped with a big passion for technology and independent salons.</h2>
        <p>Large salon chains and aggregator marketplaces have always had the budget for custom branded apps and automated marketing, leaving independent salons to rely on generic registers or pay heavy booking commissions.</p>
        <p>We stay independent and focused on giving every 1-to-10 branch salon the exact same modern edge — a clean operating system, AI reception, and a branded app carrying your own name and logo, not ours.</p>
        <p>We keep our pricing transparent and commission-free, and we continue improving LonSa every week alongside the salon owners who trust us with their daily operations.</p>
      </div>

      {/* Final Split Conversion CTA */}
      <div className="final-cta">
        <div className="final-cta-copy">
          <h2>Time-consuming manual communication is out. Discover the solution with LonSa.</h2>
          <ul>
            <li>Eliminate front-desk chaos and missed calls</li>
            <li>Go live with your 14-day free trial in hours</li>
            <li>Built to grow with 1 to 10+ salon branches</li>
          </ul>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            <button className="btn pk lg" type="button" data-open-modal="trial">Start 14-day free trial</button>
            <button className="btn gh lg" type="button" data-open-modal="demo">Book Live Demo</button>
          </div>
        </div>

        <div className="final-cta-vis">
          <div className="clipped-dash">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <b style={{ fontSize: '14px' }}>LonSa · Business Today</b>
              <span style={{ fontSize: '11px', color: '#5eead4', fontWeight: '700' }}>● Live Sync</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
              <div className="dk-box"><small>Upcoming Bookings</small><b style={{ color: '#7fd0fa' }}>28</b></div>
              <div className="dk-box"><small>WhatsApp Confirmed</small><b style={{ color: '#ff8fd2' }}>26</b></div>
            </div>
            <svg viewBox="0 0 280 86" width="100%" height="84" fill="none" aria-hidden="true">
              <path d="M4 72 C52 66, 90 36, 146 42 C196 48, 224 18, 276 12" stroke="url(#endG)" strokeWidth="3" strokeLinecap="round"/>
              <path d="M4 72 C52 66, 90 36, 146 42 C196 48, 224 18, 276 12 L276 84 L4 84 Z" fill="url(#endF)"/>
              <defs>
                <linearGradient id="endG" x1="4" y1="72" x2="276" y2="12" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#3598CB"/><stop offset="1" stopColor="#D13095"/>
                </linearGradient>
                <linearGradient id="endF" x1="0" y1="12" x2="0" y2="84" gradientUnits="userSpaceOnUse">
                  <stop stopColor="rgba(209,48,149,.32)"/><stop offset="1" stopColor="rgba(209,48,149,0)"/>
                </linearGradient>
              </defs>
            </svg>
            <div style={{ marginTop: '10px', padding: '10px 12px', borderRadius: '12px', background: 'rgba(18,165,148,.16)', border: '1px solid rgba(18,165,148,.45)', fontSize: '12px' }}>
              <b style={{ color: '#5eead4' }}>WhatsApp Booking Alert:</b> Ishita J. booked Hair Spa for 6:00 PM via GlowO.
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer>
        <div className="foot-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAsCAYAAAAXb/p7AAAMsElEQVR42sWZeaxc5XnGf+/3fefMcjdvEDtgg7HBxmYJBQohTQ0UWkQLbSSuUQvdgqKkVQKFVEmTNIwniVoljRQQbVKWkLC0gC8tNICCaR1qiFoIAbMaY5wIsDH2NTbX9/rOnXO+5e0fZ65Zk5JIMSO9mhkd6ZxnnuddnvcbAGip4a0vVWG1WkB4D18OgLakxofOOrneyGcnjUU5GDdOiWwFIiJw+eWGdju9FwAFsMv/6d8urZ9yzN+FkqyMiTgw8HL5yu6Xys2br9v2l39wM1CiahBJ7wWD/WbO0KWNwxZnxS6iFUwIHJQtmndQ34FLPjh059Mfm3zwwYteEtnwXoA0gJbK3rA3aZwqjXajyFRS2ZOSCSY0liw/uXn28N3vv+6HSxBJtFpmfwNEUzJqjSQVVC0JEcUYH3HjO8uwd+bshXFw3j3NE4fnwqqqgPYnQGOq52mCECEmCCGRAiSc49Uy1OYdtmjmJ778Z7Ql7c/KrhhUJcUeuKDEUH3XBEQwCSueZBp9n+0/45Ij96fUBiDFSAiQgpKCEgOkABqBpBhxYstIY8bcGXPO+uMFACxfLvsNYCg8ZYDoFQ2gASQCAUwUbDI4n9TVnO6Z2DEMwPCw7rdGHctUsRYFEZCgEAVJAlEhgngkRcQOHHDs9KzZf5NEDeorxpQKEKmSWKKA77FaQj5zbvGrBNQCw4oVhlNPTe12O7lppSWA8aBIxVjoFUkA07tmHJgy/tK5p6iMDI+Y4dXDyRqjqm8XoQ2JdesS69a9zqCoqcD53vSbljWA9JgVD8aC9eaXANYytFYhbUmMEHtNKn9Lmhgg/tbhRy844ZAF5xTW/NcVa+56pmKwJ5+EXj/sFYkEoKgKh6BgwPwCAIdZbVe3hlXakmi3OWbozIV/u/TUk3zsfKSZ69GHDpnorBebB8hVGgMm5YN+9sxDZs17YMvOp65Yc8ApFYPe7mNQpwEGQbyiJeCrECAr3lVtiLZUpC1R2vAPiz69ckn/+z6+tDnr8IP6++c3GwJuEsw4uC7UAjSAgRKGEgzVAltjhJ29HAyCTAMBjK/A4XsSl6BesEBe/n8p2DLKKpW2pL9a/OXf/p0ZR1xypGuefVBWQ9wkKU7EcmpKbFageQkmIFoFmRL7smi9zyz+JqBjoCdvF6Sogh44U2ovwJZgCjCF+TkV2DLQToLolcfc/rlzZpy+5gPZorPzVNex0I2TcUoj0VqDMQZjRYx1xpi6GJlhjfQ7k2ViXu0UaeThrVv2FYkLBtMFVwAq+6pXyopBKcGUkCvQDT+TuS/RTgc0l829ZOFXrl6WLT23HibSLj+uAzZYEW8aQC6mSiMUckUaCnVFDETvk5Xc/HR0z/pr1t37PSNSTRIXhKwLtqu4qYTrgC3AesEVkHUhL6uwZXxHcK3WKgaHTjr0ooVfW3NU89fOLXwnFpSm1Ch4r4NaEx9URrsdgvFV3rmIkiq4msBZLVOSDdtf+yZQxNvOsw4g84LrQiq0qpKoSM8oiK/YM16xgC3svjEynY3aayEXLb/jhiXNk47Zm0b9oBOXaz3OrNVsSAX3jW18YrfZ9b5TZs2ZOwdR1EtvEiA2EUXVDjTl2bFXX7rxv59YIwKyciQZgLxQ8i7kXSEvemwVFauuUEwXTLfH5FvazDCrrbQlnX/sv3/y4NpJH941NR6mIpK7fnEut0/s3fSDb+/4/jd8X3d85SFL6ksH+nVf+zMJTCAR0ZpNhffmR8+Prlq3+amtt503bAF1FUCoF72cA1IC9Vq1HV8VjvNQA0Jp3wRuhJXx+Pmf/Y0ZcfEV3UKSVSuzTL99sbPp5f/Zu/ELP/EP1T9/2NmXLRsYPMKnXXgTsM5WNzQgooRQpsw6+9T2XfdcdOODd2irZaS3pBmAmodGAbVymj0lKxRXVoXjPOQRXABTVMKuWoUsY1hhcW35jOHL+3S+8aqiWbDbwqavffzpM09c1Bzki/Mv/OeFZtYRezp7UkwBY0CcVmPTgkdTNtiQh7e+kj5/zwOfEXlxbFX7dTPiAOpRaBaghYIqmiD5nnn1QKnkqtSBomcVXrn7UXsNJ/izj7zlrKHs0DM0Okn5Hv/s5H2X3brpkmu+cfjN1x/nFlzY7OzRPbGjfXWMxFQNeBPBKSGXmM/usxsmdvKtxzZ99N4Nj29cPTxsV46045v8YC0Ymh7qJdS7ldz1AupdpdZV8q5ipyCbhKxbLXVX/97xEXBzm0f+6cyB2RL6dmyaiI8cvybcdfPfH3XnQyc0l17oQyd2UykmYlJMqCpCJKHE3AY3e9Bu3Ltn7MrHN19wwyPrvqutFitHRuLb7FYtJvpCtYtorEZdjBA8WK/EosrFICC+CyDSlnT8gd865/31oz6y2//0+ef0jg8Xu8rlf3PgV+9cLs1FZXdHaFqcNQaVqo1oDEl9UjuQG+rGrR99Zf1Xf/zQF257/IHv37+i5aTdDu/oBxtlYjBCikAUYlSSV2KEMgiFB99VjIILOr3w69K5x/3+6NTmbdeMffLED6YTzj3zwPNuPNTNIZVjvm4bNjMhIeCI2kiJmjpLLjw5sb18dMfL//rR+0c+DeO7WytWuNPWtcPPNKy1qPRH8D2QKUCMQoyQRcUlpRuUWoSkRoB0/IKvzNui62e+PPrUiguyPx8+euDXr50fZuB0nCHXl81JjqEs0cwSmUR2xHEmdGzT06Mv3H3ttmdvXbv1gUcESFXFhp939DF4ye/+56OL55+xePdkoRqdRF9JnDz4UvElFEVItVQ3k2nL/x7c+Mlvbtgb+p7bem9YcOC8kw9Px103UORd3ARDFjPgkg7QQeKYmfCv7jpmcPD62157rHPTtofW7uxs2C7Ac5/6VG28KNLEvHn77NGpwMiGDfrGPHQATTU0C+gWiqZqq4sRYoCst47WBOoOUtnw7XWnBWAPwJM7WAss/MUMLBxx1VXFu95JmuroC9ANQoq6D1zwig+CixBjkpzEDLWHnr/4X74429TMwfkgszKNLhVk6iVPibopGTSBetal4QpcVojWpmzKu0TbTYZCTSPhmuCaBvqpGqyUWptZt3dtHBu9+NpbvikCqtM5iKEvQUchalUkYZ+rVkJQbDSiWjBIfcGHBs79UoOSfpliULv0UdCgS90UNKRL03gadGhIh5qZxOQ1aPpqItSL6nOfwqDAoIFmAhdhTs6sl8e/A5BSy4j0lqYskBoRGpEKXIQQFRfBJyUkJaaqVdgUlFDEQqcQmcKkEqMlGVME08XbgoICoYvKFNF0yMoCa0tEfGUsy4C4AEVlkpNaTKORxsaKLNjaTQAjKzfI63txt1OvFVArEqpCSEIQIaBkVO9REqoJ0SSW5IxCppWzQ0CIOKM4qzinOAsuA5uDdYpxCbJUPdFqZRREEVEQVdPIzLaxzsTXb/3RBMAzy5btG3WdOTL0YKPkgryUhMM6gQD7QHqUpNUYNIDrtUKLIRfBqCIiWIFMFIdiUZxJWJuQLIKLiEuQKWSKumomYxTUJ3TKbn5h1x1Pb3n6x6qVvNOjLhC5L0VPnxHqQE2VmkJNoS7QEKEJNNEqerndxNBEqBvFyeuRiZKZhJOItZXfwyZwvchA6kCuBKK6Zm7WPzeq//i99VeqIqtWvWEXFYTvPHbVD0bLLa/ObNYkNynVBGqayFMij4l6SjSmwUmiYZQ+A30ItVT9kBzFknAknIlkNmIkIVRSYnrSOkVqIA2IGWr7Mh0rVH64cfwv1j755OOsakn7DefhLmkSEdl62u6zbj9s6LBPNLwJRYxGooGk2FQdz03La1EcBmsEJ4IkS66WmumB1NclNkZ7nk8qKW1P4hxCJskNNLWsqV3/ws6/vvja269+o7T7AIoI2lIjbbn46OYHBo8bPOqPXiu6YTKUJkN6aawIYEg4FCcJi2IFnIBNiQxwolgTMUREAmpiZa0kTEdSC7bm1M1o2p3J88ym0UtPb99wxf2tlhN5+8jrrRUqqiAi7tvHrr3puPzE83Ptx0skaYykhKSE1VAFvhcBJx6nHTLGqdkOueuQu0lMbQpqnSqaHRgoYKZaZjmKpuHZzt6N9z7x0mc+d8t/3PVOzL0FYHWwYzCqaO2y+V//w2P7TvnY4Y2FC4wxBzvjMCkhISHRYzUieKx4rInkpsTIBFYmq8j2YuodqHfR5iTa6FA2pkgz0otPTk48v6vofPdPrn94Lby4XVcPW1k5En+eWXjTdyNGk1Y/ZsWsCw6enx9y+kA20Lscq4Ul9u5nIxbIDL1jiS7QJbcl1nrIIrHuibbklXJcNo2PrnnkxQ3bK0MJt503bN9qUN/VucpqVlvlV3OSr9oyq4eH3/VfbP8H+fr6fZlsyKEAAAAASUVORK5CYII=" alt="LonSa logo" style={{ height: '28px' }} />
            <span>© 2026 LonSa. AI Salon OS.</span>
          </div>

          <div className="foot-links">
            <a href="#top">Home</a>
            <a href="#features">Features</a>
            <a href="#preview">Live Preview</a>
            <a href="#pricing">Pricing</a>
            <a href="#story">Story</a>
            <a href="#faq">FAQ</a>
            <a href="/careers">Careers</a>
            <a href="/contact">Contact Us</a>
            <button className="f-link" type="button" data-legal="privacy" onClick={onPrivacy}>Privacy</button>
            <button className="f-link" type="button" data-legal="terms">Terms</button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '14px', flexWrap: 'wrap' }}>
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
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
          </a>
          <a
            href="mailto:admin@lonsa.in"
            aria-label="Email admin@lonsa.in"
            title="admin@lonsa.in"
            className="icon-btn"
            style={{ width: 36, height: 36, borderRadius: '999px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
          </a>
        </div>

        <div className="foot-pills">
          <span className="status-pill"><span className="live-dot" style={{ background: '#12A594', boxShadow: '0 0 8px #12A594' }}></span>GlowO Web App Live</span>
          <span className="status-pill"><span className="live-dot" style={{ background: 'var(--blue)', boxShadow: '0 0 8px var(--blue)' }}></span>WhatsApp Cloud API Ready</span>
          <span className="status-pill">⏳ iOS &amp; Android Coming Soon</span>
        </div>
      </footer>
    </div>
  </section>
</main>

{/* INTERACTIVE 14-DAY TRIAL / LIVE DEMO MODAL */}
<div className="modal-bg" id="leadModal" role="dialog" aria-modal="true" aria-labelledby="leadModalTitle">
  <div className="modal-card">
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
      <div>
        <span className="eyebrow" style={{ padding: '5px 12px', fontSize: '12px' }}><span className="live-dot"></span>LonSa · AI Salon OS</span>
        <h3 id="leadModalTitle" style={{ fontSize: '22px', fontWeight: '800', marginTop: '10px' }}>Start your 14-day free trial</h3>
        <p style={{ fontSize: '13.5px', color: 'var(--mute)', marginTop: '4px' }}>We'll set up your workspace and branded GlowO app preview right on WhatsApp.</p>
      </div>
      <button className="icon-btn" id="closeLeadBtn" type="button" aria-label="Close modal">✕</button>
    </div>

    <div className="mode-toggle" id="modalModeRow">
      <button className="on" type="button" data-mode="trial">Start 14-Day Free Trial</button>
      <button type="button" data-mode="demo">Book a 20-Min Live Demo</button>
    </div>

    <form id="leadForm" noValidate>
      <div className="form-grid">
        <div>
          <label className="lbl" htmlFor="fName">Full Name *</label>
          <input className="inp" id="fName" required placeholder="e.g. Rhea Sharma" />
        </div>
        <div>
          <label className="lbl" htmlFor="fSalon">Salon Name *</label>
          <input className="inp" id="fSalon" required placeholder="e.g. Aura Hair Studio" />
        </div>
        <div>
          <label className="lbl" htmlFor="fBranches">Branches</label>
          <select className="inp" id="fBranches">
            <option value="1 Branch">1 Branch</option>
            <option value="2–5 Branches">2–5 Branches</option>
            <option value="6+ Branches">6+ Branches</option>
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="fPlan">Plan Interest</label>
          <select className="inp" id="fPlan" defaultValue="Signature (₹29,998/yr)">
            <option value="Essential (₹19,998/yr)">Essential (₹19,998/yr)</option>
            <option value="Signature (₹29,998/yr)">Signature (₹29,998/yr)</option>
            <option value="Elite (₹39,998/yr)">Elite (₹39,998/yr)</option>
            <option value="Not sure yet">Not sure yet</option>
          </select>
        </div>
        <div className="form-full">
          <label className="lbl" htmlFor="fContact">WhatsApp Number (or Email) *</label>
          <input className="inp" id="fContact" required placeholder="+91 98450 12345" />
        </div>
      </div>

      <div id="leadErr" style={{ display: 'none', marginTop: '12px', fontSize: '13px', fontWeight: '700', color: '#ff7fcf' }}></div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '18px' }}>
        <button className="btn pk" type="submit" style={{ width: '100%' }}>Continue on WhatsApp (+91 96067 96570)</button>
        <button className="btn gh sm" id="emailLeadBtn" type="button" style={{ width: '100%' }}>Send via Email (admin@lonsa.in)</button>
      </div>
    </form>
  </div>
</div>

{/* ADMIN LOGIN / LEGAL INFO MODAL */}
<div className="modal-bg" id="infoModal" role="dialog" aria-modal="true" aria-labelledby="infoTitle">
  <div className="modal-card">
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '14px' }}>
      <h3 id="infoTitle" style={{ fontSize: '20px', fontWeight: '800' }}>LonSa Admin Login</h3>
      <button className="icon-btn" id="closeInfoBtn" type="button" aria-label="Close modal">✕</button>
    </div>
    <div id="infoBody" style={{ fontSize: '14px', color: 'var(--mute)', lineHeight: '1.65' }}></div>
  </div>
</div>

{/* Floating Notification Toast Stack */}
<div className="toast-stack" id="toastStack" aria-live="polite"></div>
    </div>
  );
}
