import { Card } from '@/components/Card';
import { GuestImageField } from '@/components/GuestImageField';
import { PageHeader } from '@/components/PageHeader';
import { useSmartLinkGuestSettingsContext } from './SmartLinkGuestSettingsContext';

export function SmartLinkBannersPage() {
  const {
    banners,
    savingBanners,
    saveBanners,
    updateBanner,
    addBanner,
    loading,
    loadError,
  } = useSmartLinkGuestSettingsContext();

  return (
    <div className="smart-link-page">
      <PageHeader
        title="Guest banners"
        subtitle="Flash sale and hero slides on the guest Smart Link home."
      />

      {loading ? (
        <p className="text-sm text-muted py-4">Loading banners…</p>
      ) : loadError ? (
        <p className="text-sm text-hot py-4">{loadError}</p>
      ) : (
        <Card className="p-5 max-w-2xl">
          <form className="space-y-4" onSubmit={saveBanners}>
            {banners.map((b, i) => (
              <div key={i} className="rounded-xl border border-line p-3 space-y-2">
                <input
                  className="inp !h-auto py-2 text-sm"
                  placeholder="Headline"
                  value={b.title}
                  onChange={(e) => updateBanner(i, { title: e.target.value })}
                />
                <input
                  className="inp !h-auto py-2 text-sm"
                  placeholder="Subtitle"
                  value={b.subtitle}
                  onChange={(e) => updateBanner(i, { subtitle: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="inp !h-auto py-2 text-sm"
                    placeholder="Badge (e.g. FLASH SALE)"
                    value={b.badgeText}
                    onChange={(e) => updateBanner(i, { badgeText: e.target.value })}
                  />
                  <input
                    className="inp !h-auto py-2 text-sm"
                    placeholder="Promo line"
                    value={b.promoLine}
                    onChange={(e) => updateBanner(i, { promoLine: e.target.value })}
                  />
                </div>
                <GuestImageField
                  label="Hero image"
                  value={b.imageUrl}
                  onChange={(imageUrl) => updateBanner(i, { imageUrl })}
                  uploadFolder="banner"
                  inputClassName="inp !h-auto py-2 text-sm"
                />
                <label className="flex items-center gap-2 text-sm text-muted">
                  <input
                    type="checkbox"
                    checked={b.isActive}
                    onChange={(e) => updateBanner(i, { isActive: e.target.checked })}
                  />
                  Active on guest app
                </label>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary !h-9 text-sm" onClick={addBanner}>
                + Add slide
              </button>
              <button type="submit" className="btn-primary !h-9 text-sm" disabled={savingBanners}>
                {savingBanners ? 'Saving…' : 'Save banners'}
              </button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}