import crypto from 'node:crypto';

const PREFIX = 'guest1.';

function secret() {
  return (
    process.env.GUEST_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(0, 48) ||
    'lon-crm-guest-session-dev-only'
  );
}

export function signGuestToken({ orgId, customerId, phone }) {
  const payload = {
    typ: 'guest',
    orgId,
    customerId,
    phone: String(phone ?? '').trim(),
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 30 * 24 * 3600,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${PREFIX}${body}.${sig}`;
}

export function verifyGuestToken(token) {
  if (!token?.startsWith(PREFIX)) return null;
  const rest = token.slice(PREFIX.length);
  const dot = rest.lastIndexOf('.');
  if (dot < 0) return null;
  const body = rest.slice(0, dot);
  const sig = rest.slice(dot + 1);
  const expected = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (payload.typ !== 'guest') return null;
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function guestTokenFromRequest(req) {
  const header =
    req.headers['x-guest-token'] ||
    (req.headers.authorization?.startsWith('Bearer guest1.')
      ? req.headers.authorization.slice(7)
      : null);
  if (!header) return null;
  return verifyGuestToken(String(header));
}