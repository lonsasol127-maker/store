import { getCachedAuthUser, setCachedAuthUser } from '../lib/authUserCache.js';
import { verifyStaffToken } from '../lib/staffSessionToken.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../lib/supabase.js';

function authSkipped() {
  return process.env.SKIP_AUTH === 'true' || process.env.SKIP_AUTH === '1';
}

/** Validates Supabase access JWT (Authorization: Bearer). */
export default async function verifyToken(req, res, next) {
  const header = req.headers.authorization;
  const queryToken = typeof req.query?.token === 'string' ? req.query.token : null;
  const hasBearer = header?.startsWith('Bearer ');
  const token = hasBearer ? header.slice(7) : queryToken;

  // SKIP_AUTH bypasses only when no token is provided (dev CRM with X-Dev-Role).
  if (authSkipped() && !token) {
    next();
    return;
  }

  if (!isSupabaseConfigured()) {
    res.status(503).send({
      message: 'Supabase is not configured on the server (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)',
    });
    return;
  }

  if (!token) {
    res.status(401).send({ message: 'token missing' });
    return;
  }

  if (token.startsWith('staff.')) {
    const staffSession = verifyStaffToken(token);
    if (!staffSession) {
      res.status(401).send({ message: 'invalid or expired staff session' });
      return;
    }
    req.staffSession = staffSession;
    req.authUser = {
      id: staffSession.profileId,
      user_metadata: { full_name: staffSession.name },
    };
    next();
    return;
  }

  try {
    let user = getCachedAuthUser(token);
    let error = null;
    if (!user) {
      const result = await getSupabaseAdmin().auth.getUser(token);
      user = result.data?.user ?? null;
      error = result.error;
      if (user && !error) setCachedAuthUser(token, user);
    }

    if (error || !user) {
      res.status(401).send({ message: 'invalid or expired token' });
      return;
    }

    req.authUser = user;
    next();
  } catch {
    res.status(500).send({ message: 'could not verify session' });
  }
}