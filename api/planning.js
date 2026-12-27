import { createHash, timingSafeEqual } from 'node:crypto';
import { clean, emailIsValid, json, requestIp, serverDb } from '../server/lib.js';

const hashCode = (code) => createHash('sha256').update(code).digest('hex');
function safeEqual(a, b) {
  const left = Buffer.from(String(a || ''), 'hex');
  const right = Buffer.from(String(b || ''), 'hex');
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
  try {
    const email = clean(req.body?.email, 254).toLowerCase();
    const code = clean(req.body?.code, 12).toUpperCase();
    if (!emailIsValid(email) || !/^[A-HJ-NP-Z2-9]{8}$/.test(code)) {
      return json(res, 400, { error: 'Enter the registered email address and its 8-character code.' });
    }

    const db = serverDb();
    const ipKey = createHash('sha256').update(`planning-ip:${requestIp(req)}`).digest('hex');
    const emailKey = createHash('sha256').update(`planning-email:${requestIp(req)}:${email}`).digest('hex');
    const [ipLimit, emailLimit] = await Promise.all([
      db.rpc('consume_api_rate_limit', { p_key: ipKey, p_max_attempts: 80, p_window_seconds: 900 }),
      db.rpc('consume_api_rate_limit', { p_key: emailKey, p_max_attempts: 8, p_window_seconds: 900 }),
    ]);
    if (ipLimit.error || emailLimit.error) throw ipLimit.error || emailLimit.error;
    if (ipLimit.data !== true || emailLimit.data !== true) {
      return json(res, 429, { error: 'Too many access attempts. Please try again in 15 minutes.' });
    }

    const { data: participant, error: participantError } = await db
      .from('participants')
      .select('registration_id')
      .eq('email_normalized', email)
      .maybeSingle();

    if (participantError || !participant) return json(res, 401, { error: 'The email or registration code is incorrect.' });

    const { data: registration, error: registrationError } = await db
      .from('registrations')
      .select('code_hash')
      .eq('id', participant.registration_id)
      .maybeSingle();

    if (registrationError || !registration || !safeEqual(hashCode(code), registration.code_hash)) {
      return json(res, 401, { error: 'The email or registration code is incorrect.' });
    }

    const { data: schedule, error: scheduleError } = await db
      .from('schedule')
      .select('id,sort_order,time_label,activity,place')
      .order('sort_order', { ascending: true });
    if (scheduleError) throw scheduleError;
    return json(res, 200, { ok: true, schedule: schedule || [] });
  } catch (error) {
    console.error('Planning lookup failed:', error);
    return json(res, 500, { error: 'The planning could not be loaded right now.' });
  }
}
