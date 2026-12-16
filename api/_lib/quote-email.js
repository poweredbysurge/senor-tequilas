// What the guest gets after booking a quote call: the call time, the estimate and what they
// picked, with the calendar invite attached by api/quote.js. Same tokens and build as the
// inquiry emails in inquiry-email.js. See DESIGN-DEBT.md entry 187.
import { T, DISPLAY, BODY, LABEL, esc, formatPhone, telHref } from './inquiry-email.js';
import { clock, longDate } from './quote.js';

export function buildQuoteConfirmation(q, d, { business, cfg }) {
  const first = q.name.split(' ')[0];
  const site = business.siteUrl;
  const address = `${business.streetAddress}, ${business.addressLocality}, ${business.addressRegion} ${business.postalCode}`;
  const ourPhone = formatPhone(business.telephone);
  const who = cfg.call.with;
  const kind = q.type === 'catering' ? 'catering' : 'party';
  const subject = `Your ${kind} quote and your call with ${who}, ${first}`;
  const eventLine = `${longDate(q.date)}, ${clock(q.start)} to ${clock(q.end)}`;
  const rows = [
    ['Your call', `${d.callLong}. ${who} calls you at ${formatPhone(q.phone)}.`],
    ['Estimate', `${d.range} for ${q.guests} guests (${d.perGuest} per guest), ${d.fees}.`],
    ['You picked', d.picks.join(', ')],
    [q.type === 'catering' ? 'Catering for' : 'Party on', eventLine + (q.type === 'party' && q.flexible === 'Yes' ? ' (date is flexible)' : '')],
    ...(q.type === 'catering' ? [['Delivery', q.delivery === 'Yes' ? 'Delivery' : 'Pickup'], ['Utensils', q.utensils]] : [['Occasion', q.occasion], ['Private room', q.room]]),
    ...(q.notes ? [['Your note', q.notes]] : []),
  ];
  const line = ([label, value]) => `
            <tr>
              <td style="padding: 12px 0; border-top: 1px solid ${T.line}; width: 132px; vertical-align: top; font-family: ${LABEL}; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: ${T.gold};">${esc(label)}</td>
              <td style="padding: 12px 0; border-top: 1px solid ${T.line}; vertical-align: top; font-family: ${BODY}; font-size: 15px; line-height: 1.55; color: ${T.text}; white-space: pre-wrap;">${esc(value)}</td>
            </tr>`;
  const intro = `Thanks for pricing your ${kind} with ${business.name}. ${who}, our private party and catering coordinator, will call you to go over the details and confirm your final price. The estimate below is a range, not a final price, and nothing is booked or charged until you say yes.`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${esc(subject)}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Archivo+Black&family=Barlow:wght@400;600;700;800&family=Barlow+Condensed:wght@600&display=swap');
  body { margin: 0; padding: 0; background: ${T.bg}; }
  @media (max-width: 620px) { .st-pad { padding-left: 22px !important; padding-right: 22px !important; } .st-h1 { font-size: 28px !important; } }
</style>
</head>
<body style="margin: 0; padding: 0; background: ${T.bg};">
<div style="display: none; max-height: 0; overflow: hidden; opacity: 0; color: ${T.bg};">${esc(`${who} calls you ${d.callText}. Your estimate is ${d.range}.`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: ${T.bg};">
  <tr>
    <td align="center" style="padding: 28px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 600px; background: ${T.panel}; border: 1px solid ${T.line}; border-radius: 18px; overflow: hidden;">
        <tr><td style="height: 5px; line-height: 5px; font-size: 0; background: ${T.green};">&nbsp;</td></tr>
        <tr><td class="st-pad" style="padding: 26px 36px 0;"><a href="${esc(site)}" style="text-decoration: none;"><img src="${esc(site)}/images/site/logo-email.png" width="164" height="38" alt="Señor Tequila's" style="display: block; border: 0; width: 164px; height: auto;"></a></td></tr>
        <tr>
          <td class="st-pad" style="padding: 26px 36px 0;">
            <div style="font-family: ${LABEL}; font-weight: 600; font-size: 13px; letter-spacing: 0.14em; text-transform: uppercase; color: ${T.gold};">${esc(business.addressLocality)}, ${esc(business.addressRegion)} · ${q.type === 'catering' ? 'Catering' : 'Private parties'}</div>
            <div class="st-h1" style="font-family: ${DISPLAY}; font-size: 34px; line-height: 1.02; text-transform: uppercase; color: ${T.cream}; margin-top: 8px;">You're booked with ${esc(who)}, <span style="color: ${T.green};">${esc(first)}</span></div>
            <div style="font-family: ${DISPLAY}; font-size: 20px; line-height: 1.2; text-transform: uppercase; color: ${T.gold}; margin-top: 14px;">${esc(d.callLong)}</div>
            <div style="font-family: ${BODY}; font-size: 17px; line-height: 1.65; color: ${T.text}; margin-top: 14px;">${esc(intro)}</div>
          </td>
        </tr>
        <tr>
          <td class="st-pad" style="padding: 22px 36px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: rgba(56, 176, 73, 0.1); border: 1px solid rgba(56, 176, 73, 0.45); border-radius: 12px;">
              <tr><td style="padding: 16px 18px;">
                <div style="font-family: ${LABEL}; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: ${T.gold};">Your estimate</div>
                <div style="font-family: ${DISPLAY}; font-size: 28px; line-height: 1.1; color: ${T.cream}; margin-top: 6px;">${esc(d.range)}</div>
                <div style="font-family: ${BODY}; font-size: 14px; line-height: 1.55; color: ${T.text}; margin-top: 6px;">${esc(`${d.perGuest} per guest for ${q.guests} guests, ${d.fees}.`)}</div>
              </td></tr>
            </table>
          </td>
        </tr>
        <tr>
          <td class="st-pad" style="padding: 22px 36px 0;">
            <a href="${esc(telHref(business.telephone))}" style="display: inline-block; background: ${T.green}; color: ${T.ink}; font-family: ${BODY}; font-weight: 800; font-size: 16px; text-decoration: none; padding: 14px 22px; border-radius: 12px;">Need us sooner? Call ${esc(ourPhone)}</a>
          </td>
        </tr>
        <tr>
          <td class="st-pad" style="padding: 26px 36px 0;">
            <div style="font-family: ${LABEL}; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: ${T.gold}; padding-bottom: 10px;">Your quote</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.map(line).join('')}
            </table>
          </td>
        </tr>
        <tr><td class="st-pad" style="padding: 22px 36px 28px; font-family: ${BODY}; font-size: 13px; line-height: 1.6; color: ${T.muted};">Need a different time? Reply to this email or call ${esc(ourPhone)} and we will move it. If you did not ask for this quote, you can ignore this email.</td></tr>
      </table>
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 600px;">
        <tr><td align="center" style="padding: 18px 20px 0; font-family: ${BODY}; font-size: 12px; line-height: 1.6; color: ${T.muted};">${esc(business.name)} · ${esc(address)} · <a href="${esc(site)}" style="color: ${T.gold};">${esc(site)}</a></td></tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
  const text = [
    `You're booked with ${who}, ${first}.`,
    '',
    `${who} calls you ${d.callLong}, at ${formatPhone(q.phone)}.`,
    '',
    intro,
    '',
    ...rows.slice(1).map(([l, v]) => `${l}: ${v}`),
    '',
    `Need us sooner, or a different time? Call ${ourPhone} or reply to this email.`,
    `${business.name}, ${address}`,
  ].join('\n');
  return { subject, html, text };
}
