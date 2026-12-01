// Builds an email in Pastel Siege's style from the ADMIN page's "Email everyone" form (HTML + plain text).
// Body text: a blank line starts a new paragraph, **bold**, [link text](https://…). {{username}} becomes each player's name.
const C = { cream: '#f6efe2', paper: '#fffaf0', ink: '#2b2d42', navy: '#3d405b', mute: '#8d8676', coral: '#e07a5f', mustard: '#f2cc8f' };
const FONT = "'Futura','Avenir Next','Trebuchet MS',Helvetica,Arial,sans-serif", MONO = "'SF Mono',Menlo,Consolas,monospace";
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const okUrl = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || '').trim()) ? String(u).trim() : '';
const DISCORD = 'https://discord.gg/bPGKxaRDFe';

// **bold** and [text](https://url), after escaping everything else
function inline(t) {
  return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (m, a, u) => `<a href="${u}" style="color:${C.coral}">${a}</a>`)
    .replace(/\n/g, '<br>');
}
const plain = t => String(t || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '$1 ($2)');
const paras = t => String(t || '').replace(/\r/g, '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);

export const SITE = location.protocol === 'https:' ? location.origin : 'https://www.pastelsiege.com';
export const BLANK = { subject: '', preview: '', badge: 'News', heading: 'Hi {{username}},', body: '', button: 'Play now', link: SITE, after: '' };

export function buildMail(f) {
  f = { ...BLANK, ...f };
  const link = okUrl(f.link), host = SITE.replace(/^https?:\/\//, '');
  const P = t => `<p style="margin:0 0 12px;font:500 16px/1.55 ${FONT};color:${C.navy}">${inline(t)}</p>`;
  const btn = f.button.trim() && link ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px auto 14px"><tr><td align="center" bgcolor="${C.coral}" style="border:3px solid ${C.ink};border-radius:14px;box-shadow:4px 4px 0 ${C.ink}">
<a href="${esc(link)}" target="_blank" style="display:inline-block;padding:14px 24px;font:800 15px/1 ${FONT};letter-spacing:.08em;color:#ffffff;text-decoration:none;text-transform:uppercase">${esc(f.button.trim())}</a></td></tr></table>` : '';
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(f.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.cream}">
${f.preview.trim() ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(f.preview.trim())}</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.cream}"><tr><td align="center" style="padding:32px 14px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px">
<tr><td align="center" style="padding:0 0 18px"><a href="${SITE}" target="_blank"><img src="${SITE}/logo.png" width="300" alt="Pastel Siege" style="display:block;width:300px;max-width:80%;height:auto;border:0"></a></td></tr>
<tr><td bgcolor="${C.paper}" style="background:${C.paper};border:3px solid ${C.ink};border-radius:20px;box-shadow:6px 6px 0 ${C.ink};padding:30px 32px">
${f.badge.trim() ? `<p style="margin:0 0 10px"><span style="display:inline-block;background:${C.ink};color:${C.mustard};border-radius:999px;padding:4px 12px;font:800 11px/1 ${MONO};letter-spacing:.16em;text-transform:uppercase">${esc(f.badge.trim())}</span></p>` : ''}
${f.heading.trim() ? `<h1 style="margin:0 0 14px;font:800 26px/1.2 ${FONT};color:${C.ink}">${esc(f.heading.trim())}</h1>` : ''}
${paras(f.body).map(P).join('\n')}
${btn}
${paras(f.after).map(P).join('\n')}
</td></tr>
<tr><td align="center" style="padding:22px 10px 0;font:600 12px/1.6 ${FONT};color:${C.mute}">You're getting this because you have a Pastel Siege account.<br>
<a href="${SITE}" style="color:${C.navy}">${host}</a> &middot; <a href="${DISCORD}" style="color:${C.navy}">Discord</a> &middot; <a href="${SITE}/privacy" style="color:${C.navy}">Privacy Policy</a></td></tr>
</table></td></tr></table></body></html>
`;
  const text = [f.heading.trim(), ...paras(f.body).map(plain), f.button.trim() && link ? `${f.button.trim()}: ${link}` : '', ...paras(f.after).map(plain),
    `--\nYou're getting this because you have a Pastel Siege account.\n${SITE} · Discord: ${DISCORD}`].filter(Boolean).join('\n\n') + '\n';
  return { subject: f.subject.trim(), html, text };
}
