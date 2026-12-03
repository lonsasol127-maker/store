import { inr } from '@/lib/format';
import { Clock, MapPin, ShoppingBag, Sparkles, X } from 'lucide-react';
import { CustomerRatingRow } from './CustomerRatingRow';
import { GuestCatalogThumb } from './GuestCatalogThumb';
import { guestServiceRatingMeta } from './guestServiceRatings';

export type GuestServiceDetail = {
  id: string;
  name: string;
  price: number;
  durationMinutes?: number;
  imageUrl?: string | null;
  category?: string | null;
  guestCategorySlug?: string | null;
};

/** Interactive + Add button or − qty + stepper for any catalog service card or row. */
export function GuestServiceAction({
  qty,
  serviceName,
  onAdd,
  onUpdateQty,
}: {
  qty: number;
  serviceName: string;
  onAdd: () => void;
  onUpdateQty: (delta: number) => void;
}) {
  if (qty > 0) {
    return (
      <div className="mini-stepper" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="mini-stepper-btn"
          aria-label={`Decrease ${serviceName} quantity`}
          onClick={() => onUpdateQty(-1)}
        >
          −
        </button>
        <span className="mini-stepper-qty">{qty}</span>
        <button
          type="button"
          className="mini-stepper-btn"
          aria-label={`Increase ${serviceName} quantity`}
          onClick={() => onUpdateQty(1)}
        >
          +
        </button>
      </div>
    );
  }
  return (
    <button
      type="button"
      className="mini-add-btn"
      onClick={(e) => {
        e.stopPropagation();
        onAdd();
      }}
    >
      + Add
    </button>
  );
}

/** Selectable catalog service row shared by category and search sheets. */
export function GuestServiceRow({
  service,
  qty,
  onOpen,
  onAdd,
  onUpdateQty,
}: {
  service: GuestServiceDetail;
  qty: number;
  onOpen: () => void;
  onAdd: () => void;
  onUpdateQty: (delta: number) => void;
}) {
  const duration = service.durationMinutes ?? 30;
  return (
    <li
      className="box-card csa-cat-service-row csa-cat-service-row--clickable"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="csa-cart-thumb photo-box" style={{ width: 64, height: 64 }}>
        <GuestCatalogThumb imageUrl={service.imageUrl} label={service.name} />
      </div>
      <div className="csa-cart-line-body">
        <strong style={{ fontSize: 13.5 }}>{service.name}</strong>
        <CustomerRatingRow {...guestServiceRatingMeta(service.id)} suffix={`${duration} min`} />
        <div className="csa-cart-line-price">{inr(service.price)}</div>
      </div>
      <GuestServiceAction
        qty={qty}
        serviceName={service.name}
        onAdd={onAdd}
        onUpdateQty={onUpdateQty}
      />
    </li>
  );
}

/** Sticky cart summary CTA displayed inside catalog sheets once items are in cart. */
export function GuestSheetCartBar({
  cartCount,
  cartSubtotal,
  onViewCart,
}: {
  cartCount: number;
  cartSubtotal: number;
  onViewCart: () => void;
}) {
  if (cartCount <= 0) return null;
  return (
    <div className="csa-sheet-cart-bar">
      <div className="csa-sheet-cart-meta">
        <span>
          {cartCount} {cartCount === 1 ? 'service' : 'services'} added
        </span>
        <strong>{inr(cartSubtotal)}</strong>
      </div>
      <button type="button" className="csa-sheet-cart-btn" onClick={onViewCart}>
        <ShoppingBag size={15} />
        View Cart
      </button>
    </div>
  );
}

type Props = {
  open: boolean;
  service: GuestServiceDetail | null;
  branchName: string;
  qty: number;
  onClose: () => void;
  onAdd: (service: GuestServiceDetail) => void;
  onUpdateQty: (id: string, delta: number) => void;
  onViewCart: () => void;
};

/** Bottom-sheet detail modal opened when tapping any salon service card or list item. */
export function CustomerServiceSheet({
  open,
  service,
  branchName,
  qty,
  onClose,
  onAdd,
  onUpdateQty,
  onViewCart,
}: Props) {
  if (!open || !service) return null;

  const duration = service.durationMinutes ?? 30;
  const ratingMeta = guestServiceRatingMeta(service.id);

  return (
    <div className="csa-sheet-backdrop csa-sheet-backdrop--top" role="presentation" onClick={onClose}>
      <div
        className="csa-category-sheet csa-service-detail-sheet no-scrollbar"
        role="dialog"
        aria-modal="true"
        aria-labelledby="csa-svc-detail-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="csa-sheet-handle" aria-hidden />
        <button
          type="button"
          className="csa-install-close"
          onClick={onClose}
          aria-label="Close service details"
        >
          <X size={18} />
        </button>

        <div className="csa-service-hero photo-box">
          <GuestCatalogThumb imageUrl={service.imageUrl} label={service.name} />
          {service.category ? <span className="csa-service-cat-pill">{service.category}</span> : null}
        </div>

        <h2 id="csa-svc-detail-title" className="csa-sheet-title" style={{ marginTop: 14 }}>
          {service.name}
        </h2>

        <div style={{ marginTop: 6 }}>
          <CustomerRatingRow
            rating={ratingMeta.rating}
            reviews={ratingMeta.reviews}
            suffix={`${duration} min session`}
          />
        </div>

        <div className="csa-service-price-row">
          <strong className="csa-service-price">{inr(service.price)}</strong>
          <span className="mint-badge">Instant booking</span>
        </div>

        <div className="box-card csa-service-info-box">
          <div className="csa-service-info-item">
            <Clock size={15} />
            <span>Approx. duration: {duration} minutes</span>
          </div>
          <div className="csa-service-info-item">
            <MapPin size={15} />
            <span>Performed at {branchName} salon</span>
          </div>
          <div className="csa-service-info-item">
            <Sparkles size={15} />
            <span>Select your preferred specialist and IST slot in Cart</span>
          </div>
        </div>

        {qty > 0 ? (
          <div className="csa-service-detail-actions">
            <div className="csa-qty-stepper-lg">
              <button
                type="button"
                aria-label={`Remove one ${service.name}`}
                onClick={() => onUpdateQty(service.id, -1)}
              >
                −
              </button>
              <span>{qty} in cart</span>
              <button
                type="button"
                aria-label={`Add one more ${service.name}`}
                onClick={() => onUpdateQty(service.id, 1)}
              >
                +
              </button>
            </div>
            <button type="button" className="csa-primary-cta csa-service-cart-cta" onClick={onViewCart}>
              <ShoppingBag size={16} />
              View Cart · {inr(service.price * qty)}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="csa-primary-cta"
            onClick={() => onAdd(service)}
          >
            Add to Cart · {inr(service.price)}
          </button>
        )}
      </div>
    </div>
  );
}
