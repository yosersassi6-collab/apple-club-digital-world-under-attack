import { createHash, randomInt } from 'node:crypto';
import { clean, emailIsValid, json, requestIp, serverDb } from '../server/lib.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode() {
  return Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
}
const hashCode = (code) => createHash('sha256').update(code).digest('hex');

function validatePerson(person) {
  const full_name = clean(person?.full_name, 100);
  const email = clean(person?.email, 254).toLowerCase();
  const phone = clean(person?.phone, 30);
  const class_name = clean(person?.class_name, 80);
  if (!full_name || !email || !phone || !class_name) return { error: 'Complete every required participant field.' };
  if (!emailIsValid(email)) return { error: `Enter a valid email address for ${full_name}.` };
  if (!/^[+\d][+\d\s().-]{5,29}$/.test(phone)) return { error: `Enter a valid phone number for ${full_name}.` };
  return { value: { full_name, email, phone, class_name } };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
  try {
    const db = serverDb();
    const ipKey = createHash('sha256').update(`register:${requestIp(req)}`).digest('hex');
    const { data: allowed, error: rateError } = await db.rpc('consume_api_rate_limit', { p_key: ipKey, p_max_attempts: 12, p_window_seconds: 900 });
    if (rateError) throw rateError;
    if (allowed !== true) return json(res, 429, { error: 'Too many registration attempts from this connection. Please try again in 15 minutes.' });

    const body = req.body || {};
    const type = body.type;
    if (body.consent !== true) return json(res, 400, { error: 'Please accept the event data-use consent to continue.' });
    if (!['solo', 'group'].includes(type)) return json(res, 400, { error: 'Choose Solo or Group registration.' });

    const participantsInput = type === 'solo' ? [body.participant] : body.participants;
    if (!Array.isArray(participantsInput)) return json(res, 400, { error: 'Participant details are missing.' });
    if (type === 'solo' && participantsInput.length !== 1) return json(res, 400, { error: 'A solo registration must contain one participant.' });
    if (type === 'group' && (participantsInput.length < 2 || participantsInput.length > 10)) {
      return json(res, 400, { error: 'A group must contain between 2 and 10 people, including the leader.' });
    }

    const people = [];
    for (const input of participantsInput) {
      const result = validatePerson(input);
      if (result.error) return json(res, 400, { error: result.error });
      people.push(result.value);
    }
    const emails = people.map((person) => person.email);
    if (new Set(emails).size !== emails.length) return json(res, 400, { error: 'Each participant must use a different email address.' });

    const groupName = type === 'group' ? clean(body.group_name, 100) : null;
    if (type === 'group' && !groupName) return json(res, 400, { error: 'Enter a group name.' });

    // Hashes are stored instead of the registration code itself. The plain code is returned once.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = makeCode();
      const { data, error } = await db.rpc('create_event_registration', {
        p_registration_type: type,
        p_group_name: groupName,
        p_participants: people,
        p_code_hash: hashCode(code),
        p_consent_accepted: true,
      });
      if (!error) return json(res, 201, { ok: true, code, registrationId: data });
      if (error.code === '23505' && String(error.message).includes('registration_code_hash')) continue;
      if (error.code === '23505' && String(error.message).includes('participants_email_normalized')) {
        return json(res, 409, { error: 'One or more email addresses are already registered. Each email can be used only once.' });
      }
      if (error.code === '23505' && String(error.message).includes('registrations_group_name_unique')) {
        return json(res, 409, { error: 'That group name is already taken. Please choose another one.' });
      }
      console.error('Registration RPC failed:', error.code, error.message);
      return json(res, 400, { error: 'Registration could not be saved. Check the details and try again.' });
    }
    return json(res, 500, { error: 'Could not generate a unique registration code. Please try again.' });
  } catch (error) {
    console.error('Registration error:', error);
    return json(res, 500, { error: 'Something went wrong while saving your registration.' });
  }
}
