// A calendar file for one event (RFC 5545), the kind a mail app turns into "Add to calendar".
// Times are UTC instants, so every calendar shows the call at the right local time.
const stamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const text = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
// Lines are folded at 75 octets, continuation lines start with a space.
const fold = (line) => {
  const out = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (bytes + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
};
const cn = (s) => '"' + String(s || '').replace(/["\r\n]/g, '') + '"';

// method REQUEST is an invitation (the guest answers it and it lands on their calendar);
// PUBLISH is a plain event to add. attendees: [{ name, email }].
export function buildIcs({ uid, start, end, summary, description, location, organizer, attendees = [], method = 'REQUEST', now = new Date(), alarmMinutes = 15 }) {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Senor Tequilas//Party quote//EN', 'CALSCALE:GREGORIAN', `METHOD:${method}`,
    'BEGIN:VEVENT',
    `UID:${uid}`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${text(summary)}`,
    description ? `DESCRIPTION:${text(description)}` : '',
    location ? `LOCATION:${text(location)}` : '',
    organizer && method === 'REQUEST' ? `ORGANIZER;CN=${cn(organizer.name)}:mailto:${organizer.email}` : '',
    ...(method === 'REQUEST' ? attendees.map((a) => `ATTENDEE;CN=${cn(a.name)};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${a.email}`) : []),
    'STATUS:CONFIRMED', 'SEQUENCE:0', 'TRANSP:OPAQUE',
    ...(alarmMinutes ? ['BEGIN:VALARM', `TRIGGER:-PT${alarmMinutes}M`, 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM'] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean);
  return lines.map(fold).join('\r\n') + '\r\n';
}
