// One Twilio text to one or more numbers. The same call api/meta-lead.js makes for ad leads,
// kept here for the quote flow. Never throws: the result says how many went.
//
// Environment, set in Vercel (shared with api/meta-lead.js):
//   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM
export const e164 = (raw) => { const d = String(raw).replace(/\D/g, ''); return d.length === 10 ? '+1' + d : d.length === 11 && d[0] === '1' ? '+' + d : ''; };

export async function sendSms(numbers, body, { sid, token, service, from, tag = 'sms', timeoutMs = 6000 } = {}) {
  const to = [...new Set((numbers || []).map(e164).filter(Boolean))];
  const sender = e164(from || '');
  if (!sid || !token || !(service || sender) || !to.length) return { configured: false, sent: 0, failed: 0 };
  const results = await Promise.allSettled(to.map(async (num) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const form = new URLSearchParams({ To: num, Body: body });
      if (service) form.set('MessagingServiceSid', service);
      if (sender) form.set('From', sender);
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(), signal: ctrl.signal,
      });
      if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text().catch(() => '')).slice(0, 160)}`);
    } catch (e) {
      console.error(`${tag}: text failed, number ending`, num.slice(-4), e && e.message);
      throw e;
    } finally { clearTimeout(timer); }
  }));
  const sent = results.filter((r) => r.status === 'fulfilled').length;
  return { configured: true, sent, failed: results.length - sent };
}
