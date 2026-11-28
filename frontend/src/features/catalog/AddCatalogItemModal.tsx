import { GuestImageField } from '@/components/GuestImageField';
import { Modal } from '@/components/ui/Modal';
import {
  guestParents,
  guestSlugForService,
  guestSubsForParent,
  resolveGuestSlugPicks,
} from '@/features/smart-link/guestCategoryPickers';
import type { GuestCategoryRow } from '@/features/smart-link/guestCategoryTypes';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { FormEvent, useEffect, useMemo, useState } from 'react';

type Mode = 'service' | 'product';

export type CatalogProductEdit = {
  id: string;
  name: string;
  sku: string;
  category: string;
  stock: number;
  min: number;
  cost: number;
  supplier: string;
  unit: string;
  price: number;
  description?: string;
};

export type CatalogServiceEdit = {
  id: string;
  name: string;
  category: string;
  price: number;
  durationMinutes: number;
  guestCategorySlug?: string;
  imageUrl?: string;
  description?: string;
};

type Props = {
  open: boolean;
  mode: Mode;
  onClose: () => void;
  onCreated: () => void;
  editProduct?: CatalogProductEdit | null;
  editService?: CatalogServiceEdit | null;
  /** When set (Guest services), main + subcategory dropdowns replace free-text guest slug */
  guestCategories?: GuestCategoryRow[];
};

export function AddCatalogItemModal({
  open,
  mode,
  onClose,
  onCreated,
  editProduct,
  editService,
  guestCategories,
}: Props) {
  const isProductEdit = mode === 'product' && !!editProduct?.id;
  const isServiceEdit = mode === 'service' && !!editService?.id;
  const isEdit = isProductEdit || isServiceEdit;
  const editId = isProductEdit ? editProduct!.id : isServiceEdit ? editService!.id : '';
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(mode === 'product' ? 'Retail' : 'Hair');
  const [durationMin, setDurationMin] = useState('30');
  const [guestCategorySlug, setGuestCategorySlug] = useState('');
  const [guestMainSlug, setGuestMainSlug] = useState('');
  const [guestSubSlug, setGuestSubSlug] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const guestPickerMode = mode === 'service' && guestCategories !== undefined;
  const guestMainOptions = useMemo(
    () => (guestCategories ? guestParents(guestCategories) : []),
    [guestCategories],
  );
  const guestSubOptions = useMemo(
    () => (guestCategories && guestMainSlug ? guestSubsForParent(guestCategories, guestMainSlug) : []),
    [guestCategories, guestMainSlug],
  );
  const [sku, setSku] = useState('');
  const [stock, setStock] = useState('0');
  const [minStock, setMinStock] = useState('5');
  const [cost, setCost] = useState('');
  const [supplier, setSupplier] = useState('');
  const [unit, setUnit] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editProduct) {
      setName(editProduct.name);
      setPrice(String(editProduct.price ?? ''));
      setCategory(editProduct.category || 'Retail');
      setSku(editProduct.sku ?? '');
      setStock(String(editProduct.stock ?? 0));
      setMinStock(String(editProduct.min ?? 0));
      setCost(String(editProduct.cost ?? ''));
      setSupplier(editProduct.supplier ?? '');
      setUnit(editProduct.unit ?? '');
      setDescription(editProduct.description ?? '');
    } else if (editService) {
      setName(editService.name);
      setPrice(String(editService.price ?? ''));
      setCategory(editService.category || 'Hair');
      setDurationMin(String(editService.durationMinutes ?? 30));
      const slug = editService.guestCategorySlug ?? '';
      setGuestCategorySlug(slug);
      if (guestCategories?.length) {
        const { mainSlug, subSlug } = resolveGuestSlugPicks(guestCategories, slug);
        setGuestMainSlug(mainSlug);
        setGuestSubSlug(subSlug);
      } else {
        setGuestMainSlug('');
        setGuestSubSlug('');
      }
      setImageUrl(editService.imageUrl ?? '');
      setDescription(editService.description ?? '');
    } else {
      setName('');
      setPrice('');
      setDescription('');
      setCategory(mode === 'product' ? 'Retail' : 'Hair');
      setSku('');
      setStock('0');
      setMinStock('5');
      setCost('');
      setSupplier('');
      setUnit('');
      setDurationMin('30');
      setGuestCategorySlug('');
      setGuestMainSlug('');
      setGuestSubSlug('');
      setImageUrl('');
    }
    setError(null);
  }, [open, editProduct, editService, mode, guestCategories]);

  useEffect(() => {
    if (!guestPickerMode || !guestMainSlug || !guestCategories) return;
    const parent = guestCategories.find((c) => !c.parentSlug && c.slug === guestMainSlug);
    if (parent) setCategory(parent.label);
  }, [guestPickerMode, guestMainSlug, guestCategories]);

  function onGuestMainChange(slug: string) {
    setGuestMainSlug(slug);
    setGuestSubSlug('');
    const parent = guestCategories?.find((c) => !c.parentSlug && c.slug === slug);
    if (parent) setCategory(parent.label);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const body: Record<string, unknown> = {
      itemType: mode === 'product' ? 'PRODUCT' : 'SERVICE',
      name: name.trim(),
      price: Number(price) || 0,
      category: category.trim(),
      description: description.trim(),
    };
    if (mode === 'service') {
      body.durationHours = (Number(durationMin) || 30) / 60;
      body.durationMinutes = Number(durationMin) || 30;
      const slug = guestPickerMode
        ? guestSlugForService(guestMainSlug, guestSubSlug)
        : guestCategorySlug.trim();
      if (guestPickerMode) {
        if (!guestMainSlug) {
          setLoading(false);
          setError('Choose a main guest category (add one above if the list is empty).');
          return;
        }
        const subs = guestSubsForParent(guestCategories!, guestMainSlug);
        if (subs.length > 0 && !guestSubSlug) {
          setLoading(false);
          setError('Choose a subcategory under that main category.');
          return;
        }
      }
      if (slug) body.guestCategorySlug = slug;
      if (imageUrl.trim()) body.imageUrl = imageUrl.trim();
    } else {
      body.sku = sku.trim();
      body.stock = Number(stock) || 0;
      body.minStock = Number(minStock) || 0;
      body.cost = Number(cost) || 0;
      body.supplier = supplier.trim();
      body.unit = unit.trim();
    }

    const res = await apiFetch(isEdit ? `/catalog/${editId}` : '/catalog', {
      method: isEdit ? 'PATCH' : 'POST',
      body: JSON.stringify(body),
    });
    setLoading(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(j?.error?.message ?? `HTTP ${res.status}`);
      return;
    }
    invalidateApiCache();
    onCreated();
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        isEdit
          ? mode === 'product'
            ? 'Edit product'
            : 'Edit service'
          : `Add ${mode === 'product' ? 'product' : 'service'}`
      }
      size="lg"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="catalog-add-form" className="btn-primary" disabled={loading}>
            {isEdit ? 'Update' : 'Save'}
          </button>
        </>
      }
    >
      <form id="catalog-add-form" onSubmit={submit} className="space-y-4">
        <div>
          <label className="lbl">Title</label>
          <input className="inp" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="lbl">Price (₹)</label>
            <input
              className="inp"
              type="number"
              min={0}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
          </div>
          {mode === 'service' && guestPickerMode ? (
            <div>
              <label className="lbl">POS label</label>
              <input className="inp bg-bg-glass" value={category} readOnly aria-readonly />
            </div>
          ) : (
            <div>
              <label className="lbl">Category</label>
              <input className="inp" value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
          )}
        </div>
        {mode === 'service' ? (
          <>
            {guestPickerMode ? (
              <div className="grid grid-cols-2 gap-4">
                {guestMainOptions.length === 0 ? (
                  <p className="col-span-2 text-[13px] text-muted">
                    Add a main category and subcategory in the section above, then reopen this form.
                  </p>
                ) : null}
                <div>
                  <label className="lbl">Guest main category</label>
                  <select
                    className="inp"
                    value={guestMainSlug}
                    onChange={(e) => onGuestMainChange(e.target.value)}
                    required={guestMainOptions.length > 0}
                    disabled={guestMainOptions.length === 0}
                  >
                    <option value="">Select main…</option>
                    {guestMainOptions.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="lbl">Guest subcategory</label>
                  <select
                    className="inp"
                    value={guestSubSlug}
                    onChange={(e) => setGuestSubSlug(e.target.value)}
                    disabled={!guestMainSlug}
                    required={guestSubOptions.length > 0}
                  >
                    <option value="">
                      {guestMainSlug
                        ? guestSubOptions.length
                          ? 'Select subcategory…'
                          : 'No subcategories (optional)'
                        : 'Pick main first'}
                    </option>
                    {guestSubOptions.map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}
            <div>
              <label className="lbl">Duration (minutes)</label>
              <input
                className="inp"
                type="number"
                min={15}
                step={15}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
              />
            </div>
            {!guestPickerMode ? (
              <div>
                <label className="lbl">Guest app category slug</label>
                <input
                  className="inp"
                  placeholder="e.g. pedicure, facial, nails"
                  value={guestCategorySlug}
                  onChange={(e) => setGuestCategorySlug(e.target.value)}
                />
              </div>
            ) : null}
            <GuestImageField
              label="Guest card image"
              value={imageUrl}
              onChange={setImageUrl}
              uploadFolder="catalog"
            />
          </>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="lbl">SKU</label>
              <input className="inp" value={sku} onChange={(e) => setSku(e.target.value)} />
            </div>
            <div>
              <label className="lbl">Stock</label>
              <input className="inp" type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
            </div>
            <div>
              <label className="lbl">Reorder min</label>
              <input className="inp" type="number" value={minStock} onChange={(e) => setMinStock(e.target.value)} />
            </div>
            <div>
              <label className="lbl">Cost (₹)</label>
              <input className="inp" type="number" value={cost} onChange={(e) => setCost(e.target.value)} />
            </div>
            <div className="col-span-2">
              <label className="lbl">Supplier</label>
              <input className="inp" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
            </div>
            <div>
              <label className="lbl">Unit</label>
              <input className="inp" placeholder="250 ml" value={unit} onChange={(e) => setUnit(e.target.value)} />
            </div>
          </div>
        )}
        <div>
          <label className="lbl">Description</label>
          <textarea className="inp" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        {error ? <p className="text-[13px] text-hot">{error}</p> : null}
      </form>
    </Modal>
  );
}