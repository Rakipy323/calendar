// 仮置きトレイ：日時が決まっていない予定や候補を、カレンダーの上に半透明で置いておく。
// 決まったらカレンダーの日（週表示なら時間の枠）へドラッグすると、日時が入った追加画面が開く。
const C = window.__cal;
const $ = s => document.querySelector(s);
const LK = 'shinko-tray';
const H0 = 6, HH = 44; // 週表示の時間枠（app.js と同じ値）

const css = document.createElement('style');
css.textContent =
  '.tray{margin:0 0 14px;border:1px dashed color-mix(in srgb,var(--ink) 22%,transparent);border-radius:14px;padding:10px 12px;background:color-mix(in srgb,var(--panel) 60%,transparent)}' +
  '.tray-h{display:flex;align-items:baseline;gap:10px;margin-bottom:8px;font-size:13px}' +
  '.tray-h b{font-weight:600;white-space:nowrap}.tray-h small{color:var(--mute);font-size:12px}' +
  '.tray-l{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px;align-items:center;scrollbar-width:thin}' +
  '.tr-chip{flex:none;max-width:220px;display:flex;align-items:center;gap:6px;border:1px dashed color-mix(in srgb,var(--acc) 70%,transparent);background:color-mix(in srgb,var(--acc) 12%,transparent);color:var(--ink);opacity:.72;border-radius:10px;padding:7px 11px;font-size:13.5px;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:pan-x;-webkit-touch-callout:none}' +
  '.tr-chip:hover{opacity:1}.tr-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.tr-chip i{font-style:normal;font-size:11px;color:var(--mute);flex:none}' +
  '.tray-add{flex:1 0 200px;display:flex}.tray-add input{flex:1;min-width:0;border:0;background:none;outline:0;min-height:38px;font-size:16px;color:var(--ink)}' +
  '.tray-e{color:var(--mute);font-size:12.5px;flex:none}' +
  '.tr-ghost{position:fixed;z-index:80;pointer-events:none;opacity:.9;transform:translate(-50%,-160%) rotate(-2deg);box-shadow:0 10px 30px rgba(0,0,0,.25);cursor:grabbing}' +
  '.tr-over{outline:2px dashed var(--acc);outline-offset:-3px;background:color-mix(in srgb,var(--acc) 14%,var(--panel))!important}' +
  '.tr-cand{display:block;width:100%;border:1px dashed color-mix(in srgb,var(--acc) 70%,transparent);background:color-mix(in srgb,var(--acc) 8%,transparent);opacity:.6;border-radius:6px;padding:1px 6px;font-size:11.5px;line-height:1.35;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink);cursor:grab;touch-action:pan-y;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}' +
  '@media(max-width:860px){.day .tr-cand{font-size:0;padding:0;height:5px;border-radius:3px}}' +
  'body.tr-dragging,body.tr-dragging *{cursor:grabbing!important;user-select:none!important;-webkit-user-select:none!important}' +
  '.tr-md .fl{display:grid;gap:12px}.tr-md label{display:grid;gap:6px;font-size:12.5px;color:var(--mute)}' +
  '.tr-md input,.tr-md textarea{min-height:44px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:8px 12px;font-size:16px;color:var(--ink);font-family:inherit}' +
  '.tr-md textarea{min-height:80px;resize:vertical}' +
  '.tr-cd{display:flex;gap:8px;flex-wrap:wrap}.tr-cd input{flex:1 1 130px}' +
  '.tr-ft{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:16px}.tr-ft .sp{flex:1}';
document.head.appendChild(css);

// トレイ本体（カレンダーの道具バーのすぐ下）
const tray = document.createElement('div');
tray.className = 'tray';
tray.innerHTML = '<div class="tray-h"><b>仮置き</b><small>決まったら、カレンダーの日や時間の枠へドラッグ</small></div>' +
  '<div class="tray-l" id="tr-l"></div>';
const tool = $('#v-calendar .ctool');
tool.parentNode.insertBefore(tray, tool.nextSibling);
const list = $('#tr-l');

// 編集画面
const ov = document.createElement('div');
ov.className = 'ov hide';
ov.id = 'tr-ov';
ov.innerHTML = '<form class="md tr-md" id="tr-f"><h2 style="margin:0 0 14px">仮置き</h2><div class="fl">' +
  '<label>内容<input id="tr-t" required autocomplete="off"></label>' +
  '<label>候補日（あれば。カレンダーに薄く表示されます）<div class="tr-cd"><input type="date" id="tr-c0"><input type="date" id="tr-c1"><input type="date" id="tr-c2"></div></label>' +
  '<label>メモ<textarea id="tr-m" placeholder="返事待ちの相手、条件など"></textarea></label></div>' +
  '<div class="tr-ft"><button type="button" class="btn ghost del" id="tr-del">削除</button><span class="sp"></span>' +
  '<button type="button" class="btn ghost" id="tr-x">閉じる</button><button type="button" class="btn" id="tr-go">日時を決める</button><button class="btn pri">保存</button></div></form>';
document.body.appendChild(ov);

let items = new Map(), key = '', unsub = null, editId = '', pending = '';
const fb = () => C.fb();
const cloud = () => C.mode() === 'cloud';
const col = () => fb().Fs.collection(fb().fs, 'users', C.me(), 'tray');
const ref = id => fb().Fs.doc(fb().fs, 'users', C.me(), 'tray', id);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => { const p = s.split('-').map(Number); return p[1] + '/' + p[2]; };

function persist() { try { localStorage.setItem(LK, JSON.stringify([...items.values()])); } catch (e) {} }
function put(o) {
  o.updated = Date.now();
  items.set(o.id, o); draw();
  if (cloud()) fb().Fs.setDoc(ref(o.id), o).catch(() => C.toast('保存できませんでした'));
  else persist();
}
function drop(id) {
  items.delete(id); draw();
  if (cloud()) fb().Fs.deleteDoc(ref(id)).catch(() => C.toast('削除できませんでした'));
  else persist();
}

// ログイン状態に合わせて、クラウドかこの端末の仮置きを読み込む
function connect() {
  const k = C.mode() + ':' + C.me();
  if (k === key) return;
  key = k; items = new Map();
  if (unsub) { unsub(); unsub = null; }
  if (cloud() && C.me()) {
    unsub = fb().Fs.onSnapshot(col(), s => {
      const m = new Map(); s.docs.forEach(d => m.set(d.id, { ...d.data(), id: d.id }));
      items = m; draw();
    }, e => console.warn(e));
  } else if (C.mode() === 'local') {
    try { for (const o of JSON.parse(localStorage.getItem(LK) || '[]')) items.set(o.id, o); } catch (e) {}
  }
  draw();
}
setInterval(connect, 700);

const sorted = () => [...items.values()].sort((a, b) => (a.created || 0) - (b.created || 0));

function draw() {
  const on = cloud() || C.mode() === 'local';
  tray.classList.toggle('hide', !on);
  const add = '<form class="tray-add" id="tr-add"><input id="tr-in" placeholder="＋ 仮置きを追加" enterkeyhint="done" aria-label="仮置きを追加"></form>';
  const keep = document.activeElement && document.activeElement.id === 'tr-in' ? $('#tr-in').value : null;
  const its = sorted();
  list.innerHTML = its.map(o => '<div class="tr-chip" data-tr="' + esc(o.id) + '" role="button" tabindex="0" title="ドラッグしてカレンダーへ／押すと編集"><span>' + esc(o.title) + '</span>' +
    ((o.cands || []).length ? '<i>候補' + o.cands.length + '</i>' : '') + '</div>').join('') +
    (its.length ? '' : '<span class="tray-e">まだありません</span>') + add;
  if (keep !== null) { const i = $('#tr-in'); i.value = keep; i.focus(); }
  marks();
}

list.addEventListener('submit', e => {
  if (e.target.id !== 'tr-add') return;
  e.preventDefault();
  const t = $('#tr-in').value.trim();
  if (!t) return;
  $('#tr-in').value = '';
  put({ id: newId(), title: t, memo: '', cands: [], created: Date.now() });
  setTimeout(() => $('#tr-in') && $('#tr-in').focus(), 0);
});

// カレンダーの候補日に薄く表示する
function marks() {
  const body = $('#c-body');
  if (!body) return;
  body.querySelectorAll('.tr-cand').forEach(x => x.remove());
  const by = {};
  for (const o of sorted()) for (const d of o.cands || []) (by[d] = by[d] || []).push(o);
  body.querySelectorAll('.day[data-d], .wk-a>div[data-d]').forEach(cell => {
    for (const o of by[cell.dataset.d] || []) {
      const b = document.createElement('span');
      b.className = 'tr-cand'; b.dataset.tr = o.id; b.textContent = '仮 ' + o.title; b.title = '候補日（仮置き）：ドラッグして決める／押すと編集';
      cell.appendChild(b);
    }
  });
}
new MutationObserver(marks).observe($('#c-body'), { childList: true });

// 編集画面
function openEdit(id) {
  const o = items.get(id); if (!o) return;
  editId = id;
  $('#tr-t').value = o.title || '';
  $('#tr-m').value = o.memo || '';
  for (let i = 0; i < 3; i++) $('#tr-c' + i).value = (o.cands || [])[i] || '';
  $('#tr-del').textContent = '削除';
  ov.classList.remove('hide');
  setTimeout(() => $('#tr-t').focus(), 30);
}
const closeEdit = () => { ov.classList.add('hide'); editId = ''; };
function saveEdit() {
  const o = items.get(editId); if (!o) return false;
  const t = $('#tr-t').value.trim(); if (!t) return false;
  const cands = [0, 1, 2].map(i => $('#tr-c' + i).value).filter(Boolean);
  put({ ...o, title: t, memo: $('#tr-m').value.trim(), cands: [...new Set(cands)].sort() });
  return true;
}
$('#tr-f').addEventListener('submit', e => { e.preventDefault(); if (saveEdit()) closeEdit(); });
$('#tr-x').addEventListener('click', closeEdit);
ov.addEventListener('click', e => { if (e.target === ov) closeEdit(); });
$('#tr-del').addEventListener('click', () => {
  const b = $('#tr-del');
  if (b.textContent === '削除') { b.textContent = 'もう一度押すと削除'; setTimeout(() => { b.textContent = '削除'; }, 3000); return; }
  const id = editId; closeEdit(); drop(id); C.toast('仮置きを削除しました');
});
$('#tr-go').addEventListener('click', () => {
  if (!saveEdit()) return;
  const o = items.get(editId); closeEdit();
  place(o, { date: (o.cands || [])[0] || C.cur() });
});

// 予定の追加画面を、日時と内容を入れた状態で開く。保存されたら仮置きから消す
function place(o, p) {
  C.newEv(p);
  $('#f-title').value = o.title;
  $('#f-memo').value = o.memo || '';
  pending = o.id;
}
document.addEventListener('submit', e => {
  if (e.target.id !== 'f-ev' || !pending) return;
  if (!$('#f-title').value.trim()) return;
  const id = pending; pending = '';
  if (items.has(id)) { drop(id); C.toast('仮置きから予定に移しました'); }
}, true);
new MutationObserver(() => { if ($('#ov').classList.contains('hide')) pending = ''; }).observe($('#ov'), { attributes: true, attributeFilter: ['class'] });

// ドラッグ：マウスは少し動かしたら、指は少し長押ししてから動かすとつかめる
let drag = null, quietUntil = 0;
const pad = n => String(n).padStart(2, '0');
function target(x, y) {
  const el = document.elementFromPoint(x, y);
  const t = el && el.closest('#c-body [data-d]');
  return t && (t.classList.contains('day') || t.classList.contains('col') || t.parentNode.classList.contains('wk-a')) ? t : null;
}
function stopTouchScroll(e) { if (drag && drag.on) e.preventDefault(); }
document.addEventListener('touchmove', stopTouchScroll, { passive: false });

document.addEventListener('pointerdown', e => {
  const src = e.target.closest('[data-tr]');
  if (!src || e.button > 0) return;
  const o = items.get(src.dataset.tr); if (!o) return;
  drag = { o, src, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType !== 'mouse', over: null, ghost: null, timer: 0 };
  if (drag.touch) drag.timer = setTimeout(() => begin(drag.x, drag.y), 260);
});
function begin(x, y) {
  if (!drag || drag.on) return;
  drag.on = true;
  const g = document.createElement('div');
  g.className = 'tr-chip tr-ghost'; g.textContent = drag.o.title;
  g.style.left = x + 'px'; g.style.top = y + 'px';
  document.body.appendChild(g); drag.ghost = g;
  document.body.classList.add('tr-dragging');
  if (navigator.vibrate) navigator.vibrate(10);
}
document.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) {
    if (drag.touch) { if (Math.hypot(dx, dy) > 8) { clearTimeout(drag.timer); drag = null; } return; }
    if (Math.hypot(dx, dy) < 5) return;
    begin(e.clientX, e.clientY);
  }
  e.preventDefault();
  drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
  const t = target(e.clientX, e.clientY);
  if (t !== drag.over) { drag.over && drag.over.classList.remove('tr-over'); t && t.classList.add('tr-over'); drag.over = t; }
});
function end(e, cancel) {
  if (!drag) return;
  const d = drag; drag = null;
  clearTimeout(d.timer);
  if (!d.on) { if (!cancel) openEdit(d.o.id); return; }
  d.ghost.remove(); document.body.classList.remove('tr-dragging'); quietUntil = Date.now() + 250;
  d.over && d.over.classList.remove('tr-over');
  const t = !cancel && target(e.clientX, e.clientY);
  if (!t) return;
  const day = t.dataset.d;
  if (t.classList.contains('col')) {
    const r = t.getBoundingClientRect(), h = Math.min((C.late() ? 28 : 24) - 1, H0 + Math.max(0, Math.floor((e.clientY - r.top) / HH)));
    const nx = h >= 24, hh = nx ? h - 24 : h, dt = new Date(day + 'T00:00:00');
    if (nx) dt.setDate(dt.getDate() + 1);
    place(d.o, { date: nx ? dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()) : day, start: pad(hh) + ':00', end: hh + 1 > 23 ? '23:55' : pad(hh + 1) + ':00' });
  } else if (t.parentNode.classList.contains('wk-a')) {
    place(d.o, { date: day, all: true });
  } else {
    place(d.o, { date: day });
  }
}
document.addEventListener('pointerup', e => end(e, false));
document.addEventListener('pointercancel', e => end(e, true));
// ドラッグ後に下の日付がクリック扱いにならないようにする
document.addEventListener('click', e => { if (Date.now() < quietUntil) { e.stopPropagation(); e.preventDefault(); } }, true);
// 指で押したときに出る文字選択などのメニューを出さない
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-tr]')) e.preventDefault(); });
// キーボードでも開ける
document.addEventListener('keydown', e => { const s = e.target.closest && e.target.closest('.tr-chip[data-tr]'); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openEdit(s.dataset.tr); } });

connect();
