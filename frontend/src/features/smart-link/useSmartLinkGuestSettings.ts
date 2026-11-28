import { apiFetch } from '@/lib/api';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { defaultHours, rowsToForm, type BranchHour, type FlashBanner } from './smartLinkGuestModel';

export function useSmartLinkGuestSettings() {
  const [banners, setBanners] = useState<FlashBanner[]>([]);
  const [branchId, setBranchId] = useState('');
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [hours, setHours] = useState<BranchHour[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingBanners, setSavingBanners] = useState(false);
  const [savingHours, setSavingHours] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const res = await apiFetch('/guest/settings');
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setLoadError('Run migration 010 in Supabase to enable guest settings.');
      return;
    }
    setBranches(json.branches ?? []);
    setBranchId((prev) => prev || json.branches?.[0]?.id || '');
    setBanners(
      (json.flashBanners ?? []).length
        ? json.flashBanners
        : [
            {
              title: 'Your flash sale headline',
              subtitle: 'Shown on guest home hero',
              badgeText: 'FLASH SALE',
              promoLine: 'Flat 50% OFF',
              imageUrl: '',
              sortOrder: 0,
              isActive: true,
            },
          ],
    );
    const h = json.branchHours?.[json.branches?.[0]?.id] ?? defaultHours();
    setHours(rowsToForm(h));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!branchId) return;
    void (async () => {
      const res = await apiFetch('/guest/settings');
      const json = await res.json();
      const h = json.branchHours?.[branchId] ?? defaultHours();
      setHours(rowsToForm(h));
    })();
  }, [branchId]);

  async function saveBanners(e: FormEvent) {
    e.preventDefault();
    setSavingBanners(true);
    setMessage(null);
    const res = await apiFetch('/guest/flash-banners', {
      method: 'PUT',
      body: JSON.stringify({ banners }),
    });
    setSavingBanners(false);
    if (!res.ok) {
      setMessage('Could not save flash banners.');
      return;
    }
    setMessage('Flash sale banners saved — refresh guest app.');
    void load();
  }

  async function saveHours(e: FormEvent) {
    e.preventDefault();
    if (!branchId) return;
    setSavingHours(true);
    setMessage(null);
    const res = await apiFetch('/guest/branch-hours', {
      method: 'PUT',
      body: JSON.stringify({ branchId, hours }),
    });
    setSavingHours(false);
    if (!res.ok) {
      setMessage('Could not save opening hours.');
      return;
    }
    setMessage('Opening hours saved — cart slots update automatically.');
  }

  function updateBanner(i: number, patch: Partial<FlashBanner>) {
    setBanners((prev) => prev.map((b, idx) => (idx === i ? { ...b, ...patch } : b)));
  }

  function addBanner() {
    setBanners((prev) => [
      ...prev,
      {
        title: '',
        subtitle: '',
        badgeText: 'FLASH SALE',
        promoLine: '',
        imageUrl: '',
        sortOrder: prev.length,
        isActive: true,
      },
    ]);
  }

  return {
    banners,
    branchId,
    setBranchId,
    branches,
    hours,
    setHours,
    loading,
    loadError,
    savingBanners,
    savingHours,
    message,
    saveBanners,
    saveHours,
    updateBanner,
    addBanner,
  };
}

export type SmartLinkGuestSettingsState = ReturnType<typeof useSmartLinkGuestSettings>;