const APPT_STATUS_API = {
  CONFIRMED: 'confirmed',
  IN_PROGRESS: 'in-progress',
  COMPLETED: 'completed',
  PENDING: 'pending',
  NO_SHOW: 'no-show',
  CANCELLED: 'cancelled',
};

const CAMPAIGN_STATUS_API = {
  DRAFT: 'draft',
  SCHEDULED: 'scheduled',
  SENT: 'sent',
  CANCELLED: 'cancelled',
};

export function appointmentStatusToApi(dbStatus) {
  return APPT_STATUS_API[dbStatus] ?? String(dbStatus).toLowerCase();
}

const APPT_STATUS_DB = {
  confirmed: 'CONFIRMED',
  'in-progress': 'IN_PROGRESS',
  completed: 'COMPLETED',
  pending: 'PENDING',
  'no-show': 'NO_SHOW',
  cancelled: 'CANCELLED',
};

export function appointmentStatusToDb(apiStatus) {
  const key = String(apiStatus ?? '').toLowerCase();
  return APPT_STATUS_DB[key] ?? 'PENDING';
}

function istCalendarDate(dayOffset = 0) {
  const istNow = new Date(Date.now() + 330 * 60_000 + Number(dayOffset) * 86_400_000);
  const y = istNow.getUTCFullYear();
  const m = String(istNow.getUTCMonth() + 1).padStart(2, '0');
  const d = String(istNow.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Local IST calendar day [start, end) as ISO strings for DB filtering. */
export function istDayBounds(dayOffset = 0) {
  const dateStr = istCalendarDate(dayOffset);
  const nextStr = istCalendarDate(Number(dayOffset) + 1);
  return {
    from: new Date(`${dateStr}T00:00:00+05:30`).toISOString(),
    to: new Date(`${nextStr}T00:00:00+05:30`).toISOString(),
    date: new Date(`${dateStr}T00:00:00+05:30`),
  };
}

/** Decimal hour of day in IST → ISO timestamp on dayOffset. */
export function slotToStartsAtIso(dayOffset, startHour) {
  const dateStr = istCalendarDate(dayOffset);
  const totalMins = Math.round(Number(startHour) * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  const hh = String(h).padStart(2, '0');
  const mi = String(m).padStart(2, '0');
  return new Date(`${dateStr}T${hh}:${mi}:00+05:30`).toISOString();
}

export function campaignStatusToApi(dbStatus) {
  return CAMPAIGN_STATUS_API[dbStatus] ?? String(dbStatus).toLowerCase();
}

/** Decimal hours since midnight in Asia/Kolkata for calendar grid */
export function startsAtToSlot(startsAt) {
  const d = new Date(startsAt);
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(d);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return hour + minute / 60;
}

export function daysSince(iso) {
  if (!iso) return null;
  const ms = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(ms / (24 * 60 * 60 * 1000)));
}

export function mapCustomerRow(row, branchName) {
  return {
    id: row.id,
    name: row.full_name,
    phone: row.phone,
    email: row.email ?? undefined,
    visits: row.visit_count,
    spend: row.lifetime_spend,
    lastVisitDays: daysSince(row.last_visit_at),
    tier: row.tier,
    branch: branchName ?? '—',
    favourite: row.favourite_item ?? '—',
  };
}