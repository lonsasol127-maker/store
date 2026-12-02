import { Spinner } from '@/components/ui/Spinner';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/features/auth/AuthProvider';
import { redirectAfterAuth } from '@/features/auth/redirectAfterAuth';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { HomeLandingView } from './HomeLandingView';
import './homeLanding.css';

const GLOWO_PRESETS = {
  salon: [
    { name: 'Haircut — Women', price: '₹850' },
    { name: 'Hair Spa', price: '₹1,500' },
    { name: 'Hydra Facial', price: '₹3,200' },
  ],
  bridal: [
    { name: 'Pre-Bridal Glow Facial', price: '₹3,800' },
    { name: 'Party Makeup & Styling', price: '₹4,500' },
    { name: 'Bridal Makeup', price: '₹18,000' },
  ],
} as const;

const CALL_SCRIPTS: Record<string, [string, string][]> = {
  en: [
    ['Caller', 'Hi! Do you have a Haircut and Hair Spa slot today around 5:30 PM?'],
    ['Rhea AI', 'Hello! Yes, Priya Sharma is free today at 5:30 PM. Total is ₹2,350 — shall I book it for you?'],
    ['Caller', 'Yes please, book it under Ananya.'],
    ['Rhea AI', 'All set, Ananya! Your 5:30 PM slot is confirmed and your WhatsApp confirmation is on the way.'],
  ],
  kn: [
    ['Caller', 'Namaskara, ivattu sanje 5:30 ge haircut mattu hair spa slot ideya?'],
    ['Rhea AI', 'Namaskara! Houdu, Priya avara jothe 5:30 PM slot ide. ₹2,350 aagutte — book maadla?'],
    ['Caller', 'Haan, Ananya hesaralli book maadi.'],
    ['Rhea AI', 'Aaythu Ananya! Nimma 5:30 PM appointment confirm aagide, WhatsApp-alli details kalisiddini.'],
  ],
  hi: [
    ['Caller', 'Namaste, kya aaj shaam 5:30 baje haircut aur hair spa ka slot milega?'],
    ['Rhea AI', 'Namaste! Ji haan, Priya ke saath 5:30 PM slot available hai. ₹2,350 hoga — book kar doon?'],
    ['Caller', 'Haan, Ananya ke naam se confirm kar dijiye.'],
    ['Rhea AI', 'Done Ananya! Aapki 5:30 PM booking confirm ho gayi hai, WhatsApp par confirmation bhej diya hai.'],
  ],
};

export function HomePage() {
  const { isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();
  const { resolved, toggle } = useTheme();
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (loading) return;
    if (isAuthenticated) {
      void redirectAfterAuth(navigate);
    }
  }, [isAuthenticated, loading, navigate]);

  useEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl || loading || isAuthenticated) return;

    const ac = new AbortController();
    const { signal } = ac;
    const timers: number[] = [];

    const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = rootEl) =>
      r.querySelector<T>(s);
    const $$ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = rootEl) =>
      Array.from(r.querySelectorAll<T>(s));

    /* ---------------- Toast helper ---------------- */
    const toastStack = $('#toastStack');
    function showToast(title: string, msg: string) {
      if (!toastStack) return;
      const el = document.createElement('div');
      el.className = 'toast';
      const b = document.createElement('b');
      b.textContent = title;
      const div = document.createElement('div');
      div.textContent = msg;
      el.append(b, div);
      toastStack.appendChild(el);
      const t1 = window.setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(8px)';
        el.style.transition = 'opacity .3s, transform .3s';
        const t2 = window.setTimeout(() => el.remove(), 320);
        timers.push(t2);
      }, 4200);
      timers.push(t1);
    }

    /* ---------------- Mobile Navigation Drawer ---------------- */
    const mobileNav = $('#mobileNav');
    const openMobile = () => {
      mobileNav?.classList.add('open');
      mobileNav?.setAttribute('aria-hidden', 'false');
    };
    const closeMobile = () => {
      mobileNav?.classList.remove('open');
      mobileNav?.setAttribute('aria-hidden', 'true');
    };
    $('#menuBtn')?.addEventListener('click', openMobile, { signal });
    $('#closeMenuBtn')?.addEventListener('click', closeMobile, { signal });
    mobileNav?.addEventListener(
      'click',
      (e) => {
        if (e.target === mobileNav) closeMobile();
      },
      { signal },
    );
    if (mobileNav) {
      $$('.m-link', mobileNav).forEach((a) => a.addEventListener('click', closeMobile, { signal }));
    }

    /* ---------------- Interactive Studio Tabs ---------------- */
    $$('[data-stab]').forEach((btn) => {
      btn.addEventListener(
        'click',
        () => {
          const k = btn.dataset.stab;
          $$('[data-stab]').forEach((b) => {
            const on = b.dataset.stab === k;
            b.classList.toggle('on', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          $('#pane-glowo')?.classList.toggle('on', k === 'glowo');
          $('#pane-rhea')?.classList.toggle('on', k === 'rhea');
        },
        { signal },
      );
    });

    /* ---------------- Interactive GlowO App Customizer ---------------- */
    let curPreset: keyof typeof GLOWO_PRESETS = 'salon';
    let curSvc: { name: string; price: string } = GLOWO_PRESETS.salon[0];
    let curSlot = '5:30 PM';

    const sName = $<HTMLInputElement>('#sName');
    const sArea = $<HTMLInputElement>('#sArea');
    const livePhone = $('#livePhone');
    const lpMono = $('#lpMono');
    const lpTitle = $('#lpTitle');
    const lpArea = $('#lpArea');
    const lpSvcList = $('#lpSvcList');

    function renderGlowoServices() {
      if (!lpSvcList) return;
      const items = GLOWO_PRESETS[curPreset];
      curSvc = items[0];
      lpSvcList.innerHTML = '';
      items.forEach((it, idx) => {
        const b = document.createElement('button');
        b.className = `lp-svc ${idx === 0 ? 'on' : ''}`;
        b.type = 'button';
        b.dataset.idx = String(idx);
        const sp = document.createElement('span');
        sp.textContent = it.name;
        const strong = document.createElement('b');
        strong.textContent = it.price;
        b.append(sp, strong);
        b.addEventListener(
          'click',
          () => {
            $$('.lp-svc', lpSvcList).forEach((x) => x.classList.remove('on'));
            b.classList.add('on');
            curSvc = items[idx];
          },
          { signal },
        );
        lpSvcList.appendChild(b);
      });
    }
    renderGlowoServices();

    function updateGlowoBrand() {
      const nm = (sName?.value || '').trim() || 'Aura Hair Studio';
      const ar = (sArea?.value || '').trim() || 'Your Branch';
      const words = nm.replace(/[^a-zA-Z0-9 ]/g, '').trim().split(/\s+/).filter(Boolean);
      const mono = words.length >= 2 ? (words[0][0] + words[1][0]).toUpperCase() : nm.slice(0, 2).toUpperCase();
      if (lpTitle) lpTitle.textContent = nm;
      if (lpArea) lpArea.textContent = ar;
      if (lpMono) lpMono.textContent = mono || 'LS';
    }
    sName?.addEventListener('input', updateGlowoBrand, { signal });
    sArea?.addEventListener('input', updateGlowoBrand, { signal });

    const sSwatches = $('#sSwatches');
    if (sSwatches) {
      $$('.swatch', sSwatches).forEach((sw) => {
        sw.addEventListener(
          'click',
          () => {
            $$('.swatch', sSwatches).forEach((x) => x.classList.remove('on'));
            sw.classList.add('on');
            if (sw.dataset.col) livePhone?.style.setProperty('--accent', sw.dataset.col);
          },
          { signal },
        );
      });
    }

    const svcPresetRow = $('#svcPresetRow');
    if (svcPresetRow) {
      $$('[data-preset]', svcPresetRow).forEach((btn) => {
        btn.addEventListener(
          'click',
          () => {
            const p = btn.dataset.preset;
            curPreset = p === 'bridal' ? 'bridal' : 'salon';
            $$('[data-preset]', svcPresetRow).forEach((b) => b.classList.toggle('gh', b !== btn));
            renderGlowoServices();
          },
          { signal },
        );
      });
    }

    const lpSlots = $('#lpSlots');
    if (lpSlots) {
      $$('.lp-slot', lpSlots).forEach((btn) => {
        btn.addEventListener(
          'click',
          () => {
            $$('.lp-slot', lpSlots).forEach((x) => x.classList.remove('on'));
            btn.classList.add('on');
            curSlot = btn.dataset.slot || '5:30 PM';
          },
          { signal },
        );
      });
    }

    $('#lpConfirmBtn')?.addEventListener(
      'click',
      () => {
        const nm = (sName?.value || '').trim() || 'Aura Hair Studio';
        showToast(
          'Booking Received in LonSa OS',
          `${curSvc.name} (${curSvc.price}) at ${curSlot} · Synced live from ${nm}'s GlowO app.`,
        );
      },
      { signal },
    );

    /* ---------------- Interactive Rhea AI Call Simulator ---------------- */
    let rLang = 'en';
    let rTimers: number[] = [];
    const rOrb = $('#rheaOrb');
    const rWave = $('#rheaWave');
    const rSub = $('#rheaSub');
    const rLog = $('#rheaLog');
    const playCallBtn = $('#playCallBtn');

    function stopRhea() {
      rTimers.forEach((id) => window.clearTimeout(id));
      rTimers = [];
      rOrb?.classList.remove('speaking');
      rWave?.classList.remove('on');
    }

    const rheaLangRow = $('#rheaLangRow');
    if (rheaLangRow) {
      $$('[data-lang]', rheaLangRow).forEach((btn) => {
        btn.addEventListener(
          'click',
          () => {
            $$('[data-lang]', rheaLangRow).forEach((x) => x.classList.remove('on'));
            btn.classList.add('on');
            rLang = btn.dataset.lang || 'en';
            stopRhea();
            if (rSub) rSub.textContent = `Ready to simulate call (${btn.textContent})`;
            if (playCallBtn) playCallBtn.textContent = '▶ Play Sample Call';
          },
          { signal },
        );
      });
    }

    playCallBtn?.addEventListener(
      'click',
      () => {
        stopRhea();
        const lines = CALL_SCRIPTS[rLang] || CALL_SCRIPTS.en;
        if (rLog) rLog.innerHTML = '';
        rOrb?.classList.add('speaking');
        rWave?.classList.add('on');
        if (rSub) rSub.textContent = 'Live simulated call in progress…';
        playCallBtn.textContent = '↻ Replay Sample Call';

        lines.forEach(([who, text], i) => {
          const t = window.setTimeout(() => {
            if (!rLog) return;
            const div = document.createElement('div');
            div.className = 'c-msg' + (who === 'Rhea AI' ? ' ai' : '');
            const sm = document.createElement('small');
            sm.textContent = who;
            div.append(sm, document.createTextNode(text));
            rLog.appendChild(div);
            if (i === lines.length - 1) {
              const tEnd = window.setTimeout(() => {
                rOrb?.classList.remove('speaking');
                rWave?.classList.remove('on');
                if (rSub) rSub.textContent = 'Call finished · Appointment synced to Calendar';
                const done = document.createElement('div');
                done.className = 'c-done';
                done.textContent = '✓ Synced to LonSa Calendar · Ananya · 5:30 PM · WhatsApp Confirmation Sent';
                rLog.appendChild(done);
              }, 700);
              rTimers.push(tEnd);
            }
          }, i * 1150);
          rTimers.push(t);
        });
      },
      { signal },
    );

    /* ---------------- Trial / Demo Modal ---------------- */
    const leadModal = $('#leadModal');
    const leadModalTitle = $('#leadModalTitle');
    const fPlan = $<HTMLSelectElement>('#fPlan');
    const fContact = $<HTMLInputElement>('#fContact');
    const leadErr = $('#leadErr');
    const modalModeRow = $('#modalModeRow');
    let modalMode: 'trial' | 'demo' = 'trial';

    function setModalMode(mode?: string) {
      modalMode = mode === 'demo' ? 'demo' : 'trial';
      if (modalModeRow) {
        $$('[data-mode]', modalModeRow).forEach((b) =>
          b.classList.toggle('on', b.dataset.mode === modalMode),
        );
      }
      if (leadModalTitle) {
        leadModalTitle.textContent =
          modalMode === 'trial' ? 'Start your 14-day free trial' : 'Book your 20-minute live demo';
      }
    }

    function openLeadModal(mode?: string, planKey?: string, prefillContact?: string) {
      closeMobile();
      setModalMode(mode);
      if (planKey && fPlan) {
        const match = Array.from(fPlan.options).find((o) =>
          o.value.toLowerCase().startsWith(planKey.toLowerCase()),
        );
        if (match) fPlan.value = match.value;
      }
      if (prefillContact && fContact) fContact.value = prefillContact;
      if (leadErr) leadErr.style.display = 'none';
      leadModal?.classList.add('open');
      const focusT = window.setTimeout(() => $<HTMLInputElement>('#fName')?.focus(), 80);
      timers.push(focusT);
    }
    const closeLeadModal = () => leadModal?.classList.remove('open');

    $$('[data-open-modal]').forEach((el) => {
      el.addEventListener(
        'click',
        () => openLeadModal(el.dataset.openModal, el.dataset.plan, ''),
        { signal },
      );
    });
    if (modalModeRow) {
      $$('[data-mode]', modalModeRow).forEach((btn) => {
        btn.addEventListener('click', () => setModalMode(btn.dataset.mode), { signal });
      });
    }
    $('#closeLeadBtn')?.addEventListener('click', closeLeadModal, { signal });
    leadModal?.addEventListener(
      'click',
      (e) => {
        if (e.target === leadModal) closeLeadModal();
      },
      { signal },
    );

    $('#heroQuickForm')?.addEventListener(
      'submit',
      (e) => {
        e.preventDefault();
        const val = ($<HTMLInputElement>('#heroQuickInput')?.value || '').trim();
        openLeadModal('trial', 'Signature', val);
      },
      { signal },
    );

    function buildMessage() {
      const name = ($<HTMLInputElement>('#fName')?.value || '').trim();
      const salon = ($<HTMLInputElement>('#fSalon')?.value || '').trim();
      const branches = $<HTMLSelectElement>('#fBranches')?.value || '1 Branch';
      const plan = fPlan?.value || 'Signature (₹29,998/yr)';
      const contact = (fContact?.value || '').trim();
      if (!name || !salon || !contact) {
        if (leadErr) {
          leadErr.textContent = 'Please enter your name, salon name, and WhatsApp number or email.';
          leadErr.style.display = 'block';
        }
        return null;
      }
      if (leadErr) leadErr.style.display = 'none';
      const header =
        modalMode === 'trial'
          ? 'Hi LonSa team! I would like to start my 14-day free trial of LonSa AI Salon OS.'
          : 'Hi LonSa team! I would like to book a 20-minute live demo of LonSa AI Salon OS.';
      return `${header}\n\nName: ${name}\nSalon: ${salon}\nBranches: ${branches}\nPlan Interest: ${plan}\nContact: ${contact}`;
    }

    $('#leadForm')?.addEventListener(
      'submit',
      (e) => {
        e.preventDefault();
        const msg = buildMessage();
        if (!msg) return;
        window.open('https://wa.me/919606796570?text=' + encodeURIComponent(msg), '_blank', 'noopener');
        closeLeadModal();
        showToast('Opening WhatsApp', 'Your trial/demo details are pre-filled for +91 96067 96570.');
      },
      { signal },
    );

    $('#emailLeadBtn')?.addEventListener(
      'click',
      () => {
        const msg = buildMessage();
        if (!msg) return;
        const subj = modalMode === 'trial' ? 'LonSa 14-Day Free Trial Request' : 'LonSa Live Demo Request';
        window.location.href =
          'mailto:admin@lonsa.in?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(msg);
        closeLeadModal();
      },
      { signal },
    );

    /* ---------------- Terms Legal Modal (Privacy routes to /privacy-policy) ---------------- */
    const infoModal = $('#infoModal');
    const infoTitle = $('#infoTitle');
    const infoBody = $('#infoBody');
    const closeInfo = () => infoModal?.classList.remove('open');

    $$('[data-legal="terms"]').forEach((btn) => {
      btn.addEventListener(
        'click',
        () => {
          if (infoTitle) infoTitle.textContent = 'Terms of Service';
          if (infoBody) {
            infoBody.innerHTML =
              '<p>LonSa AI Salon OS includes a 14-day free trial followed by annual per-branch plans (Essential ₹19,998, Signature ₹29,998, Elite ₹39,998 + 18% GST). Extra Rhea AI call minutes and WhatsApp message credits are billed as prepaid top-ups. Native iOS and Android customer apps are coming soon and will be priced separately.</p><p style="margin-top:10px;">Contact: <b style="color:var(--tx)">admin@lonsa.in</b> · <b style="color:var(--tx)">+91 96067 96570</b>.</p>';
          }
          infoModal?.classList.add('open');
        },
        { signal },
      );
    });
    $('#closeInfoBtn')?.addEventListener('click', closeInfo, { signal });
    infoModal?.addEventListener(
      'click',
      (e) => {
        if (e.target === infoModal) closeInfo();
      },
      { signal },
    );

    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') {
          closeLeadModal();
          closeInfo();
          closeMobile();
        }
      },
      { signal },
    );

    return () => {
      ac.abort();
      stopRhea();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [loading, isAuthenticated]);

  if (loading || isAuthenticated) {
    return <Spinner label="Opening your workspace…" />;
  }

  return (
    <HomeLandingView
      rootRef={rootRef}
      resolvedTheme={resolved}
      onToggleTheme={toggle}
      onAdminLogin={() => navigate('/login')}
      onPrivacy={() => navigate('/privacy-policy')}
    />
  );
}
