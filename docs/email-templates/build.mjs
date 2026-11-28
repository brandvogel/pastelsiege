// Builds the Supabase auth email templates in Pastel Siege's style. node emails.mjs <outdir>
// Email HTML: tables and inline styles only (Gmail, Outlook and Apple Mail ignore most CSS).
import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const C = { cream: '#f6efe2', paper: '#fffaf0', ink: '#2b2d42', navy: '#3d405b', mute: '#8d8676', coral: '#e07a5f', mustard: '#f2cc8f' };
const FONT = "'Futura','Avenir Next','Trebuchet MS',Helvetica,Arial,sans-serif", MONO = "'SF Mono',Menlo,Consolas,monospace";
const SITE = 'https://www.pastelsiege.com';

const button = (label, url = '{{ .ConfirmationURL }}') => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px auto 8px">
  <tr><td align="center" bgcolor="${C.coral}" style="border:3px solid ${C.ink};border-radius:14px;box-shadow:4px 4px 0 ${C.ink}">
    <a href="${url}" target="_blank" style="display:inline-block;padding:14px 24px;font:800 15px/1 ${FONT};letter-spacing:.08em;white-space:nowrap;color:#ffffff;text-decoration:none;text-transform:uppercase">${label}</a>
  </td></tr>
</table>`;
const fallback = (url = '{{ .ConfirmationURL }}') => `
<p style="margin:22px 0 0;font:600 12px/1.5 ${FONT};color:${C.mute}">Button not working? Copy this link into your browser:<br>
<a href="${url}" style="color:${C.navy};word-break:break-all">${url}</a></p>`;
const code = token => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px auto 8px">
  <tr><td align="center" bgcolor="${C.cream}" style="border:3px dashed ${C.ink};border-radius:14px;padding:14px 28px;font:800 32px/1 ${MONO};letter-spacing:.3em;color:${C.ink}">${token}</td></tr>
</table>`;

function page({ title, preheader, tag, heading, body, why }) {
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background:${C.cream}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.cream}">${preheader}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.cream}" style="background:${C.cream}">
  <tr><td align="center" style="padding:32px 14px 40px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px">
      <tr><td align="center" style="padding:0 0 18px">
        <a href="${SITE}" target="_blank"><img src="${SITE}/logo.png" width="300" alt="Pastel Siege" style="display:block;width:300px;max-width:80%;height:auto;border:0"></a>
      </td></tr>
      <tr><td bgcolor="${C.paper}" style="background:${C.paper};border:3px solid ${C.ink};border-radius:20px;box-shadow:6px 6px 0 ${C.ink};padding:30px 32px 30px">
        <p style="margin:0 0 10px"><span style="display:inline-block;background:${C.ink};color:${C.mustard};border-radius:999px;padding:4px 12px;font:800 11px/1 ${MONO};letter-spacing:.16em;text-transform:uppercase">${tag}</span></p>
        <h1 style="margin:0 0 14px;font:800 26px/1.2 ${FONT};color:${C.ink}">${heading}</h1>
        ${body}
      </td></tr>
      <tr><td align="center" style="padding:22px 10px 0;font:600 12px/1.6 ${FONT};color:${C.mute}">
        ${why}<br>
        <a href="${SITE}" style="color:${C.navy}">pastelsiege.com</a> &middot; <a href="${SITE}/privacy" style="color:${C.navy}">Privacy Policy</a> &middot; <a href="${SITE}/terms" style="color:${C.navy}">Terms</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
`;
}
const P = t => `<p style="margin:0 0 12px;font:500 16px/1.55 ${FONT};color:${C.navy}">${t}</p>`;
const small = t => `<p style="margin:14px 0 0;font:500 13px/1.5 ${FONT};color:${C.mute}">${t}</p>`;

const T = {
  'confirm-signup': {
    subject: 'Confirm your Pastel Siege account',
    title: 'Confirm your account', preheader: 'One click and your account is ready. Your progress will save online.', tag: 'Welcome aboard',
    heading: 'Confirm your email',
    body: P('Thanks for making a Pastel Siege account! Press the button to confirm this is your email, then sign in. Your progress will save online and follow you to any device.') + button('Confirm my email') + small('The link works once and runs out after a while. Open it on the same device and browser you signed up on.') + fallback(),
    why: 'You got this because someone signed up for Pastel Siege with this address. Not you? Just ignore it: no account is made without this click.',
  },
  'magic-link': {
    subject: 'Your Pastel Siege sign-in link',
    title: 'Your sign-in link', preheader: 'Sign in to Pastel Siege with one click, no password needed.', tag: 'Sign-in link',
    heading: 'Jump back in',
    body: P('Here’s the sign-in link you asked for. Press the button and you’re straight back in the tower, no password needed.') + button('Sign me in') + small('It works once, for a short time, and only in the browser you asked from. Never forward this email: anyone with the link could sign in as you.') + fallback(),
    why: 'You got this because someone asked for a sign-in link for this address. Not you? Ignore it and nothing happens.',
  },
  'reset-password': {
    subject: 'Reset your Pastel Siege password',
    title: 'Reset your password', preheader: 'Choose a new password for your Pastel Siege account.', tag: 'Password reset',
    heading: 'Forgot your password?',
    body: P('No worries, it happens to the best of us. Press the button to sign in, and the game will ask you to choose a new password.') + button('Choose a new password') + small('The link works once, for a short time, and only in the browser you asked from. Pick a password you don’t use on other sites.') + fallback(),
    why: 'You got this because someone asked to reset the password for this address. Not you? Ignore it: your password stays the same.',
  },
  'change-email': {
    subject: 'Confirm your new email for Pastel Siege',
    title: 'Confirm your new email', preheader: 'Confirm the new email address for your Pastel Siege account.', tag: 'New email',
    heading: 'Confirm your new email',
    body: P('Your Pastel Siege account is moving from <b style="color:' + C.ink + '">{{ .Email }}</b> to <b style="color:' + C.ink + '">{{ .NewEmail }}</b>. Press the button to confirm, and you’ll sign in with the new address from now on.') + button('Confirm new email') + small('Until you press it, your account keeps using the old address.') + fallback(),
    why: 'You got this because someone asked to use this address for a Pastel Siege account. Not you? Ignore it and nothing changes.',
  },
  'invite': {
    subject: 'You’re invited to Pastel Siege',
    title: 'You’re invited', preheader: 'Someone invited you to play Pastel Siege.', tag: 'Invitation',
    heading: 'You’re invited!',
    body: P('You’ve been invited to Pastel Siege: a chunky, colourful tower shooter you play right in your browser. Press the button to accept and set up your account.') + button('Accept invite') + fallback(),
    why: 'You got this because someone invited this address to Pastel Siege. Not interested? Just ignore it.',
  },
  'reauthentication': {
    subject: 'Your Pastel Siege confirmation code',
    title: 'Your confirmation code', preheader: 'Your code to confirm it’s you: {{ .Token }}', tag: 'Is it you?',
    heading: 'Confirm it’s you',
    body: P('Type this code into the game to confirm it’s really you:') + code('{{ .Token }}') + small('The code runs out in a few minutes. Never share it with anyone, including people who say they’re from Pastel Siege.'),
    why: 'You got this because someone asked for a confirmation code for this address. Not you? Change your password.',
  },
};
const list = [];
for (const [k, t] of Object.entries(T)) { fs.writeFileSync(path.join(out, k + '.html'), page(t)); list.push([k, t.subject]); }
fs.writeFileSync(path.join(out, 'subjects.json'), JSON.stringify(Object.fromEntries(list), null, 2) + '\n');
console.log(list.map(([k, s]) => `${k}: ${s}`).join('\n'));
