// 予定の検索：タイトルやメモで探して、押すとその日へジャンプ（カレンダーのタブ）
const C = window.__cal;
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const pd = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, b - 1, c); };
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addDay = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const WD = ['日', '月', '火', '水', '木', '金', '土'];
const jp = s => { const d = pd(s); return (d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + '/' : '') + (d.getMonth() + 1) + '/' + d.getDate() + '（' + WD[d.getDay()] + '）'; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[ァ-ン]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const REP = { d: '毎日', w: '毎週', '2w': '隔週', m: '毎月' };

const css = document.createElement('style');
css.textContent =
  '.sr{position:relative;margin:0 0 14px}' +
  '.sr input{width:100%;min-height:44px;border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:0 14px 0 40px;font-size:16px;color:var(--ink)}' +
  '.sr input:focus{outline:0;border-color:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 25%,transparent)}' +
  '.sr svg{position:absolute;left:13px;top:12px;width:20px;height:20px;color:var(--mute);pointer-events:none}' +
  '.sr-l{position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:40;background:var(--panel);border:1px solid var(--line);border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.25);max-height:min(60vh,420px);overflow:auto;padding:6px;display:grid;gap:2px}' +
  '.sr-l button{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;align-items:baseline;width:100%;border:0;background:none;border-radius:9px;padding:9px 10px;text-align:left;color:var(--ink);cursor:pointer}' +
  '.sr-l button:hover,.sr-l button.on{background:color-mix(in srgb,var(--ink) 7%,transparent)}' +
  '.sr-l time{font-size:13px;color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums}' +
  '.sr-l b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.sr-l small{grid-column:2;color:var(--mute);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.sr-l mark{background:color-mix(in srgb,var(--acc) 35%,transparent);color:inherit;border-radius:3px}' +
  '.sr-l .past time{opacity:.6}.sr-e{padding:12px;color:var(--mute);font-size:13.5px}.sr-h{padding:6px 10px 2px;font-size:11.5px;color:var(--mute)}' +
  '@keyframes srj{0%,100%{box-shadow:inset 0 0 0 0 transparent}30%,70%{box-shadow:inset 0 0 0 3px var(--acc)}}' +
  '.sr-jump{animation:srj 1.6s ease 1}';
document.head.appendChild(css);

const wrap = document.createElement('div');
wrap.className = 'sr';
wrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>' +
  '<input type="search" id="sr-in" placeholder="予定を検索（タイトル・メモ）" autocomplete="off" enterkeyhint="search" aria-label="予定を検索">' +
  '<div class="sr-l hide" id="sr-l" role="listbox"></div>';
const tool = $('#v-calendar .ctool');
tool.parentNode.insertBefore(wrap, tool.nextSibling);
const inp = $('#sr-in'), box = $('#sr-l');

// 繰り返しの予定は、今日以降でいちばん近い回の日付
function nextDate(e, from) {
  if (!e.rep) return e.date;
  const ok = d => !(e.ex || []).includes(d) && !(e.until && d > e.until);
  let d = e.date > from ? e.date : from;
  for (let i = 0; i < 800; i++) {
    const n = Math.round((pd(d) - pd(e.date)) / 864e5);
    let hit = false;
    if (e.rep === 'd') hit = true;
    else if (e.rep === 'w') hit = n % 7 === 0;
    else if (e.rep === '2w') hit = n % 14 === 0;
    else if (e.rep === 'm') { const a = pd(e.date), b = pd(d); hit = b.getDate() === Math.min(a.getDate(), new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate()); }
    if (hit && ok(d)) return d;
    if (e.until && d > e.until) break;
    d = addDay(d, 1);
  }
  return e.date;
}

function mark(text, q) {
  const t = String(text || ''), nt = norm(t), i = q ? nt.indexOf(q) : -1;
  if (i < 0 || nt.length !== t.length) return esc(t);
  return esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length));
}

let results = [], cur = -1;
function search() {
  const q = norm(inp.value.trim());
  if (!q) { box.classList.add('hide'); results = []; return; }
  const d = C.data(), today = C.lday ? C.lday() : ymd(new Date());
  const list = [...d.pev.map(e => ({ e, team: false })), ...d.sev.map(e => ({ e, team: true }))]
    .filter(({ e }) => norm(e.title).includes(q) || norm(e.memo).includes(q))
    .map(({ e, team }) => ({ e, team, at: nextDate(e, today) }));
  const up = list.filter(x => x.at >= today || (x.e.edate && x.e.edate >= today)).sort((a, b) => (a.at + (a.e.start || '')).localeCompare(b.at + (b.e.start || '')));
  const past = list.filter(x => !(x.at >= today || (x.e.edate && x.e.edate >= today))).sort((a, b) => (b.at + (b.e.start || '')).localeCompare(a.at + (a.e.start || '')));
  results = [...up, ...past].slice(0, 40);
  cur = -1;
  if (!results.length) { box.innerHTML = '<div class="sr-e">「' + esc(inp.value.trim()) + '」に当てはまる予定はありません</div>'; box.classList.remove('hide'); return; }
  let h = '', shownPast = false;
  results.forEach((x, i) => {
    const isPast = !up.includes(x);
    if (i === 0 && up.length) h += '<div class="sr-h">これからの予定</div>';
    if (isPast && !shownPast) { shownPast = true; h += '<div class="sr-h">過去の予定</div>'; }
    const e = x.e;
    const when = jp(x.at) + (e.edate && e.edate > e.date && !e.rep ? '〜' + jp(e.edate) : '') + (e.start ? ' ' + e.start : '');
    const sub = [e.rep ? REP[e.rep] : '', x.team ? 'チーム' : '', e.memo && norm(e.memo).includes(q) ? 'メモ：' + e.memo.replace(/\s+/g, ' ') : ''].filter(Boolean).join('・');
    h += '<button type="button" role="option" data-i="' + i + '" class="' + (isPast ? 'past' : '') + '"><time>' + esc(when) + '</time><b>' + mark(e.title, q) + '</b>' +
      (sub ? '<small>' + (sub.startsWith('メモ') ? mark(sub, q) : esc(sub)) + '</small>' : '') + '</button>';
  });
  box.innerHTML = h;
  box.classList.remove('hide');
}

// その日へジャンプして、少し光らせる
function jump(i) {
  const x = results[i]; if (!x) return;
  box.classList.add('hide'); inp.blur();
  if (location.hash !== '#calendar') location.hash = '#calendar';
  C.goto(x.at);
  setTimeout(() => {
    const cell = $('#c-body [data-d="' + x.at + '"]');
    if (cell) { cell.classList.remove('sr-jump'); void cell.offsetWidth; cell.classList.add('sr-jump'); cell.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    else { const dp = $('#c-day'); if (dp) dp.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }, 80);
}

inp.addEventListener('input', search);
inp.addEventListener('focus', () => { if (inp.value.trim()) search(); });
inp.addEventListener('keydown', e => {
  if (box.classList.contains('hide')) return;
  const btns = [...box.querySelectorAll('button[data-i]')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    cur = Math.max(0, Math.min(btns.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1)));
    btns.forEach((b, i) => b.classList.toggle('on', i === cur)); btns[cur] && btns[cur].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') { e.preventDefault(); jump(cur >= 0 ? cur : 0); }
  else if (e.key === 'Escape') { box.classList.add('hide'); }
});
box.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) jump(+b.dataset.i); });
document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) box.classList.add('hide'); });
