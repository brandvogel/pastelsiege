// Sends the "we've moved" email to everyone in a CSV (email,username) through Resend (https://resend.com).
//   Dry run (sends nothing):  node send.mjs ~/pastelsiege-private/recipients.csv
//   Test to yourself only:    RESEND_API_KEY=... FROM='Pastel Siege <hello@brandvogel.com>' node send.mjs list.csv --send --only you@example.com
//   Everyone:                 RESEND_API_KEY=... FROM='Pastel Siege <hello@brandvogel.com>' node send.mjs list.csv --send [--limit 100]
// Each person gets their own email (nobody sees anyone else's address). Addresses already sent are written to
// <csv>.sent.txt next to the CSV, so a run that stops (or hits the daily limit) carries on where it left off.
import fs from 'node:fs';
import { html, text, SUBJECT } from './build.mjs';

const args = process.argv.slice(2), csv = args.find(a => !a.startsWith('--') && !/^\d+$/.test(a) && !a.includes('@'));
const opt = k => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
const SEND = args.includes('--send'), LIMIT = Number(opt('--limit')) || Infinity, ONLY = opt('--only');
if (!csv) { console.log('Usage: node send.mjs <recipients.csv> [--send] [--limit N] [--only you@example.com]'); process.exit(1); }

const parse = line => { const out = []; let cur = '', q = false; for (const ch of line) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
const rows = fs.readFileSync(csv, 'utf8').split(/\r?\n/).filter(Boolean).map(parse);
const head = rows[0].map(h => h.toLowerCase()), ei = head.indexOf('email'), ui = head.indexOf('username');
if (ei < 0) { console.log('The CSV needs an "email" column (use recipients.sql).'); process.exit(1); }
const ok = e => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[a-z]{2,}$/i.test(e) && !/@players\.pastelsiege\.game$/i.test(e);
const seen = new Set(), list = [];
for (const r of rows.slice(1)) { const email = (r[ei] || '').toLowerCase(); if (!ok(email) || seen.has(email)) continue; seen.add(email); list.push({ email, name: (ui >= 0 && r[ui]) || '' }); }
const logFile = csv + '.sent.txt', sent = new Set(fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean) : []);
let todo = list.filter(r => !sent.has(r.email));
if (ONLY) todo = [{ email: ONLY.toLowerCase(), name: 'tester' }];
todo = todo.slice(0, LIMIT);
console.log(`${list.length} valid addresses, ${sent.size} already sent, ${todo.length} to send now.`);
if (!SEND) { console.log('Dry run: nothing sent. First few:', todo.slice(0, 3).map(r => r.email).join(', ') || '(none)'); console.log('Add --send to send for real.'); process.exit(0); }

const KEY = process.env.RESEND_API_KEY, FROM = process.env.FROM;
if (!KEY || !FROM) { console.log('Set RESEND_API_KEY and FROM (e.g. FROM="Pastel Siege <hello@brandvogel.com>").'); process.exit(1); }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const mail = r => ({ from: FROM, to: [r.email], subject: SUBJECT, html: html.replaceAll('{{username}}', esc(r.name || 'there')), text: text.replaceAll('{{username}}', r.name || 'there') });
const sleep = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < todo.length; i += 100) { // Resend takes up to 100 emails per request
  const batch = todo.slice(i, i + 100);
  for (let tries = 0; ; tries++) {
    const res = await fetch('https://api.resend.com/emails/batch', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(batch.map(mail)) });
    if (res.ok) break;
    const body = (await res.text()).slice(0, 400);
    if (res.status === 429 && tries < 3) { console.log('Rate limited, waiting 5 s…'); await sleep(5000); continue; }
    console.log(`Stopped: Resend answered ${res.status}: ${body}`); console.log(`Sent so far is saved in ${logFile}; run again to carry on.`); process.exit(1);
  }
  if (!ONLY) fs.appendFileSync(logFile, batch.map(r => r.email).join('\n') + '\n');
  console.log(`Sent ${Math.min(i + 100, todo.length)} / ${todo.length}`);
  await sleep(600);
}
console.log('Done.');
