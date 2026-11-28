import { inr } from '@/lib/format';
import type { CartLine } from './customerSalonStorage';
import type { GuestCartSchedule } from './customerSalonSchedule';
import type { GuestSlotGroup } from '@/lib/guestApi';
import { guestDayOptions, scheduleSummary } from './customerSalonSchedule';
import { GuestCatalogThumb } from './GuestCatalogThumb';

type Stylist = { id: string; name: string };

type Props = {
  salonName: string;
  branchName: string;
  cart: CartLine[];
  schedule: GuestCartSchedule;
  stylists: Stylist[];
  slotGroups: GuestSlotGroup[];
  slotsClosed: boolean;
  slotsLoading: boolean;
  booking: boolean;
  onScheduleChange: (patch: Partial<GuestCartSchedule>) => void;
  onConfirm: () => void;
};

export function CustomerSalonCartTab({
  salonName,
  branchName,
  cart,
  schedule,
  stylists,
  slotGroups,
  slotsClosed,
  slotsLoading,
  booking,
  onScheduleChange,
  onConfirm,
}: Props) {
  const subtotal = cart.reduce((sum, line) => sum + line.price * line.qty, 0);
  const itemCount = cart.reduce((sum, line) => sum + line.qty, 0);
  const specialistName =
    schedule.staffMemberId
      ? stylists.find((s) => s.id === schedule.staffMemberId)?.name
      : 'Any Specialist';

  if (cart.length === 0) {
    return (
      <>
        <div className="csa-page-head">
          <h1>Your cart</h1>
          <p>{branchName}</p>
        </div>
        <p className="csa-muted-copy">Cart is empty.</p>
      </>
    );
  }

  return (
    <>
      <div className="csa-page-head">
        <h1>Your cart</h1>
        <p>
          {salonName} · {branchName}
        </p>
      </div>

      <div className="csa-cart-schedule-banner">
        <span className="csa-cart-schedule-kicker">Your visit</span>
        <strong>{scheduleSummary(schedule, specialistName)}</strong>
        <span className="csa-muted-copy" style={{ fontSize: 11.5 }}>
          At Salon · IST
        </span>
      </div>

      {cart.map((line) => (
        <div key={line.id} className="box-card csa-cart-line-card">
          <div className="csa-cart-row">
            <div className="csa-cart-thumb photo-box">
              <GuestCatalogThumb imageUrl={line.imageUrl} label={line.name} />
            </div>
            <div className="csa-cart-line-body">
              <strong>{line.name}</strong>
              <div className="csa-muted-line">Qty {line.qty} · ~45 mins</div>
              <div className="csa-cart-line-price">{inr(line.price * line.qty)}</div>
            </div>
          </div>
        </div>
      ))}

      <p className="csa-section-label">Preferred specialist</p>
      <div className="chip-row no-scrollbar">
        <button
          type="button"
          className={`chip${!schedule.staffMemberId ? ' active' : ''}`}
          onClick={() => onScheduleChange({ staffMemberId: '' })}
        >
          Any Specialist <span style={{ opacity: 0.85, fontSize: 10.5 }}>★4.9</span>
        </button>
        {stylists.map((sp) => (
          <button
            key={sp.id}
            type="button"
            className={`chip${schedule.staffMemberId === sp.id ? ' active' : ''}`}
            onClick={() => onScheduleChange({ staffMemberId: sp.id })}
          >
            {sp.name}
          </button>
        ))}
      </div>

      <p className="csa-section-label">Select day</p>
      <div className="chip-row no-scrollbar">
        {guestDayOptions(6).map((d) => (
          <button
            key={d.offset}
            type="button"
            className={`chip${schedule.dayOffset === d.offset ? ' active' : ''}`}
            onClick={() => onScheduleChange({ dayOffset: d.offset })}
          >
            {d.label}
          </button>
        ))}
      </div>

      <p className="csa-section-label">IST time slot</p>
      {slotsLoading ? (
        <p className="csa-muted-copy">Loading open slots…</p>
      ) : slotsClosed ? (
        <p className="csa-muted-copy">Salon closed this day — pick another day.</p>
      ) : slotGroups.length === 0 ? (
        <p className="csa-muted-copy">No open slots left — try another day or specialist.</p>
      ) : (
        slotGroups.map((group) => (
          <div key={group.label} style={{ marginBottom: 10 }}>
            <div className="csa-slot-group-label">{group.label}</div>
            <div className="csa-slot-wrap">
              {group.slots.map((slot) => (
                <button
                  key={slot.startsAt}
                  type="button"
                  className={`chip${Math.abs(schedule.slot - slot.value) < 0.02 ? ' active' : ''}`}
                  onClick={() => onScheduleChange({ slot: slot.value })}
                >
                  {slot.label}
                </button>
              ))}
            </div>
          </div>
        ))
      )}

      <div className="box-card csa-cart-totals">
        <div className="csa-cart-total-row">
          <span className="csa-muted-copy">Subtotal ({itemCount} items)</span>
          <strong>{inr(subtotal)}</strong>
        </div>
        <div className="csa-cart-total-row csa-cart-total-grand">
          <span>Grand total</span>
          <span className="csa-cart-grand-amt">{inr(subtotal)}</span>
        </div>
      </div>

      <button type="button" className="csa-primary-cta" onClick={onConfirm} disabled={booking}>
        {booking ? 'Booking…' : `Confirm booking (${inr(subtotal)})`}
      </button>
    </>
  );
}