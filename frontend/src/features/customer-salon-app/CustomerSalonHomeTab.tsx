import { useState } from 'react';
import { inr } from '@/lib/format';
import type { GuestPackageDto } from './CustomerPackageSheet';
import { PackageHeroSlide, PackageSpotlightCard } from './CustomerGuestPackagePromo';
import { GuestCatalogThumb } from './GuestCatalogThumb';
import { GuestServiceAction, type GuestServiceDetail } from './CustomerServiceSheet';
import { CustomerSalonPlumHeader } from './CustomerSalonPlumHeader';
import { CustomerRatingRow } from './CustomerRatingRow';
import { guestServiceRatingMeta } from './guestServiceRatings';
import { useGuestCarouselAuto } from './useGuestCarouselAuto';

const HERO_AUTO_MS = 60_000;

type ApiService = GuestServiceDetail;

type GuestCategory = {
  slug: string;
  label: string;
  full?: string;
  imageUrl?: string | null;
  isPackagesBadge?: boolean;
  showInHeader?: boolean;
  audience?: 'ALL' | 'WOMEN' | 'MEN';
  subcategories?: { slug: string; label: string }[];
};

type FlashBanner = {
  title: string;
  subtitle?: string;
  badgeText?: string;
  promoLine?: string;
  imageUrl?: string | null;
};

type Props = {
  salonName: string;
  branchName: string;
  apiServices?: ApiService[];
  guestCategories?: GuestCategory[];
  flashBanners?: FlashBanner[];
  guestPackages?: GuestPackageDto[];
  cartQtyById: Record<string, number>;
  packageCartCountByRef: Record<string, number>;
  onQuickAdd: (item: {
    id: string;
    name: string;
    price: number;
    imageUrl?: string | null;
    durationMinutes?: number;
    packageRefId?: string;
  }) => void;
  onUpdateCartQty: (id: string, delta: number) => void;
  onServiceOpen?: (service: ApiService) => void;
  onPackageOpen?: (pkg: GuestPackageDto, optionIndex?: number) => void;
  onCategoryOpen?: (
    slug: string,
    label: string,
    subcategories?: { slug: string; label: string }[],
  ) => void;
  onSearchClick?: () => void;
  onAccountClick?: () => void;
  logoUrl?: string | null;
  wordmarkLine1?: string;
  wordmarkLine2?: string;
};

export function CustomerSalonHomeTab({
  salonName,
  branchName,
  apiServices = [],
  guestCategories = [],
  flashBanners = [],
  guestPackages = [],
  cartQtyById,
  packageCartCountByRef,
  onQuickAdd,
  onUpdateCartQty,
  onServiceOpen,
  onPackageOpen,
  onCategoryOpen,
  onSearchClick,
  onAccountClick,
  logoUrl,
  wordmarkLine1,
  wordmarkLine2,
}: Props) {
  const [audienceFilter, setAudienceFilter] = useState<'ALL' | 'WOMEN' | 'MEN'>('ALL');
  const allHeaderCategories = guestCategories.filter((c) => c.showInHeader !== false);
  const headerCategories =
    audienceFilter === 'ALL'
      ? allHeaderCategories
      : allHeaderCategories.filter(
          (c) => (c.audience ?? 'ALL') === audienceFilter || (c.audience ?? 'ALL') === 'ALL',
        );
  const catPageStarts: number[] = [];
  for (let i = 0; i < headerCategories.length; i += 4) catPageStarts.push(i);

  const activeBanners = flashBanners.filter((b) => b.title?.trim() || b.imageUrl);
  const heroPackages = guestPackages.filter((p) => p.showInHero);
  const spotlightPackages = guestPackages.filter((p) => p.showInSpotlight || p.showInHero);
  const shelfPackages = guestPackages.filter((p) => p.isActive !== false);
  const heroSlideCount = activeBanners.length + heroPackages.length;
  const services = apiServices.slice(0, 12);

  const heroCarousel = useGuestCarouselAuto(heroSlideCount, HERO_AUTO_MS);
  const spotlightCarousel = useGuestCarouselAuto(spotlightPackages.length, HERO_AUTO_MS);

  return (
    <>
      <CustomerSalonPlumHeader
        branchName={branchName}
        salonName={salonName}
        logoUrl={logoUrl}
        wordmarkLine1={wordmarkLine1}
        wordmarkLine2={wordmarkLine2}
        onSearchClick={onSearchClick}
        onAccountClick={onAccountClick}
      />

      <section className="section-hero">
        {heroSlideCount === 0 ? (
          <div
            className="hero-slide photo-box"
            style={{
              minHeight: 160,
              display: 'grid',
              placeItems: 'center',
              padding: 24,
              background: 'linear-gradient(145deg, #f3e8ff, #fceaf3)',
            }}
          >
            <p className="csa-muted-copy" style={{ textAlign: 'center', maxWidth: 280 }}>
              No promos yet — add hero slides under Guest banners or package hero promos under Guest packages.
            </p>
          </div>
        ) : (
          <div ref={heroCarousel.trackRef} className="hero-track no-scrollbar">
            {activeBanners.map((banner, i) => (
              <div key={`${banner.title}-${i}`} className="hero-slide photo-box">
                {banner.imageUrl ? (
                  <div className="bg-photo">
                    <img
                      src={banner.imageUrl}
                      alt=""
                      className="photo-img loaded"
                      style={{ objectPosition: '18% 20%' }}
                    />
                  </div>
                ) : (
                  <div
                    className="bg-photo"
                    style={{
                      background: 'linear-gradient(145deg, #16052b 0%, #d13095 100%)',
                      minHeight: 180,
                    }}
                  />
                )}
                <div className="hero-scrim-pink" />
                <div
                  className="hero-content-right"
                  style={{ alignItems: 'center', textAlign: 'center', paddingLeft: banner.imageUrl ? '45%' : '12%' }}
                >
                  {banner.title ? (
                    <p style={{ fontFamily: 'var(--serif)', fontSize: 13.5, color: '#2E0B46', lineHeight: 1.25 }}>
                      {banner.title}
                    </p>
                  ) : null}
                  {banner.badgeText ? (
                    <span
                      style={{
                        marginTop: 8,
                        display: 'inline-block',
                        background: 'linear-gradient(90deg,#4B138E,#D13095)',
                        color: '#FCEAF3',
                        fontSize: 8.5,
                        fontWeight: 800,
                        letterSpacing: '0.15em',
                        padding: '3px 14px',
                        borderRadius: 999,
                      }}
                    >
                      {banner.badgeText}
                    </span>
                  ) : null}
                  {banner.promoLine ? (
                    <p style={{ marginTop: 8, fontSize: 12, fontWeight: 800, color: '#2A0A52' }}>{banner.promoLine}</p>
                  ) : null}
                  {banner.subtitle ? (
                    <p style={{ marginTop: 6, fontSize: 10, color: '#431263', maxWidth: 200 }}>{banner.subtitle}</p>
                  ) : null}
                </div>
              </div>
            ))}
            {heroPackages.map((pkg) => (
              <PackageHeroSlide key={pkg.id} pkg={pkg} onOpen={(p, idx) => onPackageOpen?.(p, idx)} />
            ))}
          </div>
        )}
        {heroSlideCount > 1 ? (
          <div className="dots-row" aria-hidden>
            {Array.from({ length: heroSlideCount }).map((_, i) => (
              <span key={i} className={`dot ${i === heroCarousel.activeIndex ? 'active' : ''}`} />
            ))}
          </div>
        ) : null}
      </section>

      <section className="section-cats">
        {allHeaderCategories.length > 0 ? (
          <div className="csa-audience-tabs" role="tablist" aria-label="Category audience">
            {(
              [
                { value: 'ALL', label: 'All' },
                { value: 'WOMEN', label: 'Women' },
                { value: 'MEN', label: 'Men' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={audienceFilter === tab.value}
                className={`csa-audience-tab ${audienceFilter === tab.value ? 'active' : ''}`}
                onClick={() => setAudienceFilter(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : null}
        {headerCategories.length === 0 ? (
          <p className="csa-muted-copy" style={{ padding: '12px 16px' }}>
            {allHeaderCategories.length === 0
              ? 'Categories appear here after LonSa assigns platform categories and your salon maps services to them.'
              : `No categories for ${audienceFilter === 'WOMEN' ? 'Women' : 'Men'} yet.`}
          </p>
        ) : (
          <>
            <div className="cat-pager no-scrollbar">
              {catPageStarts.map((start) => (
                <div key={start} className="cat-page">
                  {headerCategories.slice(start, start + 4).map((cat) => (
                    <button
                      key={cat.slug}
                      type="button"
                      className="cat-item"
                      onClick={() =>
                        onCategoryOpen?.(
                          cat.slug,
                          cat.full ?? cat.label,
                          cat.subcategories?.map((s) => ({ slug: s.slug, label: s.label })),
                        )
                      }
                    >
                      {cat.isPackagesBadge ? (
                        <div className="cat-badge-cream">
                          <strong>{cat.label}</strong>
                          {cat.full && cat.full !== cat.label ? <small>{cat.full}</small> : null}
                        </div>
                      ) : (
                        <div className="cat-circle photo-box" aria-hidden>
                          <div className="bg-photo">
                            <GuestCatalogThumb imageUrl={cat.imageUrl} label={cat.label} />
                          </div>
                        </div>
                      )}
                      <span className="cat-label">{cat.label}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
            {catPageStarts.length > 1 ? (
              <div className="dots-row" aria-hidden>
                {catPageStarts.map((start, i) => (
                  <span key={start} className={`dot ${i === 0 ? 'active' : ''}`} />
                ))}
              </div>
            ) : null}
          </>
        )}
      </section>

      {spotlightPackages.length > 0 ? (
        <section className="section-spotlight">
          <div ref={spotlightCarousel.trackRef} className="spotlight-track no-scrollbar">
            {spotlightPackages.map((pkg) => (
              <PackageSpotlightCard key={`spot-${pkg.id}`} pkg={pkg} onOpen={(p, idx) => onPackageOpen?.(p, idx)} />
            ))}
          </div>
          {spotlightPackages.length > 1 ? (
            <div className="dots-row" aria-hidden>
              {spotlightPackages.map((_, i) => (
                <span key={i} className={`dot ${i === spotlightCarousel.activeIndex ? 'active' : ''}`} />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {shelfPackages.length > 0 ? (
        <section className="section-shelf" id="packages-section">
          <div className="shelf-head">
            <h2>Packages</h2>
            {shelfPackages[0]?.discountLabel ? (
              <span className="mint-badge">{shelfPackages[0].discountLabel}</span>
            ) : null}
          </div>
          <div className="shelf-track no-scrollbar">
            {shelfPackages.map((pkg) => {
              const count = packageCartCountByRef[pkg.id] ?? 0;
              return (
                <article key={pkg.id} className="pkg-card">
                  <div
                    className="pkg-photo-wrap photo-box"
                    role="button"
                    tabIndex={0}
                    onClick={() => onPackageOpen?.(pkg)}
                    onKeyDown={(e) => e.key === 'Enter' && onPackageOpen?.(pkg)}
                  >
                    <div className="bg-photo">
                      <GuestCatalogThumb imageUrl={pkg.imageUrl} label={pkg.title} />
                    </div>
                    {pkg.discountLabel ? <span className="pkg-green-pill">{pkg.discountLabel}</span> : null}
                  </div>
                  <h3
                    className="card-title-2l"
                    role="button"
                    tabIndex={0}
                    onClick={() => onPackageOpen?.(pkg)}
                    onKeyDown={(e) => e.key === 'Enter' && onPackageOpen?.(pkg)}
                  >
                    {pkg.title}
                  </h3>
                  {pkg.subtitle ? <p className="card-sub">{pkg.subtitle}</p> : null}
                  <button
                    type="button"
                    className={`btn-customise ${count > 0 ? 'in-cart' : ''}`}
                    onClick={() => onPackageOpen?.(pkg)}
                  >
                    {count > 0 ? `Customise (${count})` : 'Customise'}
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {services.length > 0 ? (
        <section className="section-shelf">
          <div className="shelf-head">
            <h2>Services · {branchName}</h2>
          </div>
          <div className="shelf-track no-scrollbar">
            {services.map((svc) => {
              const qty = cartQtyById[svc.id] ?? 0;
              return (
                <article
                  key={svc.id}
                  className="booked-card booked-card--interactive"
                  role="button"
                  tabIndex={0}
                  onClick={() => onServiceOpen?.(svc)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onServiceOpen?.(svc);
                    }
                  }}
                >
                  <div className="booked-photo-wrap photo-box">
                    <div className="bg-photo">
                      <GuestCatalogThumb imageUrl={svc.imageUrl} label={svc.name} />
                    </div>
                  </div>
                  <h3 className="card-title-2l">{svc.name}</h3>
                  {(() => {
                    const { rating, reviews } = guestServiceRatingMeta(svc.id);
                    return (
                      <CustomerRatingRow
                        rating={rating}
                        reviews={reviews}
                        suffix={svc.durationMinutes ? `${svc.durationMinutes} min` : undefined}
                      />
                    );
                  })()}
                  <div className="price-action-row">
                    <span className="starting-price">From {inr(svc.price)}</span>
                    <GuestServiceAction
                      qty={qty}
                      serviceName={svc.name}
                      onAdd={() =>
                        onQuickAdd({
                          id: svc.id,
                          name: svc.name,
                          price: svc.price,
                          imageUrl: svc.imageUrl,
                          durationMinutes: svc.durationMinutes,
                        })
                      }
                      onUpdateQty={(delta) => onUpdateCartQty(svc.id, delta)}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="section-shelf">
          <p className="csa-muted-copy" style={{ padding: '8px 16px 16px' }}>
            Services show here once your salon adds them in Guest services.
          </p>
        </section>
      )}

      <footer className="luxe-footer">
        <h3>✦ {salonName} ✦</h3>
        <p style={{ fontSize: 11.5, marginTop: 6, color: 'rgba(252,234,243,0.92)' }}>Powered by LonSa</p>
      </footer>
    </>
  );
}