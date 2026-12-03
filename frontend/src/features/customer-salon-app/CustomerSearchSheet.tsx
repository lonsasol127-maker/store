import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  GuestServiceRow,
  GuestSheetCartBar,
  type GuestServiceDetail,
} from './CustomerServiceSheet';

type Props = {
  open: boolean;
  services: GuestServiceDetail[];
  cartQtyById: Record<string, number>;
  cartCount: number;
  cartSubtotal: number;
  onClose: () => void;
  onAdd: (service: GuestServiceDetail) => void;
  onUpdateQty: (id: string, delta: number) => void;
  onOpenService: (service: GuestServiceDetail) => void;
  onViewCart: () => void;
};

/** Search sheet for quickly finding and adding salon services by name or category. */
export function CustomerSearchSheet({
  open,
  services,
  cartQtyById,
  cartCount,
  cartSubtotal,
  onClose,
  onAdd,
  onUpdateQty,
  onOpenService,
  onViewCart,
}: Props) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.category ?? '').toLowerCase().includes(q),
    );
  }, [services, query]);

  if (!open) return null;

  return (
    <div className="csa-sheet-backdrop" role="presentation" onClick={onClose}>
      <div
        className="csa-category-sheet csa-category-sheet--with-bar no-scrollbar"
        role="dialog"
        aria-modal="true"
        aria-labelledby="csa-search-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="csa-sheet-handle" aria-hidden />
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 id="csa-search-sheet-title" className="csa-sheet-title">
            Search services
          </h2>
          <button
            type="button"
            className="csa-install-close"
            style={{ position: 'static' }}
            onClick={onClose}
            aria-label="Close search"
          >
            <X size={18} />
          </button>
        </div>

        <div className="csa-search-input-wrap">
          <Search size={16} color="#6e5d82" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search facials, makeup, hair, spa…"
            className="csa-search-field"
          />
        </div>

        <p className="csa-muted-copy" style={{ marginTop: 10, marginBottom: 12 }}>
          {filtered.length} {filtered.length === 1 ? 'service' : 'services'} available — tap any item for details
        </p>

        {filtered.length === 0 ? (
          <p className="csa-muted-copy">No services match “{query}”.</p>
        ) : (
          <ul className="csa-cat-service-list">
            {filtered.map((svc) => (
              <GuestServiceRow
                key={svc.id}
                service={svc}
                qty={cartQtyById[svc.id] ?? 0}
                onOpen={() => onOpenService(svc)}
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
