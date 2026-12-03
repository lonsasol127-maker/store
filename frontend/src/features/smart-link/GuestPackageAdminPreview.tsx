import type { GuestPackageRow } from './guestPackageTypes';
import { PackageHeroSlide, PackageSpotlightCard } from '@/features/customer-salon-app/CustomerGuestPackagePromo';
import type { GuestPackageDto } from '@/features/customer-salon-app/CustomerPackageSheet';
import { inr } from '@/lib/format';
import { ExternalLink, Layers, LayoutTemplate, Sparkles } from 'lucide-react';

type PreviewTab = 'hero' | 'spotlight' | 'shelf';

function toDto(row: GuestPackageRow): GuestPackageDto {
  return {
    id: row.id ?? 'preview',
    title: row.title || 'Package title',
    subtitle: row.subtitle,
    imageUrl: row.imageUrl || null,
    discountLabel: row.discountLabel,
    durationMinutes: row.durationMinutes,
    heroBadgeText: row.heroBadgeText,
    heroOfferLines: row.heroOfferLines,
    variants: row.variants,
    addons: row.addons,
    showInHero: row.showInHero,
    showInSpotlight: row.showInSpotlight,
    isActive: row.isActive,
  };
}

export function GuestPackageAdminPreview({
  row,
  tab,
  onTab,
  guestUrl,
}: {
  row: GuestPackageRow;
  tab: PreviewTab;
  onTab: (t: PreviewTab) => void;
  guestUrl: string | null;
}) {
  const pkg = toDto(row);
  const fromPrice = row.variants[0]?.price ?? row.heroOfferLines[0]?.priceFrom;

  const tabs: { id: PreviewTab; label: string; icon: typeof LayoutTemplate; on: boolean }[] = [
    { id: 'hero', label: 'Top hero', icon: LayoutTemplate, on: row.showInHero },
    { id: 'spotlight', label: 'Spotlight', icon: Sparkles, on: row.showInSpotlight },
    { id: 'shelf', label: 'Packages shelf', icon: Layers, on: row.isActive },
  ];

  return (
    <div className="guest-pkg-preview-aside">
      <p className="guest-pkg-preview-label">Guest app preview</p>
      <PackagePreviewTabs tabs={tabs} tab={tab} onTab={onTab} />
      <div className="guest-pkg-preview-frame csa-root" aria-hidden>
        {tab === 'hero' ? (
          row.showInHero ? (
            <PackageHeroSlide pkg={pkg} onOpen={() => {}} />
          ) : (
            <PreviewPlaceholder text="Turn on Top hero to show this slide at the top of the guest home." />
          )
        ) : null}
        {tab === 'spotlight' ? (
          row.showInSpotlight ? (
            <PackageSpotlightCard pkg={pkg} onOpen={() => {}} />
          ) : (
            <PreviewPlaceholder text="Turn on Mid spotlight to show the carousel above the Packages heading." />
          )
        ) : null}
        {tab === 'shelf' ? (
          row.isActive ? (
            <div className="pkg-shelf-preview">
              <div className="pkg-shelf-preview-row">
                {row.imageUrl ? (
                  <img src={row.imageUrl} alt="" className="pkg-shelf-preview-thumb" />
                ) : (
                  <div className="pkg-shelf-preview-thumb pkg-shelf-preview-thumb--empty" />
                )}
                <div className="pkg-shelf-preview-copy">
                  <div className="pkg-shelf-preview-title">{row.title || 'Package title'}</div>
                  {row.subtitle ? <div className="pkg-shelf-preview-sub">{row.subtitle}</div> : null}
                  {fromPrice != null ? (
                    <div className="pkg-shelf-preview-price">From {inr(fromPrice)}</div>
                  ) : null}
                </div>
                <span className="pkg-shelf-preview-cta">Customise</span>
              </div>
            </div>
          ) : (
            <PreviewPlaceholder text='Turn on "Packages shelf" so guests see this in the list.' />
          )
        ) : null}
      </div>
      {guestUrl ? (
        <a
          href={guestUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="guest-pkg-preview-link"
        >
          <ExternalLink size={14} />
          Open guest home
        </a>
      ) : null}
    </div>
  );
}

function PreviewPlaceholder({ text }: { text: string }) {
  return (
    <div className="guest-pkg-preview-empty">
      <p>{text}</p>
    </div>
  );
}

function PackagePreviewTabs({
  tabs,
  tab,
  onTab,
}: {
  tabs: { id: PreviewTab; label: string; icon: typeof LayoutTemplate; on: boolean }[];
  tab: PreviewTab;
  onTab: (t: PreviewTab) => void;
}) {
  return (
    <div className="guest-pkg-preview-tabs" role="tablist">
      {tabs.map((t) => {
        const Icon = t.icon;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`guest-pkg-preview-tab ${tab === t.id ? 'guest-pkg-preview-tab--active' : ''}`}
            onClick={() => onTab(t.id)}
          >
            <Icon size={13} />
            <span>{t.label}</span>
            <span className={`guest-pkg-preview-dot ${t.on ? 'guest-pkg-preview-dot--on' : ''}`} />
          </button>
        );
      })}
    </div>
  );
}