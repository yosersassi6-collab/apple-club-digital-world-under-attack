import { json, requireAdmin } from '../server/lib.js';

export default async function handler(req, res) {
  if (req.method !== 'PATCH') return json(res, 405, { error: 'Method not allowed.' });
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return json(res, auth.status, { error: auth.error });
    const rows = req.body?.schedule;
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > 40) {
      return json(res, 400, { error: 'Submit a valid planning with between 1 and 40 activities.' });
    }
    const schedule = rows.map((row, index) => ({
      id: Number(row.id),
      sort_order: index + 1,
      time_label: String(row.time_label || '').trim().slice(0, 60),
      activity: String(row.activity || '').trim().slice(0, 180),
      place: String(row.place || '').trim().slice(0, 120),
    }));
    if (schedule.some((row) => !Number.isInteger(row.id) || !row.time_label || !row.activity || !row.place)) {
      return json(res, 400, { error: 'Every activity needs a time, activity name and place.' });
    }
    const { error } = await auth.db.rpc('admin_update_event_schedule', { p_rows: schedule });
    if (error) {
      console.error('Schedule update RPC failed:', error.code, error.message);
      return json(res, 400, { error: 'The planning was not saved. Refresh and try again.' });
    }
    return json(res, 200, { ok: true, message: 'Planning saved.' });
  } catch (error) {
    console.error('Schedule update error:', error);
    return json(res, 500, { error: 'The planning could not be saved.' });
  }
}
