import { inr } from '@/lib/format';
import { GuestCatalogThumb } from './GuestCatalogThumb';
import { CustomerSalonPlumHeader } from './CustomerSalonPlumHeader';

type ApiService = {
  id: string;
  name: string;
  price: number;
  imageUrl?: string | null;
  durationMinutes?: number;
};

type GuestCategory = {
  slug: string;
  label: string;
  full?: string;
  imageUrl?: string | null;
  isPackagesBadge?: boolean;
  showInHeader?: boolean;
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
  cartQtyById: Record<string, number>;
  onQuickAdd: (item: { id: string; name: string; price: number; imageUrl?: string | null }) => void;
  onCategoryOpen?: (
    slug: string,
    label: string,
    subcategories?: { slug: string; label: string }[],
  ) => void;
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
  cartQtyById,
  onQuickAdd,
  onCategoryOpen,
  onAccountClick,
  logoUrl,
  wordmarkLine1,
  wordmarkLine2,
}: Props) {
  const headerCategories = guestCategories.filter((c) => c.showInHeader !== false);
  const catPageStarts: number[] = [];
  for (let i = 0; i < headerCategories.length; i += 4) catPageStarts.push(i);

  const activeBanners = flashBanners.filter((b) => b.title?.trim() || b.imageUrl);
  const services = apiServices.slice(0, 12);

  return (
    <>
      <CustomerSalonPlumHeader
        branchName={branchName}
        salonName={salonName}
        logoUrl={logoUrl}
        wordmarkLine1={wordmarkLine1}
        wordmarkLine2={wordmarkLine2}
        onAccountClick={onAccountClick}
      />

      <section className="section-hero">
        {activeBanners.length === 0 ? (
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
              No promos yet — your salon adds hero slides in LonSa → Guest banners.
            </p>
          </div>
        ) : (
          <div className="hero-track no-scrollbar">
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
          </div>
        )}
        {activeBanners.length > 1 ? (
          <div className="dots-row" aria-hidden>
            {activeBanners.map((_, i) => (
              <span key={i} className={`dot ${i === 0 ? 'active' : ''}`} />
            ))}
          </div>
        ) : null}
      </section>

      <section className="section-cats">
        {headerCategories.length === 0 ? (
          <p className="csa-muted-copy" style={{ padding: '12px 16px' }}>
            Categories appear here after your salon publishes them in Guest categories.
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

      {services.length > 0 ? (
        <section className="section-shelf">
          <div className="shelf-head">
            <h2>Services · {branchName}</h2>
          </div>
          <div className="shelf-track no-scrollbar">
            {services.map((svc) => {
              const qty = cartQtyById[svc.id] ?? 0;
              return (
                <article key={svc.id} className="booked-card">
                  <div className="booked-photo-wrap photo-box">
                    <div className="bg-photo">
                      <GuestCatalogThumb imageUrl={svc.imageUrl} label={svc.name} />
                    </div>
                  </div>
                  <h3 className="card-title-2l">{svc.name}</h3>
                  {svc.durationMinutes ? (
                    <div className="rating-row">
                      <span className="cnt">{svc.durationMinutes} min</span>
                    </div>
                  ) : null}
                  <div className="price-action-row">
                    <span className="starting-price">From {inr(svc.price)}</span>
                    {qty > 0 ? (
                      <div className="mini-stepper">
                        <span>{qty}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="mini-add-btn"
                        onClick={() =>
                          onQuickAdd({
                            id: svc.id,
                            name: svc.name,
                            price: svc.price,
                            imageUrl: svc.imageUrl,
                          })
                        }
                      >
                        + Add
                      </button>
                    )}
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