import { inr } from '@/lib/format';
import type { GuestAppointment } from './customerSalonStorage';

type Props = {
  salonName: string;
  guestLabel: string;
  appointments: GuestAppointment[];
  visitRatings: Record<string, number>;
  onRateVisit?: (appointmentId: string, stars: number) => void;
  onBookNew?: () => void;
};

function isUpcoming(a: GuestAppointment): boolean {
  if (a.startsAt) {
    const endGrace = new Date(a.startsAt).getTime() + 2 * 60 * 60 * 1000;
    if (Date.now() < endGrace && a.status !== 'cancelled' && a.status !== 'completed') {
      return true;
    }
  }
  return ['confirmed', 'pending', 'in-progress'].includes(a.status);
}

function statusLabel(status: string): string {
  const s = status.replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function CustomerSalonVisitsTab({
  salonName,
  guestLabel,
  appointments,
  visitRatings,
  onRateVisit,
  onBookNew,
}: Props) {
  const upcoming = appointments.filter(isUpcoming);
  const past = appointments.filter((a) => !isUpcoming(a));

  return (
    <>
      <div className="csa-visits-head">
        <div>
          <h1>Appointments</h1>
          <p className="csa-visits-sub">VIP check-in, reschedule &amp; past visits</p>
          <p className="csa-muted-copy" style={{ marginTop: 4 }}>
            {salonName} · {guestLabel}
          </p>
        </div>
        {onBookNew ? (
          <button type="button" className="csa-book-new-btn" onClick={onBookNew}>
            + Book New
          </button>
        ) : null}
      </div>

      <p className="csa-section-label csa-section-label-upper">Upcoming</p>
      {upcoming.length === 0 ? (
        <div className="box-card csa-empty-visits">
          <p style={{ fontSize: 13, fontWeight: 700, margin: 0 }}>No upcoming visits</p>
          <p className="csa-muted-copy" style={{ marginTop: 6, fontSize: 12 }}>
            Add services to cart, pick a day &amp; time, then confirm booking.
          </p>
        </div>
      ) : (
        upcoming.map((a) => <VisitCard key={a.id} appointment={a} />)
      )}

      {past.length > 0 ? (
        <>
          <p className="csa-section-label csa-section-label-upper" style={{ marginTop: 18 }}>
            Past visits
          </p>
          {past.map((a) => (
            <VisitCard
              key={a.id}
              appointment={a}
              muted
              rating={visitRatings[a.id] ?? 0}
              onRate={(stars) => onRateVisit?.(a.id, stars)}
            />
          ))}
        </>
      ) : null}
    </>
  );
}

function VisitCard({
  appointment: a,
  muted,
  rating = 0,
  onRate,
}: {
  appointment: GuestAppointment;
  muted?: boolean;
  rating?: number;
  onRate?: (stars: number) => void;
}) {
  const datePart = a.dateLabel ?? a.when.split('·')[0]?.trim() ?? a.when;
  const timePart = a.timeLabel ?? a.when.split('·')[1]?.trim() ?? '';
  const specialist = a.specialist ?? '—';
  const location = a.locationLabel ?? (a.branchName ? `At Salon (${a.branchName})` : 'At Salon');
  const price = a.price != null ? inr(a.price) : null;

  return (
    <div className={`box-card${muted ? ' csa-visit-past' : ''}`}>
      <div className="csa-visit-card-top">
        <span className="mint-badge">● {statusLabel(a.status)}</span>
        {a.refCode ? <span className="csa-visit-ref">{a.refCode}</span> : null}
      </div>
      <h3 className="csa-visit-title">{a.title}</h3>
      <p className="csa-muted-line" style={{ marginTop: 4 }}>
        {datePart}
        {timePart ? ` · ${timePart}` : ''} · {specialist}
      </p>
      {price ? (
        <p className="csa-visit-location">
          {location} · {price}
        </p>
      ) : (
        <p className="csa-visit-location">{location}</p>
      )}
      {muted && onRate ? (
        <div className="csa-visit-rate" style={{ marginTop: 10 }}>
          <p className="csa-muted-copy" style={{ fontSize: 11, marginBottom: 4 }}>
            Rate your visit
          </p>
          <div className="csa-rate-stars" role="group" aria-label="Rate visit">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className="csa-rate-star-btn csa-rate-star-btn--sm"
                style={{ color: rating >= n ? 'var(--star, #E8A317)' : '#D8CFE2' }}
                onClick={() => onRate(n)}
                aria-label={`${n} stars`}
              >
                ★
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}