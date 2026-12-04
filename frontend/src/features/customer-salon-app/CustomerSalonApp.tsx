import { useFetch } from '@/hooks/useFetch';
import {
  fetchGuestAppointments,
  fetchGuestSlots,
  submitGuestSalonReview,
  submitGuestVisitReview,
  submitGuestCartBooking,
  type GuestSessionResponse,
  type GuestSlotGroup,
} from '@/lib/guestApi';
import { rememberSalonSlug } from '@/lib/customerAppLink';
import { CalendarDays, Home, ShoppingBag } from 'lucide-react';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { GuestInstallSheet } from './GuestInstallSheet';
import { applyGuestWebAppMeta, installPromptStorageKey, isMobileGuestDevice } from './guestPwa';
import { CustomerAccountOverlay } from './CustomerAccountOverlay';
import { CustomerProfileSheet } from './CustomerProfileSheet';
import { CustomerRateUsSheet } from './CustomerRateUsSheet';
import { CustomerAuthGate } from './CustomerAuthGate';
import { CustomerCategorySheet } from './CustomerCategorySheet';
import { CustomerPackageSheet, type GuestPackageDto } from './CustomerPackageSheet';
import { CustomerServiceSheet, type GuestServiceDetail } from './CustomerServiceSheet';
import { CustomerSearchSheet } from './CustomerSearchSheet';
import { CustomerSalonCartTab } from './CustomerSalonCartTab';
import { CustomerSalonHomeTab } from './CustomerSalonHomeTab';
import { CustomerSalonVisitsTab } from './CustomerSalonVisitsTab';
import {
  type CartLine,
  type CustomerSalonState,
  type CustomerTab,
  type GuestAppointment,
  loadCustomerSalonState,
  guestLoggedOutState,
  saveCustomerSalonState,
  type GuestProfile,
} from './customerSalonStorage';
import './customer-salon-app.css';
import './customer-salon-home.css';

type GuestCategoryDto = {
  slug: string;
  label: string;
  full?: string;
  imageUrl?: string | null;
  isPackagesBadge?: boolean;
  showInHeader?: boolean;
  audience?: 'ALL' | 'WOMEN' | 'MEN';
  subcategories?: { slug: string; label: string }[];
};

type FlashBannerDto = {
  id: string;
  title: string;
  subtitle?: string;
  badgeText?: string;
  promoLine?: string;
  imageUrl?: string | null;
};

type GuestBranding = {
  logoUrl?: string | null;
  wordmarkLine1?: string;
  wordmarkLine2?: string;
};

type SalonOptions = {
  orgName?: string;
  orgSlug?: string;
  branding?: GuestBranding;
  branches: { id: string; name: string; area?: string }[];
  services: {
    id: string;
    name: string;
    price: number;
    category?: string | null;
    guestCategorySlug?: string | null;
    imageUrl?: string | null;
    durationMinutes?: number;
  }[];
  stylists?: { id: string; name: string }[];
  categories?: GuestCategoryDto[];
  flashBanners?: FlashBannerDto[];
  packages?: GuestPackageDto[];
};

function mapAppointments(rows: GuestAppointment[]): GuestAppointment[] {
  return rows.map((a) => ({ ...a }));
}

export function CustomerSalonApp() {
  const { orgSlug = 'lon-demo' } = useParams<{ orgSlug: string }>();
  const [state, setState] = useState<CustomerSalonState>(() => loadCustomerSalonState(orgSlug));
  const [toast, setToast] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [categorySheet, setCategorySheet] = useState<{
    slug: string;
    label: string;
    subcategories?: { slug: string; label: string }[];
  } | null>(null);
  const [packageSheet, setPackageSheet] = useState<{ pkg: GuestPackageDto; optionIndex?: number } | null>(null);
  const [serviceSheet, setServiceSheet] = useState<GuestServiceDetail | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [slotGroups, setSlotGroups] = useState<GuestSlotGroup[]>([]);
  const [slotsClosed, setSlotsClosed] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const { isStandalone } = usePwaInstall();

  const { data: options, loading: optionsLoading, error: optionsError } = useFetch<SalonOptions>(
    `public/booking/options?org=${encodeURIComponent(orgSlug)}`,
    [orgSlug],
  );

  const salonName = options?.orgName ?? 'The Hair Lounge';
  const branchName = options?.branches?.[0]?.name ?? 'Indiranagar';
  const branchId = options?.branches?.[0]?.id;

  useEffect(() => {
    if (!options?.orgName) return;
    applyGuestWebAppMeta(salonName, {
      logoUrl: options.branding?.logoUrl,
      orgSlug,
    });
    if (isStandalone || !isMobileGuestDevice()) return;
    const key = installPromptStorageKey(orgSlug);
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    const timer = window.setTimeout(() => setInstallOpen(true), 700);
    return () => window.clearTimeout(timer);
  }, [options?.orgName, options?.branding?.logoUrl, salonName, isStandalone, orgSlug]);

  const persist = useCallback(
    (nextOrUpdater: CustomerSalonState | ((prev: CustomerSalonState) => CustomerSalonState)) => {
      setState((prev) => {
        const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
        saveCustomerSalonState(orgSlug, next);
        return next;
      });
    },
    [orgSlug],
  );

  const refreshAppointments = useCallback(
    async (guestToken: string) => {
      try {
        const { appointments, visitRatings } = await fetchGuestAppointments(orgSlug, guestToken);
        setState((prev) => {
          const next = {
            ...prev,
            appointments: mapAppointments(appointments),
            visitRatings: visitRatings ?? prev.visitRatings,
            guestToken,
          };
          saveCustomerSalonState(orgSlug, next);
          return next;
        });
      } catch {
        /* offline */
      }
    },
    [orgSlug],
  );

  useEffect(() => {
    rememberSalonSlug(orgSlug);
    document.title = `${salonName} — Guest app`;
  }, [orgSlug, salonName]);

  useEffect(() => {
    if (state.authenticated && state.guestToken) {
      void refreshAppointments(state.guestToken);
    }
    // load once when token present; refreshAppointments intentionally not on every state change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.authenticated, state.guestToken, orgSlug]);

  const cartDurationMinutes = useMemo(() => {
    let total = 0;
    for (const line of state.cart) {
      const svc = options?.services?.find((s) => s.id === line.id);
      const mins = svc?.durationMinutes ?? 30;
      total += mins * line.qty;
    }
    return Math.max(30, total || 30);
  }, [state.cart, options?.services]);

  useEffect(() => {
    if (!state.authenticated || !branchId) return;
    setSlotsLoading(true);
    void fetchGuestSlots({
      orgSlug,
      branchId,
      dayOffset: state.schedule.dayOffset,
      durationMinutes: state.cart.length ? cartDurationMinutes : 30,
      staffMemberId: state.schedule.staffMemberId || undefined,
    })
      .then((res) => {
        setSlotGroups(res.groups);
        setSlotsClosed(res.closed);
        const flat = res.groups.flatMap((g) => g.slots);
        const stillValid = flat.some((s) => Math.abs(s.value - state.schedule.slot) < 0.02);
        if (!stillValid && res.defaultSlot != null) {
          const fallbackSlot = res.defaultSlot;
          persist((prev) => ({ ...prev, schedule: { ...prev.schedule, slot: fallbackSlot } }));
          showToast('Time updated for this specialist — review before confirming');
        }
      })
      .catch(() => {
        setSlotGroups([]);
        setSlotsClosed(false);
      })
      .finally(() => setSlotsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    orgSlug,
    branchId,
    state.authenticated,
    state.schedule.dayOffset,
    state.schedule.staffMemberId,
    cartDurationMinutes,
    state.cart.length,
  ]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const cartCount = useMemo(
    () => state.cart.reduce((sum, line) => sum + line.qty, 0),
    [state.cart],
  );

  const cartSubtotal = useMemo(
    () => state.cart.reduce((sum, line) => sum + line.price * line.qty, 0),
    [state.cart],
  );

  const cartQtyById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of state.cart) {
      map[line.id] = (map[line.id] ?? 0) + line.qty;
    }
    return map;
  }, [state.cart]);

  const packageCartCountByRef = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of state.cart) {
      if (!line.packageRefId) continue;
      map[line.packageRefId] = (map[line.packageRefId] ?? 0) + line.qty;
    }
    return map;
  }, [state.cart]);

  function showToast(msg: string) {
    setToast(msg);
  }

  function saveGuestProfile(profile: GuestProfile) {
    const name = [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim();
    persist((prev) => ({
      ...prev,
      profile,
      customerName: name || prev.customerName,
    }));
    showToast('Profile saved.');
  }

  async function submitSalonReview(stars: number, tags: string[], note: string) {
    if (!state.guestToken) {
      showToast('Sign in again to submit a review.');
      return;
    }
    try {
      await submitGuestSalonReview(orgSlug, state.guestToken, { stars, tags, note });
      setRateOpen(false);
      showToast(`Thank you for the ${stars} ★ review!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save review');
    }
  }

  async function ratePastVisit(appointmentId: string, stars: number) {
    if (!state.guestToken) {
      showToast('Sign in again to rate this visit.');
      return;
    }
    try {
      await submitGuestVisitReview(orgSlug, state.guestToken, { appointmentId, stars });
      persist((prev) => ({
        ...prev,
        visitRatings: { ...prev.visitRatings, [appointmentId]: stars },
      }));
      showToast('Visit rating saved — thank you!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save rating');
    }
  }

  function setTab(tab: CustomerTab) {
    persist((prev) => ({ ...prev, activeTab: tab }));
  }

  function onAuthenticated(session: GuestSessionResponse) {
    persist((prev) => ({
      ...prev,
      authenticated: true,
      phone: session.customer.phone,
      customerId: session.customer.id,
      customerName: session.customer.fullName,
      authUserId: session.customer.authUserId ?? '',
      guestToken: session.guestToken,
      appointments: mapAppointments(session.appointments),
    }));
    showToast(`Welcome, ${session.customer.fullName}!`);
  }

  function onQuickAdd(
    svc: {
      id: string;
      name: string;
      price: number;
      imageUrl?: string | null;
      durationMinutes?: number;
      packageRefId?: string;
    },
    opts?: { openCart?: boolean },
  ) {
    const matched = options?.services?.find((s) => s.id === svc.id);
    const imageUrl = svc.imageUrl ?? matched?.imageUrl ?? null;
    const durationMinutes = svc.durationMinutes ?? matched?.durationMinutes ?? 30;
    persist((prev) => {
      const existing = prev.cart.find((c) => c.id === svc.id);
      const cart: CartLine[] = existing
        ? prev.cart.map((c) =>
            c.id === svc.id
              ? {
                  ...c,
                  qty: c.qty + 1,
                  imageUrl: c.imageUrl ?? imageUrl,
                  durationMinutes: c.durationMinutes ?? durationMinutes,
                  packageRefId: c.packageRefId ?? svc.packageRefId,
                }
              : c,
          )
        : [
            ...prev.cart,
            {
              id: svc.id,
              name: svc.name,
              price: svc.price,
              qty: 1,
              imageUrl,
              durationMinutes,
              packageRefId: svc.packageRefId,
            },
          ];
      return {
        ...prev,
        cart,
        activeTab: opts?.openCart ? 'cart' : prev.activeTab,
      };
    });
    showToast(`Added ${svc.name} to cart`);
  }

  function updateCartQty(id: string, delta: number) {
    let removed = false;
    persist((prev) => {
      const nextCart: CartLine[] = [];
      for (const line of prev.cart) {
        if (line.id !== id) {
          nextCart.push(line);
          continue;
        }
        const qty = line.qty + delta;
        if (qty > 0) {
          nextCart.push({ ...line, qty });
        } else {
          removed = true;
        }
      }
      return { ...prev, cart: nextCart };
    });
    if (removed) showToast('Removed from cart');
  }

  function logoutGuest() {
    persist((prev) => guestLoggedOutState(prev));
    setAccountOpen(false);
    showToast('Signed out');
  }

  async function bookFromCart() {
    if (state.cart.length === 0) return;
    if (!state.guestToken) {
      showToast('Session expired — sign in again with OTP 123456.');
      persist((prev) => ({ ...prev, authenticated: false, guestToken: '' }));
      return;
    }
    setBooking(true);
    try {
      const result = await submitGuestCartBooking(orgSlug, state.guestToken, state.cart, {
        branchId,
        dayOffset: state.schedule.dayOffset,
        slot: state.schedule.slot,
        staffMemberId: state.schedule.staffMemberId || undefined,
      });
      persist((prev) => ({
        ...prev,
        cart: [],
        appointments: [...mapAppointments(result.appointments), ...prev.appointments],
        activeTab: 'appointment',
      }));
      showToast(result.message ?? 'Booked!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Booking failed');
    } finally {
      setBooking(false);
    }
  }

  if (optionsLoading && !options) {
    return (
      <div className="csa-root" id="app-shell" role="application">
        <div className="csa-auth-gate">
          <p className="csa-auth-card csa-muted-copy" style={{ textAlign: 'center', padding: 24 }}>
            Loading salon…
          </p>
        </div>
      </div>
    );
  }

  if (optionsError || (!optionsLoading && !options)) {
    return (
      <div className="csa-root" id="app-shell" role="application">
        <div className="csa-auth-gate">
          <div className="csa-auth-card">
            <h1 className="csa-auth-title">Salon link not found</h1>
            <p className="csa-auth-sub">
              No workspace matches <strong>/s/{orgSlug}</strong>. If you own this salon, copy the guest
              link from <strong>Grow → Smart Link</strong> in the LonSa dashboard (do not type the URL by
              hand).
            </p>
            <p className="csa-auth-sub" style={{ marginTop: 10 }}>
              If you have not been approved yet, finish signup and wait for access — your org is created on
              approval.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const installSheet = (
    <GuestInstallSheet
      open={installOpen}
      salonName={salonName}
      onClose={() => setInstallOpen(false)}
      onInstalled={() => showToast(`Installing ${salonName}…`)}
    />
  );

  if (!state.authenticated) {
    return (
      <div className="csa-root" id="app-shell" role="application">
        <CustomerAuthGate
          orgSlug={orgSlug}
          salonName={salonName}
          initialPhone={state.phone}
          onAuthenticated={onAuthenticated}
        />
        {installSheet}
      </div>
    );
  }

  return (
    <div className="csa-root" id="app-shell" role="application">
      <main id="main-scroll" className="csa-main-scroll no-scrollbar">
        <section className={`tab-view ${state.activeTab === 'home' ? 'active' : ''}`} id="view-home">
          <CustomerSalonHomeTab
            salonName={salonName}
            branchName={branchName}
            logoUrl={options?.branding?.logoUrl}
            wordmarkLine1={options?.branding?.wordmarkLine1}
            wordmarkLine2={options?.branding?.wordmarkLine2}
            apiServices={options?.services}
            guestCategories={options?.categories}
            flashBanners={options?.flashBanners}
            guestPackages={options?.packages}
            cartQtyById={cartQtyById}
            packageCartCountByRef={packageCartCountByRef}
            onQuickAdd={onQuickAdd}
            onUpdateCartQty={updateCartQty}
            onServiceOpen={(svc) => setServiceSheet(svc)}
            onPackageOpen={(pkg, optionIndex) => setPackageSheet({ pkg, optionIndex })}
            onCategoryOpen={(slug, label, subcategories) =>
              setCategorySheet({ slug, label, subcategories })
            }
            onSearchClick={() => setSearchOpen(true)}
            onAccountClick={() => setAccountOpen(true)}
          />
        </section>

        <section
          className={`tab-view csa-page-pad ${state.activeTab === 'appointment' ? 'active' : ''}`}
          id="view-appointment"
        >
          <CustomerSalonVisitsTab
            salonName={salonName}
            guestLabel={state.customerName || state.phone}
            appointments={state.appointments}
            visitRatings={state.visitRatings}
            onRateVisit={(id, stars) => void ratePastVisit(id, stars)}
            onBookNew={() => setTab('home')}
          />
        </section>

        <section className={`tab-view csa-page-pad ${state.activeTab === 'cart' ? 'active' : ''}`} id="view-cart">
          <CustomerSalonCartTab
            salonName={salonName}
            branchName={branchName}
            cart={state.cart}
            schedule={state.schedule}
            stylists={options?.stylists ?? []}
            slotGroups={slotGroups}
            slotsClosed={slotsClosed}
            slotsLoading={slotsLoading}
            booking={booking}
            onUpdateQty={updateCartQty}
            onBrowseServices={() => setTab('home')}
            onScheduleChange={(patch) =>
              persist((prev) => ({ ...prev, schedule: { ...prev.schedule, ...patch } }))
            }
            onConfirm={() => void bookFromCart()}
          />
        </section>
      </main>

      <nav className="bottom-capsule" aria-label="Primary navigation">
        <button
          type="button"
          className={`nav-btn ${state.activeTab === 'home' ? 'active' : ''}`}
          onClick={() => setTab('home')}
        >
          <span className="nav-icon-wrap">
            <Home className="nav-svg" size={24} strokeWidth={1.75} />
          </span>
          <span className="nav-lbl">Home</span>
        </button>
        <button
          type="button"
          className={`nav-btn ${state.activeTab === 'appointment' ? 'active' : ''}`}
          onClick={() => setTab('appointment')}
        >
          <span className="nav-icon-wrap">
            <CalendarDays className="nav-svg" size={24} strokeWidth={1.75} />
          </span>
          <span className="nav-lbl">Visits</span>
        </button>
        <button
          type="button"
          className={`nav-btn ${state.activeTab === 'cart' ? 'active' : ''}`}
          onClick={() => setTab('cart')}
        >
          <span className="nav-icon-wrap">
            <ShoppingBag className="nav-svg" size={24} strokeWidth={1.75} />
            {cartCount > 0 ? (
              <span className="cart-count-badge" id="cart-badge">
                {cartCount}
              </span>
            ) : null}
          </span>
          <span className="nav-lbl">Cart</span>
        </button>
      </nav>

      <CustomerPackageSheet
        open={Boolean(packageSheet)}
        pkg={packageSheet?.pkg ?? null}
        initialOptionIndex={packageSheet?.optionIndex}
        onClose={() => setPackageSheet(null)}
        onAdd={(line) => {
          onQuickAdd(line, { openCart: true });
          setPackageSheet(null);
        }}
      />

      <CustomerCategorySheet
        open={Boolean(categorySheet)}
        orgSlug={orgSlug}
        categorySlug={categorySheet?.slug ?? ''}
        categoryLabel={categorySheet?.label ?? ''}
        subcategories={categorySheet?.subcategories}
        cartQtyById={cartQtyById}
        cartCount={cartCount}
        cartSubtotal={cartSubtotal}
        onClose={() => setCategorySheet(null)}
        onAdd={(item) => onQuickAdd(item)}
        onUpdateQty={updateCartQty}
        onOpenService={(svc) => setServiceSheet(svc)}
        onViewCart={() => {
          setCategorySheet(null);
          setTab('cart');
        }}
      />

      <CustomerSearchSheet
        open={searchOpen}
        services={options?.services ?? []}
        cartQtyById={cartQtyById}
        cartCount={cartCount}
        cartSubtotal={cartSubtotal}
        onClose={() => setSearchOpen(false)}
        onAdd={(item) => onQuickAdd(item)}
        onUpdateQty={updateCartQty}
        onOpenService={(svc) => setServiceSheet(svc)}
        onViewCart={() => {
          setSearchOpen(false);
          setTab('cart');
        }}
      />

      <CustomerServiceSheet
        open={Boolean(serviceSheet)}
        service={serviceSheet}
        branchName={branchName}
        qty={serviceSheet ? (cartQtyById[serviceSheet.id] ?? 0) : 0}
        onClose={() => setServiceSheet(null)}
        onAdd={(svc) => onQuickAdd(svc)}
        onUpdateQty={updateCartQty}
        onViewCart={() => {
          setServiceSheet(null);
          setCategorySheet(null);
          setSearchOpen(false);
          setTab('cart');
        }}
      />

      <CustomerAccountOverlay
        open={accountOpen}
        salonName={salonName}
        customerName={state.customerName}
        phone={state.phone}
        appointmentCount={state.appointments.length}
        onClose={() => setAccountOpen(false)}
        onOpenAppointments={() => setTab('appointment')}
        onOpenProfile={() => {
          setProfileOpen(true);
        }}
        onOpenRateUs={() => {
          setRateOpen(true);
        }}
        onOpenInstall={() => {
          setAccountOpen(false);
          setInstallOpen(true);
        }}
        onLogout={logoutGuest}
      />

      <CustomerProfileSheet
        open={profileOpen}
        profile={state.profile}
        phone={state.phone}
        onClose={() => setProfileOpen(false)}
        onSave={saveGuestProfile}
      />

      <CustomerRateUsSheet
        open={rateOpen}
        salonName={salonName}
        onClose={() => setRateOpen(false)}
        onSubmit={(stars, tags, note) => void submitSalonReview(stars, tags, note)}
      />

      {installSheet}

      {toast ? <div className="csa-toast show-toast">{toast}</div> : null}
    </div>
  );
}