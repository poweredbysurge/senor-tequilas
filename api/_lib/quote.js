// The instant quote, server half. The page (src/components/QuoteFlow.astro) asks eight
// questions, shows a price range and books a call with Tomas. This file checks what the page
// sent, works the price out again from src/data/quote.json so a number is never taken on the
// browser's word, and turns the booking into the shapes the rest of the lead flow already
// speaks: an inquiry for Toast and the managers' email, a row for the leads sheet, a text.
// Pure functions, no network. See DESIGN-DEBT.md entry 187.
import { zonedToUtc } from './toast.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const clean = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim().slice(0, max);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z'));
const parts = (s) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d, w: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; };
const ord = (d) => d + ((d % 100 >= 11 && d % 100 <= 13) ? 'th' : (['th', 'st', 'nd', 'rd'][d % 10] || 'th'));

export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
// 870 as "2:30pm", the way the page writes a time.
export const clock = (m) => { if (m >= 1440) return '12:00am'; const h = Math.floor(m / 60); return (h % 12 || 12) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? 'am' : 'pm'); };
export const longDate = (s) => { const p = parts(s); return `${DAYS[p.w]}, ${MONTHS[p.m - 1]} ${ord(p.d)}`; };
export const shortDate = (s) => { const p = parts(s); return `${DAYS[p.w].slice(0, 3)}, ${MONTHS[p.m - 1].slice(0, 3)} ${p.d}`; };

// Today's date and the minutes since midnight in a time zone.
export function nowIn(timeZone, now = new Date()) {
  const p = {};
  new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(now).forEach((x) => { p[x.type] = +x.value; });
  return { date: `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`, min: (p.hour % 24) * 60 + p.minute };
}
const thanksgiving = (y) => { const w = new Date(Date.UTC(y, 10, 1)).getUTCDay(); return 1 + ((4 - w + 7) % 7) + 21; };
// The dates on the private parties page: closed December 24 and 25, and no private parties on
// four holidays. Returns the reason, or '' when the date is open.
export function blocked(date, type) {
  const p = parts(date);
  if (p.m === 12 && (p.d === 24 || p.d === 25)) return "We're closed December 24 and 25. Please pick another date.";
  if (type !== 'party') return '';
  const h = p.m === 2 && p.d === 14 ? "Valentine's Day" : p.m === 5 && p.d === 5 ? 'Cinco de Mayo' : p.m === 7 && p.d === 4 ? 'July 4' : p.m === 11 && p.d === thanksgiving(p.y) ? 'Thanksgiving' : '';
  return h ? `Private parties aren't booked on ${h}. Please pick another date, or call us.` : '';
}

// The price range per guest and in total, from the picks alone.
export function estimate(q, cfg) {
  let lo = 0, hi = 0;
  const rows = [];
  const add = (label, a, b) => { lo += a; hi += b; rows.push([label, a, b]); };
  if (q.apps) add('Appetizers', cfg.appetizers[0], cfg.appetizers[1]);
  const bar = cfg.bar[q.bar];
  if (bar && q.bar !== 'none') {
    const n = q.bar === 'tickets' ? q.tickets : 1;
    add(q.bar === 'tickets' ? `Drink tickets (${n} per guest)` : bar[0], bar[1] * n, bar[2] * n);
  }
  const ent = cfg.entree[q.entree];
  if (ent && q.entree !== 'none') add(ent[0], ent[1], ent[2]);
  if (q.dessert) add('Dessert buffet', cfg.dessert[0], cfg.dessert[1]);
  return { lo, hi, totalLo: lo * q.guests, totalHi: hi * q.guests, rows };
}

// Is this call time one the page could have offered? Tomas's hours, on the half hour, not on
// a closed day, not in the past and not further out than the page shows. A slot picked a few
// minutes before it stopped being offered is still taken: the guest was looking at it.
export function slotProblem(slot, cfg, now = new Date()) {
  const c = cfg.call;
  if (!slot || !isDate(slot.date) || !Number.isInteger(slot.min)) return 'Pick a time for your call.';
  const p = parts(slot.date);
  if (p.m === 12 && (p.d === 24 || p.d === 25)) return 'We are closed that day. Please pick another time.';
  const hours = c.hours[String(p.w)];
  if (!hours || slot.min < hours[0] || slot.min + c.minutes > hours[1] || slot.min % 30) return 'That time is not open. Please pick another.';
  const start = Date.parse(zonedToUtc(slot.date, slot.min, c.timeZone));
  if (start < now.getTime() + 15 * 60000) return 'That time has passed. Please pick another.';
  if (start > now.getTime() + (c.lookahead + 1) * 86400000) return 'That time is too far out. Please pick another.';
  return '';
}

// Checks a booking as posted by the page. Returns the cleaned quote and a map of what is wrong.
export function validateQuote(body, cfg, now = new Date()) {
  const b = body && typeof body === 'object' ? body : {};
  const yn = (v) => (v === 'Yes' || v === 'No' ? v : '');
  const q = {
    type: b.type === 'catering' ? 'catering' : b.type === 'party' ? 'party' : '',
    date: clean(b.date, 10),
    start: Number(b.start), end: Number(b.end),
    flexible: b.flexible === true || b.flexible === 'Yes' ? 'Yes' : 'No',
    occasion: clean(b.occasion, 80).replace(/\n/g, ' '),
    room: yn(b.room), delivery: yn(b.delivery), utensils: yn(b.utensils),
    guests: Number(b.guests),
    apps: b.apps === true || b.apps === 'yes',
    bar: clean(b.bar, 10), tickets: Number(b.tickets) || 0,
    entree: clean(b.entree, 10),
    dessert: b.dessert === true || b.dessert === 'yes',
    slot: b.slot && typeof b.slot === 'object' ? { date: clean(b.slot.date, 10), min: Number(b.slot.min) } : null,
    name: clean(b.name, 120).replace(/\s+/g, ' '),
    phone: clean(b.phone, 40).replace(/\n/g, ' '),
    email: clean(b.email, 160).replace(/\s/g, ''),
    notes: clean(b.notes, 1500),
    page: clean(b.page, 200),
    // Where the visitor came from, for the leads sheet. Never trusted for anything else.
    utm: Object.fromEntries(['source', 'medium', 'campaign', 'content', 'term'].map((k) => [k, clean(b.utm && b.utm[k], 120).replace(/\n/g, ' ')])),
  };
  const e = {};
  if (!q.type) e.type = 'Pick private party or catering.';
  const today = nowIn(cfg.call.timeZone, now).date;
  if (!isDate(q.date)) e.date = 'Pick the date of your event.';
  else if (q.date < today) e.date = 'That date has already passed. Pick an upcoming date.';
  else { const why = blocked(q.date, q.type); if (why) e.date = why; }
  const ev = cfg.event;
  const half = (n) => Number.isInteger(n) && n % ev.step === 0;
  if (!half(q.start) || !half(q.end) || q.start < ev.firstStart || q.end > ev.lastEnd) e.time = 'Pick a start time and an end time.';
  else if (q.end <= q.start) e.time = 'The end time needs to be after the start time.';
  if (!Number.isInteger(q.guests) || q.guests < cfg.guests.min || q.guests > cfg.guests.max) e.guests = `Enter a number of guests from ${cfg.guests.min} to ${cfg.guests.max}.`;
  if (q.type === 'catering') {
    if (!q.delivery) e.delivery = 'Pick delivery or pickup.';
    if (!q.utensils) e.utensils = 'Tell us if you need utensils.';
    q.room = '';
  } else if (q.type === 'party') {
    if (!cfg.occasions.includes(q.occasion)) e.occasion = 'Pick the occasion.';
    if (!q.room) e.room = 'Tell us if you need a private room.';
    q.delivery = ''; q.utensils = '';
  }
  if (!cfg.bar[q.bar]) e.bar = 'Pick one bar option.';
  if (q.bar === 'tickets') { if (!Number.isInteger(q.tickets) || q.tickets < cfg.tickets.min || q.tickets > cfg.tickets.max) e.tickets = `Choose ${cfg.tickets.min} to ${cfg.tickets.max} drink tickets per guest.`; }
  else q.tickets = 0;
  if (!cfg.entree[q.entree]) e.entree = 'Pick one entrée option, or no entrée.';
  if (!q.apps && !q.dessert && (q.entree === 'none' || !cfg.entree[q.entree])) e.food = 'Pick at least one food option so we can price it.';
  const slot = slotProblem(q.slot, cfg, now);
  if (slot) e.slot = slot;
  if (q.name.split(' ').filter(Boolean).length < 2) e.name = 'Add your first and last name.';
  const d = q.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  // A real US number: ten digits, area code and exchange that exist. The same test the page runs.
  const a = d.slice(0, 3), x = d.slice(3, 6);
  if (d.length !== 10 || !/^[2-9][0-8]\d$/.test(a) || /^[2-9]11$/.test(a) || /^(37|96)/.test(a) || !/^[2-9]\d\d$/.test(x) || /^[2-9]11$/.test(x) || x === '555') e.phone = 'Enter a 10-digit US mobile number with its area code.';
  else q.phone = d;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(q.email)) e.email = 'Enter your email so we can send your calendar invite.';
  if (!/^\/[\w\-/]*$/.test(q.page)) q.page = '/party-quote';
  return { q, errors: e };
}

// Everything the messages need, worked out once.
export function describe(q, cfg) {
  const est = estimate(q, cfg);
  const c = cfg.call;
  const callStart = zonedToUtc(q.slot.date, q.slot.min, c.timeZone);
  const callEnd = new Date(Date.parse(callStart) + c.minutes * 60000).toISOString();
  const picks = est.rows.map((r) => r[0]);
  if (q.bar === 'cash') picks.push('Cash bar (guests pay)');
  const label = q.type === 'catering' ? 'Catering' : 'Private party';
  const range = `${money(est.totalLo)} to ${money(est.totalHi)}`;
  const perGuest = `${money(est.lo)} to ${money(est.hi)}`;
  const fees = q.type === 'catering' ? 'before fees if applicable' : 'before room fees if applicable';
  const sentence = `Your ${q.type === 'catering' ? 'catering order' : 'party'} as selected for ${q.guests} people on ${longDate(q.date)} between ${clock(q.start)} and ${clock(q.end)} is estimated between ${money(est.totalLo)} and ${money(est.totalHi)}, ${fees}.`;
  const callText = `${shortDate(q.slot.date)} at ${clock(q.slot.min)} ET`;
  return { est, label, range, perGuest, fees, sentence, picks, callStart, callEnd, callText, callLong: `${longDate(q.slot.date)} at ${clock(q.slot.min)} Eastern` };
}

// The booking as the inquiry the rest of the site already sends: Toast and the managers' email
// read this. The picks, the price and the call time have no field of their own in Toast, so
// they ride in the notes (private events) or the occasion box (catering), most useful line first.
export function toInquiry(q, cfg, d = describe(q, cfg)) {
  const hh = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const lines = [
    q.occasion ? `Occasion: ${q.occasion}` : '',
    `INSTANT QUOTE: ${d.range} for ${q.guests} guests (${d.perGuest} per guest), ${d.fees}.`,
    `Picked: ${d.picks.join(', ')}.`,
    `Event: ${longDate(q.date)}, ${clock(q.start)} to ${clock(q.end)}.`,
    `Call booked with ${cfg.call.with}: ${d.callText}.`,
    q.notes ? `Guest's note: ${q.notes}` : '',
  ].filter(Boolean);
  return {
    form: q.type === 'catering' ? 'catering' : 'private-party',
    name: q.name, phone: q.phone, email: q.email,
    date: q.date, guests: String(q.guests), time: hh(q.start),
    utensils: q.utensils, delivery: q.delivery, room: q.room,
    flexible: q.type === 'party' ? q.flexible : '',
    occasion: q.type === 'party' ? q.occasion : '',
    details: lines.join('\n'),
    page: q.page,
  };
}

// One flat record for the leads sheet, posted to the Zapier hook. The first fourteen keys are
// the sheet's own columns, in its order; the rest are there for a zap that wants them (the
// calendar step reads callStart and callEnd).
export function sheetRow(q, cfg, { d = describe(q, cfg), leadId = '', toastOk = false, onCalendar = false, now = new Date() } = {}) {
  const received = new Intl.DateTimeFormat('en-US', { timeZone: cfg.call.timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(now);
  const campaign = q.utm.campaign || (q.utm.source ? `${q.utm.source}${q.utm.medium ? ' / ' + q.utm.medium : ''}` : 'Website quote');
  return {
    received, type: d.label, name: q.name,
    phone: `(${q.phone.slice(0, 3)}) ${q.phone.slice(3, 6)}-${q.phone.slice(6)}`,
    email: q.email, eventDate: q.date, guests: q.guests,
    campaign, ad: q.utm.content, leadId,
    calledBy: '', calledAt: '', status: 'Call booked',
    notes: `Quote ${d.range}. ${d.picks.join(', ')}. Call ${d.callText}.${q.notes ? ' Note: ' + q.notes.replace(/\s+/g, ' ') : ''}`,
    source: 'Instant quote', page: q.page,
    estimateLow: d.est.totalLo, estimateHigh: d.est.totalHi, perGuestLow: d.est.lo, perGuestHigh: d.est.hi,
    picks: d.picks.join(', '), eventStart: clock(q.start), eventEnd: clock(q.end),
    occasion: q.occasion, privateRoom: q.room, delivery: q.delivery, utensils: q.utensils, flexibleDate: q.type === 'party' ? q.flexible : '',
    callStart: d.callStart, callEnd: d.callEnd, callText: d.callText, callWith: cfg.call.with,
    inToast: toastOk ? 'Yes' : 'No', onCalendar: onCalendar ? 'Yes' : 'No',
    utmSource: q.utm.source, utmMedium: q.utm.medium, utmCampaign: q.utm.campaign, utmContent: q.utm.content, utmTerm: q.utm.term,
    guestNote: q.notes,
  };
}

const ascii = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036F]/g, '').replace(/[^\x20-\x7E]/g, '').trim();
// The text to the team. Plain ASCII and no restaurant name: carriers filter messages that name
// alcohol, and "Tequila's" is one (the rule api/meta-lead.js already follows).
export function teamText(q, cfg, d = describe(q, cfg)) {
  return [
    `Surge lead alert: new ${d.label.toUpperCase()} quote booked (website)`,
    `${ascii(q.name).slice(0, 40)} (${q.phone.slice(0, 3)}) ${q.phone.slice(3, 6)}-${q.phone.slice(6)}`,
    `${shortDate(q.date)}, ${q.guests} guests, est ${d.range}`,
    `${cfg.call.with} calls them ${d.callText}. Details in your email.`,
  ].join('\n');
}
// The text to the guest. "CRTs" is the name Jeremy approved for texts on 4 December.
export function guestText(q, cfg, d = describe(q, cfg), phone = '301-569-4574') {
  return `CRTs Germantown: hi ${ascii(q.name.split(' ')[0]).slice(0, 20)}, we got your ${q.type === 'catering' ? 'catering' : 'party'} quote. ${cfg.call.with} will call you ${d.callText}. Need us sooner? ${phone}. Reply STOP to opt out.`;
}
