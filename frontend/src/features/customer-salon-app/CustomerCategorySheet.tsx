import { inr } from '@/lib/format';
import { fetchCategoryServices } from '@/lib/guestApi';
import { GuestCatalogThumb } from './GuestCatalogThumb';
import { CustomerRatingRow } from './CustomerRatingRow';
import { guestServiceRatingMeta } from './guestServiceRatings';
import { useEffect, useState } from 'react';

type Service = {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
  imageUrl?: string | null;
};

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
  onClose: () => void;
  onAdd: (item: { id: string; name: string; price: number }) => void;
};

const categoryServicesCache = new Map<string, Service[]>();

export function CustomerCategorySheet({
  open,
  orgSlug,
  categorySlug,
  categoryLabel,
  subcategories = [],
  onClose,
  onAdd,
}: Props) {
  const hasSubs = subcategories.length > 0;
  const [activeSlug, setActiveSlug] = useState(categorySlug);
  const [services, setServices] = useState<Service[]>([]);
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
        const byId = new Map<string, Service>();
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
        className="csa-category-sheet no-scrollbar"
        role="dialog"
        aria-labelledby="csa-cat-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="csa-sheet-handle" aria-hidden />
        <h2 id="csa-cat-sheet-title" className="csa-sheet-title">
          {activeLabel}
        </h2>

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
          {loading ? 'Loading…' : `${services.length} services from your salon catalog`}
        </p>

        {services.length === 0 && !loading ? (
          <p className="csa-muted-copy">
            No services for this category yet — map a service to this category under Grow → Guest services.
          </p>
        ) : (
          <ul className="csa-cat-service-list">
            {services.map((svc) => (
              <li key={svc.id} className="box-card csa-cat-service-row">
                <div className="csa-cart-thumb photo-box" style={{ width: 64, height: 64 }}>
                  <GuestCatalogThumb imageUrl={svc.imageUrl} label={svc.name} />
                </div>
                <div className="csa-cart-line-body">
                  <strong style={{ fontSize: 13.5 }}>{svc.name}</strong>
                  <CustomerRatingRow
                    {...guestServiceRatingMeta(svc.id)}
                    suffix={`${svc.durationMinutes} min`}
                  />
                  <div className="csa-cart-line-price">{inr(svc.price)}</div>
                </div>
                <button type="button" className="mini-add-btn" onClick={() => onAdd(svc)}>
                  + Add
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}