import { useState } from 'react';

const TAGS = ['Stylist Skill', 'Hygiene', 'Ambiance', 'On-Time', 'Easy Booking'] as const;

type Props = {
  open: boolean;
  salonName: string;
  onClose: () => void;
  onSubmit: (stars: number, tags: string[], note: string) => void;
};

export function CustomerRateUsSheet({ open, salonName, onClose, onSubmit }: Props) {
  const [stars, setStars] = useState(5);
  const [selected, setSelected] = useState<string[]>(['Stylist Skill', 'Hygiene']);
  const [note, setNote] = useState('');

  if (!open) return null;

  function toggleTag(tag: string) {
    setSelected((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }

  return (
    <div className="csa-sheet-backdrop" role="presentation" onClick={onClose}>
      <div
        className="csa-category-sheet no-scrollbar"
        role="dialog"
        aria-label={`Rate ${salonName}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="csa-sheet-handle" aria-hidden />
        <h2 className="csa-sheet-title" style={{ fontFamily: 'var(--serif)' }}>
          Rate {salonName}
        </h2>
        <p className="csa-muted-copy" style={{ marginBottom: 12 }}>
          Your feedback helps us craft an even better sanctuary experience.
        </p>
        <div className="csa-rate-stars" role="group" aria-label="Star rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className="csa-rate-star-btn"
              style={{ color: stars >= n ? 'var(--star, #E8A317)' : '#DED6E6' }}
              onClick={() => setStars(n)}
              aria-label={`${n} stars`}
            >
              ★
            </button>
          ))}
        </div>
        <div className="csa-rate-tags">
          {TAGS.map((tg) => (
            <button
              key={tg}
              type="button"
              className={`csa-pill-btn ${selected.includes(tg) ? 'active' : ''}`}
              onClick={() => toggleTag(tg)}
            >
              {tg}
            </button>
          ))}
        </div>
        <input
          className="acct-input"
          placeholder="Share a quick note (optional)…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <button
          type="button"
          className="csa-primary-cta"
          style={{ marginTop: 14 }}
          onClick={() => onSubmit(stars, selected, note.trim())}
        >
          Submit review
        </button>
      </div>
    </div>
  );
}