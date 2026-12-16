// Exercises api/quote.js without a network: the refusals, the price worked out on the server,
// and what each service would be sent (Twilio, Toast, Resend, the sheet hook, Meta). Writes
// sample emails and calendar files to design/gate-a/email/ to look at.
// Run: node scripts/test-quote.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import handler from '../api/quote.js';
import cfg from '../src/data/quote.json' with { type: 'json' };
import { validateQuote, describe, estimate, slotProblem, nowIn } from '../api/_lib/quote.js';
import { zonedToUtc } from '../api/_lib/toast.js';
import slots, { offered } from '../api/quote-slots.js';
import { forgetToken } from '../api/_lib/gcal.js';
import { generateKeyPairSync } from 'node:crypto';

// A call slot the page would offer right now: the first open half hour at least two hours out.
function openSlot(now = new Date()) {
  for (let k = 0; k < 20; k++) {
    const t = new Date(now.getTime() + k * 86400000);
    const date = nowIn(cfg.call.timeZone, t).date;
    const w = new Date(date + 'T00:00:00Z').getUTCDay();
    const [o, c] = cfg.call.hours[String(w)];
    for (let m = o; m + 30 <= c; m += 30) {
      const slot = { date, min: m };
      if (Date.parse(zonedToUtc(date, m, cfg.call.timeZone)) > now.getTime() + 2 * 3600000 && !slotProblem(slot, cfg, now)) return slot;
    }
  }
  throw new Error('no open slot');
}
const future = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
let eventDate = future(45);
if (/-(12-2[45]|02-14|05-05|07-04)$/.test(eventDate) || eventDate.slice(5, 7) === '11') eventDate = future(75);
const PARTY = { type: 'party', date: eventDate, start: 1080, end: 1320, flexible: true, occasion: 'Birthday', room: 'Yes', guests: 40, apps: 'yes', bar: 'tickets', tickets: 2, entree: 'fajita', dessert: 'no',
  slot: openSlot(), name: 'Maria Lopez', phone: '(301) 569-4574', email: 'maria@example.com', notes: 'Her 50th. Would love the Vallarta patio.', page: '/party-quote',
  utm: { source: 'facebook', medium: 'paid', campaign: 'Events and Catering', content: 'Party video 1' }, eventId: 'evt-1', fbp: 'fb.1.2.3' };
const CATERING = { ...PARTY, type: 'catering', occasion: 'Office lunch', room: '', delivery: 'Yes', utensils: 'No', bar: 'none', tickets: 0, entree: 'taco', dessert: 'yes', apps: 'no', page: '/catering' };

const ENV = { RESEND_API_KEY: 're_test', INQUIRY_FROM: "Señor Tequila's Website <inquiries@example.com>", INQUIRY_TO: 'a@example.com, b@example.com', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 'tok', TWILIO_FROM: '2405550100', LEAD_SMS_TO: '3015550111, 3015550122', META_CAPI_TOKEN: 'meta', QUOTE_SHEET_WEBHOOK: 'https://hooks.zapier.com/hooks/catch/1/abc' };
const KEYS = [...Object.keys(ENV), 'INQUIRY_TO_ALSO', 'INQUIRY_TO_CATERING', 'INQUIRY_TO_PRIVATE_PARTY', 'INQUIRY_BCC', 'TOAST_LEADS', 'TWILIO_MESSAGING_SERVICE_SID', 'LEAD_SMS_TO_CATERING', 'LEAD_SMS_TO_PRIVATE_PARTY', 'QUOTE_SMS_TO', 'QUOTE_COORDINATOR_EMAIL', 'QUOTE_GUEST_SMS', 'QUOTE_ICS', 'QUOTE_DRY_RUN', 'QUOTE_PREVIEW_SENDS', 'VERCEL_ENV', 'META_CAPI_TEST_CODE', 'GOOGLE_SA_JSON', 'QUOTE_CALENDAR_ID', 'QUOTE_CALENDAR_AS'];

let calls = [], down = {}, busy = [];
const kind = (url) => String(url).includes('oauth2.googleapis.com') ? 'gtoken' : String(url).includes('/freeBusy') ? 'gbusy' : String(url).includes('googleapis.com/calendar') ? 'gevent' : String(url).includes('toasttab.com') ? 'toast' : String(url).includes('twilio.com') ? 'twilio' : String(url).includes('resend.com') ? 'resend' : String(url).includes('zapier.com') ? 'sheet' : String(url).includes('facebook.com') ? 'meta' : 'other';
globalThis.fetch = async (url, init) => {
  const k = kind(url);
  const body = k === 'twilio' || k === 'gtoken' ? Object.fromEntries(new URLSearchParams(init.body)) : JSON.parse(init.body);
  calls.push({ k, url: String(url), body });
  if (down[k]) return { ok: false, status: 500, text: async () => 'down' };
  if (k === 'gtoken') return { ok: true, status: 200, text: async () => JSON.stringify({ access_token: 'ya29.test', expires_in: 3600 }) };
  if (k === 'gbusy') return { ok: true, status: 200, text: async () => JSON.stringify({ calendars: { [body.items[0].id]: { busy } } }) };
  if (k === 'gevent') return { ok: true, status: 200, text: async () => JSON.stringify({ id: 'evt123', htmlLink: 'https://calendar.google.com/event?eid=x' }) };
  return { ok: true, status: 200, text: async () => (k === 'toast' ? JSON.stringify({ lead: { leadGuid: 'toast-guid-1' } }) : '{}') };
};
const call = async (body, env = ENV, over = {}) => {
  calls = [];
  const saved = { ...process.env };
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, env);
  const req = { method: 'POST', headers: { host: 'www.senortequilas.com', origin: 'https://www.senortequilas.com', 'content-type': 'application/json', 'user-agent': 'test', 'x-forwarded-for': '203.0.113.9' }, body, ...over };
  const out = { headers: {} };
  const res = { setHeader: (k, v) => { out.headers[k] = v; }, status: (c) => { out.status = c; return res; }, json: (j) => { out.json = j; return res; } };
  const log = console.error, info = console.log, warn = console.warn; console.error = () => {}; console.log = () => {}; console.warn = () => {};
  try { await handler(req, res); } finally { console.error = log; console.log = info; console.warn = warn; process.env = saved; }
  return out;
};
const of = (k) => calls.filter((c) => c.k === k);

// Refusals
assert.equal((await call(PARTY, ENV, { method: 'GET' })).status, 405);
assert.equal((await call(PARTY, ENV, { headers: { host: 'www.senortequilas.com', origin: 'https://evil.example', 'content-type': 'application/json' } })).status, 403);
assert.equal((await call('not json')).status, 400);
let r = await call({ ...PARTY, company: 'Acme' }); assert.equal(r.status, 200); assert.equal(calls.length, 0, 'honeypot must not send');
r = await call({ ...PARTY, guests: 5, phone: '555-0100', slot: { date: '2020-01-06', min: 900 }, name: 'Maria' });
assert.equal(r.status, 422); assert.deepEqual(Object.keys(r.json.errors).sort(), ['guests', 'name', 'phone', 'slot']); assert.equal(calls.length, 0);
r = await call({ ...PARTY, apps: 'no', entree: 'none', dessert: 'no' }); assert.equal(r.status, 422); assert.ok(r.json.errors.food);
r = await call({ ...PARTY, date: '2020-01-01' }); assert.ok(r.json.errors.date);
r = await call({ ...PARTY, date: (new Date().getUTCFullYear() + 1) + '-02-14' }); assert.match(r.json.errors.date, /Valentine/);
r = await call({ ...CATERING, date: (new Date().getUTCFullYear() + 1) + '-02-14' }); assert.equal(r.status, 200, 'catering is open on Valentine\'s Day');
r = await call({ ...PARTY, slot: { ...PARTY.slot, min: PARTY.slot.min + 7 } }); assert.ok(r.json.errors.slot, 'off the half hour');
r = await call({ ...PARTY, slot: { date: PARTY.slot.date, min: 60 } }); assert.ok(r.json.errors.slot, 'outside Tomas\'s hours');

// The price is the server's own: 5+23 appetizers, 2 tickets at 8 to 26, fajitas 23 to 30, times 40.
const { q } = validateQuote({ ...PARTY, estimate: { total: [1, 2] } }, cfg);
assert.deepEqual([estimate(q, cfg).totalLo, estimate(q, cfg).totalHi], [(5 + 16 + 23) * 40, (23 + 52 + 30) * 40]);
assert.equal(describe(q, cfg).range, '$1,760 to $4,200');

// A private party, everything configured
r = await call(PARTY);
assert.equal(r.status, 200); assert.deepEqual(r.json, { ok: true, invite: true });
assert.equal(of('twilio').length, 2, 'both managers texted');
const text = of('twilio')[0].body.Body;
assert.match(text, /PRIVATE PARTY quote booked/); assert.match(text, /\$1,760 to \$4,200/); assert.ok(!/tequila/i.test(text), 'no restaurant name in a text'); assert.ok(/^[\x20-\x7E\n]+$/.test(text), 'plain ASCII');
const lead = of('toast')[0].body;
const fv = Object.fromEntries(lead.formValues.map((v) => [v.eventTypeFormFieldGuid, v.value]));
const pf = (await import('../src/data/business.json', { with: { type: 'json' } })).default.toast.eventTypes.privateEvent.fields;
assert.equal(fv[pf.guests], '40'); assert.equal(fv[pf.occasion], 'Birthday'); assert.equal(fv[pf.room], 'Yes'); assert.equal(fv[pf.flexible], 'Yes'); assert.equal(lead.isDateFlexible, true);
assert.match(fv[pf.notes], /INSTANT QUOTE: \$1,760 to \$4,200 for 40 guests/); assert.match(fv[pf.notes], /Call booked with Tomas/); assert.match(fv[pf.notes], /Vallarta patio/);
assert.equal(lead.firstName, 'Maria'); assert.equal(lead.phoneNumber, '3015694574');
const [team, guest] = of('resend').map((c) => c.body);
assert.deepEqual(team.to, ['a@example.com', 'b@example.com', 'tomas@senortequilas.com'], 'the coordinator is always on the email');
assert.match(team.subject, /^New private party quote: Maria Lopez, 40 guests/); assert.match(team.subject, /Call /);
assert.match(team.html, /Instant quote/); assert.match(team.html, /Call booked:/); assert.match(team.html, /Added to Toast/); assert.equal(team.reply_to, 'maria@example.com');
assert.deepEqual(guest.to, ['maria@example.com']); assert.match(guest.subject, /Your party quote and your call with Tomas, Maria/); assert.match(guest.html, /\$1,760 to \$4,200/);
for (const m of [team, guest]) assert.ok(!/—/.test(m.html + m.text + m.subject), 'no em dashes');
const ics = Buffer.from(guest.attachments[0].content, 'base64').toString('utf8');
assert.match(ics, /METHOD:REQUEST/); assert.match(ics, /ORGANIZER;CN="Tomas":mailto:tomas@senortequilas\.com/); assert.match(ics, /ATTENDEE;CN="Maria Lopez";[^\n]*\r?\n?[^\n]*mailto:maria@example\.com/);
const startUtc = zonedToUtc(PARTY.slot.date, PARTY.slot.min, cfg.call.timeZone).replace(/[-:]/g, '').replace('.000Z', 'Z');
assert.ok(ics.includes('DTSTART:' + startUtc)); assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75), 'folded at 75 octets');
assert.match(Buffer.from(team.attachments[0].content, 'base64').toString('utf8'), /METHOD:PUBLISH/);
const row = of('sheet')[0].body;
assert.equal(row.type, 'Private party'); assert.equal(row.campaign, 'Events and Catering'); assert.equal(row.ad, 'Party video 1'); assert.equal(row.leadId, 'toast-guid-1'); assert.equal(row.inToast, 'Yes');
assert.equal(row.status, 'Call booked'); assert.equal(row.estimateLow, 1760); assert.ok(row.callStart.endsWith('Z'));
const ev = of('meta')[0].body.data[0];
assert.equal(ev.event_name, 'Lead'); assert.equal(ev.event_id, 'evt-1'); assert.equal(ev.custom_data.content_category, 'private_event');
assert.equal(of('twilio').filter((c) => c.body.To === '+13015694574').length, 0, 'guest texts are off unless switched on');

// Catering: its own Toast type, the summary in the occasion box
r = await call(CATERING, { ...ENV, QUOTE_GUEST_SMS: 'on', INQUIRY_TO_CATERING: 'cater@example.com', QUOTE_SMS_TO: '2025550133' });
assert.equal(r.status, 200);
const cf = (await import('../src/data/business.json', { with: { type: 'json' } })).default.toast.eventTypes.catering.fields;
const cv = Object.fromEntries(of('toast')[0].body.formValues.map((v) => [v.eventTypeFormFieldGuid, v.value]));
assert.equal(cv[cf.delivery], 'Yes'); assert.equal(cv[cf.utensils], 'No'); assert.match(cv[cf.occasion], /^Occasion: Office lunch\nINSTANT QUOTE: \$880 to \$1,680/);
assert.deepEqual(of('resend')[0].body.to, ['cater@example.com', 'tomas@senortequilas.com']);
assert.deepEqual(of('twilio').map((c) => c.body.To).sort(), ['+12025550133', '+13015694574'], 'QUOTE_SMS_TO replaces the manager list; the guest is texted when switched on');
const gt = of('twilio').find((c) => c.body.To === '+13015694574').body.Body;
assert.match(gt, /^CRTs Germantown: hi Maria/); assert.match(gt, /Reply STOP to opt out\.$/); assert.ok(!/tequila/i.test(gt)); assert.ok(gt.length <= 160, 'one text segment: ' + gt.length);
assert.equal(of('meta')[0].body.data[0].custom_data.content_category, 'catering');

// INQUIRY_TO_ALSO adds people to the team email once each, whatever the overlap
r = await call(PARTY, { ...ENV, INQUIRY_TO_ALSO: 'Tomas@senortequilas.com, old@example.com, A@example.com' });
assert.deepEqual(of('resend')[0].body.to, ['a@example.com', 'b@example.com', 'tomas@senortequilas.com', 'old@example.com']);

// Toast down: the email says so, the booking still stands, the sheet gets our own id
down = { toast: true }; r = await call(PARTY); assert.equal(r.status, 200);
assert.match(of('resend')[0].body.html, /Not added to Toast/); assert.match(of('sheet')[0].body.leadId, /^Q-/); assert.equal(of('sheet')[0].body.inToast, 'No');
// Email down but the texts went: still booked. Everything down: the page tells the guest to call.
down = { resend: true }; r = await call(PARTY); assert.equal(r.status, 200); assert.equal(r.json.invite, false);
down = { resend: true, toast: true, twilio: true }; r = await call(PARTY); assert.equal(r.status, 502); assert.equal(of('sheet').length, 0, 'no sheet row for a lead nobody received');
down = {};
// Nothing configured at all
r = await call(PARTY, { TOAST_LEADS: 'off' }); assert.equal(r.status, 503);
// Calendar files off, sheet hook missing
r = await call(PARTY, { ...ENV, QUOTE_ICS: 'off', QUOTE_SHEET_WEBHOOK: '' }); assert.equal(r.status, 200); assert.equal(of('sheet').length, 0); assert.ok(of('resend').every((c) => !c.body.attachments));
// Dry runs send nothing: the switch, and every preview deployment
r = await call(PARTY, { ...ENV, QUOTE_DRY_RUN: 'on' }); assert.deepEqual(r.json, { ok: true, dryRun: true, estimate: { low: 1760, high: 4200 } }); assert.equal(calls.length, 0);
r = await call(PARTY, { ...ENV, VERCEL_ENV: 'preview' }); assert.equal(r.json.dryRun, true); assert.equal(calls.length, 0);
r = await call(PARTY, { ...ENV, VERCEL_ENV: 'preview', QUOTE_PREVIEW_SENDS: 'on' }); assert.ok(calls.length > 0);

// ---- Tomas's Google Calendar (GOOGLE_SA_JSON)
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const GCAL = { ...ENV, GOOGLE_SA_JSON: JSON.stringify({ client_email: 'quote@proj.iam.gserviceaccount.com', private_key: privateKey }, null, 2) };
const slotStart = Date.parse(zonedToUtc(PARTY.slot.date, PARTY.slot.min, cfg.call.timeZone));
const iso = (ms) => new Date(ms).toISOString();
const getSlots = async (env) => {
  calls = []; const saved = { ...process.env }; for (const k of KEYS) delete process.env[k]; Object.assign(process.env, env);
  const out = {}; const res = { setHeader() {}, status: (c) => { out.status = c; return res; }, json: (j) => { out.json = j; return res; } };
  const err = console.error; console.error = () => {};
  try { await slots({ method: 'GET', headers: {} }, res); } finally { console.error = err; process.env = saved; }
  return out;
};
// the card's list of open times
forgetToken(); busy = [];
r = await getSlots(ENV); assert.deepEqual(r.json, { ok: true, source: 'hours', taken: [] }); assert.equal(calls.length, 0, 'no key, no call to Google');
r = await getSlots(GCAL); assert.deepEqual(r.json, { ok: true, source: 'calendar', taken: [] });
assert.equal(of('gtoken')[0].body.grant_type, 'urn:ietf:params:oauth:grant-type:jwt-bearer');
const claim = JSON.parse(Buffer.from(of('gtoken')[0].body.assertion.split('.')[1], 'base64url'));
assert.equal(claim.iss, 'quote@proj.iam.gserviceaccount.com'); assert.equal(claim.sub, undefined); assert.equal(of('gbusy')[0].body.items[0].id, 'tomas@senortequilas.com');
// a meeting over the chosen half hour takes that slot and no other; one that only touches its edge takes nothing
busy = [{ start: iso(slotStart + 10 * 60000), end: iso(slotStart + 20 * 60000) }, { start: iso(slotStart - 3600000), end: iso(slotStart) }];
r = await getSlots(GCAL); const key = `${PARTY.slot.date}|${PARTY.slot.min}`;
assert.ok(r.json.taken.includes(key)); assert.equal(of('gtoken').length, 0, 'the token is reused');
assert.equal(r.json.taken.length, 1 + offered().filter((s) => s.start >= slotStart - 3600000 && s.end <= slotStart).length);
down = { gbusy: true }; r = await getSlots(GCAL); assert.deepEqual(r.json, { ok: true, source: 'hours', taken: [] }, 'Google down: offer his hours'); down = {};
// booking a time that is taken is refused before anything is sent
r = await call(PARTY, GCAL); assert.equal(r.status, 422); assert.match(r.json.errors.slot, /just taken/); assert.equal(of('twilio').length + of('toast').length + of('resend').length + of('gevent').length, 0);
// a free time: the call goes on his calendar, the team's email carries no file, the guest still gets the emailed invite
busy = [];
r = await call(PARTY, GCAL); assert.equal(r.status, 200); assert.deepEqual(r.json, { ok: true, invite: true });
let evt = of('gevent')[0];
assert.match(evt.url, /calendars\/tomas%40senortequilas\.com\/events\?sendUpdates=none$/);
assert.match(evt.body.summary, /^Quote call: Maria Lopez, private party, 40 guests$/); assert.equal(evt.body.start.dateTime, iso(slotStart)); assert.equal(evt.body.end.dateTime, iso(slotStart + 30 * 60000));
assert.equal(evt.body.attendees, undefined, 'a shared calendar may invite nobody'); assert.match(evt.body.description, /INSTANT QUOTE: \$1,760 to \$4,200/);
assert.equal(of('resend')[0].body.attachments, undefined); assert.match(of('resend')[0].body.html, /on Tomas&#39;s calendar/);
assert.match(Buffer.from(of('resend')[1].body.attachments[0].content, 'base64').toString(), /METHOD:REQUEST/); assert.equal(of('sheet')[0].body.onCalendar, 'Yes');
// acting as Tomas (domain-wide delegation): Google invites the guest, so no file goes by email at all
forgetToken();
r = await call(PARTY, { ...GCAL, QUOTE_CALENDAR_AS: 'tomas@senortequilas.com' }); assert.deepEqual(r.json, { ok: true, invite: true });
assert.equal(JSON.parse(Buffer.from(of('gtoken')[0].body.assertion.split('.')[1], 'base64url')).sub, 'tomas@senortequilas.com');
evt = of('gevent')[0]; assert.match(evt.url, /sendUpdates=all$/); assert.deepEqual(evt.body.attendees, [{ email: 'maria@example.com', displayName: 'Maria Lopez' }]);
assert.ok(of('resend').every((c) => !c.body.attachments));
// Google down at every step: the booking still goes through the old way, files and all
forgetToken(); down = { gtoken: true };
r = await call(PARTY, GCAL); assert.equal(r.status, 200); assert.ok(of('resend')[0].body.attachments, 'team file is back'); assert.match(of('resend')[0].body.html, /attached to add to your calendar/); assert.equal(of('sheet')[0].body.onCalendar, 'No');
// and the calendar alone counts as reaching the team
forgetToken(); down = { resend: true, toast: true, twilio: true };
r = await call(PARTY, GCAL); assert.equal(r.status, 200);
down = {}; forgetToken();

// Samples to look at
r = await call(PARTY);
fs.mkdirSync('design/gate-a/email', { recursive: true });
fs.writeFileSync('design/gate-a/email/quote-team.html', of('resend')[0].body.html);
fs.writeFileSync('design/gate-a/email/quote-guest.html', of('resend')[1].body.html);
fs.writeFileSync('design/gate-a/email/quote-guest.txt', of('resend')[1].body.text);
fs.writeFileSync('design/gate-a/email/quote-invite.ics', Buffer.from(of('resend')[1].body.attachments[0].content, 'base64'));
console.log('api/quote.js: all checks pass');
console.log('samples written to design/gate-a/email/');
