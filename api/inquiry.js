// POST /api/inquiry. Takes one of the four inquiry forms and emails the managers through
// Resend. The site is static; this is its only server code. See DESIGN-DEBT.md entry 107.
//
// Environment, set in Vercel:
//   RESEND_API_KEY   required. Without it the endpoint answers 503 and the form tells the
//                    guest to call, so nothing is ever silently dropped.
//   INQUIRY_FROM     required. A sender on a domain verified in Resend, for example
//                    "Señor Tequila's Website <inquiries@senortequilas.com>".
//   INQUIRY_TO       required. One or more manager addresses, comma separated.
//   INQUIRY_TO_CATERING, INQUIRY_TO_PRIVATE_PARTY, INQUIRY_TO_QUINCEANERA, INQUIRY_TO_WEDDING,
//   INQUIRY_TO_CONTACT
//                    optional. Recipients for one form only, replacing INQUIRY_TO for it.
//   INQUIRY_TO_ALSO  optional. Addresses added to every event lead email, on top of INQUIRY_TO
//                    or the per-form list: the website event forms here, the ad leads in
//                    api/meta-lead.js and the quotes in api/quote.js. Not the contact form.
//                    The one place to add a person to every lead path at once.
//   INQUIRY_BCC      optional. Addresses blind copied on the managers' notification, for
//                    someone watching the forms. Not shown to the managers, not copied on the
//                    guest's confirmation, and not part of any reply-to.
//   INQUIRY_CONFIRM  optional. Set to "off" to stop the confirmation sent to a guest who
//                    gave an email address.
//   TOAST_LEADS      optional. Set to "off" to stop sending event inquiries into Toast
//                    Catering & Events. See DESIGN-DEBT.md entry 148.
//   META_CAPI_TOKEN, META_CAPI_TEST_CODE, META_GRAPH_VERSION
//                    the Meta Conversions API, documented in _lib/meta-capi.js. Without the
//                    token no event is sent and nothing else changes. See entry 151.
//
// The four event forms are also sent into Toast as leads. Toast emails the guest its own
// confirmation, so when Toast takes the lead the site sends the managers only. When Toast does
// not, the guest gets the site's confirmation instead and the managers' email says to enter
// the lead by hand.
import { checkBotId } from 'botid/server';
import business from '../src/data/business.json' with { type: 'json' };
import { buildInquiryEmail, buildConfirmationEmail, FORMS } from './_lib/inquiry-email.js';
import { sendToastLead, TOAST_FORMS } from './_lib/toast.js';
import { sendMetaEvent } from './_lib/meta-capi.js';

// A value pasted into a dashboard can carry characters nobody can see: a line separator, a
// zero-width space, a byte order mark. One on the end of the API key made every send throw on
// the first live test. Settings are cleaned before use. See DESIGN-DEBT.md entry 110.
const env = (name) => String(process.env[name] || '').replace(/[\u0000-\u001F\u007F\u00A0\u200B-\u200F\u2028\u2029\u2060\uFEFF]/g, ' ').trim();
const list = (v) => String(v || '').split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
const clean = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim().slice(0, max);

export function validate(body) {
  const b = body && typeof body === 'object' ? body : {};
  const inq = {
    form: clean(b.form, 40),
    name: clean(b.name, 120).replace(/\n/g, ' '),
    phone: clean(b.phone, 40).replace(/\n/g, ' '),
    email: clean(b.email, 160).replace(/\s/g, ''),
    date: clean(b.date, 10),
    guests: clean(b.guests, 6),
    time: clean(b.time, 5),
    utensils: clean(b.utensils, 3),
    delivery: clean(b.delivery, 3),
    room: clean(b.room, 3),
    flexible: clean(b.flexible, 3),
    details: clean(b.details, 4000),
    page: clean(b.page, 200),
  };
  const errors = {};
  if (!FORMS[inq.form]) errors.form = 'Unknown form.';
  if (inq.name.length < 2) errors.name = 'Please enter your name.';
  // An event form is answered by phone, so the phone is required and the email is a courtesy.
  // The contact form is answered in writing, so it is the other way round.
  const event = FORMS[inq.form] ? FORMS[inq.form].event : true;
  const digits = inq.phone.replace(/\D/g, '');
  if (inq.phone || event) {
    if (digits.length < 10 || digits.length > 15) errors.phone = 'Please enter a phone number with its area code.';
  }
  if (inq.email || !event) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(inq.email)) errors.email = 'Please enter an email address we can reply to.';
  }
  if (!event && inq.details.length < 2) errors.details = 'Please write your message.';
  if (!event) { inq.date = ''; inq.guests = ''; }
  // The event forms also go into Toast, which needs a first and last name, an email for its
  // confirmation, a head count, and the questions its own form asks. See entry 148.
  const toast = TOAST_FORMS[inq.form];
  const yesNo = (v) => v === 'Yes' || v === 'No';
  if (toast) {
    if (inq.name.split(/\s+/).length < 2 && !errors.name) errors.name = 'Please enter your first and last name.';
    if (!inq.email && !errors.email) errors.email = 'Please enter your email for the confirmation.';
    if (!inq.guests) errors.guests = 'Please enter a number of guests.';
    if (toast.type === 'catering') {
      if (!inq.date) errors.date = 'Please pick a date.';
      if (!inq.time) errors.time = 'Please pick a time.';
      if (!yesNo(inq.utensils)) errors.utensils = 'Please say whether you need utensils.';
      if (!yesNo(inq.delivery)) errors.delivery = 'Please say whether you want delivery.';
      inq.room = ''; inq.flexible = '';
    } else {
      if (!yesNo(inq.room)) errors.room = 'Please say whether you need a private room.';
      if (!yesNo(inq.flexible)) errors.flexible = 'Please say whether your date is flexible.';
      inq.utensils = ''; inq.delivery = '';
    }
  } else { inq.time = ''; inq.utensils = ''; inq.delivery = ''; inq.room = ''; inq.flexible = ''; }
  if (inq.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(inq.time)) errors.time = 'Please pick a time.';
  if (inq.date && !/^\d{4}-\d{2}-\d{2}$/.test(inq.date)) errors.date = 'Please pick a date.';
  if (inq.guests) {
    const n = Number(inq.guests);
    if (!Number.isInteger(n) || n < 1 || n > 5000) errors.guests = 'Please enter a number of guests.';
    else inq.guests = String(n);
  }
  if (!/^\/[\w\-/]*$/.test(inq.page)) inq.page = '/';
  return { inq, errors };
}

function sameSite(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // same-origin form posts from older browsers send none
  let host;
  try { host = new URL(origin).host; } catch { return false; }
  return host === req.headers.host || host === new URL(business.siteUrl).host;
}

// A browser with scripts off posts the form the old way and has to be shown a page, not JSON.
const page = (title, line) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head><body style="margin:0;background:#121210;color:#EAE2D6;font-family:Barlow,Helvetica,Arial,sans-serif;display:grid;place-items:center;min-height:100vh;"><main style="max-width:34rem;padding:32px;text-align:center;"><h1 style="font-family:'Archivo Black','Arial Black',sans-serif;text-transform:uppercase;color:#F6EFE4;font-size:28px;line-height:1.05;margin:0 0 12px;">${title}</h1><p style="font-size:17px;line-height:1.6;margin:0 0 22px;">${line}</p><a href="/" style="color:#38B049;font-weight:800;">Back to the site</a></main></body></html>`;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  // Scripts on: the page posts JSON and reads JSON back. Scripts off: an ordinary form post.
  const plain = !/application\/json/i.test(String(req.headers['content-type'] || ''));
  if (plain && req.method === 'POST') {
    res.json = (j) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      const phone = business.telephone.replace(/^\+1-/, '');
      return res.send(j.ok ? page('Your request is in', 'Thank you. We will call you back.')
        : j.code === 'invalid' ? page('One thing to fix', Object.values(j.errors)[0] + ' Please go back and try again.')
        : page('That did not send', `Please call us at <a href="tel:${business.telephone.replace(/-/g, '')}" style="color:#38B049;font-weight:800;">${phone}</a> and we will take it from there.`));
    };
    if (req.body && typeof req.body === 'object' && !req.body.page) {
      try { req.body.page = new URL(req.headers.referer).pathname; } catch { /* no referer */ }
    }
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, code: 'method' }); }
  if (!sameSite(req)) return res.status(403).json({ ok: false, code: 'origin' });

  // Vercel BotID: an invisible check that the post came from a real browser on the site. The
  // client half is in Base.astro. A bot gets a 403, which the form and the no-JS page both turn
  // into "please call us". A guest with scripts off cannot pass it either, and gets the same.
  try {
    const verification = await checkBotId({ advancedOptions: { headers: req.headers } });
    if (verification.isBot) {
      console.warn('[inquiry] blocked by BotID', {
        ua: req.headers['user-agent'], referer: req.headers.referer,
      });
      return res.status(403).json({ ok: false, code: 'bot' });
    }
  } catch (err) {
    // Fail open: a BotID outage must never cost the restaurant a booking.
    console.error('[inquiry] BotID check errored, delivering anyway:', err && err.message);
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false, code: 'body' });

  // The honeypot: a field no person can see. A filled one is a bot, and it is told it worked.
  if (clean(body.company, 200)) return res.status(200).json({ ok: true });

  const { inq, errors } = validate(body);
  if (Object.keys(errors).length) return res.status(422).json({ ok: false, code: 'invalid', errors });

  const key = env('RESEND_API_KEY').replace(/\s/g, '');
  const from = env('INQUIRY_FROM');
  const perForm = env('INQUIRY_TO_' + inq.form.toUpperCase().replace(/-/g, '_'));
  // One address once, however the lists overlap or are capitalised.
  const also = FORMS[inq.form].event ? list(env('INQUIRY_TO_ALSO')) : [];
  const to = [...new Map([...list(perForm || env('INQUIRY_TO')), ...also].map((a) => [a.toLowerCase(), a])).values()];
  const bcc = list(env('INQUIRY_BCC'));
  if (!key || !from || !to.length) {
    console.error('inquiry: not configured', { key: !!key, from: !!from, to: to.length });
    return res.status(503).json({ ok: false, code: 'not_configured' });
  }

  // Toast first, so the managers' email can say whether the lead is already in Toast. It never
  // throws and gives up after a few seconds, so it cannot stop the email going out.
  let toast;
  if (TOAST_FORMS[inq.form] && env('TOAST_LEADS').toLowerCase() !== 'off') {
    toast = await sendToastLead(inq, business.toast);
    if (toast.ok) console.log('inquiry: toast lead', toast.leadGuid);
    else console.error('inquiry: toast refused', toast.status || '', toast.error);
  }

  const { subject, html, text } = buildInquiryEmail(inq, { business, toast });
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, ...(bcc.length ? { bcc } : {}), subject, html, text, ...(inq.email ? { reply_to: inq.email } : {}), tags: [{ name: 'form', value: inq.form.replace(/-/g, '_') }] }),
    });
    if (!r.ok) {
      console.error('inquiry: resend refused', r.status, (await r.text()).slice(0, 300));
      return res.status(502).json({ ok: false, code: 'send_failed' });
    }
    console.log('inquiry: sent', inq.form, inq.page, toast ? (toast.ok ? 'toast ok' : 'toast failed') : '');
    // The lead to Meta, matched to the browser pixel's copy by the event ID. Only after the
    // managers have it, so a lead Meta counts is one the restaurant actually received.
    const meta = await sendMetaEvent(inq, {
      siteUrl: business.siteUrl,
      eventId: clean(body.eventId, 64),
      fbp: clean(body.fbp, 200),
      fbc: clean(body.fbc, 400),
      ip: String(req.headers['x-forwarded-for'] || '').split(',')[0].trim(),
      ua: clean(req.headers['user-agent'], 400),
    }, {
      pixelId: business.metaPixel && business.metaPixel.id,
      token: env('META_CAPI_TOKEN').replace(/\s/g, ''),
      testCode: env('META_CAPI_TEST_CODE'),
      version: env('META_GRAPH_VERSION') || undefined,
    });
    if (!meta.ok && !meta.skipped) console.error('inquiry: meta capi refused', meta.status || '', meta.error);
    // The guest's copy. A reply to it goes to every manager, the same group that got the
    // inquiry. It is a courtesy: the managers already have the inquiry, so a failure
    // here is logged and the guest is still told it went through.
    // Toast already emailed the guest when it took the lead, so this goes out only when it did not.
    if (inq.email && !(toast && toast.ok) && env('INQUIRY_CONFIRM').toLowerCase() !== 'off') {
      try {
        const c = buildConfirmationEmail(inq, { business });
        const cr = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from, to: [inq.email], subject: c.subject, html: c.html, text: c.text, reply_to: to, tags: [{ name: 'form', value: 'confirmation' }] }),
        });
        if (!cr.ok) console.error('inquiry: confirmation refused', cr.status);
      } catch (e) { console.error('inquiry: confirmation unreachable', e && e.message); }
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('inquiry: resend unreachable', e && e.message);
    return res.status(502).json({ ok: false, code: 'send_failed' });
  }
}
