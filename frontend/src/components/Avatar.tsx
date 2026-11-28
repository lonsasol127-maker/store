import type { CSSProperties } from 'react';
import { initials } from '@/lib/greeting';

type Props = {
  name: string;
  color?: string;
  size?: number;
};

const PALETTE = ['#D13095', '#F7BDD9', '#1B0D2E', '#F472B6', '#12A594', '#D99A00'];

function colorOf(name: string) {
  const i = [...name].reduce((s, c) => s + c.charCodeAt(0), 0) % PALETTE.length;
  return PALETTE[i];
}

export function Avatar({ name, color, size = 36 }: Props) {
  const c = color ?? colorOf(name);
  return (
    <div
      className="avatar"
      style={
        {
          '--c': c,
          width: size,
          height: size,
          fontSize: Math.round(size * 0.36),
        } as CSSProperties
      }
    >
      {initials(name)}
    </div>
  );
}