// The Champion page: celebrates whoever is top of the global leaderboard and plays back their runs one by one.
// Signed out (or before the leaderboard is switched on) it crowns your own best run on this device instead.

// Optional: lets the page show every run the champion has made, not just their best in each mode. It only ever returns
// the runs of whoever is #1 right now. Also saved as docs/champion.sql.
export const CHAMPION_SQL = `create or replace function public.champion_runs()
returns table (score int, floor int, kills int, secs int, mode text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  return query select s.score, s.floor, s.kills, s.secs, s.mode, s.created_at from public.scores s
    where s.user_id = (select t.user_id from public.scores t order by t.score desc, t.created_at limit 1)
    order by s.created_at desc limit 30;
end $$;
revoke execute on function public.champion_runs() from public, anon;
grant execute on function public.champion_runs() to authenticated;`;

const MODES = ['normal', 'hard', 'easy', 'daily'];
const num = n => Math.round(+n || 0).toLocaleString();
const time = s => s ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '—';

// Pure: puts runs in the order they're shown (oldest first, so you watch them climb) and works out the highlights.
export function story(runs) {
  const list = runs.filter(r => r && r.score > 0).slice().sort((a, b) => (a.at || 0) - (b.at || 0));
  const max = k => list.reduce((m, r) => Math.max(m, +r[k] || 0), 0);
  return { list, best: max('score'), floor: max('floor'), kills: max('kills'), total: list.reduce((s, r) => s + r.score, 0) };
}

// api: account, topScores(mode), championRuns(), localRuns(), esc(text), when(ms), sound()
export function makeChampion(root, api) {
  let data = null, at = 0, i = 0, timer = 0, paused = false, loading = false;
  async function load() {
    if (api.account.user) {
      const top = await api.topScores('all');
      if (top.ready && top.rows.length) {
        const c = top.rows[0];
        let runs = null, full = false;
        try { const all = await api.championRuns(); if (all.ready && all.rows.length) { runs = all.rows; full = true; } } catch (e) { }
        if (!runs) { // without the extra database script: their best run in each mode
          const per = await Promise.all(MODES.map(m => api.topScores(m).then(r => r.rows.find(x => x.username === c.username)).catch(() => null)));
          runs = per.filter(Boolean); if (!runs.length) runs = [c];
        }
        return { name: c.username, role: c.role, global: true, full, runs: runs.map(r => ({ score: r.score, floor: r.floor, kills: r.kills, secs: r.secs, mode: r.mode, at: new Date(r.created_at).getTime() })) };
      }
    }
    const mine = api.localRuns();
    return { name: api.account.name || 'You', global: false, full: true, runs: mine.map(r => ({ score: r.score, floor: r.floor, kills: r.kills, mode: r.daily ? 'daily' : r.diff, date: r.date })) };
  }
  const visible = () => root.closest('.mpanel')?.classList.contains('on') && root.offsetParent !== null;
  function draw() {
    if (!data) { root.innerHTML = `<p class="gnote">${loading ? 'Finding the champion...' : 'Nothing to show yet.'}</p>`; return; }
    const S = story(data.runs);
    if (!S.list.length) { root.innerHTML = '<div class="champ empty"><div class="crown">👑</div><h2>The throne is empty</h2><p>Finish a run to claim it.</p></div>'; return; }
    i = ((i % S.list.length) + S.list.length) % S.list.length;
    const r = S.list[i];
    const confetti = Array.from({ length: 46 }, (_, k) => `<i style="--x:${(k * 37) % 100}%;--d:${(k % 11) * .37}s;--t:${3.2 + (k % 7) * .45}s;--c:${['#e07a5f', '#f2cc8f', '#81b29a', '#9cc5d6', '#ff8fc7', '#c8b6ff'][k % 6]}"></i>`).join('');
    root.innerHTML = `<div class="champ">
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="crown">👑</div>
      <div class="eyebrow">${data.global ? 'Current champion of the tower' : 'Your hall of fame (sign in to see the world champion)'}</div>
      <h2>${api.esc(data.name)}</h2>
      <div class="chscore">${num(S.best)}<small>POINTS</small></div>
      <div class="chstats"><div><b>${S.floor}</b><small>HIGHEST FLOOR</small></div><div><b>${num(S.kills)}</b><small>MOST KILLS</small></div><div><b>${S.list.length}</b><small>RUNS SHOWN</small></div><div><b>${num(S.total)}</b><small>POINTS BETWEEN THEM</small></div></div>
      <div class="chrun${r.score === S.best ? ' best' : ''}">
        <div class="chhead"><span>RUN ${i + 1} OF ${S.list.length}${r.score === S.best ? ' · ★ THE RECORD' : ''}</span><em>${String(r.mode || 'normal').toUpperCase()} · ${r.at ? api.when(r.at) : r.date || ''}</em></div>
        <div class="chnums"><div><b>${num(r.score)}</b><small>score</small></div><div><b>${r.floor}</b><small>floor</small></div><div><b>${num(r.kills)}</b><small>kills</small></div><div><b>${time(r.secs)}</b><small>time</small></div></div>
        <div class="chclimb">${Array.from({ length: Math.min(40, r.floor) }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</div>
      </div>
      <div class="chbars">${S.list.map((x, k) => `<button class="${k === i ? 'sel' : ''}" data-run="${k}" title="${num(x.score)} points" style="--h:${Math.max(8, Math.round(x.score / S.best * 100))}%"></button>`).join('')}</div>
      <div class="chctl"><button class="go alt" data-ch="prev">◀ PREV</button><button class="go" data-ch="play">${paused ? '▶ PLAY' : '❚❚ PAUSE'}</button><button class="go alt" data-ch="next">NEXT ▶</button><button class="go ghost" data-ch="reload">REFRESH</button></div>
      ${data.global && !data.full ? `<p class="gnote">Showing their best run in each mode.${api.account.role === 'owner' ? ' To show every run, run the champion script in Supabase → SQL Editor: <button class="go ghost" data-ch="sql">COPY SCRIPT</button>' : ''}</p>` : ''}
    </div>`;
    root.querySelectorAll('[data-run]').forEach(b => b.onclick = () => { i = +b.dataset.run; paused = true; api.sound(); draw(); });
    root.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => {
      const a = b.dataset.ch; api.sound();
      if (a === 'prev') { i--; paused = true; } if (a === 'next') { i++; paused = true; } if (a === 'play') paused = !paused;
      if (a === 'reload') return open(true);
      if (a === 'sql') { navigator.clipboard?.writeText(CHAMPION_SQL).then(() => { b.textContent = 'COPIED'; }); return; }
      draw();
    });
  }
  async function open(force) {
    clearInterval(timer);
    timer = setInterval(() => { if (!visible()) return clearInterval(timer); if (!paused && data) { i++; draw(); } }, 4200);
    const key = api.account.user?.id || '';
    if (!force && data && data.key === key && Date.now() - at < 30000) { draw(); return; }
    loading = true; data = null; draw();
    try { data = await load(); data.key = key; at = Date.now(); i = 0; paused = false; loading = false; draw(); }
    catch (e) { loading = false; root.innerHTML = `<p class="gnote">Couldn't load the champion: ${api.esc(e.message || 'try again')}</p>`; }
  }
  return { open };
}
