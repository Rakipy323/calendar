// 画面の色：端末に合わせる／ダーク／ホワイト を選べるようにする（チームのタブの下に設定）
const $ = s => document.querySelector(s);
const KEY = 'shinko-theme';
const BG = { dark: '#141517', light: '#e9eaec' };

const css = document.createElement('style');
css.textContent = '.th{margin-top:18px}.th p{margin:0 0 12px;color:var(--mute);font-size:13.5px}.th .seg{flex-wrap:wrap}';
document.head.appendChild(css);

const card = document.createElement('div');
card.className = 'card th';
card.innerHTML = '<h2>画面の色</h2><p>このアプリの背景や文字の色を選べます（この端末だけの設定です）。</p>' +
  '<div class="seg" id="th-seg" role="radiogroup" aria-label="画面の色">' +
  '<button type="button" data-th="auto">端末に合わせる</button><button type="button" data-th="dark">ダーク</button><button type="button" data-th="light">ホワイト</button></div>';
$('#v-team').appendChild(card);

function get() { try { const t = localStorage.getItem(KEY); return t === 'dark' || t === 'light' ? t : 'auto'; } catch (e) { return 'auto'; } }
function apply(t) {
  const r = document.documentElement;
  if (t === 'auto') delete r.dataset.theme; else r.dataset.theme = t;
  // スマホの上の帯（時計などの部分）の色も合わせる
  const metas = document.querySelectorAll('meta[name=theme-color]');
  metas.forEach(m => {
    if (!m.dataset.orig) m.dataset.orig = m.getAttribute('content');
    m.setAttribute('content', t === 'auto' ? m.dataset.orig : BG[t]);
  });
  card.querySelectorAll('[data-th]').forEach(b => { const on = b.dataset.th === t; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.setAttribute('role', 'radio'); });
}
$('#th-seg').addEventListener('click', e => {
  const b = e.target.closest('[data-th]'); if (!b) return;
  const t = b.dataset.th;
  try { if (t === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, t); } catch (e) {}
  apply(t);
});
apply(get());
