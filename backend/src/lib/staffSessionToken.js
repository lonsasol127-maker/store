import crypto from 'node:crypto';

const TTL_MS = 30 * 24 * 60 * 60 * 1000;

function sessionSecret() {
  return (
    process.env.STAFF_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'lonsa-staff-pin-dev-secret'
  );
}

export function hashPin(pin) {
  const clean = String(pin ?? '').trim();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 32).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPin(pin, storedHash) {
  const clean = String(pin ?? '').trim();
  if (!clean || !storedHash) return false;
  const parts = String(storedHash).split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  const derived = crypto.scryptSync(clean, salt, 32);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signStaffToken(payload) {
  const body = {
    ...payload,
    iat: Date.now(),
    exp: Date.now() + TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSecret()).update(encoded).digest('base64url');
  return `staff.${encoded}.${sig}`;
}

export function verifyStaffToken(token) {
  if (!token || typeof token !== 'string' || !token.startsWith('staff.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', sessionSecret()).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.exp && Date.now() > Number(parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}
