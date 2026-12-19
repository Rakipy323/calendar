// 予定やToDoを長押し（パソコンは右クリック）すると出る小さなメニュー。
// ＋15分延長／明日へ送る／複製して別日に貼る を、編集画面を開かずにその場で行う。
const C = window.__cal;
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const toMin = t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
const hm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
const pd = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, b - 1, c); };
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addDay = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const today = () => ymd(new Date());
const md = s => { const d = pd(s); return (d.getMonth() + 1) + '/' + d.getDate(); };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const css = document.createElement('style');
css.textContent =
  '[data-act=ev],.trow{-webkit-touch-callout:none}' +
  '.am-bg{position:fixed;inset:0;z-index:70}' +
  '.am{position:fixed;z-index:71;min-width:200px;max-width:min(280px,calc(100vw - 24px));background:var(--panel);border:1px solid var(--line);border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.28);padding:6px;display:grid;gap:2px}' +
  '.am h3{margin:0;padding:8px 10px 6px;font-size:12.5px;color:var(--mute);font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.am button{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;border:0;background:none;border-radius:9px;padding:0 10px;font-size:15px;color:var(--ink);text-align:left;cursor:pointer}' +
  '.am button:hover,.am button:focus-visible{background:color-mix(in srgb,var(--ink) 7%,transparent);outline:0}' +
  '.am button i{font-style:normal;width:22px;text-align:center;color:var(--acc);font-weight:700}' +
  '.pst{position:fixed;left:50%;transform:translateX(-50%);bottom:20px;z-index:60;display:flex;align-items:center;gap:10px;background:var(--ink);color:var(--bg);border-radius:14px;padding:8px 8px 8px 16px;box-shadow:0 14px 40px rgba(0,0,0,.3);max-width:calc(100vw - 24px);font-size:14px}' +
  '.pst span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.pst button{flex:none;border:0;border-radius:9px;min-height:38px;padding:0 14px;background:var(--bg);color:var(--ink);font-weight:600}' +
  '@media(max-width:860px){.pst{bottom:calc(86px + env(safe-area-inset-bottom))}}' +
  'body.pasting #c-body [data-d]{cursor:copy}body.pasting #c-body [data-d]:hover{outline:2px dashed var(--acc);outline-offset:-3px}';
document.head.appendChild(css);

// 長押しや右クリックの対象：予定（月・週・今日・一覧）とToDo
function targetOf(el) {
  if (!el || el.closest('[data-tr]') || el.closest('.am')) return null;
  const ev = el.closest('[data-act=ev][data-k][data-id]');
  if (ev) return { type: 'ev', el: ev, k: ev.dataset.k, id: ev.dataset.id };
  const tr = el.closest('li.trow[data-k][data-id]');
  if (tr && !el.closest('button')) return { type: 'td', el: tr, k: tr.dataset.k, id: tr.dataset.id };
  const rd = el.closest('.rd[data-act=edtd][data-k][data-id]');
  if (rd) return { type: 'td', el: rd, k: rd.dataset.k, id: rd.dataset.id };
  return null;
}

let menu = null, bg = null, press = null, swallow = false, paste = null, bar = null;

function closeMenu() { if (menu) { menu.remove(); bg.remove(); menu = bg = null; } }

function openMenu(t, x, y) {
  closeMenu();
  const o = C.get(t.k, t.id);
  if (!o) return;
  const items = [];
  if (t.type === 'ev') {
    const od = t.el.dataset.od || (t.el.closest('[data-d]') && t.el.closest('[data-d]').dataset.d) || o.date;
    if (o.start) items.push(['＋', '15分延長', () => extend(t.k, o, od)]);
    items.push(['→', '明日へ送る', () => tomorrowEv(t.k, o, od)]);
    items.push(['⧉', '複製して別日に貼る', () => startPaste(t.k, o)]);
    items.push(['✎', '開いて編集', () => t.el.click()]);
  } else {
    items.push(['→', '明日へ送る', () => tomorrowTd(t.k, o)]);
    items.push(['✎', '開いて編集', () => (t.el.querySelector('[data-act=edtd]') || t.el).click()]);
  }
  bg = document.createElement('div'); bg.className = 'am-bg';
  bg.addEventListener('pointerdown', e => { e.preventDefault(); swallow = true; closeMenu(); });
  bg.addEventListener('contextmenu', e => { e.preventDefault(); closeMenu(); });
  menu = document.createElement('div'); menu.className = 'am'; menu.setAttribute('role', 'menu');
  menu.innerHTML = '<h3>' + esc(o.title || '') + '</h3>' + items.map((it, i) => '<button type="button" role="menuitem" data-i="' + i + '"><i>' + it[0] + '</i>' + it[1] + '</button>').join('');
  menu.addEventListener('click', e => {
    const b = e.target.closest('button[data-i]'); if (!b) return;
    e.stopPropagation();
    const fn = items[+b.dataset.i][2];
    closeMenu(); fn();
  });
  document.body.append(bg, menu);
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.max(12, Math.min(x - 20, innerWidth - r.width - 12)) + 'px';
  menu.style.top = Math.max(12, Math.min(y + 8, innerHeight - r.height - 12)) + 'px';
  if (navigator.vibrate) navigator.vibrate(10);
  menu.querySelector('button').focus({ preventScroll: true });
}

// 繰り返しの予定は「この回だけ」を変える：元の予定からこの日を外し、1回だけの予定を作る
function change(k, o, od, patch, msg) {
  if (o.rep) {
    const one = { ...o, id: newId(), rep: '', ex: [], until: '', date: od, created: Date.now(), ...patch };
    const series = { ...o, ex: [...(o.ex || []), od] };
    C.save(k, series); C.save(k, one);
    C.toastU(msg + '（この回だけ）', () => { C.save(k, o); C.del(k, one.id); });
  } else {
    C.save(k, { ...o, ...patch });
    C.toastU(msg, () => C.save(k, o));
  }
}

function extend(k, o, od) {
  const s = toMin(o.start);
  let e = toMin(o.end);
  if (e != null && e <= s && C.late()) e += 1440;
  if (e == null || e <= s) e = s + 60;
  const n = e + 15, max = C.late() ? 28 * 60 - 1 : 24 * 60 - 1;
  if (n > max) { C.toast(C.late() ? '28:00より後には延ばせません' : '24:00より後には延ばせません（深夜帯の表示をオンにすると28:00まで延ばせます）'); return; }
  change(k, o, od, { end: hm(n >= 1440 ? n - 1440 : n) }, '終わりを' + hm(n) + 'に延ばしました');
}

function tomorrowEv(k, o, od) {
  // 何日かにまたがる予定は、まるごと1日うしろへずらす
  if (o.edate && o.edate > o.date && !o.rep) { const nd = addDay(o.date, 1); change(k, o, od, { date: nd, edate: addDay(o.edate, 1) }, md(nd) + '〜' + md(addDay(o.edate, 1)) + 'へ送りました'); return; }
  const nd = addDay(od, 1);
  change(k, o, od, { date: nd }, md(nd) + 'へ送りました');
}

function tomorrowTd(k, o) {
  const td = today(), base = o.due && o.due > td ? o.due : td, nd = addDay(base, 1);
  C.save(k, { ...o, due: nd });
  C.toastU('期限を' + md(nd) + 'にしました', () => C.save(k, o));
}

// 複製：貼りたい日をカレンダーでタップすると、同じ内容の予定がその日に入る（終了を押すまで何日でも）
function startPaste(k, o) {
  paste = { k, o };
  if (C.view() !== 'calendar') location.hash = '#calendar';
  if (!bar) {
    bar = document.createElement('div'); bar.className = 'pst';
    bar.innerHTML = '<span></span><button type="button">終了</button>';
    bar.querySelector('button').addEventListener('click', endPaste);
    document.body.appendChild(bar);
  }
  bar.querySelector('span').textContent = '「' + (o.title || '予定') + '」を貼る日をタップ';
  bar.classList.remove('hide');
  document.body.classList.add('pasting');
}
function endPaste() { paste = null; if (bar) bar.classList.add('hide'); document.body.classList.remove('pasting'); }

document.addEventListener('click', e => {
  if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); return; }
  if (!paste) return;
  const cell = e.target.closest('#c-body [data-d]');
  if (!cell || e.target.closest('[data-tr]')) return;
  e.stopPropagation(); e.preventDefault();
  const { k, o } = paste, d = cell.dataset.d;
  const copy = { ...o, id: newId(), date: d, rep: '', ex: [], until: '', owner: C.me(), created: Date.now() };
  if (o.edate && o.edate > o.date && !o.rep) copy.edate = addDay(d, Math.round((pd(o.edate) - pd(o.date)) / 864e5)); else copy.edate = '';
  C.save(k, copy);
  C.toastU(md(d) + 'に貼りました', () => C.del(k, copy.id));
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (menu) closeMenu(); else if (paste) endPaste(); } });

// 長押しの判定（指でもマウスでも）
document.addEventListener('pointerdown', () => { swallow = false; }, true);
document.addEventListener('pointerdown', e => {
  if (e.button > 0 || menu) return;
  const t = targetOf(e.target); if (!t) return;
  press = { t, x: e.clientX, y: e.clientY, timer: setTimeout(() => { swallow = true; openMenu(t, press.x, press.y); press = null; }, 480) };
});
document.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { clearTimeout(press.timer); press = null; } });
const cancel = () => { if (press) { clearTimeout(press.timer); press = null; } };
document.addEventListener('pointerup', cancel);
document.addEventListener('pointercancel', cancel);
document.addEventListener('contextmenu', e => {
  const t = targetOf(e.target); if (!t) return;
  e.preventDefault(); cancel();
  if (!menu) openMenu(t, e.clientX, e.clientY);
});
