// 習慣：筋トレや英語の勉強など、やった日にチェックして連続日数を見る（「今日」の画面）
const C = window.__cal;
const $ = s => document.querySelector(s);
const LK = 'shinko-habits';
const pad = n => String(n).padStart(2, '0');
const pd = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, b - 1, c); };
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addDay = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const WD = ['日', '月', '火', '水', '木', '金', '土'];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const CK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

const css = document.createElement('style');
css.textContent =
  '.hb{margin-top:18px}.hb h2 small{font-weight:400}' +
  '.hb-l{list-style:none;margin:0;padding:0;display:grid;gap:4px}' +
  '.hb-l li{display:flex;align-items:center;gap:12px;padding:8px 4px;border-bottom:1px solid var(--line)}' +
  '.hb-l li:last-child{border-bottom:0}' +
  '.hb-ck{flex:none;width:40px;height:40px;border-radius:12px;border:2px solid color-mix(in srgb,var(--ink) 25%,transparent);background:none;display:grid;place-items:center;color:transparent;cursor:pointer;transition:background .15s,border-color .15s}' +
  '.hb-ck svg{width:22px;height:22px}' +
  '.hb-ck.on{background:var(--acc);border-color:var(--acc);color:#fff}' +
  '.hb-t{flex:1;min-width:0;display:grid;gap:2px}.hb-t b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.hb-t small{color:var(--mute);font-size:12.5px}.hb-t small em{font-style:normal;color:var(--acc);font-weight:700}' +
  '.hb-w{display:flex;gap:4px;flex:none}' +
  '.hb-w button{width:22px;height:30px;border:0;padding:0;background:none;display:grid;justify-items:center;gap:2px;font-size:9.5px;color:var(--mute);cursor:pointer}' +
  '.hb-w button i{width:14px;height:14px;border-radius:4px;background:color-mix(in srgb,var(--ink) 10%,transparent)}' +
  '.hb-w button.on i{background:var(--acc)}' +
  '.hb-x{flex:none;border:0;background:none;color:var(--mute);font-size:18px;width:30px;height:30px;border-radius:8px;cursor:pointer}' +
  '.hb-x.sure{color:#d84a3a;font-size:11px;width:auto;padding:0 6px}' +
  '.hb-add{display:flex;margin-top:8px}.hb-add input{flex:1;min-width:0;border:1px dashed var(--line);border-radius:10px;background:none;min-height:42px;padding:0 12px;font-size:16px;color:var(--ink)}' +
  '.hb-e{color:var(--mute);font-size:13px;padding:4px 2px 0}' +
  '@media(max-width:600px){.hb-l li{flex-wrap:wrap;row-gap:6px}.hb-t{flex:1 1 0}.hb-w{order:3;flex-basis:100%;padding-left:52px;gap:6px}.hb-w button{width:26px}}';
document.head.appendChild(css);

const card = document.createElement('div');
card.className = 'card hb';
card.innerHTML = '<h2>習慣 <small>やったらチェック</small></h2><ul class="hb-l" id="hb-l"></ul>' +
  '<form class="hb-add" id="hb-add"><input id="hb-in" placeholder="＋ 習慣を追加（例：筋トレ）" enterkeyhint="done" aria-label="習慣を追加" autocomplete="off"></form>';
const before = $('#v-today .memo') || $('#t-seed');
before.parentNode.insertBefore(card, before);
const list = $('#hb-l');

let items = new Map(), key = '', unsub = null, sure = '';
const fb = () => C.fb();
const cloud = () => C.mode() === 'cloud';
const col = () => fb().Fs.collection(fb().fs, 'users', C.me(), 'habits');
const ref = id => fb().Fs.doc(fb().fs, 'users', C.me(), 'habits', id);
const day = () => (C.lday ? C.lday() : ymd(new Date()));

function persist() { try { localStorage.setItem(LK, JSON.stringify([...items.values()])); } catch (e) {} }
function put(o) {
  o.updated = Date.now(); items.set(o.id, o); draw();
  if (cloud()) fb().Fs.setDoc(ref(o.id), o).catch(() => C.toast('保存できませんでした'));
  else persist();
}
function drop(id) {
  items.delete(id); draw();
  if (cloud()) fb().Fs.deleteDoc(ref(id)).catch(() => C.toast('削除できませんでした'));
  else persist();
}

// 連続日数：今日やっていれば今日から、まだなら昨日から数える
function streak(set, t) {
  let d = set.has(t) ? t : addDay(t, -1), n = 0;
  while (set.has(d)) { n++; d = addDay(d, -1); }
  return n;
}
function best(dates) {
  const s = [...dates].sort(); let b = 0, run = 0, prev = '';
  for (const d of s) { run = prev && addDay(prev, 1) === d ? run + 1 : 1; b = Math.max(b, run); prev = d; }
  return b;
}

function draw() {
  card.classList.toggle('hide', !(cloud() || C.mode() === 'local'));
  const t = day();
  const its = [...items.values()].sort((a, b) => (a.created || 0) - (b.created || 0));
  list.innerHTML = its.map(o => {
    const set = new Set(o.done || []), on = set.has(t), n = streak(set, t), b = best(set);
    let note;
    if (on) note = '<em>連続' + n + '日</em>' + (b > n ? '・最長' + b + '日' : '');
    else if (n) note = '連続' + n + '日・今日やると<em>' + (n + 1) + '日</em>';
    else note = set.size ? '最長' + b + '日・全部で' + set.size + '回' : 'まだ記録がありません';
    let week = '';
    for (let i = 6; i >= 0; i--) {
      const d = addDay(t, -i);
      week += '<button type="button" class="' + (set.has(d) ? 'on' : '') + '" data-hd="' + d + '" title="' + (pd(d).getMonth() + 1) + '/' + pd(d).getDate() + '（押すと記録を切り替え）"><i></i>' + WD[pd(d).getDay()] + '</button>';
    }
    return '<li data-h="' + esc(o.id) + '"><button type="button" class="hb-ck' + (on ? ' on' : '') + '" aria-pressed="' + on + '" aria-label="' + esc(o.title) + '：今日やった">' + CK + '</button>' +
      '<div class="hb-t"><b>' + esc(o.title) + '</b><small>' + note + '</small></div>' +
      '<div class="hb-w" aria-label="この7日間">' + week + '</div>' +
      '<button type="button" class="hb-x' + (sure === o.id ? ' sure' : '') + '" aria-label="削除">' + (sure === o.id ? 'もう一度で削除' : '×') + '</button></li>';
  }).join('') + (its.length ? '' : '<li class="hb-e" style="border:0">続けたいことを追加すると、やった日にチェックして連続日数が見られます。</li>');
}

function toggle(id, d) {
  const o = items.get(id); if (!o) return;
  const set = new Set(o.done || []);
  const was = set.has(d);
  was ? set.delete(d) : set.add(d);
  put({ ...o, done: [...set].sort() });
  if (!was && d === day()) { const n = streak(set, d); if (n >= 2) C.toast(o.title + '：' + n + '日連続！'); }
}

list.addEventListener('click', e => {
  const li = e.target.closest('li[data-h]'); if (!li) return;
  const id = li.dataset.h;
  if (e.target.closest('.hb-ck')) return toggle(id, day());
  const w = e.target.closest('[data-hd]'); if (w) return toggle(id, w.dataset.hd);
  if (e.target.closest('.hb-x')) {
    if (sure !== id) { sure = id; draw(); setTimeout(() => { if (sure === id) { sure = ''; draw(); } }, 3000); return; }
    sure = ''; const o = items.get(id); drop(id);
    C.toastU('「' + o.title + '」を削除しました', () => put(o));
  }
});
$('#hb-add').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#hb-in').value.trim(); if (!v) return;
  $('#hb-in').value = '';
  put({ id: newId(), title: v, done: [], created: Date.now() });
});

function connect() {
  const k = C.mode() + ':' + C.me();
  if (k !== key) {
    key = k; items = new Map();
    if (unsub) { unsub(); unsub = null; }
    if (cloud() && C.me()) {
      unsub = fb().Fs.onSnapshot(col(), s => {
        const m = new Map(); s.docs.forEach(d => m.set(d.id, { ...d.data(), id: d.id })); items = m; draw();
      }, e => console.warn(e));
    } else if (C.mode() === 'local') {
      try { for (const o of JSON.parse(localStorage.getItem(LK) || '[]')) items.set(o.id, o); } catch (e) {}
    }
    draw();
  }
}
// 日付が変わったら表示を更新する
let lastDay = '';
setInterval(() => { connect(); const d = day(); if (d !== lastDay) { lastDay = d; draw(); } }, 1000);
connect();
