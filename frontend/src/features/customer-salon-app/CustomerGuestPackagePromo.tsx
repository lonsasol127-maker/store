import { inr } from '@/lib/format';
import type { GuestPackageDto } from './CustomerPackageSheet';

type OfferLine = { label: string; priceFrom: number };

export function packageOfferLines(pkg: GuestPackageDto): OfferLine[] {
  if (pkg.heroOfferLines?.length) {
    return pkg.heroOfferLines.map((l) => ({
      label: l.label,
      priceFrom: l.priceFrom,
    }));
  }
  return (pkg.variants ?? []).slice(0, 4).map((v) => ({
    label: v.name,
    priceFrom: v.price,
  }));
}

type SlideProps = {
  pkg: GuestPackageDto;
  onOpen: (pkg: GuestPackageDto, optionIndex?: number) => void;
};

/** Top hero track — matches HTML “Smooth Skin Packages” slide */
export function PackageHeroSlide({ pkg, onOpen }: SlideProps) {
  const lines = packageOfferLines(pkg);
  const title = (pkg.title ?? '').toUpperCase();

  return (
    <div
      className="hero-slide photo-box"
      role="button"
      tabIndex={0}
      onClick={() => onOpen(pkg)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(pkg)}
    >
      {pkg.imageUrl ? (
        <div className="bg-photo">
          <img src={pkg.imageUrl} alt="" className="photo-img loaded" style={{ objectPosition: '20% 20%' }} />
        </div>
      ) : (
        <div
          className="bg-photo"
          style={{ background: 'linear-gradient(145deg, #16052b 0%, #d13095 100%)', minHeight: 180 }}
        />
      )}
      <div className="hero-scrim-lavender" />
      <div className="hero-content-right">
        {title ? <h2 className="hero-title-serif">{title}</h2> : null}
        {pkg.heroBadgeText ? (
          <span className="offer-pill-purple vip-shimmer">{pkg.heroBadgeText}</span>
        ) : pkg.discountLabel ? (
          <span className="offer-pill-purple">{pkg.discountLabel}</span>
        ) : null}
        {lines.map((line, oi) => (
          <div
            key={oi}
            className="offer-strip"
            style={oi === lines.length - 1 ? { marginBottom: 0, cursor: 'pointer' } : { cursor: 'pointer' }}
            onClick={(e) => {
              e.stopPropagation();
              onOpen(pkg, oi);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onOpen(pkg, oi);
              }
            }}
            role="button"
            tabIndex={0}
          >
            <div>
              <div className="offer-strip-txt">{line.label}</div>
              <div className="offer-strip-sub">Price starting at just</div>
            </div>
            <span className="offer-strip-divider" aria-hidden />
            <div className="offer-strip-price">{inr(line.priceFrom)}</div>
          </div>
        ))}
        {!lines.length && pkg.variants[0] ? (
          <PackageFromPrice price={pkg.variants[0].price} />
        ) : null}
        <span className="tnc-tiny">*T&amp;C Apply</span>
      </div>
    </div>
  );
}

function PackageFromPrice({ price }: { price: number }) {
  return (
    <div className="offer-strip">
      <div className="offer-strip-sub">Price starting at just</div>
      <span className="offer-strip-divider" aria-hidden />
      <div className="offer-strip-price">{inr(price)}</div>
    </div>
  );
}

/** Mid-page spotlight peek — matches HTML spotlight carousel */
export function PackageSpotlightCard({ pkg, onOpen }: SlideProps) {
  const lines = packageOfferLines(pkg);
  const kicker = pkg.heroBadgeText?.replace(/✦/g, '').trim() || 'BEST VALUE OFFER';

  return (
    <div
      className="spotlight-card photo-box"
      role="button"
      tabIndex={0}
      onClick={() => onOpen(pkg)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(pkg)}
    >
      {pkg.imageUrl ? (
        <div className="bg-photo">
          <img src={pkg.imageUrl} alt="" className="photo-img loaded" style={{ objectPosition: '22% 20%' }} />
        </div>
      ) : (
        <div className="bg-photo" style={{ background: 'linear-gradient(120deg, #fceaf3, #e8ddf2)' }} />
      )}
      <div className="spotlight-scrim-champagne" />
      <div className="hero-content-right spotlight-card-copy">
        <span className="spotlight-kicker">{kicker}</span>
        <h3 className="spotlight-title">
          {pkg.title.split(' ').length > 2 ? (
            <>
              {pkg.title.split(' ').slice(0, -1).join(' ')}
              <br />
              {pkg.title.split(' ').slice(-1).join(' ')}
            </>
          ) : (
            pkg.title
          )}
        </h3>
        {lines.map((line, oi) => (
          <div
            key={oi}
            className="offer-strip spotlight-offer-strip"
            style={oi === lines.length - 1 ? { marginBottom: 0, cursor: 'pointer' } : { cursor: 'pointer' }}
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onOpen(pkg, oi);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onOpen(pkg, oi);
              }
            }}
          >
            <div className="offer-strip-txt">{line.label}</div>
            <div style={{ textAlign: 'right' }}>
              <div className="offer-strip-sub">Starting at</div>
              <div className="offer-strip-price spotlight-price">just {inr(line.priceFrom)}</div>
            </div>
          </div>
        ))}
        <span className="tnc-tiny">T&amp;C Apply</span>
      </div>
    </div>
  );
}