import { json, requireAdmin } from '../server/lib.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed.' });
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return json(res, auth.status, { error: auth.error });

    const [registrationsResult, scheduleResult] = await Promise.all([
      auth.db.from('registrations')
        .select('id,registration_type,group_name,created_at,participants(id,full_name,email,phone,class_name,is_leader)')
        .order('created_at', { ascending: false }),
      auth.db.from('schedule')
        .select('id,sort_order,time_label,activity,place')
        .order('sort_order', { ascending: true }),
    ]);
    if (registrationsResult.error || scheduleResult.error) throw registrationsResult.error || scheduleResult.error;
    return json(res, 200, { ok: true, registrations: registrationsResult.data || [], schedule: scheduleResult.data || [] });
  } catch (error) {
    console.error('Admin data error:', error);
    return json(res, 500, { error: 'Organizer data could not be loaded.' });
  }
}
