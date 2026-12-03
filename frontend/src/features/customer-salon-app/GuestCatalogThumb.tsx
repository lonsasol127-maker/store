type Props = {
  imageUrl?: string | null;
  label: string;
  className?: string;
  imgClassName?: string;
};

/** DB image only — no stock photo fallbacks. */
export function GuestCatalogThumb({ imageUrl, label, className = '', imgClassName = 'photo-img loaded' }: Props) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        loading="lazy"
        decoding="async"
        className={imgClassName}
        style={{ objectFit: 'cover', width: '100%', height: '100%' }}
      />
    );
  }
  const initial = (label.trim()[0] ?? '?').toUpperCase();
  return (
    <div
      className={`guest-thumb-placeholder ${className}`.trim()}
      aria-hidden
      style={{
        display: 'grid',
        placeItems: 'center',
        width: '100%',
        height: '100%',
        background: 'linear-gradient(145deg, #ede6f4, #d8cfe8)',
        color: '#5c1a87',
        fontWeight: 800,
        fontSize: '1.25rem',
      }}
    >
      {initial}
    </div>
  );
}