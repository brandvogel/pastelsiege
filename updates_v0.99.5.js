// Update notes: CHANGELOG.md turned into the What's new card on Play, the Updates page, the box after an update and the
// public /changelog page. Plain functions with no page access, so the tests run them on the real file.
//
// CHANGELOG.md is the only place update notes are written. Each version starts with a heading like "## v0.99.4",
// "## v0.99.0 (unreleased)" or "## v0.95.0 — 2026-11-26". Its notes use a small part of Markdown: "### " headings,
// "- " bullets (a line indented two spaces carries on the bullet above, "  - " is a bullet inside it), paragraphs, and
// **bold**, *italic*, `code` and https:// links in a line. The file's text is escaped before anything else, so it can
// never turn into live HTML: the only tags are the ones made here.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);

// ---------- versions ----------
const VERSION_HEAD = /^##\s+\[?v?(\d+\.\d+\.\d+)\]?(.*)$/;
// [{ version: '0.99.4', heading: 'v0.99.4', note: '' | 'unreleased' | '2026-11-26', body }], in the file's order (newest first).
// A "## " heading without a version number ends the section above it and isn't shown.
export function parseChangelog(md) {
  const out = []; let cur = null;
  for (const line of String(md ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    if (!/^##\s/.test(line)) { cur?.lines.push(line); continue; }
    const m = line.match(VERSION_HEAD);
    cur = m ? { version: m[1], heading: 'v' + m[1], note: m[2].replace(/^[\s(\-–—:·]+|[\s)]+$/g, ''), lines: [] } : null;
    if (cur) out.push(cur);
  }
  return out.map(({ lines, ...s }) => {
    while (lines.length && !lines[0].trim()) lines.shift();
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    return { ...s, body: lines.join('\n') };
  });
}
// is version a newer than b? ('v0.99.4', '0.99.3' → true.) Something that isn't a version counts as older than any version.
export function newer(a, b) {
  const num = v => (String(v ?? '').match(/(\d+)\.(\d+)\.(\d+)/) || []).slice(1).map(Number), x = num(a), y = num(b);
  if (!x.length) return false;
  if (!y.length) return true;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}
// a heading's note for people: '2026-11-26' → '26 November 2026'; anything else ('unreleased') as written
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function noteText(note) {
  const m = String(note ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m && MONTHS[+m[2] - 1] ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : String(note ?? '');
}

// ---------- Markdown ----------
// Lines into blocks: { t: 'h', n: 3–6, text } · { t: 'p', text } · { t: 'ul', items: [{ text, kids: [items] }] }.
// The text inside stays Markdown (inline marks and all).
function blocks(md) {
  const out = []; let para = null, list = null, path = [], last = null, gap = false;
  const endList = () => { list = null; path = []; last = null; };
  for (const raw of String(md).replace(/\r\n?/g, '\n').split('\n')) {
    const t = raw.trim(), indent = raw.length - raw.trimStart().length;
    if (!t) { gap = true; para = null; continue; }
    const h = indent < 4 && t.match(/^(#{1,6})\s+(.+)$/), bullet = t.match(/^[-*+]\s+(.+)$/);
    if (h) { endList(); para = null; out.push({ t: 'h', n: Math.min(6, Math.max(3, h[1].length + 1)), text: h[2].replace(/\s#+$/, '').trimEnd() }); }
    else if (bullet) {
      para = null;
      if (!list) { list = []; path = [list]; out.push({ t: 'ul', items: list }); }
      // two spaces of indent per level, and never more than one level deeper than the bullet above
      let d = Math.floor(indent / 2);
      if (d >= path.length) d = last ? path.length : path.length - 1;
      if (d === path.length) path.push(last.kids);
      path.length = d + 1;
      path[d].push(last = { text: bullet[1], kids: [] });
    }
    // a wrapped bullet: an indented line, or a plain line straight under a bullet, carries it on
    else if (last && (indent >= 2 || !gap)) last.text += ' ' + t;
    else { endList(); if (para) para.text += ' ' + t; else out.push(para = { t: 'p', text: t }); }
    gap = false;
  }
  return out;
}
// bold, italic, code and links in one line of already escaped text. Code and links are set aside first, so nothing inside
// them is touched; "\0" marks their places (the file's own \0 characters are removed before this runs).
function inline(s) {
  const held = [], hold = html => `\0${held.push(html) - 1}\0`;
  s = s.replace(/`([^`]+)`/g, (_, c) => hold(`<code>${c}</code>`));
  // https only, and a link ends at a space or an escaped quote or bracket; trailing punctuation stays outside it
  s = s.replace(/https:\/\/(?:(?!&quot;|&#39;|&lt;|&gt;)[^\s\0])+/g, url => {
    // (the ";" that ends an escaped "&" stays; brackets are counted once, so a long run of ")" stays quick)
    let end = '', opens = url.split('(').length, closes = url.split(')').length;
    for (let c = url.slice(-1); (/[.,;:!?*\]]/.test(c) && !/&amp;$/.test(url)) || (c === ')' && closes > opens); c = url.slice(-1)) { if (c === ')') closes--; end = c + end; url = url.slice(0, -1); }
    return url.length > 8 ? hold(`<a href="${url}" rel="noopener" target="_blank">${url}</a>`) + end : url + end;
  });
  s = s.replace(/\*\*(\S(?:.*?\S)?)\*\*/g, '<b>$1</b>').replace(/\*(\S(?:[^*]*?\S)?)\*/g, '<i>$1</i>');
  return s.replace(/\0(\d+)\0/g, (_, i) => held[i]);
}
const listHtml = items => `<ul>${items.map(it => `<li>${inline(it.text)}${it.kids.length ? listHtml(it.kids) : ''}</li>`).join('')}</ul>`;
// Markdown → safe HTML: "### " → <h4>, bullets → <ul><li> (nested ones inside), other lines → <p>.
export function toHtml(md) {
  return blocks(escapeHtml(String(md ?? '').replace(/\0/g, ''))).map(b =>
    b.t === 'ul' ? listHtml(b.items) : b.t === 'h' ? `<h${b.n}>${inline(b.text)}</h${b.n}>` : `<p>${inline(b.text)}</p>`).join('\n');
}

// ---------- headlines ----------
// Markdown marks off, spaces tidied: plain text (put it on the page as text, or escape it)
const plain = s => String(s ?? '').replace(/`([^`]*)`/g, '$1').replace(/\*\*(\S(?:.*?\S)?)\*\*/g, '$1').replace(/\*(\S(?:[^*]*?\S)?)\*/g, '$1').replace(/\s+/g, ' ').trim();
const MAX = 70;
const untail = s => { let e = s.length; while (e && /[\s.,;:–—-]/.test(s[e - 1])) e--; return s.slice(0, e); }; // (a loop: a regex here gets slow on long runs of dots)
const short = s => {
  s = untail(s);
  if (s.length <= MAX) return s;
  const cut = s.lastIndexOf(' ', MAX - 1);
  return untail(s.slice(0, cut > MAX / 2 ? cut : MAX - 1)) + '…';
};
// a bullet's headline: its bold lead-in ("**Stamina**: a new bar…" → "Stamina"), or else its first sentence or clause
const headline = text => {
  const lead = text.match(/^\*\*(\S(?:.*?\S)?)\*\*/);
  if (lead) return short(plain(lead[1]));
  const p = plain(text), stop = p.search(/[.:;](\s|$)|\s[–—]\s/);
  return short(stop > 0 ? p.slice(0, stop) : p);
};
// headings that only sort the notes ("### Fixed") aren't headlines: the bullets under them are
const SORTING = /^(added|changed|fixed|removed|deprecated|security|other)$/i;
// Up to n short plain-text headlines for a version (a parseChangelog section or its Markdown): the "### " titles when it
// has them, the bullets' lead-ins when it doesn't, the first sentence of each paragraph when there are no bullets either.
export function highlights(section, n = 3) {
  const B = blocks(typeof section === 'string' ? section : section?.body ?? '');
  const fromPart = part => { const items = part.filter(b => b.t === 'ul').flatMap(b => b.items.map(it => headline(it.text)));
    return items.length ? items : part.filter(b => b.t === 'p').map(b => headline(b.text)); };
  const heads = B.map((b, i) => b.t === 'h' ? i : -1).filter(i => i >= 0), out = fromPart(B.slice(0, heads[0] ?? B.length));
  heads.forEach((at, k) => { const title = plain(B[at].text);
    if (SORTING.test(title)) out.push(...fromPart(B.slice(at + 1, heads[k + 1] ?? B.length))); else out.push(short(title)); });
  return [...new Set(out.filter(Boolean))].slice(0, n);
}
