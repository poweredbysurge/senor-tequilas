// GET /api/quote-slots. Which of the coordinator's call times are already taken, so the quote
// card (src/components/QuoteFlow.astro) only offers the open ones. The card knows his hours
// from src/data/quote.json; this adds what his Google Calendar says. It answers with the taken
// half hours as "YYYY-MM-DD|minutes" in Eastern time, the way the card names a slot.
//
// Without GOOGLE_SA_JSON, or when Google cannot be reached, it answers with nothing taken and
// says so (source: 'hours'): the card then offers every half hour in his hours, as it did
// before the calendar was connected. api/quote.js checks the chosen time again when booking.
// See DESIGN-DEBT.md entry 188.
import cfg from '../src/data/quote.json' with { type: 'json' };
import { zonedToUtc } from './_lib/toast.js';
import { nowIn } from './_lib/quote.js';
import { readCredentials, busyBetween, overlaps } from './_lib/gcal.js';

const env = (name) => String(process.env[name] || '').replace(/[\u0000-\u001F\u007F\u00A0\u200B-\u200F\u2028\u2029\u2060\uFEFF]/g, ' ').trim();

// Every half hour the card could offer from now on, with the instants it starts and ends.
export function offered(now = new Date()) {
  const c = cfg.call, out = [];
  const today = nowIn(c.timeZone, now).date;
  const [y, m, d] = today.split('-').map(Number);
  for (let k = 0; k < c.lookahead; k++) {
    const t = new Date(Date.UTC(y, m - 1, d + k));
    const date = t.toISOString().slice(0, 10);
    const hours = c.hours[String(t.getUTCDay())];
    if (!hours) continue;
    for (let x = hours[0]; x + c.minutes <= hours[1]; x += 30) {
      const start = Date.parse(zonedToUtc(date, x, c.timeZone));
      if (start > now.getTime()) out.push({ key: `${date}|${x}`, start, end: start + c.minutes * 60000 });
    }
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ ok: false, code: 'method' }); }
  const cred = readCredentials(env('GOOGLE_SA_JSON'), { calendarId: env('QUOTE_CALENDAR_ID') || env('QUOTE_COORDINATOR_EMAIL') || cfg.call.email, actAs: env('QUOTE_CALENDAR_AS') });
  if (!cred) return res.status(200).json({ ok: true, source: 'hours', taken: [] });
  const slots = offered();
  if (!slots.length) return res.status(200).json({ ok: true, source: 'calendar', taken: [] });
  const r = await busyBetween(cred, slots[0].start, slots[slots.length - 1].end);
  if (!r.ok) {
    console.error('quote-slots: calendar not read', r.status || '', r.error);
    return res.status(200).json({ ok: true, source: 'hours', taken: [] });
  }
  return res.status(200).json({ ok: true, source: 'calendar', taken: slots.filter((s) => overlaps(r.busy, s.start, s.end)).map((s) => s.key) });
}
