import { Card } from '@/components/Card';
import { GuestImageField } from '@/components/GuestImageField';
import { PageHeader } from '@/components/PageHeader';
import { useTenant } from '@/context/TenantContext';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { buildSalonCustomerUrl } from '@/lib/customerAppLink';
import { inr } from '@/lib/format';
import { Gift, Layers, LayoutTemplate, Plus, Sparkles, Trash2 } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import '@/features/customer-salon-app/customer-salon-home.css';
import { GuestPackageAdminPreview } from './GuestPackageAdminPreview';
import {
  emptyGuestPackage,
  type GuestPackageAddon,
  type GuestPackageHeroOffer,
  type GuestPackageRow,
  type GuestPackageVariant,
} from './guestPackageTypes';

type PreviewTab = 'hero' | 'spotlight' | 'shelf';

function newVariantId() {
  return `v-${crypto.randomUUID().slice(0, 8)}`;
}

function placementChips(p: GuestPackageRow) {
  const chips: { key: string; label: string; cls: string }[] = [];
  if (p.showInHero) chips.push({ key: 'hero', label: 'Hero', cls: 'guest-pkg-chip--hero' });
  if (p.showInSpotlight) chips.push({ key: 'spot', label: 'Spotlight', cls: 'guest-pkg-chip--spot' });
  if (p.isActive) chips.push({ key: 'shelf', label: 'Shelf', cls: 'guest-pkg-chip--shelf' });
  return chips;
}

export function GuestPackagesPage() {
  const { orgSlug } = useTenant();
  const guestUrl = orgSlug ? buildSalonCustomerUrl(orgSlug) : null;

  const [packages, setPackages] = useState<GuestPackageRow[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [mode, setMode] = useState<'new' | 'edit'>('new');
  const [draft, setDraft] = useState<GuestPackageRow>(() => emptyGuestPackage(0));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('spotlight');

  const showBlankForm = useCallback(() => {
    setMode('new');
    setSelectedIdx(-1);
    setDraft(emptyGuestPackage(packages.length));
  }, [packages.length]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiFetch('/guest/settings');
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError('Run migration 016 in Supabase, then refresh.');
      setPackages([]);
      setMode('new');
      setDraft(emptyGuestPackage(0));
      setSelectedIdx(-1);
      return;
    }
    const rows = (json.guestPackages ?? []) as GuestPackageRow[];
    setPackages(rows);
    setMode('new');
    setSelectedIdx(-1);
    setDraft(emptyGuestPackage(rows.length));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const current = mode === 'new' ? draft : packages[selectedIdx] ?? null;

  function patchSelected(patch: Partial<GuestPackageRow>) {
    if (mode === 'new') {
      setDraft((d) => ({ ...d, ...patch }));
      return;
    }
    if (selectedIdx < 0) return;
    setPackages((prev) => prev.map((p, i) => (i === selectedIdx ? { ...p, ...patch } : p)));
  }

  function addPackage() {
    showBlankForm();
    setPreviewTab('spotlight');
  }

  function selectPackage(idx: number) {
    setMode('edit');
    setSelectedIdx(idx);
    const p = packages[idx];
    if (p?.showInSpotlight) setPreviewTab('spotlight');
    else if (p?.showInHero) setPreviewTab('hero');
    else setPreviewTab('shelf');
  }

  function removePackage(idx: number) {
    if (!window.confirm('Delete this package from the guest app?')) return;
    setPackages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setMode('new');
      setSelectedIdx(-1);
      setDraft(emptyGuestPackage(next.length));
      return next;
    });
  }

  async function saveAll(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    const normalizeSavedPackage = (p: GuestPackageRow, sortOrder: number): GuestPackageRow => {
      if (p.variants.length === 0 && p.heroOfferLines.length > 0) {
        return {
          ...p,
          sortOrder,
          variants: p.heroOfferLines.map((l, idx) => ({
            id: `offer-${idx}`,
            name: l.label,
            price: Number(l.priceFrom) || 0,
          })),
        };
      }
      return { ...p, sortOrder };
    };

    const savedRows = packages.filter((p) => p.title.trim());
    let payload = savedRows.map((p, i) => normalizeSavedPackage(p, i));

    if (mode === 'new' && draft.title.trim()) {
      payload = [...payload, normalizeSavedPackage(draft, payload.length)];
    } else if (mode === 'edit' && selectedIdx >= 0) {
      payload = packages
        .map((p, i) => normalizeSavedPackage(p, i))
        .filter((p) => p.title.trim());
    }

    if (payload.length === 0) {
      setSaving(false);
      setError('Add a package title before saving.');
      return;
    }

    const res = await apiFetch('/guest/packages', {
      method: 'PUT',
      body: JSON.stringify({ packages: payload }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Could not save packages.');
      return;
    }
    invalidateApiCache();
    const saved = (json.packages ?? payload) as GuestPackageRow[];
    setPackages(saved);
    setMessage('Saved — open the guest link (preview on the right) to confirm.');
    setMode('new');
    setSelectedIdx(-1);
    setDraft(emptyGuestPackage(saved.length));
  }

  function addVariant() {
    if (!current) return;
    const v: GuestPackageVariant = {
      id: newVariantId(),
      name: 'Option name',
      description: '',
      price: 799,
      mrp: 999,
    };
    patchSelected({ variants: [...current.variants, v] });
  }

  function updateVariant(idx: number, patch: Partial<GuestPackageVariant>) {
    if (!current) return;
    patchSelected({
      variants: current.variants.map((v, i) => (i === idx ? { ...v, ...patch } : v)),
    });
  }

  function removeVariant(idx: number) {
    if (!current) return;
    patchSelected({ variants: current.variants.filter((_, i) => i !== idx) });
  }

  function addAddon() {
    if (!current) return;
    const a: GuestPackageAddon = { name: 'Add-on', price: 99 };
    patchSelected({ addons: [...current.addons, a] });
  }

  function updateAddon(idx: number, patch: Partial<GuestPackageAddon>) {
    if (!current) return;
    patchSelected({
      addons: current.addons.map((a, i) => (i === idx ? { ...a, ...patch } : a)),
    });
  }

  function addHeroOffer() {
    if (!current) return;
    const line: GuestPackageHeroOffer = { label: 'Full Arms + Underarms + Half Legs Wax', priceFrom: 799 };
    patchSelected({ heroOfferLines: [...current.heroOfferLines, line] });
  }

  function togglePlacement(
    key: 'isActive' | 'showInHero' | 'showInSpotlight',
    next: boolean,
    preview: PreviewTab,
  ) {
    patchSelected({ [key]: next });
    if (next) setPreviewTab(preview);
  }

  return (
    <div className="smart-link-page">
      <PageHeader
        title="Guest packages"
        subtitle="Build combo offers like the Hair Lounge demo: white price strips on hero & spotlight slides, plus a Packages shelf row with Customise."
      />

      {error ? <p className="text-sm text-hot mb-3">{error}</p> : null}
      {message ? <p className="text-sm font-semibold text-sky2 mb-3">{message}</p> : null}

      {loading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (
        <form onSubmit={(e) => void saveAll(e)}>
          <div className="smart-link-triple">
            <aside className="smart-link-aside smart-link-aside--banners">
              <Card className="smart-link-aside-card p-3">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="smart-link-aside-title">Your packages</h2>
                  <button type="button" className="btn-secondary !h-8 text-xs gap-1" onClick={addPackage}>
                    <Plus size={14} />
                    Add
                  </button>
                </div>
                <ul className="space-y-1 max-h-[min(70vh,520px)] overflow-y-auto">
                  <li>
                    <button
                      type="button"
                      className={`w-full text-left rounded-lg px-3 py-2 text-[13px] border ${
                        mode === 'new'
                          ? 'border-sky2 bg-bg-glass font-semibold text-ink'
                          : 'border-transparent text-muted hover:bg-bg-glass'
                      }`}
                      onClick={addPackage}
                    >
                      + New package
                    </button>
                  </li>
                  {packages.length === 0 ? (
                    <li className="text-[12px] text-muted px-2 py-3">No saved packages yet — start with New package.</li>
                  ) : (
                    packages.map((p, i) => (
                      <li key={p.id ?? i}>
                        <button
                          type="button"
                          className={`w-full text-left rounded-lg px-2 py-2 text-[13px] border ${
                            mode === 'edit' && i === selectedIdx
                              ? 'border-sky2 bg-bg-glass font-semibold text-ink'
                              : 'border-transparent text-muted hover:bg-bg-glass'
                          }`}
                          onClick={() => selectPackage(i)}
                        >
                          <span className="guest-pkg-list-btn">
                            {p.imageUrl ? (
                              <img src={p.imageUrl} alt="" className="guest-pkg-list-thumb" />
                            ) : (
                              <span className="guest-pkg-list-thumb guest-pkg-list-thumb--empty" />
                            )}
                            <span className="guest-pkg-list-meta">
                              <span className="guest-pkg-list-title">
                                {p.title.trim() || '(Untitled package)'}
                              </span>
                              <span className="guest-pkg-chips">
                                {placementChips(p).map((c) => (
                                  <span key={c.key} className={`guest-pkg-chip ${c.cls}`}>
                                    {c.label}
                                  </span>
                                ))}
                              </span>
                            </span>
                          </span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </Card>
            </aside>

            <div className="smart-link-triple-main min-w-0">
              {current ? (
                <Card className="p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="text-[15px] font-semibold text-ink flex items-center gap-2">
                      <Gift size={18} />
                      {mode === 'new' ? 'New package' : 'Package details'}
                    </h2>
                    {mode === 'edit' && selectedIdx >= 0 ? (
                      <button
                        type="button"
                        className="icon-btn text-hot"
                        title="Delete package"
                        onClick={() => removePackage(selectedIdx)}
                      >
                        <Trash2 size={16} />
                      </button>
                    ) : null}
                  </div>
                  {mode === 'new' ? (
                    <p className="text-[12px] text-muted -mt-3">
                      Choose where it appears, add an image and price strips, then <strong className="text-ink">Save all packages</strong>.
                    </p>
                  ) : null}

                  <section>
                    <p className="guest-pkg-section-title">Look &amp; copy</p>
                    <div className="space-y-3">
                      <input
                        className="inp"
                        placeholder="Title (e.g. Smooth Skin Packages)"
                        value={current.title}
                        onChange={(e) => patchSelected({ title: e.target.value })}
                      />
                      <input
                        className="inp"
                        placeholder="Subtitle (Packages shelf only)"
                        value={current.subtitle}
                        onChange={(e) => patchSelected({ subtitle: e.target.value })}
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <DurationField
                          value={current.durationMinutes}
                          onChange={(n) => patchSelected({ durationMinutes: n })}
                        />
                        <input
                          className="inp"
                          placeholder="Green badge on shelf (e.g. Upto 20% OFF)"
                          value={current.discountLabel}
                          onChange={(e) => patchSelected({ discountLabel: e.target.value })}
                        />
                      </div>
                      <GuestImageField
                        label="Lifestyle photo (left side of slides)"
                        value={current.imageUrl}
                        onChange={(imageUrl) => patchSelected({ imageUrl })}
                        uploadFolder="catalog"
                      />
                    </div>
                  </section>

                  <section>
                    <p className="guest-pkg-section-title">Where guests see it</p>
                    <div className="guest-pkg-placement-grid">
                      <PlacementCard
                        icon={LayoutTemplate}
                        title="Top hero"
                        description="Full-width carousel at the top (Smooth Skin style)."
                        checked={current.showInHero}
                        onChange={(on) => togglePlacement('showInHero', on, 'hero')}
                      />
                      <PlacementCard
                        icon={Sparkles}
                        title="Spotlight"
                        description="Peeking cards between categories and Packages."
                        checked={current.showInSpotlight}
                        onChange={(on) => togglePlacement('showInSpotlight', on, 'spotlight')}
                      />
                      <PlacementCard
                        icon={Layers}
                        title="Packages shelf"
                        description="List row with Customise sheet."
                        checked={current.isActive}
                        onChange={(on) => togglePlacement('isActive', on, 'shelf')}
                      />
                    </div>
                  </section>

                  {current.showInHero || current.showInSpotlight ? (
                    <section className="rounded-xl border border-line p-3 space-y-2">
                      <p className="text-[12px] font-semibold text-ink">White price strips (hero &amp; spotlight)</p>
                      <p className="text-[11px] text-muted -mt-1">
                        Use long service lines like the demo: “Full Arms + Underarms + Half Legs Wax”.
                      </p>
                      <button
                        type="button"
                        className="btn-secondary !h-8 text-xs"
                        onClick={() =>
                          patchSelected({
                            heroOfferLines: current.variants.map((v) => ({
                              label: v.name,
                              priceFrom: v.price,
                            })),
                          })
                        }
                      >
                        Copy variants → offer strips
                      </button>
                      <input
                        className="inp !h-9 text-sm"
                        placeholder="Purple badge (e.g. ✦ Best Value Offer ✦)"
                        value={current.heroBadgeText}
                        onChange={(e) => patchSelected({ heroBadgeText: e.target.value })}
                      />
                      {current.heroOfferLines.map((line, hi) => (
                        <div key={hi} className="grid grid-cols-[1fr,100px,auto] gap-2 items-center">
                          <input
                            className="inp !h-9 text-sm"
                            value={line.label}
                            onChange={(e) => {
                              const heroOfferLines = [...current.heroOfferLines];
                              heroOfferLines[hi] = { ...line, label: e.target.value };
                              patchSelected({ heroOfferLines });
                            }}
                          />
                          <input
                            type="number"
                            className="inp !h-9 text-sm"
                            value={line.priceFrom}
                            onChange={(e) => {
                              const heroOfferLines = [...current.heroOfferLines];
                              heroOfferLines[hi] = { ...line, priceFrom: Number(e.target.value) };
                              patchSelected({ heroOfferLines });
                            }}
                          />
                          <button
                            type="button"
                            className="icon-btn text-hot"
                            onClick={() =>
                              patchSelected({
                                heroOfferLines: current.heroOfferLines.filter((_, i) => i !== hi),
                              })
                            }
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                      <button type="button" className="btn-secondary !h-8 text-xs" onClick={addHeroOffer}>
                        + Offer strip
                      </button>
                    </section>
                  ) : null}

                  <section>
                    <div className="flex items-center justify-between mb-2">
                      <p className="guest-pkg-section-title !mb-0">Variants (Customise sheet)</p>
                      <button type="button" className="btn-secondary !h-8 text-xs" onClick={addVariant}>
                        + Variant
                      </button>
                    </div>
                    <div className="space-y-2">
                      {current.variants.length === 0 ? (
                        <p className="text-[11px] text-muted">Add at least one variant so guests can pick a price.</p>
                      ) : null}
                      {current.variants.map((v, vi) => (
                        <div key={v.id} className="rounded-lg border border-line p-3 space-y-2">
                          <input
                            className="inp !h-9 text-sm"
                            value={v.name}
                            onChange={(e) => updateVariant(vi, { name: e.target.value })}
                            placeholder="Variant name"
                          />
                          <input
                            className="inp !h-9 text-sm"
                            value={v.description ?? ''}
                            onChange={(e) => updateVariant(vi, { description: e.target.value })}
                            placeholder="Short description"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              className="inp !h-9 text-sm"
                              value={v.price}
                              onChange={(e) => updateVariant(vi, { price: Number(e.target.value) })}
                              placeholder="Price"
                            />
                            <input
                              type="number"
                              className="inp !h-9 text-sm"
                              value={v.mrp ?? ''}
                              onChange={(e) => updateVariant(vi, { mrp: Number(e.target.value) })}
                              placeholder="MRP (optional)"
                            />
                          </div>
                          <p className="text-[11px] text-muted">
                            Guest price: {inr(v.price)}
                            {v.mrp ? ` · MRP ${inr(v.mrp)}` : ''}
                          </p>
                          <button type="button" className="text-xs text-hot" onClick={() => removeVariant(vi)}>
                            Remove variant
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section>
                    <div className="flex items-center justify-between mb-2">
                      <p className="guest-pkg-section-title !mb-0">Add-ons (optional)</p>
                      <button type="button" className="btn-secondary !h-8 text-xs" onClick={addAddon}>
                        + Add-on
                      </button>
                    </div>
                    <div className="space-y-2">
                      {current.addons.map((a, ai) => (
                        <div key={ai} className="grid grid-cols-[1fr,90px,auto] gap-2 items-center">
                          <input
                            className="inp !h-9 text-sm"
                            value={a.name}
                            onChange={(e) => updateAddon(ai, { name: e.target.value })}
                          />
                          <input
                            type="number"
                            className="inp !h-9 text-sm"
                            value={a.price}
                            onChange={(e) => updateAddon(ai, { price: Number(e.target.value) })}
                          />
                          <button
                            type="button"
                            className="icon-btn text-hot"
                            onClick={() =>
                              patchSelected({ addons: current.addons.filter((_, i) => i !== ai) })
                            }
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                </Card>
              ) : null}

              <div className="mt-4">
                <button type="submit" className="btn-primary !h-10" disabled={saving}>
                  {saving ? 'Saving…' : 'Save all packages'}
                </button>
              </div>
            </div>

            <aside className="smart-link-aside smart-link-aside--timings">
              <Card className="smart-link-aside-card p-3">
                {current ? (
                  <GuestPackageAdminPreview
                    row={current}
                    tab={previewTab}
                    onTab={setPreviewTab}
                    guestUrl={guestUrl}
                  />
                ) : (
                  <p className="text-[12px] text-muted">Select or create a package to preview.</p>
                )}
              </Card>
            </aside>
          </div>
        </form>
      )}
    </div>
  );
}

function PlacementCard({
  icon: Icon,
  title,
  description,
  checked,
  onChange,
}: {
  icon: typeof LayoutTemplate;
  title: string;
  description: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      className={`guest-pkg-placement-card ${checked ? 'guest-pkg-placement-card--on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="guest-pkg-placement-card-head">
        <span className="flex items-center gap-1.5">
          <Icon size={14} />
          {title}
        </span>
        <input
          type="checkbox"
          className="guest-pkg-placement-check"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          onClick={(e) => e.stopPropagation()}
        />
      </span>
      <p className="guest-pkg-placement-card-desc">{description}</p>
    </button>
  );
}

function DurationField({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div>
      <label className="lbl">Duration (minutes)</label>
      <input
        type="number"
        min={15}
        step={5}
        className="inp"
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 60)}
      />
    </div>
  );
}