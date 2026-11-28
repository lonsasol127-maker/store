import emblemSrc from '@/assests/Glossy Gradient Leaf Emblem.png';

export type LonSaLogoProps = {
  /** sm = mobile top bar, md = sidebar, rail = collapsed sidebar */
  size?: 'sm' | 'md' | 'rail';
  /** Auth / marketing panel on plum gradient */
  variant?: 'default' | 'on-dark';
  className?: string;
};

export function LonSaLogo({ size = 'md', variant = 'default', className = '' }: LonSaLogoProps) {
  const classes = [
    'lonsa-logo',
    size === 'sm' ? 'lonsa-logo--sm' : size === 'rail' ? 'lonsa-logo--rail' : 'lonsa-logo--md',
    variant === 'on-dark' ? 'lonsa-logo--on-dark' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes} role="img" aria-label="LonSa">
      <img src={emblemSrc} alt="" className="lonsa-logo__img" decoding="async" draggable={false} />
    </span>
  );
}