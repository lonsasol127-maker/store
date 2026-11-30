import { inr } from '@/lib/format';
import { GuestCatalogThumb } from './GuestCatalogThumb';
import { useEffect, useMemo, useState } from 'react';

export type GuestPackageDto = {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string | null;
  discountLabel?: string;
  durationMinutes?: number;
  isActive?: boolean;
  showInHero?: boolean;
  showInSpotlight?: boolean;
  heroBadgeText?: string | null;
  heroOfferLines?: { label: string; priceFrom: number }[];
  variants: {
    id: string;
    name: string;
    description?: string;
    price: number;
    mrp?: number;
  }[];
  addons: { name: string; price: number }[];
};

type Props = {
  open: boolean;
  pkg: GuestPackageDto | null;
  onClose: () => void;
  onAdd: (line: {
    id: string;
    name: string;
    price: number;
    imageUrl?: string | null;
    durationMinutes: number;
    packageRefId: string;
  }) => void;
};

export function CustomerPackageSheet({ open, pkg, onClose, onAdd }: Props) {
  const [variantId, setVariantId] = useState('');
  const [addonNames, setAddonNames] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (open && pkg?.variants[0]) setVariantId(pkg.variants[0].id);
    if (open) setAddonNames(new Set());
  }, [open, pkg]);

  const variant = useMemo(
    () => pkg?.variants.find((v) => v.id === variantId) ?? pkg?.variants[0] ?? null,
    [pkg, variantId],
  );

  if (!open || !pkg) return null;

  const pkgData = pkg;

  const addonTotal = pkgData.addons
    .filter((a) => addonNames.has(a.name))
    .reduce((s, a) => s + a.price, 0);
  const total = (variant?.price ?? 0) + addonTotal;

  function toggleAddon(name: string) {
    setAddonNames((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  function confirm() {
    if (!variant) return;
    const addonLabel = pkgData.addons
      .filter((a) => addonNames.has(a.name))
      .map((a) => a.name)
      .join(', ');
    const name = addonLabel
      ? `${pkgData.title} — ${variant.name} (+ ${addonLabel})`
      : `${pkgData.title} — ${variant.name}`;
    onAdd({
      id: `pkg:${pkgData.id}:${variant.id}`,
      name,
      price: total,
      imageUrl: pkgData.imageUrl,
      durationMinutes: pkgData.durationMinutes ?? 60,
      packageRefId: pkgData.id,
    });
    onClose();
  }

  return (
    <div className="csa-sheet-backdrop" role="presentation" onClick={onClose}>
      <div
        className="csa-category-sheet no-scrollbar"
        role="dialog"
        aria-labelledby="pkg-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="csa-sheet-handle" aria-hidden />
        <h2 id="pkg-sheet-title" className="csa-sheet-title">
          {pkg.title}
        </h2>
        {pkg.subtitle ? <p className="csa-muted-copy">{pkg.subtitle}</p> : null}

        {pkg.imageUrl ? (
          <div className="pkg-photo-wrap photo-box" style={{ height: 140, borderRadius: 14, marginBottom: 12 }}>
            <div className="bg-photo h-full w-full">
              <GuestCatalogThumb imageUrl={pkg.imageUrl} label={pkg.title} />
            </div>
          </div>
        ) : null}

        <p className="text-[12px] font-semibold" style={{ color: 'var(--ink, #2a0a52)' }}>
          Pick one option
        </p>
        <div className="space-y-2 max-h-40 overflow-y-auto mt-2 mb-3">
          {pkg.variants.map((v) => (
            <label
              key={v.id}
              className="flex gap-2 items-start rounded-lg border p-3 cursor-pointer"
              style={{ borderColor: variantId === v.id ? '#7c2ae8' : 'rgba(0,0,0,0.08)' }}
            >
              <input
                type="radio"
                name="pkg-variant"
                checked={variantId === v.id}
                onChange={() => setVariantId(v.id)}
                className="mt-1"
              />
              <span className="flex-1">
                <span className="font-semibold text-[13px] block">{v.name}</span>
                {v.description ? <span className="text-[11px] text-muted block mt-0.5">{v.description}</span> : null}
                <span className="text-[12px] font-bold mt-1 block">
                  {inr(v.price)}
                  {v.mrp ? (
                    <span className="text-muted font-normal line-through ml-2 text-[11px]">{inr(v.mrp)}</span>
                  ) : null}
                </span>
              </span>
            </label>
          ))}
        </div>

        {pkg.addons.length > 0 ? (
          <>
            <p className="text-[12px] font-semibold" style={{ color: 'var(--ink, #2a0a52)' }}>
              Add-ons
            </p>
            <div className="space-y-2 mb-3">
              {pkg.addons.map((a) => (
                <label key={a.name} className="flex items-center gap-2 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addonNames.has(a.name)}
                    onChange={() => toggleAddon(a.name)}
                  />
                  <span className="flex-1">{a.name}</span>
                  <span className="font-semibold">{inr(a.price)}</span>
                </label>
              ))}
            </div>
          </>
        ) : null}

        <button type="button" className="btn-customise w-full" disabled={!variant} onClick={confirm}>
          Add to cart · {inr(total)}
        </button>
      </div>
    </div>
  );
}