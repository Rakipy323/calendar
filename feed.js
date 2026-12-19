// アイフォンのカレンダーに照会（購読）する：予定の写しを秘密の住所に置き、アイフォンが定期的に読みに来る
const C = window.__cal;
const $ = s => document.querySelector(s);
const HOST = 'calendar-wine-xi.vercel.app';

const css = document.createElement('style');
css.textContent = '.sh-b{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}';
document.head.appendChild(css);

// 「今日のタイムライン」の「＋ 予定を追加」の横にボタンを置く
const add = $('#v-today .scale-head [data-act=newev]');
const wrap = document.createElement('div');
wrap.className = 'sh-b';
add.parentNode.insertBefore(wrap, add);
const btnEl = document.createElement('button');
btnEl.type = 'button'; btnEl.className = 'btn ghost hide'; btnEl.id = 'feed-btn';
btnEl.textContent = 'カレンダーに追加';
btnEl.title = 'ここの予定を、アイフォンのカレンダーにも自動で並べます（照会）';
wrap.append(btnEl, add);

let key = '', unsub = null, token = '', lastJson = '';
const fb = () => C.fb();
const userRef = () => fb().Fs.doc(fb().fs, 'users', C.me());
const feedRef = t => fb().Fs.doc(fb().fs, 'feeds', t);
const webcal = () => 'webcal://' + HOST + '/api/feed?t=' + token;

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
    .catch(e => { console.warn(e); lastJson = ''; });
}

function draw() {
  btnEl.classList.toggle('hide', C.mode() !== 'cloud');
}
btnEl.addEventListener('click', () => { if (C.mode() !== 'cloud') return; if (token) open(); else start(); });

function open() { location.href = webcal(); }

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
