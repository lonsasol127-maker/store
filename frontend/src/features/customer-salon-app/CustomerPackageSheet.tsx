import { inr } from '@/lib/format';
import { X } from 'lucide-react';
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

export type ResolvedPackageOption = {
  id: string;
  name: string;
  description?: string;
  price: number;
  mrp?: number;
};

/** Falls back to hero/spotlight offer strips when a package was saved without explicit variants. */
export function resolvePackageOptions(pkg: GuestPackageDto | null): ResolvedPackageOption[] {
  if (!pkg) return [];
  const validVariants = (pkg.variants ?? []).filter(
    (v) => v && (v.name?.trim() || Number(v.price) > 0),
  );
  if (validVariants.length > 0) {
    return validVariants.map((v, i) => ({
      id: v.id || `var-${i}`,
      name: v.name?.trim() || `Option ${i + 1}`,
      description: v.description,
      price: Number(v.price ?? 0),
      mrp: v.mrp,
    }));
  }
  return (pkg.heroOfferLines ?? [])
    .filter((l) => l && (l.label?.trim() || Number(l.priceFrom) > 0))
    .map((l, i) => ({
      id: `offer-${i}`,
      name: l.label?.trim() || `Option ${i + 1}`,
      price: Number(l.priceFrom ?? 0),
    }));
}

type Props = {
  open: boolean;
  pkg: GuestPackageDto | null;
  initialOptionIndex?: number;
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

export function CustomerPackageSheet({
  open,
  pkg,
  initialOptionIndex,
  onClose,
  onAdd,
}: Props) {
  const [variantId, setVariantId] = useState('');
  const [addonNames, setAddonNames] = useState<Set<string>>(new Set());

  const options = useMemo(() => resolvePackageOptions(pkg), [pkg]);

  useEffect(() => {
    if (!open || !pkg) return;
    const idx =
      initialOptionIndex != null && initialOptionIndex >= 0 && initialOptionIndex < options.length
        ? initialOptionIndex
        : 0;
    setVariantId(options[idx]?.id ?? '');
    setAddonNames(new Set());
  }, [open, pkg, options, initialOptionIndex]);

  const variant = useMemo(
    () => options.find((v) => v.id === variantId) ?? options[0] ?? null,
    [options, variantId],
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
        aria-modal="true"
        aria-labelledby="pkg-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="csa-sheet-handle" aria-hidden />
        <button
          type="button"
          className="csa-install-close"
          onClick={onClose}
          aria-label="Close package options"
        >
          <X size={18} />
        </button>

        <h2 id="pkg-sheet-title" className="csa-sheet-title" style={{ paddingRight: 36 }}>
          {pkg.title}
        </h2>
        {pkg.subtitle ? <p className="csa-muted-copy">{pkg.subtitle}</p> : null}

        {pkg.imageUrl ? (
          <div className="pkg-photo-wrap photo-box" style={{ height: 140, borderRadius: 14, marginTop: 10, marginBottom: 12 }}>
            <div className="bg-photo h-full w-full">
              <GuestCatalogThumb imageUrl={pkg.imageUrl} label={pkg.title} />
            </div>
          </div>
        ) : null}

        <p className="text-[12px] font-semibold" style={{ color: 'var(--ink, #2a0a52)' }}>
          Pick one option
        </p>
        <div className="space-y-2 max-h-60 overflow-y-auto mt-2 mb-3">
          {options.length === 0 ? (
            <p className="csa-muted-copy">No package options configured yet.</p>
          ) : (
            options.map((v) => {
              const selected = (variant?.id ?? '') === v.id;
              return (
                <label
                  key={v.id}
                  className="flex gap-2.5 items-start rounded-xl border p-3 cursor-pointer"
                  style={{
                    borderColor: selected ? '#7c2ae8' : 'rgba(75, 19, 142, 0.14)',
                    background: selected ? '#f7f0ff' : '#ffffff',
                  }}
                >
                  <input
                    type="radio"
                    name="pkg-variant"
                    checked={selected}
                    onChange={() => setVariantId(v.id)}
                    className="mt-1 accent-[#7c2ae8]"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="font-semibold text-[13px] block text-[#1b0d2e]">{v.name}</span>
                    {v.description ? <span className="text-[11px] text-muted block mt-0.5">{v.description}</span> : null}
                  </span>
                  <span className="text-right shrink-0">
                    <span className="text-[13px] font-extrabold block text-[#4b138e]">
                      {inr(v.price)}
                    </span>
                    {v.mrp ? (
                      <span className="text-muted font-normal line-through block text-[11px]">{inr(v.mrp)}</span>
                    ) : null}
                  </span>
                </label>
              );
            })
          )}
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
                    className="accent-[#7c2ae8]"
                  />
                  <span className="flex-1">{a.name}</span>
                  <span className="font-semibold">{inr(a.price)}</span>
                </label>
              ))}
            </div>
          </>
        ) : null}

        <button type="button" className="csa-primary-cta" disabled={!variant} onClick={confirm}>
          Add to cart · {inr(total)}
        </button>
      </div>
    </div>
  );
}