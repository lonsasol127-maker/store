import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { PageError, PageLoading } from '@/components/ui/PageState';
import { useTenant } from '@/context/TenantContext';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import {
  DEFAULT_STAFF_ACCESS,
  STAFF_ACCESS_MODULES,
  normalizeStaffAccess,
  type StaffAccessConfig,
  type StaffAccessKey,
} from '@lon-crm/shared';
import { Bell, CalendarDays, Check, LayoutDashboard, Megaphone, MessageCircle, Package, ReceiptIndianRupee, ShieldCheck, Sparkles, UserCog, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';

const MODULE_ICONS: Record<StaffAccessKey, typeof CalendarDays> = {
  calendar: CalendarDays,
  dashboard: LayoutDashboard,
  pos: ReceiptIndianRupee,
  customers: UsersRound,
  staff: UserCog,
  inventory: Package,
  inbox: MessageCircle,
  marketing: Megaphone,
  ai: Sparkles,
};

export function SettingsPage() {
  const { updateStaffAccess } = useTenant();
  const [access, setAccess] = useState<StaffAccessConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void apiFetch('/settings/staff-access')
      .then(async (r) => {
        if (!r.ok) {
          const j = await r.json().catch(() => ({}));
          throw new Error(j?.error?.message ?? 'Could not load staff access settings.');
        }
        return r.json() as Promise<{ staffAccess: StaffAccessConfig }>;
      })
      .then((json) => {
        if (!cancelled) setAccess(normalizeStaffAccess(json.staffAccess));
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!savedNotice) return;
    const t = window.setTimeout(() => setSavedNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [savedNotice]);

  async function savePatch(nextConfig: StaffAccessConfig, label?: string) {
    const prev = access;
    setAccess(nextConfig);
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch('/settings/staff-access', {
        method: 'PATCH',
        body: JSON.stringify({ staffAccess: nextConfig }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        staffAccess?: StaffAccessConfig;
        error?: { message?: string };
      };
      if (!res.ok || !json.staffAccess) {
        if (prev) setAccess(prev);
        setError(json?.error?.message ?? 'Could not save settings.');
        return;
      }
      const saved = normalizeStaffAccess(json.staffAccess);
      setAccess(saved);
      updateStaffAccess(saved);
      invalidateApiCache();
      setSavedNotice(label ?? 'Staff permissions updated.');
    } catch {
      if (prev) setAccess(prev);
      setError('Could not save settings.');
    } finally {
      setSaving(false);
    }
  }

  function toggleKey(key: keyof StaffAccessConfig) {
    if (!access || saving) return;
    const next = { ...access, [key]: !access[key] };
    void savePatch(next);
  }

  function applyPreset(preset: 'calendar_only' | 'default' | 'all') {
    if (saving) return;
    if (preset === 'calendar_only') {
      void savePatch(
        {
          dashboard: false,
          calendar: true,
          pos: false,
          customers: false,
          staff: false,
          inventory: false,
          inbox: false,
          marketing: false,
          ai: false,
          appointmentNotificationsOnly: true,
        },
        'Set Staff to Calendar & appointment notifications only.',
      );
      return;
    }
    if (preset === 'all') {
      void savePatch(
        {
          dashboard: true,
          calendar: true,
          pos: true,
          customers: true,
          staff: true,
          inventory: true,
          inbox: true,
          marketing: true,
          ai: true,
          appointmentNotificationsOnly: false,
        },
        'Enabled all pages for Staff.',
      );
      return;
    }
    void savePatch({ ...DEFAULT_STAFF_ACCESS }, 'Restored default Staff permissions.');
  }

  if (loading) return <PageLoading label="Loading settings…" />;
  if (error && !access) return <PageError>{error}</PageError>;

  const cfg = access ?? DEFAULT_STAFF_ACCESS;
  const enabledCount = STAFF_ACCESS_MODULES.filter((m) => cfg[m.key]).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Choose which pages and notifications Staff (Team) logins can see in LonSa."
        actions={
          savedNotice ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <Check size={14} />
              {savedNotice}
            </span>
          ) : null
        }
      />

      {error ? (
        <p className="text-sm form-alert form-alert-error">{error}</p>
      ) : null}

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-line">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bg-glass border border-line text-sky2 shrink-0">
              <ShieldCheck size={18} />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-ink">
                Staff page visibility ({enabledCount} of {STAFF_ACCESS_MODULES.length} enabled)
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Turn pages ON or OFF for Staff accounts. Disabled pages are hidden from the Staff menu, quick search, and direct URLs.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => applyPreset('calendar_only')}
              className="btn-secondary !h-8 text-xs"
            >
              Calendar &amp; alerts only
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => applyPreset('default')}
              className="btn-ghost !h-8 text-xs"
            >
              Default
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => applyPreset('all')}
              className="btn-ghost !h-8 text-xs"
            >
              Enable all
            </button>
          </div>
        </div>

        <ul className="divide-y divide-line">
          {STAFF_ACCESS_MODULES.map((mod) => {
            const Icon = MODULE_ICONS[mod.key];
            const on = Boolean(cfg[mod.key]);
            return (
              <li
                key={mod.key}
                className="py-3.5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-bg-glass border border-line text-secondary shrink-0">
                    <Icon size={17} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{mod.label}</span>
                      <code className="text-[10.5px] text-muted">{mod.path}</code>
                    </div>
                    <p className="text-xs text-muted mt-0.5">{mod.description}</p>
                  </div>
                </div>

                <AccessToggle
                  checked={on}
                  disabled={saving}
                  label={`Toggle ${mod.label} for Staff`}
                  onToggle={() => toggleKey(mod.key)}
                />
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-bg-glass border border-line text-sky2 shrink-0">
              <Bell size={17} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-ink">
                Appointment notifications only for Staff
              </h3>
              <p className="text-xs text-muted mt-0.5">
                When ON, the Staff notification bell shows upcoming and newly booked appointments only (hides low-stock inventory and new-customer alerts). Live bottom booking popups always remain active.
              </p>
            </div>
          </div>

          <AccessToggle
            checked={Boolean(cfg.appointmentNotificationsOnly)}
            disabled={saving}
            label="Toggle appointment-only notifications for Staff"
            onToggle={() => toggleKey('appointmentNotificationsOnly')}
          />
        </div>
      </Card>
    </div>
  );
}

function AccessToggle({
  checked,
  disabled,
  label,
  onToggle,
}: {
  checked: boolean;
  disabled: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-sky2 disabled:opacity-60 ${
        checked
          ? 'border-[#d13095] bg-gradient-to-r from-[#7c2ae8] to-[#d13095]'
          : 'border-line bg-black/15 dark:bg-white/15'
      }`}
    >
      <span
        className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}
