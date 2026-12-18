// アイフォンのカレンダーに照会（購読）する：予定の写しを秘密の住所に置き、アイフォンが定期的に読みに来る
const C = window.__cal;
const $ = s => document.querySelector(s);
const HOST = 'calendar-wine-xi.vercel.app';

const css = document.createElement('style');
css.textContent =
  '.feed{margin-top:18px}' +
  '.feed p{margin:0 0 12px;color:var(--mute);font-size:13.5px;line-height:1.7}' +
  '.feed-b{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
  '.feed-s{font-size:12.5px;color:var(--mute);margin-top:10px}';
document.head.appendChild(css);

const card = document.createElement('div');
card.className = 'card feed';
card.innerHTML = '<h2>アイフォンのカレンダーに表示 <small>照会（購読）</small></h2>' +
  '<p id="feed-p"></p><div class="feed-b" id="feed-b"></div><div class="feed-s" id="feed-s"></div>';
const seed = $('#t-seed');
seed.parentNode.insertBefore(card, seed);
const P = $('#feed-p'), B = $('#feed-b'), S = $('#feed-s');

let key = '', unsub = null, token = '', lastJson = '', resetArmed = 0;
const fb = () => C.fb();
const userRef = () => fb().Fs.doc(fb().fs, 'users', C.me());
const feedRef = t => fb().Fs.doc(fb().fs, 'feeds', t);
const webcal = () => 'webcal://' + HOST + '/api/feed?t=' + token;
const https = () => 'https://' + HOST + '/api/feed?t=' + token;

function newToken() {
  const a = new Uint8Array(24);
  crypto.getRandomValues(a);
  let s = '';
  for (const c of a) s += String.fromCharCode(c);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// アイフォンに渡す予定の写し（自分の予定と、チームの予定）
function snapshot() {
  const d = C.data();
  const pick = (e, who) => {
    const o = { id: e.id, title: e.title || '', date: e.date || '', start: e.start || '', end: e.end || '', memo: e.memo || '', rep: e.rep || '', ex: e.ex || [], until: e.until || '' };
    if (who) o.who = who;
    return o;
  };
  const list = d.pev.map(e => pick(e, ''));
  for (const e of d.sev) list.push(pick(e, 'チーム・' + C.nm(e.owner)));
  list.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return JSON.stringify(list);
}

function push(force) {
  if (C.mode() !== 'cloud' || !token) return;
  const json = snapshot();
  if (!force && json === lastJson) return;
  lastJson = json;
  return fb().Fs.setDoc(feedRef(token), { owner: C.me(), data: json, updated: Date.now() })
    .catch(e => { console.warn(e); lastJson = ''; S.textContent = 'アイフォン用の写しを更新できませんでした'; });
}

function btn(label, cls, fn) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'btn' + (cls ? ' ' + cls : ''); b.textContent = label;
  b.addEventListener('click', fn);
  B.appendChild(b);
  return b;
}

function draw() {
  B.innerHTML = ''; S.textContent = '';
  if (C.mode() !== 'cloud') {
    P.textContent = 'ログインすると、ここの予定をアイフォンのカレンダーにも並べられます（お試しモードでは使えません）。';
    return;
  }
  if (!token) {
    P.textContent = '一度登録すると、ここの予定がアイフォンのカレンダーにも自動で並ぶようになります。ロック画面やホーム画面に「カレンダー」の表示を置けば、アプリを開かなくても次の予定が見られます。';
    btn('アイフォンのカレンダーに登録する', '', start);
    return;
  }
  P.textContent = '登録済みです。ここで予定を変えると、少し時間をおいてアイフォンのカレンダーにも反映されます（アイフォンの設定によっては数十分〜1時間ほどかかります）。アイフォンのカレンダー側では変更できません。';
  btn('もう一度登録する', 'ghost', open);
  btn('住所をコピー', 'ghost', copy);
  const r = btn('住所を作り直す', 'ghost del', reset);
  if (resetArmed > Date.now()) r.textContent = 'もう一度押すと作り直します';
}

function open() { location.href = webcal(); }

async function copy() {
  try { await navigator.clipboard.writeText(https()); C.toast('住所をコピーしました'); }
  catch (e) { window.prompt('この住所をコピーしてください', https()); }
}

async function start() {
  if (C.mode() !== 'cloud') return;
  const t = newToken();
  try {
    await fb().Fs.setDoc(feedRef(t), { owner: C.me(), data: snapshot(), updated: Date.now() });
    await fb().Fs.setDoc(userRef(), { feed: t }, { merge: true });
  } catch (e) { console.warn(e); C.toast('登録の準備ができませんでした'); return; }
  token = t; lastJson = snapshot(); draw();
  open();
}

// 住所が他人に知られたときなどのために、古い住所を無効にして新しく作る
async function reset() {
  if (resetArmed < Date.now()) { resetArmed = Date.now() + 4000; draw(); setTimeout(draw, 4100); return; }
  resetArmed = 0;
  const old = token, t = newToken();
  try {
    await fb().Fs.setDoc(feedRef(t), { owner: C.me(), data: snapshot(), updated: Date.now() });
    await fb().Fs.setDoc(userRef(), { feed: t }, { merge: true });
    if (old) await fb().Fs.deleteDoc(feedRef(old)).catch(() => {});
  } catch (e) { console.warn(e); C.toast('作り直せませんでした'); return; }
  token = t; lastJson = snapshot(); draw();
  C.toast('新しい住所にしました。アイフォンで古いカレンダーを削除して、もう一度登録してください');
}

// ログイン状態が変わったら、登録済みかどうかを読み直す
function connect() {
  const k = C.mode() + ':' + C.me();
  if (k === key) return;
  key = k; token = ''; lastJson = '';
  if (unsub) { unsub(); unsub = null; }
  if (C.mode() === 'cloud' && C.me()) {
    unsub = fb().Fs.onSnapshot(userRef(), s => {
      const t = (s.exists() && s.data().feed) || '';
      if (t !== token) { token = t; lastJson = ''; draw(); }
    }, e => console.warn(e));
  }
  draw();
}
setInterval(() => { connect(); push(false); }, 3000);
connect();
