// POST /api/quote. A guest priced a private party or a catering order on the site and booked
// a call with Tomas (src/components/QuoteFlow.astro). This sends the booking everywhere a lead
// has to land, reusing the paths the inquiry forms and the ad leads already use:
//
//   0. the call on the calendar      Google Calendar, when it is connected (_lib/gcal.js)
//   1. a text to the team            Twilio, the sender api/meta-lead.js uses
//   2. a lead in Toast               Catering & Events, as api/inquiry.js does
//   3. the managers' email           Resend, the inquiry template, marked "Instant quote",
//                                    with the call as a calendar file to add
//   4. a row in the leads sheet      one POST to a Zapier catch hook, which writes the row
//                                    (and can put the call on Tomas's Google Calendar)
//   5. the guest's confirmation      email with the estimate, the call time and the invite;
//                                    and a text, when guest texts are switched on
//   6. the lead to Meta              Conversions API, matched to the browser pixel's event
//
// Nothing here can cost a booking: every step has a time limit, none throws, and the guest is
// told it worked as soon as the team has been reached by any one of text, Toast or email.
// The price is worked out again here from src/data/quote.json; the browser's number is ignored.
// See DESIGN-DEBT.md entry 187.
//
// Environment, set in Vercel. Everything api/inquiry.js and api/meta-lead.js document applies
// (RESEND_API_KEY, INQUIRY_FROM, INQUIRY_TO and INQUIRY_TO_CATERING / _PRIVATE_PARTY,
// INQUIRY_TO_ALSO, INQUIRY_BCC, TOAST_LEADS, TWILIO_*, LEAD_SMS_TO and LEAD_SMS_TO_CATERING / _PRIVATE_PARTY,
// META_CAPI_*). The quote adds:
//   QUOTE_SHEET_WEBHOOK   the Zapier catch hook URL. Without it no sheet row is written.
//   QUOTE_SMS_TO          optional. Mobile numbers for the team text on quotes only, replacing
//                         LEAD_SMS_TO for them.
//   QUOTE_COORDINATOR_EMAIL  optional. Replaces call.email in quote.json: the coordinator who
//                         is always on the managers' email and is the organizer of the invite.
//   QUOTE_GUEST_SMS       set to "on" to text the guest a confirmation. Off by default: the
//                         number's registration with the carriers has to cover guest texts first.
//   QUOTE_ICS             set to "off" to stop the emailed calendar files altogether.
//   GOOGLE_SA_JSON, QUOTE_CALENDAR_ID, QUOTE_CALENDAR_AS
//                         the coordinator's Google Calendar, documented in _lib/gcal.js. With
//                         the key set, a call time that is taken on his calendar is refused,
//                         and a booked call is put on his calendar, so the team's email carries
//                         no calendar file. With QUOTE_CALENDAR_AS too, Google invites the guest
//                         and the guest's email carries none either. See entry 188.
//   QUOTE_DRY_RUN         set to "on" to check and build everything and send nothing. Preview
//                         deployments are a dry run by themselves unless QUOTE_PREVIEW_SENDS is "on".
import { checkBotId } from 'botid/server';
import business from '../src/data/business.json' with { type: 'json' };
import cfg from '../src/data/quote.json' with { type: 'json' };
import { buildInquiryEmail, formatPhone } from './_lib/inquiry-email.js';
import { buildQuoteConfirmation } from './_lib/quote-email.js';
import { sendToastLead } from './_lib/toast.js';
import { sendMetaEvent } from './_lib/meta-capi.js';
import { sendSms } from './_lib/sms.js';
import { buildIcs } from './_lib/ics.js';
import { readCredentials, busyBetween, overlaps, addEvent } from './_lib/gcal.js';
import { validateQuote, describe, toInquiry, sheetRow, teamText, guestText } from './_lib/quote.js';

const env = (name) => String(process.env[name] || '').replace(/[\u0000-\u001F\u007F\u00A0\u200B-\u200F\u2028\u2029\u2060\uFEFF]/g, ' ').trim();
const list = (v) => String(v || '').split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max);
const addressOf = (from) => { const m = /<([^>]+)>/.exec(from); return (m ? m[1] : from).trim(); };

function sameSite(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  let host;
  try { host = new URL(origin).host; } catch { return false; }
  return host === req.headers.host || host === new URL(business.siteUrl).host;
}

// One POST with a time limit that never throws.
async function post(url, init, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { method: 'POST', ...init, signal: ctrl.signal });
    return r.ok ? { ok: true } : { ok: false, status: r.status, error: (await r.text().catch(() => '')).slice(0, 300) };
  } catch (e) {
    return { ok: false, error: e && e.name === 'AbortError' ? 'timed out' : String(e && e.message || e) };
  } finally { clearTimeout(timer); }
}
const resend = (key, mail) => post('https://api.resend.com/emails', { headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(mail) }, 8000);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, code: 'method' }); }
  if (!sameSite(req)) return res.status(403).json({ ok: false, code: 'origin' });
  try {
    const verification = await checkBotId({ advancedOptions: { headers: req.headers } });
    if (verification.isBot) {
      console.warn('[quote] blocked by BotID', { ua: req.headers['user-agent'], referer: req.headers.referer });
      return res.status(403).json({ ok: false, code: 'bot' });
    }
  } catch (err) {
    // Fail open: a BotID outage must never cost the restaurant a booking.
    console.error('[quote] BotID check errored, delivering anyway:', err && err.message);
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false, code: 'body' });
  // The honeypot: a field no person can see. A filled one is a bot, and it is told it worked.
  if (clean(body.company, 200)) return res.status(200).json({ ok: true });

  const now = new Date();
  const { q, errors } = validateQuote(body, cfg, now);
  if (Object.keys(errors).length) return res.status(422).json({ ok: false, code: 'invalid', errors });

  const d = describe(q, cfg);
  const inq = toInquiry(q, cfg, d);
  const leadId = 'Q-' + now.getTime().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const coordinator = { name: cfg.call.with, email: env('QUOTE_COORDINATOR_EMAIL') || cfg.call.email };

  const cred = readCredentials(env('GOOGLE_SA_JSON'), { calendarId: env('QUOTE_CALENDAR_ID') || coordinator.email, actAs: env('QUOTE_CALENDAR_AS') });

  const dryRun = env('QUOTE_DRY_RUN').toLowerCase() === 'on' || (env('VERCEL_ENV') === 'preview' && env('QUOTE_PREVIEW_SENDS').toLowerCase() !== 'on');
  if (dryRun) {
    console.log('quote: dry run, nothing sent', leadId, inq.form, d.range, d.callText);
    return res.status(200).json({ ok: true, dryRun: true, estimate: { low: d.est.totalLo, high: d.est.totalHi } });
  }

  // The calendar has the last word on the call time: someone else may have taken it since the
  // card was drawn. If Google cannot be asked, the booking goes ahead; a person sorts it out.
  if (cred) {
    const free = await busyBetween(cred, d.callStart, d.callEnd, { timeoutMs: 3000 });
    if (free.ok && overlaps(free.busy, Date.parse(d.callStart), Date.parse(d.callEnd))) {
      return res.status(422).json({ ok: false, code: 'invalid', errors: { slot: 'That time was just taken. Please pick another.' } });
    }
    if (!free.ok) console.error('quote: calendar not checked', free.status || '', free.error);
  }

  const key = env('RESEND_API_KEY').replace(/\s/g, '');
  const from = env('INQUIRY_FROM');
  const perForm = env('INQUIRY_TO_' + inq.form.toUpperCase().replace(/-/g, '_'));
  const to = [...new Set([...list(perForm || env('INQUIRY_TO')), ...list(env('INQUIRY_TO_ALSO')), coordinator.email].filter(Boolean).map((a) => a.toLowerCase()))];
  const bcc = list(env('INQUIRY_BCC'));
  const mailReady = !!(key && from && to.length);
  if (!mailReady) console.error('quote: email not configured', { key: !!key, from: !!from, to: to.length });

  const twilio = { sid: env('TWILIO_ACCOUNT_SID'), token: env('TWILIO_AUTH_TOKEN').replace(/\s/g, ''), service: env('TWILIO_MESSAGING_SERVICE_SID'), from: env('TWILIO_FROM'), tag: 'quote' };
  const teamNumbers = list(env('QUOTE_SMS_TO') || env('LEAD_SMS_TO_' + inq.form.toUpperCase().replace(/-/g, '_')) || env('LEAD_SMS_TO'));

  // The text and Toast go out together, first. The text is what gets a person moving, and the
  // email has to wait for Toast so it can say whether the lead is already in there.
  // The call goes on the coordinator's calendar in the same breath, when it is connected.
  const [texts, toast, cal] = await Promise.all([
    sendSms(teamNumbers, teamText(q, cfg, d), twilio).catch((e) => { console.error('quote: texts threw', e && e.message); return { configured: true, sent: 0, failed: 1 }; }),
    env('TOAST_LEADS').toLowerCase() === 'off' ? Promise.resolve(undefined) : sendToastLead(inq, business.toast),
    cred ? addEvent(cred, {
      start: d.callStart, end: d.callEnd, timeZone: cfg.call.timeZone,
      summary: `Quote call: ${q.name}, ${d.label.toLowerCase()}, ${q.guests} guests`,
      description: `Call ${q.name} at ${formatPhone(q.phone)} (${q.email}).\n\n${inq.details}\n\nBooked on the website, ${q.page}.`,
      location: `Call ${formatPhone(q.phone)}`,
      guests: [{ name: q.name, email: q.email }],
    }) : Promise.resolve({ ok: false, skipped: true }),
  ]);
  if (cred) { if (cal.ok) console.log('quote: on the calendar', cal.id, cal.invited ? 'guest invited by Google' : ''); else console.error('quote: calendar event refused', cal.status || '', cal.error); }
  if (!texts.configured) console.error('quote: team text not configured');
  if (toast) { if (toast.ok) console.log('quote: toast lead', toast.leadGuid); else console.error('quote: toast refused', toast.status || '', toast.error); }

  // The call as a calendar file. The guest's copy is an invitation from the coordinator, so
  // an answer goes to a real inbox; the team's copy is a plain event to add.
  const icsOn = env('QUOTE_ICS').toLowerCase() !== 'off';
  const event = {
    uid: `${leadId.toLowerCase()}@${new URL(business.siteUrl).host.replace(/^www\./, '')}`,
    start: d.callStart, end: d.callEnd, now,
    location: `Phone call. ${coordinator.name} calls ${formatPhone(q.phone)}`,
  };
  const attach = (name, ics, method) => [{ filename: name, content: Buffer.from(ics, 'utf8').toString('base64'), content_type: `text/calendar; charset=utf-8; method=${method}` }];
  const guestIcs = icsOn && !(cal.ok && cal.invited) ? buildIcs({ ...event, method: 'REQUEST', summary: `Your ${q.type === 'catering' ? 'catering' : 'party'} quote call with ${coordinator.name}, ${business.name}`,
    description: `${coordinator.name} from ${business.name} calls you at ${formatPhone(q.phone)} to go over your quote and confirm your final price.\n\nYour estimate: ${d.range} for ${q.guests} guests, ${d.fees}.\n\nNeed a different time? Call ${formatPhone(business.telephone)}.`,
    organizer: coordinator, attendees: [{ name: q.name, email: q.email }] }) : '';
  const teamIcs = icsOn && !cal.ok ? buildIcs({ ...event, method: 'PUBLISH', summary: `Quote call: ${q.name}, ${d.label.toLowerCase()}, ${q.guests} guests`,
    description: `Call ${q.name} at ${formatPhone(q.phone)} (${q.email}).\n\n${inq.details}`, location: `Call ${formatPhone(q.phone)}` }) : '';

  let mail = { ok: false, skipped: true };
  if (mailReady) {
    const m = buildInquiryEmail(inq, { business, toast, when: now, quote: { callText: d.callText, range: d.range, who: coordinator.name, calendar: cal.ok ? 'added' : teamIcs ? 'attached' : '' } });
    mail = await resend(key, { from, to, ...(bcc.length ? { bcc } : {}), subject: m.subject, html: m.html, text: m.text, reply_to: q.email,
      ...(teamIcs ? { attachments: attach('quote-call.ics', teamIcs, 'PUBLISH') } : {}), tags: [{ name: 'form', value: 'quote_' + inq.form.replace(/-/g, '_') }] });
    if (!mail.ok) console.error('quote: resend refused', mail.status || '', mail.error);
  }

  const reached = texts.sent > 0 || (toast && toast.ok) || mail.ok || cal.ok;
  if (!reached) {
    console.error('quote: nobody reached', leadId);
    return res.status(mailReady || texts.configured ? 502 : 503).json({ ok: false, code: mailReady || texts.configured ? 'send_failed' : 'not_configured' });
  }
  console.log('quote: booked', leadId, inq.form, q.page, `texts ${texts.sent}`, toast ? (toast.ok ? 'toast ok' : 'toast failed') : 'toast off', mail.ok ? 'email ok' : 'email failed', cred ? (cal.ok ? 'calendar ok' : 'calendar failed') : 'calendar off');

  // The team has it. Everything below is a courtesy or a record, sent together; a failure is
  // logged and the guest is still told the call is booked.
  const hook = env('QUOTE_SHEET_WEBHOOK');
  const [sheet, confirm, guestSms, meta] = await Promise.all([
    /^https:\/\//.test(hook)
      ? post(hook, { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sheetRow(q, cfg, { d, leadId: (toast && toast.leadGuid) || leadId, toastOk: !!(toast && toast.ok), onCalendar: !!cal.ok, now })) }, 5000)
      : Promise.resolve({ ok: false, skipped: true }),
    mailReady ? (() => { const c = buildQuoteConfirmation(q, d, { business, cfg });
      return resend(key, { from, to: [q.email], subject: c.subject, html: c.html, text: c.text, reply_to: to,
        ...(guestIcs ? { attachments: attach('invite.ics', guestIcs, 'REQUEST') } : {}), tags: [{ name: 'form', value: 'quote_confirmation' }] }); })() : Promise.resolve({ ok: false, skipped: true }),
    env('QUOTE_GUEST_SMS').toLowerCase() === 'on'
      ? sendSms([q.phone], guestText(q, cfg, d, formatPhone(business.telephone).replace(/[()]/g, '').replace(' ', '-')), { ...twilio, tag: 'quote guest' }).catch(() => ({ configured: true, sent: 0, failed: 1 }))
      : Promise.resolve({ skipped: true }),
    sendMetaEvent(inq, {
      siteUrl: business.siteUrl, eventId: clean(body.eventId, 64), fbp: clean(body.fbp, 200), fbc: clean(body.fbc, 400),
      ip: String(req.headers['x-forwarded-for'] || '').split(',')[0].trim(), ua: clean(req.headers['user-agent'], 400),
    }, { pixelId: business.metaPixel && business.metaPixel.id, token: env('META_CAPI_TOKEN').replace(/\s/g, ''), testCode: env('META_CAPI_TEST_CODE'), version: env('META_GRAPH_VERSION') || undefined }),
  ]);
  if (!sheet.ok) console.error('quote: sheet row', sheet.skipped ? 'not configured (QUOTE_SHEET_WEBHOOK)' : `refused ${sheet.status || ''} ${sheet.error || ''}`);
  if (!confirm.ok && !confirm.skipped) console.error('quote: confirmation refused', confirm.status || '', confirm.error);
  if (guestSms.configured === false) console.error('quote: guest text not configured');
  if (!meta.ok && !meta.skipped) console.error('quote: meta capi refused', meta.status || '', meta.error);
  return res.status(200).json({ ok: true, invite: !!((guestIcs && confirm.ok) || (cal.ok && cal.invited)) });
}
