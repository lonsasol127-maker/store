import { GuestImageField } from '@/components/GuestImageField';
import { Modal } from '@/components/ui/Modal';
import { FormEvent, useEffect, useState } from 'react';
import type { CategoryAudience, GuestCategoryRow } from './guestCategoryTypes';

export type CategoryModalMode = 'main' | 'sub';

function slugify(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

type Props = {
  open: boolean;
  mode: CategoryModalMode;
  parentOptions: { slug: string; label: string }[];
  initialParentSlug?: string | null;
  editRow?: GuestCategoryRow | null;
  onClose: () => void;
  onSave: (row: GuestCategoryRow) => void | Promise<void> | Promise<boolean>;
  imageUploadTarget?: 'tenant' | 'platform';
  vertical?: string;
};

export function AddGuestCategoryModal({
  open,
  mode,
  parentOptions,
  initialParentSlug,
  editRow,
  onClose,
  onSave,
  imageUploadTarget = 'tenant',
  vertical = 'SALON',
}: Props) {
  const isSub = mode === 'sub';
  const isEdit = Boolean(editRow?.id || editRow?.slug);

  const [label, setLabel] = useState('');
  const [slug, setSlug] = useState('');
  const [fullLabel, setFullLabel] = useState('');
  const [parentSlug, setParentSlug] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [showInGuestHeader, setShowInGuestHeader] = useState(true);
  const [isPackagesBadge, setIsPackagesBadge] = useState(false);
  const [audience, setAudience] = useState<CategoryAudience>('ALL');
  const [sortOrder, setSortOrder] = useState(10);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editRow) {
      setLabel(editRow.label);
      setSlug(editRow.slug);
      setFullLabel(editRow.fullLabel);
      setParentSlug(editRow.parentSlug);
      setImageUrl(editRow.imageUrl);
      setIsVisible(editRow.isVisible);
      setShowInGuestHeader(editRow.showInGuestHeader);
      setIsPackagesBadge(editRow.isPackagesBadge);
      setAudience(editRow.audience ?? 'ALL');
      setSortOrder(editRow.sortOrder);
    } else {
      setLabel('');
      setSlug('');
      setFullLabel('');
      setParentSlug(isSub ? initialParentSlug ?? parentOptions[0]?.slug ?? null : null);
      setImageUrl('');
      setIsVisible(true);
      setShowInGuestHeader(!isSub);
      setIsPackagesBadge(false);
      setAudience('ALL');
      setSortOrder(10);
    }
    setError(null);
  }, [open, editRow, isSub, initialParentSlug, parentOptions]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const finalLabel = label.trim();
    if (!finalLabel) {
      setError('Title is required.');
      return;
    }
    const finalSlug = slug.trim() || slugify(finalLabel);
    if (!finalSlug) {
      setError('Slug is required.');
      return;
    }
    if (isSub && !parentSlug) {
      setError('Pick a main category first, then add a subcategory.');
      return;
    }

    const saved = await onSave({
      id: editRow?.id,
      slug: finalSlug,
      label: finalLabel,
      fullLabel: fullLabel.trim() || finalLabel,
      parentSlug: isSub ? parentSlug : null,
      sortOrder,
      isVisible,
      showInGuestHeader: isSub ? false : showInGuestHeader,
      isPackagesBadge: isSub ? false : isPackagesBadge,
      audience: isSub ? 'ALL' : audience,
      imageUrl: imageUrl.trim(),
    });
    if (saved !== false) onClose();
  }

  const title = isEdit
    ? isSub
      ? 'Edit subcategory'
      : 'Edit category'
    : isSub
      ? 'Add subcategory'
      : 'Add category';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={
        isSub
          ? 'Step 2 — under a main category. Use this slug on Guest services.'
          : 'Step 1 — main circle on guest home (Makeup, Nails, …).'
      }
      size="lg"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="guest-category-form" className="btn-primary">
            {isEdit ? 'Update' : 'Save'}
          </button>
        </>
      }
    >
      <form id="guest-category-form" onSubmit={submit} className="space-y-4">
        {isSub ? (
          <div>
            <label className="lbl">Main category</label>
            <select
              className="inp w-full"
              value={parentSlug ?? ''}
              onChange={(e) => setParentSlug(e.target.value || null)}
              required
              disabled={Boolean(initialParentSlug && !editRow)}
            >
              <option value="">Select main category…</option>
              {parentOptions.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.label}
                </option>
              ))}
            </select>
            {!parentOptions.length ? (
              <p className="mt-1 text-[12px] text-hot">Add a main category first, then add subcategories.</p>
            ) : null}
          </div>
        ) : null}

        <div>
          <label className="lbl">Title</label>
          <input
            className="inp"
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
              if (!slug || slug === slugify(label)) setSlug(slugify(e.target.value));
            }}
            placeholder={isSub ? 'e.g. Gel manicure' : 'e.g. Nails'}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="lbl">Guest slug</label>
            <input
              className="inp"
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
              placeholder={isSub ? 'gel-manicure' : 'nails'}
            />
          </div>
          <div>
            <label className="lbl">Sort order</label>
            <input
              className="inp"
              type="number"
              min={0}
              step={10}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
            />
          </div>
        </div>

        <div>
          <label className="lbl">Guest sheet title (optional)</label>
          <input
            className="inp"
            value={fullLabel}
            onChange={(e) => setFullLabel(e.target.value)}
            placeholder="Longer name on guest app"
          />
        </div>

        {!isSub ? (
          <div>
            <label className="lbl">Category for</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'ALL', label: 'All (Unisex)' },
                  { value: 'WOMEN', label: 'Women' },
                  { value: 'MEN', label: 'Men' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAudience(opt.value)}
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                    audience === opt.value
                      ? 'border-sky2 bg-bg-glass text-ink'
                      : 'border-line text-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <GuestImageField
          label="Circle / card image"
          value={imageUrl}
          onChange={setImageUrl}
          uploadFolder="catalog"
          uploadTarget={imageUploadTarget}
          vertical={vertical}
        />

        <div className="flex flex-wrap gap-4 text-sm text-muted">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={isVisible} onChange={(e) => setIsVisible(e.target.checked)} />
            Visible on guest app
          </label>
          {!isSub ? (
            <>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showInGuestHeader}
                  onChange={(e) => setShowInGuestHeader(e.target.checked)}
                />
                Show on home row
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isPackagesBadge}
                  onChange={(e) => setIsPackagesBadge(e.target.checked)}
                />
                Packages badge style
              </label>
            </>
          ) : null}
        </div>

        {error ? <p className="text-[13px] text-hot">{error}</p> : null}
      </form>
    </Modal>
  );
}