// ダブルブッキングの警告：時間が重なる予定があると知らせる
// ・予定の追加／編集画面：日付や時刻を変えるたびに、その場で重なりを表示
// ・ひとこと入力や長押しメニュー（延長・明日へ・複製）で入れたときも、画面の上に知らせる
const C = window.__cal;
const $ = s => document.querySelector(s);
const toMin = t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const css = document.createElement('style');
css.textContent =
  '.cf{display:flex;gap:10px;align-items:flex-start;margin-top:2px;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,#e8a33a 16%,transparent);border:1px solid color-mix(in srgb,#e8a33a 55%,transparent);font-size:13.5px;line-height:1.6}' +
  '.cf b{color:#e8a33a;flex:none;font-size:16px;line-height:1.35}' +
  '.cf ul{margin:0;padding:0;list-style:none}.cf small{color:var(--mute)}' +
  '.cf-pop{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);z-index:90;max-width:calc(100vw - 24px);display:flex;gap:10px;align-items:flex-start;padding:10px 14px;border-radius:14px;background:var(--panel);border:1px solid color-mix(in srgb,#e8a33a 60%,transparent);box-shadow:0 14px 40px rgba(0,0,0,.25);font-size:14px;line-height:1.55;transition:opacity .25s}' +
  '.cf-pop b{color:#e8a33a;flex:none}.cf-pop.off{opacity:0;pointer-events:none}';
document.head.appendChild(css);

// その日の、時間が重なる予定を探す（終日の予定は数えない）
function span(start, end) {
  const s = toMin(start); if (s == null) return null;
  let e = toMin(end);
  if (e != null && e <= s) e += 1440; // 0時をまたぐ予定
  if (e == null || e <= s) e = s + 60;
  return [s, e];
}
function clashes(date, start, end, skipId) {
  const me = span(start, end); if (!me || !date) return [];
  return C.on(date).filter(o => o.id !== skipId && o.start).filter(o => {
    const x = span(o.start, o.end);
    return x && me[0] < x[1] && x[0] < me[1];
  });
}
const label = o => (o.start || '') + (o.end ? '–' + o.end : '') + '「' + (o.title || '予定') + '」';

// 予定の画面
const box = document.createElement('div');
box.className = 'cf hide';
box.setAttribute('role', 'status');
const row = $('#f-ev .row3');
row.parentNode.insertBefore(box, row.nextSibling);

function check() {
  const ed = C.editing();
  if (!ed || ed.type !== 'ev' || $('#ov').classList.contains('hide')) return;
  const all = $('#f-all') && $('#f-all').checked;
  const list = all ? [] : clashes($('#f-date').value, $('#f-start').value, $('#f-end').value, ed.id);
  box.classList.toggle('hide', !list.length);
  if (list.length) box.innerHTML = '<b>⚠</b><div>時間が重なっている予定があります<ul>' + list.map(o => '<li>' + esc(label(o)) + '</li>').join('') + '</ul><small>このまま保存もできます</small></div>';
}
['#f-date', '#f-start', '#f-end', '#f-all'].forEach(s => { const el = $(s); if (el) { el.addEventListener('input', check); el.addEventListener('change', check); } });
new MutationObserver(() => setTimeout(check, 0)).observe($('#ov'), { attributes: true, attributeFilter: ['class'] });

// ひとこと入力や長押しメニューで入った予定も確かめる
let pop = null, popT = 0;
function warn(list, o) {
  if (!pop) { pop = document.createElement('div'); pop.className = 'cf-pop off'; pop.setAttribute('role', 'status'); document.body.appendChild(pop); pop.addEventListener('click', () => pop.classList.add('off')); }
  pop.innerHTML = '<b>⚠</b><div>「' + esc(o.title || '予定') + '」は ' + list.map(x => esc(label(x))).join('、') + ' と時間が重なっています</div>';
  pop.classList.remove('off');
  clearTimeout(popT); popT = setTimeout(() => pop.classList.add('off'), 6000);
}
const save0 = C.save;
C.save = function (k, o, ...rest) {
  const r = save0.call(this, k, o, ...rest);
  try {
    if ((k === 'pev' || k === 'sev') && o && o.start && o.date && !o.rep) {
      const list = clashes(o.date, o.start, o.end, o.id);
      if (list.length) setTimeout(() => warn(list, o), 80);
    }
  } catch (e) {}
  return r;
};
