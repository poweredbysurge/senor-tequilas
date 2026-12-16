// Google Calendar for the quote: which of the coordinator's call times are taken, and putting a
// booked call on his calendar. Signed in as a Google service account (no library: the token
// request is one signed JWT). Nothing here throws; every call has a time limit and says
// whether it worked, so a Google outage can never cost a booking. See DESIGN-DEBT.md entry 188.
//
// Environment, set in Vercel:
//   GOOGLE_SA_JSON     the service account's key file, pasted whole (the JSON Google downloads).
//                      Without it the calendar is not used at all and the quote behaves as before.
//   QUOTE_CALENDAR_ID  optional. The calendar to read and write. Defaults to the coordinator's
//                      address in src/data/quote.json.
//   QUOTE_CALENDAR_AS  optional. A user to act as, when the Google Workspace admin has given the
//                      service account domain-wide delegation for the calendar scope. Then the
//                      event is created by that user and Google invites the guest itself.
//                      Without it the calendar has to be shared with the service account
//                      ("Make changes to events"), and Google lets it invite nobody.
import { createSign } from 'node:crypto';

const SCOPE = 'https://www.googleapis.com/auth/calendar';
const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');

export function readCredentials(raw, { calendarId, actAs } = {}) {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw);
    if (!j.client_email || !j.private_key) return null;
    return { email: j.client_email, key: String(j.private_key).replace(/\\n/g, '\n'), calendarId, actAs: actAs || '' };
  } catch { return null; }
}

async function call(url, init, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...init, signal: ctrl.signal });
    const text = await r.text().catch(() => '');
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return r.ok ? { ok: true, json } : { ok: false, status: r.status, error: text.slice(0, 300) };
  } catch (e) {
    return { ok: false, error: e && e.name === 'AbortError' ? 'timed out' : String(e && e.message || e) };
  } finally { clearTimeout(timer); }
}

// One access token per warm function, reused until a minute before it runs out.
let cached = { token: '', until: 0, who: '' };
export async function getToken(cred, { now = Date.now(), timeoutMs = 4000 } = {}) {
  const who = cred.email + '|' + cred.actAs;
  if (cached.token && cached.who === who && cached.until > now + 60000) return { ok: true, token: cached.token };
  const iat = Math.floor(now / 1000);
  const claim = { iss: cred.email, scope: SCOPE, aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600, ...(cred.actAs ? { sub: cred.actAs } : {}) };
  const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64(claim);
  let signature;
  try { signature = createSign('RSA-SHA256').update(unsigned).sign(cred.key).toString('base64url'); }
  catch (e) { return { ok: false, error: 'key not usable: ' + (e && e.message) }; }
  const r = await call('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + signature }).toString() }, timeoutMs);
  if (!r.ok || !r.json || !r.json.access_token) return { ok: false, status: r.status, error: r.error || 'no token' };
  cached = { token: r.json.access_token, until: now + (Number(r.json.expires_in) || 3600) * 1000, who };
  return { ok: true, token: cached.token };
}
export const forgetToken = () => { cached = { token: '', until: 0, who: '' }; };

// The busy stretches on the calendar between two instants, as [startMs, endMs] pairs.
export async function busyBetween(cred, timeMin, timeMax, { timeoutMs = 4000 } = {}) {
  const t = await getToken(cred);
  if (!t.ok) return { ok: false, error: 'token: ' + (t.error || t.status) };
  const r = await call('https://www.googleapis.com/calendar/v3/freeBusy', { method: 'POST', headers: { Authorization: 'Bearer ' + t.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ timeMin: new Date(timeMin).toISOString(), timeMax: new Date(timeMax).toISOString(), items: [{ id: cred.calendarId }] }) }, timeoutMs);
  if (!r.ok) return r;
  const cal = r.json && r.json.calendars && r.json.calendars[cred.calendarId];
  if (!cal || (cal.errors && cal.errors.length)) return { ok: false, error: 'calendar not readable: ' + JSON.stringify(cal && cal.errors || 'missing').slice(0, 200) };
  return { ok: true, busy: (cal.busy || []).map((b) => [Date.parse(b.start), Date.parse(b.end)]).filter(([a, z]) => a < z) };
}
export const overlaps = (busy, start, end) => busy.some(([a, z]) => a < end && z > start);

// Puts the call on the calendar. With guests, Google emails each one an invitation; that needs
// QUOTE_CALENDAR_AS (a service account acting as itself may invite nobody).
export async function addEvent(cred, { start, end, summary, description, location, guests = [], timeZone }, { timeoutMs = 5000 } = {}) {
  const t = await getToken(cred);
  if (!t.ok) return { ok: false, error: 'token: ' + (t.error || t.status) };
  const invite = !!cred.actAs && guests.length > 0;
  const event = {
    summary, description, location,
    start: { dateTime: new Date(start).toISOString(), timeZone }, end: { dateTime: new Date(end).toISOString(), timeZone },
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 15 }] },
    ...(invite ? { attendees: guests.map((g) => ({ email: g.email, displayName: g.name })), guestsCanModify: false, guestsCanInviteOthers: false } : {}),
  };
  const r = await call(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cred.calendarId)}/events?sendUpdates=${invite ? 'all' : 'none'}`,
    { method: 'POST', headers: { Authorization: 'Bearer ' + t.token, 'Content-Type': 'application/json' }, body: JSON.stringify(event) }, timeoutMs);
  return r.ok ? { ok: true, id: r.json && r.json.id, link: r.json && r.json.htmlLink, invited: invite } : r;
}
