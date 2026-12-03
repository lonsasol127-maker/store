import { fetchCategoryServices } from '@/lib/guestApi';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  GuestServiceRow,
  GuestSheetCartBar,
  type GuestServiceDetail,
} from './CustomerServiceSheet';

type Subcategory = {
  slug: string;
  label: string;
};

type Props = {
  open: boolean;
  orgSlug: string;
  categorySlug: string;
  categoryLabel: string;
  subcategories?: Subcategory[];
  cartQtyById: Record<string, number>;
  cartCount: number;
  cartSubtotal: number;
  onClose: () => void;
  onAdd: (item: GuestServiceDetail) => void;
  onUpdateQty: (id: string, delta: number) => void;
  onOpenService: (item: GuestServiceDetail) => void;
  onViewCart: () => void;
};

const categoryServicesCache = new Map<string, GuestServiceDetail[]>();

export function CustomerCategorySheet({
  open,
  orgSlug,
  categorySlug,
  categoryLabel,
  subcategories = [],
  cartQtyById,
  cartCount,
  cartSubtotal,
  onClose,
  onAdd,
  onUpdateQty,
  onOpenService,
  onViewCart,
}: Props) {
  const hasSubs = subcategories.length > 0;
  const [activeSlug, setActiveSlug] = useState(categorySlug);
  const [services, setServices] = useState<GuestServiceDetail[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) setActiveSlug(categorySlug);
  }, [open, categorySlug]);

  useEffect(() => {
    if (!open || !activeSlug) return;
    const cacheKey = `${orgSlug}:${activeSlug}`;
    const cached = categoryServicesCache.get(cacheKey);
    if (cached) {
      setServices(cached);
      setLoading(false);
      return;
    }
    setLoading(true);
    const slugs =
      activeSlug === categorySlug && hasSubs
        ? [categorySlug, ...subcategories.map((s) => s.slug)]
        : [activeSlug];
    void Promise.all(slugs.map((slug) => fetchCategoryServices(orgSlug, slug)))
      .then((results) => {
        const byId = new Map<string, GuestServiceDetail>();
        for (const r of results) {
          for (const svc of r.services) byId.set(svc.id, svc);
        }
        const list = [...byId.values()];
        categoryServicesCache.set(cacheKey, list);
        setServices(list);
      })
      .catch(() => setServices([]))
      .finally(() => setLoading(false));
  }, [open, orgSlug, activeSlug, categorySlug, hasSubs, subcategories]);

  if (!open) return null;

  const activeLabel =
    activeSlug === categorySlug
      ? categoryLabel
      : subcategories.find((s) => s.slug === activeSlug)?.label ?? categoryLabel;

  return (
    <div className="csa-sheet-backdrop" role="presentation" onClick={onClose}>
      <div
        className={`csa-category-sheet no-scrollbar${cartCount > 0 ? ' csa-category-sheet--with-bar' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="csa-cat-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="csa-sheet-handle" aria-hidden />
        <div className="flex items-start justify-between gap-2">
          <h2 id="csa-cat-sheet-title" className="csa-sheet-title">
            {activeLabel}
          </h2>
          <button
            type="button"
            className="csa-install-close"
            style={{ position: 'static', flexShrink: 0 }}
            onClick={onClose}
            aria-label={`Close ${activeLabel}`}
          >
            <X size={18} />
          </button>
        </div>

        {hasSubs ? (
          <div className="flex flex-wrap gap-2 mb-3" role="tablist" aria-label="Subcategories">
            <button
              type="button"
              className={`csa-pill-btn ${activeSlug === categorySlug ? 'active' : ''}`}
              onClick={() => setActiveSlug(categorySlug)}
            >
              All
            </button>
            {subcategories.map((sub) => (
              <button
                key={sub.slug}
                type="button"
                className={`csa-pill-btn ${activeSlug === sub.slug ? 'active' : ''}`}
                onClick={() => setActiveSlug(sub.slug)}
              >
                {sub.label}
              </button>
            ))}
          </div>
        ) : null}

        <p className="csa-muted-copy" style={{ marginTop: 4, marginBottom: 12 }}>
          {loading ? 'Loading…' : `${services.length} services — tap any item for details`}
        </p>

        {services.length === 0 && !loading ? (
          <p className="csa-muted-copy">
            No services for this category yet — map a service to this category under Grow → Guest services.
          </p>
        ) : (
          <ul className="csa-cat-service-list">
            {services.map((svc) => (
              <GuestServiceRow
                key={svc.id}
                service={{ ...svc, category: svc.category ?? activeLabel }}
                qty={cartQtyById[svc.id] ?? 0}
                onOpen={() => onOpenService({ ...svc, category: svc.category ?? activeLabel })}
                onAdd={() => onAdd(svc)}
                onUpdateQty={(delta) => onUpdateQty(svc.id, delta)}
              />
            ))}
          </ul>
        )}

        <GuestSheetCartBar
          cartCount={cartCount}
          cartSubtotal={cartSubtotal}
          onViewCart={onViewCart}
        />
      </div>
    </div>
  );
}