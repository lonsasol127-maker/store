import { FormEvent, useEffect, useState } from 'react';
import { isGuestProfileComplete, type GuestProfile } from './customerSalonStorage';

type Props = {
  open: boolean;
  profile: GuestProfile;
  phone: string;
  onClose: () => void;
  onSave: (profile: GuestProfile) => void;
};

export function CustomerProfileSheet({ open, profile, phone, onClose, onSave }: Props) {
  const [draft, setDraft] = useState(profile);

  useEffect(() => {
    if (open) setDraft(profile);
  }, [open, profile]);

  if (!open) return null;

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave(draft);
    onClose();
  }

  const complete = isGuestProfileComplete(draft);

  return (
    <div className="csa-sheet-backdrop" role="presentation" onClick={onClose}>
      <div
        className="csa-category-sheet no-scrollbar"
        role="dialog"
        aria-label="Edit profile"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="csa-sheet-handle" aria-hidden />
        <h2 className="csa-sheet-title">Edit profile</h2>
        <p className="csa-muted-copy" style={{ marginBottom: 12 }}>
          {complete ? <>Profile complete.</> : <>Fill in all fields so the salon can reach you.</>}
        </p>
        <form onSubmit={submit} className="space-y-0">
          <label className="acct-field-lbl" htmlFor="ep-first">
            First name
          </label>
          <input
            id="ep-first"
            className="acct-input"
            placeholder="e.g. Aarav"
            value={draft.firstName}
            onChange={(e) => setDraft((d) => ({ ...d, firstName: e.target.value }))}
          />
          <label className="acct-field-lbl" htmlFor="ep-last">
            Last name
          </label>
          <input
            id="ep-last"
            className="acct-input"
            placeholder="e.g. Sharma"
            value={draft.lastName}
            onChange={(e) => setDraft((d) => ({ ...d, lastName: e.target.value }))}
          />
          <label className="acct-field-lbl" htmlFor="ep-phone">
            Phone number
          </label>
          <input id="ep-phone" className="acct-input" value={phone || draft.phone} readOnly />
          <label className="acct-field-lbl" htmlFor="ep-email">
            Email
          </label>
          <input
            id="ep-email"
            type="email"
            className="acct-input"
            placeholder="you@example.com"
            value={draft.email}
            onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))}
          />
          <label className="acct-field-lbl" htmlFor="ep-gender">
            Gender
          </label>
          <select
            id="ep-gender"
            className="acct-input"
            value={draft.gender}
            onChange={(e) => setDraft((d) => ({ ...d, gender: e.target.value }))}
          >
            <option value="">Select gender</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="non-binary">Non-binary</option>
            <option value="prefer-not">Prefer not to say</option>
          </select>
          <label className="acct-field-lbl" htmlFor="ep-dob">
            Date of birth
          </label>
          <input
            id="ep-dob"
            type="date"
            className="acct-input"
            value={draft.dob}
            onChange={(e) => setDraft((d) => ({ ...d, dob: e.target.value }))}
          />
          <button type="submit" className="csa-primary-cta" style={{ marginTop: 14 }}>
            Save profile
          </button>
        </form>
      </div>
    </div>
  );
}