// 今日の画面のメモ：日付が変わっても消えない。打つと自動で保存し、「すべて消す」で一括削除できる
const C = window.__cal;
const $ = s => document.querySelector(s);

const css = document.createElement('style');
css.textContent =
  '.memo{margin-top:18px}' +
  '.memo textarea{width:100%;min-height:150px;resize:vertical;border:1px solid var(--line);border-radius:12px;background:var(--bg);padding:12px 14px;font:16px/1.6 var(--f);color:var(--ink)}' +
  '.memo textarea:focus{outline:0;border-color:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 25%,transparent)}' +
  '.memo-f{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;font-size:12.5px;color:var(--mute)}';
document.head.appendChild(css);

const card = document.createElement('div');
card.className = 'card memo';
card.innerHTML = '<h2>メモ <small>日付が変わっても残ります</small></h2>' +
  '<textarea id="memo-t" placeholder="思いついたこと、買う物、覚えておきたいことなど" aria-label="メモ"></textarea>' +
  '<div class="memo-f"><span id="memo-s"></span><button type="button" class="btn ghost del" id="memo-x">すべて消す</button></div>';
const seed = $('#t-seed');
seed.parentNode.insertBefore(card, seed);
const ta = $('#memo-t'), stat = $('#memo-s'), clr = $('#memo-x');

const LK = 'shinko-memo';
let key = '', unsub = null, timer = 0, lastSaved = '';
const setStatus = t => { stat.textContent = t; };
const docRef = () => { const f = C.fb(); return f.Fs.doc(f.fs, 'users', C.me(), 'notes', 'memo'); };

// ログイン状態に合わせて、クラウド（ログイン中）か、この端末（お試しモード）のメモを読み込む
function connect() {
  const mode = C.mode(), me = C.me(), k = mode + ':' + me;
  if (k === key) return;
  key = k;
  if (unsub) { unsub(); unsub = null; }
  if (mode === 'cloud' && me) {
    unsub = C.fb().Fs.onSnapshot(docRef(), s => {
      const t = (s.exists() && s.data().text) || '';
      lastSaved = t;
      if (document.activeElement !== ta) ta.value = t;
      setStatus(t ? '保存済み' : '');
    }, () => setStatus('読み込めませんでした'));
  } else if (mode === 'local') {
    let t = '';
    try { t = localStorage.getItem(LK) || ''; } catch {}
    ta.value = t; lastSaved = t; setStatus('');
  } else {
    ta.value = ''; lastSaved = '';
  }
}
setInterval(connect, 700);
connect();

function save() {
  const t = ta.value;
  if (t === lastSaved) return;
  const mode = C.mode();
  if (mode === 'cloud') {
    setStatus('保存中…');
    C.fb().Fs.setDoc(docRef(), { text: t, updated: Date.now() })
      .then(() => { lastSaved = t; setStatus(t ? '保存済み' : ''); })
      .catch(() => setStatus('保存できませんでした'));
  } else if (mode === 'local') {
    try { localStorage.setItem(LK, t); } catch {}
    lastSaved = t; setStatus(t ? 'この端末に保存済み' : '');
  }
}
ta.addEventListener('input', () => { setStatus('入力中…'); clearTimeout(timer); timer = setTimeout(save, 600); });
ta.addEventListener('blur', () => { clearTimeout(timer); save(); });

// すべて消す：うっかり押しても消えないように、2回押したときだけ消す
clr.addEventListener('click', () => {
  if (!ta.value.trim()) return;
  if (!clr.dataset.sure) {
    clr.dataset.sure = '1';
    clr.textContent = '本当に消す？（もう一度押す）';
    setTimeout(() => { delete clr.dataset.sure; clr.textContent = 'すべて消す'; }, 4000);
    return;
  }
  delete clr.dataset.sure;
  clr.textContent = 'すべて消す';
  ta.value = '';
  clearTimeout(timer);
  save();
  C.toast('メモをすべて消しました');
});
