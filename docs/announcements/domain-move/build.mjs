// Builds the "we've moved" email (HTML + plain text) in Pastel Siege's style. node build.mjs
// Change NEW_SITE here, re-run, and check email.html in a browser before sending.
import fs from 'node:fs';
export const NEW_SITE = 'https://brandvogel.com';   // the new address
export const OLD_SITE = 'pastelsiege.com';
export const SUBJECT = 'Pastel Siege has a new address: brandvogel.com';
const C = { cream: '#f6efe2', paper: '#fffaf0', ink: '#2b2d42', navy: '#3d405b', mute: '#8d8676', coral: '#e07a5f', mustard: '#f2cc8f' };
const FONT = "'Futura','Avenir Next','Trebuchet MS',Helvetica,Arial,sans-serif", MONO = "'SF Mono',Menlo,Consolas,monospace";
const P = t => `<p style="margin:0 0 12px;font:500 16px/1.55 ${FONT};color:${C.navy}">${t}</p>`;
const host = NEW_SITE.replace(/^https?:\/\//, '');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${SUBJECT}</title></head>
<body style="margin:0;padding:0;background:${C.cream}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Play at ${host}: it works on school and work networks that block ${OLD_SITE}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.cream}"><tr><td align="center" style="padding:32px 14px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px">
<tr><td align="center" style="padding:0 0 18px"><a href="${NEW_SITE}" target="_blank"><img src="${NEW_SITE}/logo.png" width="300" alt="Pastel Siege" style="display:block;width:300px;max-width:80%;height:auto;border:0"></a></td></tr>
<tr><td bgcolor="${C.paper}" style="background:${C.paper};border:3px solid ${C.ink};border-radius:20px;box-shadow:6px 6px 0 ${C.ink};padding:30px 32px">
<p style="margin:0 0 10px"><span style="display:inline-block;background:${C.ink};color:${C.mustard};border-radius:999px;padding:4px 12px;font:800 11px/1 ${MONO};letter-spacing:.16em;text-transform:uppercase">New address</span></p>
<h1 style="margin:0 0 14px;font:800 26px/1.2 ${FONT};color:${C.ink}">Hi {{username}}, Pastel Siege has a new address</h1>
${P(`Pastel Siege now lives at <b><a href="${NEW_SITE}" style="color:${C.coral}">${host}</a></b>. Same game, same account.`)}
${P(`Why? <b>${OLD_SITE}</b> is a newly registered domain, so many school and work firewalls block it automatically. ${host} is allowed, so you can play from more places.`)}
${P(`<b>Signed in?</b> Your progress is saved online. Open ${host}, sign in the way you always do (email, Google or Discord) and carry on.`)}
${P(`<b>Playing without an account?</b> That progress is stored in your browser on ${OLD_SITE} only. Make a free account there first and your save comes with you to ${host}.`)}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px auto 8px"><tr><td align="center" bgcolor="${C.coral}" style="border:3px solid ${C.ink};border-radius:14px;box-shadow:4px 4px 0 ${C.ink}">
<a href="${NEW_SITE}" target="_blank" style="display:inline-block;padding:14px 24px;font:800 15px/1 ${FONT};letter-spacing:.08em;color:#ffffff;text-decoration:none;text-transform:uppercase">Play at ${host}</a></td></tr></table>
${P(`Questions? Ask in our <a href="https://discord.gg/bPGKxaRDFe" style="color:${C.coral}">Discord</a>.`)}
</td></tr>
<tr><td align="center" style="padding:22px 10px 0;font:600 12px/1.6 ${FONT};color:${C.mute}">You're getting this one-off notice because you have a Pastel Siege account.<br>
<a href="${NEW_SITE}" style="color:${C.navy}">${host}</a> &middot; <a href="${NEW_SITE}/privacy" style="color:${C.navy}">Privacy Policy</a></td></tr>
</table></td></tr></table></body></html>
`;
const text = `Hi {{username}},

Pastel Siege now lives at ${NEW_SITE} . Same game, same account.

Why? ${OLD_SITE} is a newly registered domain, so many school and work firewalls block it automatically. ${host} is allowed, so you can play from more places.

Signed in? Your progress is saved online. Open ${host}, sign in the way you always do (email, Google or Discord) and carry on.

Playing without an account? That progress is stored in your browser on ${OLD_SITE} only. Make a free account there first and your save comes with you to ${host}.

Play: ${NEW_SITE}
Questions? Our Discord: https://discord.gg/bPGKxaRDFe

You're getting this one-off notice because you have a Pastel Siege account.
`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = new URL('.', import.meta.url);
  fs.writeFileSync(new URL('email.html', dir), html); fs.writeFileSync(new URL('email.txt', dir), text);
  console.log('Wrote email.html and email.txt. Subject:', SUBJECT);
}
export { html, text };
