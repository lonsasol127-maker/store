import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { DAY_NAMES } from './smartLinkGuestModel';
import { useSmartLinkGuestSettingsContext } from './SmartLinkGuestSettingsContext';

export function SmartLinkTimingsPage() {
  const {
    branchId,
    setBranchId,
    branches,
    hours,
    setHours,
    savingHours,
    saveHours,
    loading,
    loadError,
  } = useSmartLinkGuestSettingsContext();

  return (
    <div className="smart-link-page">
      <PageHeader
        title="Opening hours"
        subtitle="Guest cart time slots are generated from these timings (30 min steps)."
      />

      {loading ? (
        <p className="text-sm text-muted py-4">Loading hours…</p>
      ) : loadError ? (
        <p className="text-sm text-hot py-4">{loadError}</p>
      ) : (
        <Card className="p-5 max-w-xl">
          {branches.length > 1 ? (
            <select
              className="inp mb-4 w-full max-w-xs !h-auto py-2 text-sm"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          ) : null}
          <form className="space-y-3" onSubmit={saveHours}>
            {hours.map((h, i) => (
              <div
                key={h.dayOfWeek}
                className="rounded-lg border border-line px-3 py-2 space-y-2 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{DAY_NAMES[h.dayOfWeek]}</span>
                  <label className="flex items-center gap-1.5 text-muted text-[12px]">
                    <input
                      type="checkbox"
                      checked={h.isClosed}
                      onChange={(e) =>
                        setHours((prev) =>
                          prev.map((row, idx) => (idx === i ? { ...row, isClosed: e.target.checked } : row)),
                        )
                      }
                    />
                    Closed
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    className="inp w-full min-w-0 !h-9 py-1.5 text-[13px]"
                    disabled={h.isClosed}
                    value={h.opensAt.slice(0, 5)}
                    onChange={(e) =>
                      setHours((prev) =>
                        prev.map((row, idx) =>
                          idx === i ? { ...row, opensAt: `${e.target.value}:00` } : row,
                        ),
                      )
                    }
                  />
                  <span className="shrink-0 text-muted">–</span>
                  <input
                    type="time"
                    className="inp w-full min-w-0 !h-9 py-1.5 text-[13px]"
                    disabled={h.isClosed}
                    value={h.closesAt.slice(0, 5)}
                    onChange={(e) =>
                      setHours((prev) =>
                        prev.map((row, idx) =>
                          idx === i ? { ...row, closesAt: `${e.target.value}:00` } : row,
                        ),
                      )
                    }
                  />
                </div>
              </div>
            ))}
            <button type="submit" className="btn-primary !h-9 text-sm" disabled={savingHours}>
              {savingHours ? 'Saving…' : 'Save hours'}
            </button>
          </form>
        </Card>
      )}
    </div>
  );
}