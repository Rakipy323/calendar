// 表示名：最初のログインで名前を決めてもらい、設定のタブからいつでも変えられる
// users/{自分}.name と nameSet:true に保存し、参加中のチームの memberNames もそろえる
const C = window.__cal;
const $ = s => document.querySelector(s);
const MAX = 20;

const css = document.createElement('style');
css.textContent =
  '.nm-ov{z-index:65}.nm-md p{margin:0 0 14px;color:var(--mute);font-size:13.5px;line-height:1.6}' +
  '.nm-row{display:flex;gap:8px;flex-wrap:wrap}.nm-row input{flex:1 1 180px;min-width:0;min-height:44px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:8px 12px;font-size:16px;color:var(--ink)}' +
  '.nm-err{color:#d83a2a;font-size:12.5px;margin-top:8px;min-height:1em}';
document.head.appendChild(css);

// 最初に出す入力画面
const ov = document.createElement('div');
ov.className = 'ov nm-ov hide';
ov.innerHTML = '<form class="md nm-md" id="nm-f"><h2>名前を決めてください</h2>' +
  '<p>チームのメンバーや変更履歴に表示される名前です。あとから「設定」でいつでも変えられます。</p>' +
  '<div class="nm-row"><input id="nm-in" maxlength="' + MAX + '" autocomplete="nickname" enterkeyhint="done" aria-label="表示名" placeholder="例：たろう"></div>' +
  '<div class="nm-err" id="nm-err"></div>' +
  '<div class="mact"><span class="sp"></span><button class="btn pri">この名前で始める</button></div></form>';
document.body.appendChild(ov);

// 設定のタブに置く欄（アカウントの上）
const card = document.createElement('div');
card.className = 'card th hide';
card.innerHTML = '<h2>表示名</h2><p>チームのメンバーや変更履歴に表示される名前です。</p>' +
  '<form class="nm-row" id="nm-s"><input id="nm-sin" maxlength="' + MAX + '" autocomplete="nickname" enterkeyhint="done" aria-label="表示名"><button class="btn pri">保存</button></form>' +
  '<div class="nm-err" id="nm-serr"></div>';
const set = $('#v-settings');
const accCard = $('#s-acc') && $('#s-acc').closest('.card');
if (accCard) set.insertBefore(card, accCard); else set.appendChild(card);

let key = '', unsub = null, data = null, busy = false;
const fb = () => C.fb();
const userRef = () => fb().Fs.doc(fb().fs, 'users', C.me());
const clean = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, MAX);

async function save(raw, err) {
  const name = clean(raw);
  if (!name) { err.textContent = '名前を入力してください'; return false; }
  if (busy) return false;
  busy = true; err.textContent = '';
  const F = fb().Fs;
  try {
    await F.setDoc(userRef(), { name, nameSet: true }, { merge: true });
    C.setMyName(name);
    // 参加中のチームでの名前もそろえる（抜けたチームは書けないので無視）
    const teams = new Set([...(Array.isArray(data && data.teams) ? data.teams : []), (data && data.teamId) || ''].filter(Boolean));
    await Promise.all([...teams].map(id => F.updateDoc(F.doc(fb().fs, 'teams', id), { ['memberNames.' + C.me()]: name }).catch(() => {})));
    busy = false;
    return name;
  } catch (e) { console.warn(e); err.textContent = '保存できませんでした。通信を確認してもう一度お試しください'; busy = false; return false; }
}

$('#nm-f').addEventListener('submit', async e => {
  e.preventDefault();
  const n = await save($('#nm-in').value, $('#nm-err'));
  if (n) { ov.classList.add('hide'); C.toast('「' + n + '」で始めます'); }
});
$('#nm-s').addEventListener('submit', async e => {
  e.preventDefault();
  const n = await save($('#nm-sin').value, $('#nm-serr'));
  if (n) { $('#nm-sin').value = n; $('#nm-sin').blur(); C.toast('名前を「' + n + '」に変えました'); }
});

function onUser(s) {
  data = (s.exists() && s.data()) || {};
  const cur = clean(data.name) || clean(C.myName && C.myName());
  if (document.activeElement !== $('#nm-sin')) $('#nm-sin').value = cur;
  if (!data.nameSet) {
    if (ov.classList.contains('hide')) { $('#nm-in').value = cur; ov.classList.remove('hide'); }
  } else ov.classList.add('hide');
}

function connect() {
  const k = C.mode() + ':' + C.me();
  if (k === key) return;
  key = k; data = null;
  if (unsub) { unsub(); unsub = null; }
  const cloud = C.mode() === 'cloud' && C.me();
  card.classList.toggle('hide', !cloud);
  ov.classList.add('hide');
  if (cloud) unsub = fb().Fs.onSnapshot(userRef(), onUser, e => console.warn(e));
}
setInterval(connect, 1000);
connect();
