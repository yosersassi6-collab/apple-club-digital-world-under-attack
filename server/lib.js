import { createClient } from '@supabase/supabase-js';

export function json(res, status, payload) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.send(JSON.stringify(payload));
}

export function serverDb() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Server database configuration is missing.');
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

export function clean(value, max = 180) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export const emailIsValid = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

export function requestIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : String(forwarded || '');
  return clean(raw.split(',')[0], 80) || 'unknown';
}

export async function requireAdmin(req) {
  const authorization = req.headers.authorization || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return { error: 'Please sign in as an event organizer.', status: 401 };

  const db = serverDb();
  const { data: authData, error: authError } = await db.auth.getUser(match[1]);
  const user = authData?.user;
  if (authError || !user) return { error: 'Your session is invalid. Please sign in again.', status: 401 };

  const { data: admin, error: adminError } = await db
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (adminError || !admin) return { error: 'This account is not authorized to access the organizer area.', status: 403 };
  return { db, user };
}
