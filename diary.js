// 日記：1日1ページ。打つと自動で保存。過去の日もさかのぼって読み書きできる（「今日」の画面）
// カレンダーでは、日記を書いた日に小さな印が付き、その日の一覧から開ける。
const C = window.__cal;
const $ = s => document.querySelector(s);
const LK = 'shinko-diary';
const pad = n => String(n).padStart(2, '0');
const pd = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, b - 1, c); };
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addDay = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const WD = ['日', '月', '火', '水', '木', '金', '土'];
const jp = s => { const d = pd(s); return (d.getMonth() + 1) + '月' + d.getDate() + '日（' + WD[d.getDay()] + '）'; };

const css = document.createElement('style');
css.textContent =
  '.dy{margin-top:18px}' +
  '.dy-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}.dy-h h2{margin:0;flex:1}' +
  '.dy-n{display:flex;align-items:center;gap:4px}.dy-n b{font-weight:600;font-size:14px;min-width:7.5em;text-align:center}' +
  '.dy-n button{width:36px;height:36px;border:1px solid var(--line);border-radius:9px;background:var(--panel);font-size:16px;cursor:pointer}' +
  '.dy-n button:disabled{opacity:.35;cursor:default}' +
  '.dy-n .dy-td{width:auto;padding:0 10px;font-size:13px}' +
  '.dy textarea{width:100%;min-height:170px;resize:vertical;border:1px solid var(--line);border-radius:12px;background:var(--bg);padding:12px 14px;font:16px/1.8 var(--f);color:var(--ink)}' +
  '.dy textarea:focus{outline:0;border-color:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 25%,transparent)}' +
  '.dy-f{display:flex;justify-content:space-between;gap:10px;margin-top:8px;font-size:12.5px;color:var(--mute)}' +
  '.day{position:relative}.dy-mk{position:absolute;top:9px;right:9px;width:7px;height:7px;border-radius:50%;background:var(--acc);opacity:.85}' +
  '@media(max-width:860px){.dy-mk{top:6px;right:5px;width:6px;height:6px}}' +
  '.dy-sn{margin-top:12px;padding-top:12px;border-top:1px solid var(--line);display:flex;gap:10px;align-items:flex-start}' +
  '.dy-sn p{margin:0;flex:1;min-width:0;color:var(--mute);font-size:13.5px;line-height:1.7;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-wrap}' +
  '.dy-sn p b{color:var(--ink);font-weight:600}' +
  '.dy-sn button{flex:none}';
document.head.appendChild(css);

const card = document.createElement('div');
card.className = 'card dy';
card.innerHTML = '<div class="dy-h"><h2>日記</h2><div class="dy-n"><button type="button" id="dy-p" aria-label="前の日">‹</button><b id="dy-d"></b><button type="button" id="dy-x" aria-label="次の日">›</button><button type="button" class="dy-td" id="dy-t">今日</button></div></div>' +
  '<textarea id="dy-ta" placeholder="今日あったこと、うれしかったこと、考えたこと" aria-label="日記"></textarea>' +
  '<div class="dy-f"><span id="dy-s"></span><span id="dy-c"></span></div>';
const memo = $('#v-today .memo');
if (memo) memo.after(card); else { const sd = $('#t-seed'); sd.parentNode.insertBefore(card, sd); }
const ta = $('#dy-ta'), stat = $('#dy-s');

let entries = new Map(), key = '', unsub = null, cur = '', timer = 0, follow = true;
const fb = () => C.fb();
const cloud = () => C.mode() === 'cloud';
const col = () => fb().Fs.collection(fb().fs, 'users', C.me(), 'diary');
const ref = d => fb().Fs.doc(fb().fs, 'users', C.me(), 'diary', d);
const day = () => (C.lday ? C.lday() : ymd(new Date()));

function persist() { try { localStorage.setItem(LK, JSON.stringify(Object.fromEntries(entries))); } catch (e) {} }

function show(d) {
  flush();
  cur = d; follow = d === day();
  $('#dy-d').textContent = jp(d);
  $('#dy-x').disabled = d >= day();
  $('#dy-t').classList.toggle('hide', d === day());
  ta.value = entries.get(d) || '';
  ta.placeholder = d === day() ? '今日あったこと、うれしかったこと、考えたこと' : 'この日のこと';
  stat.textContent = '';
}
function count() { $('#dy-c').textContent = entries.size ? 'これまでに' + entries.size + '日書きました' : ''; }

function save() {
  clearTimeout(timer); timer = 0;
  const d = cur, t = ta.value;
  if (!d || (entries.get(d) || '') === t) return;
  if (t.trim()) entries.set(d, t); else entries.delete(d);
  count(); marks();
  if (cloud()) {
    stat.textContent = '保存中…';
    const p = t.trim() ? fb().Fs.setDoc(ref(d), { text: t, updated: Date.now() }) : fb().Fs.deleteDoc(ref(d));
    p.then(() => { if (cur === d) stat.textContent = t.trim() ? '保存済み' : ''; }).catch(() => { stat.textContent = '保存できませんでした'; });
  } else if (C.mode() === 'local') { persist(); stat.textContent = t.trim() ? '保存済み' : ''; }
}
function flush() { if (timer) save(); }
ta.addEventListener('input', () => { stat.textContent = '入力中…'; clearTimeout(timer); timer = setTimeout(save, 700); });
ta.addEventListener('blur', flush);
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

$('#dy-p').addEventListener('click', () => show(addDay(cur, -1)));
$('#dy-x').addEventListener('click', () => { if (cur < day()) show(addDay(cur, 1)); });
$('#dy-t').addEventListener('click', () => show(day()));

// カレンダー：日記を書いた日に印を付け、その日の一覧に日記の冒頭を出す
function marks() {
  const body = $('#c-body');
  if (body) {
    body.querySelectorAll('.dy-mk').forEach(x => x.remove());
    body.querySelectorAll('.day[data-d]').forEach(c => { if (entries.has(c.dataset.d)) { const i = document.createElement('i'); i.className = 'dy-mk'; i.title = '日記あり'; c.appendChild(i); } });
  }
  const dp = $('#c-day');
  if (dp) {
    dp.querySelectorAll('.dy-sn').forEach(x => x.remove());
    const d = C.cur && C.cur();
    if (!d || d > ymd(new Date()) || !(cloud() || C.mode() === 'local')) return;
    const t = entries.get(d), box = document.createElement('div');
    box.className = 'dy-sn';
    const p = document.createElement('p');
    if (t) { const b = document.createElement('b'); b.textContent = '日記　'; p.append(b, t); } else p.textContent = 'この日の日記はまだありません';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn ghost'; btn.textContent = t ? '日記を開く' : '日記を書く';
    btn.addEventListener('click', () => { location.hash = '#today'; setTimeout(() => { show(d); card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60); });
    box.append(p, btn); dp.appendChild(box);
  }
}
new MutationObserver(marks).observe($('#c-body'), { childList: true });
new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => !(n.classList && n.classList.contains('dy-sn'))))) marks(); }).observe($('#c-day'), { childList: true });

function connect() {
  const k = C.mode() + ':' + C.me();
  if (k !== key) {
    flush(); key = k; entries = new Map();
    if (unsub) { unsub(); unsub = null; }
    if (cloud() && C.me()) {
      unsub = fb().Fs.onSnapshot(col(), s => {
        const m = new Map(); s.docs.forEach(d => { const t = (d.data() || {}).text; if (t) m.set(d.id, t); });
        entries = m; count(); marks();
        if (document.activeElement !== ta && !timer) ta.value = entries.get(cur) || '';
      }, e => console.warn(e));
    } else if (C.mode() === 'local') {
      try { const o = JSON.parse(localStorage.getItem(LK) || '{}'); for (const d in o) if (o[d]) entries.set(d, o[d]); } catch (e) {}
    }
    card.classList.toggle('hide', !(cloud() || C.mode() === 'local'));
    show(day()); count(); marks();
  }
}
// 日付が変わったら、今日のページへ進める（過去の日を見ているときはそのまま）
setInterval(() => { connect(); if (follow && cur !== day() && document.activeElement !== ta) show(day()); }, 1000);
connect();
