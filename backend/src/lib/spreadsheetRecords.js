/** Shared helpers for normalizing Excel/CSV record arrays (`string[][]`) in bulk imports. */

export function normSheetHeader(h) {
  return String(h ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_\s-]+/g, '');
}

export function mapSheetHeaders(rawHeaders, aliasesByField) {
  const mapped = {};
  for (let i = 0; i < rawHeaders.length; i++) {
    const n = normSheetHeader(rawHeaders[i]);
    for (const [field, aliases] of Object.entries(aliasesByField)) {
      if (aliases.some((a) => normSheetHeader(a) === n || n.includes(normSheetHeader(a)))) {
        mapped[field] = i;
        break;
      }
    }
  }
  return mapped;
}

export function parseBoolCell(raw, defaultValue = true) {
  const v = String(raw ?? '').trim().toLowerCase();
  if (!v) return defaultValue;
  if (v === 'false' || v === '0' || v === 'no' || v === 'n') return false;
  if (v === 'true' || v === '1' || v === 'yes' || v === 'y') return true;
  return defaultValue;
}
