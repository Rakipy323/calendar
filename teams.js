// 複数のチーム：参加しているチームを一覧にして、押すと表示するチームを切り替える（チームのタブ）
// 参加中のチームは users/{自分}.teams、いま表示しているチームは users/{自分}.teamId に保存
const C = window.__cal;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const css = document.createElement('style');
css.textContent =
  '.tsw{margin-bottom:18px}.tsw h2 small{font-weight:400}' +
  '.tsw-l{display:flex;flex-wrap:wrap;gap:8px}' +
  '.tsw-l button{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:12px;background:var(--panel);color:var(--ink);font-size:14.5px;cursor:pointer}' +
  '.tsw-l button i{width:9px;height:9px;border-radius:50%;background:color-mix(in srgb,var(--ink) 25%,transparent)}' +
  '.tsw-l button.on{border-color:var(--acc);box-shadow:0 0 0 2px color-mix(in srgb,var(--acc) 35%,transparent);font-weight:600}' +
  '.tsw-l button.on i{background:var(--acc)}' +
  '.tsw p{margin:10px 0 0;color:var(--mute);font-size:12.5px}' +
  '.ctsw{display:flex;align-items:center;gap:10px;margin:-4px 0 14px;font-size:13.5px;color:var(--mute)}' +
  '.ctsw select{flex:0 1 auto;min-width:0;max-width:100%;min-height:40px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--ink);padding:0 12px;font-size:16px;font-weight:500}';
document.head.appendChild(css);

const card = document.createElement('div');
card.className = 'card tsw hide';
card.innerHTML = '<h2>参加中のチーム <small id="tsw-n"></small></h2><div class="tsw-l" id="tsw-l" role="radiogroup" aria-label="表示するチーム"></div>' +
  '<p>押すと、そのチームの予定とToDoに切り替わります。カレンダーの「チーム」に出るのは、ここで選んでいるチームの予定です。</p>';
const head = $('#v-team .vh');
head.parentNode.insertBefore(card, head.nextSibling);
// カレンダーのタブにも、表示するチームの切り替えを置く（2つ以上参加しているとき）
const cal = document.createElement('label');
cal.className = 'ctsw hide';
cal.innerHTML = '表示中のチーム<select id="ctsw-s" aria-label="表示するチーム"></select>';
const anchor = $('#v-calendar .sr') || $('#v-calendar .ctool');
anchor.parentNode.insertBefore(cal, anchor.nextSibling);
// 「チームを作る・参加する」は、チームの内容の下に置く
const setup = $('#m-setup'), main = $('#m-main');
main.parentNode.insertBefore(setup, main.nextSibling);

let key = '', unsub = null, list = [], names = {}, busy = false;
const fb = () => C.fb();
const userRef = () => fb().Fs.doc(fb().fs, 'users', C.me());

async function loadNames(ids) {
  const F = fb().Fs;
  await Promise.all(ids.filter(id => !names[id]).map(async id => {
    try { const s = await F.getDoc(F.doc(fb().fs, 'teams', id)); names[id] = s.exists() ? (s.data().name || 'チーム') : null; }
    catch (e) { names[id] = null; } // 抜けた・消えたチームは読めない
  }));
}

function draw() {
  const ids = list.filter(id => names[id] !== null);
  card.classList.toggle('hide', C.mode() !== 'cloud' || !ids.length);
  $('#tsw-n').textContent = ids.length ? ids.length + 'チーム' : '';
  const cur = C.team();
  cal.classList.toggle('hide', C.mode() !== 'cloud' || ids.length < 2);
  const sel = $('#ctsw-s');
  if (document.activeElement !== sel) sel.innerHTML = ids.map(id => '<option value="' + esc(id) + '"' + (id === cur ? ' selected' : '') + '>' + esc(names[id] || '読み込み中…') + '</option>').join('');
  $('#tsw-l').innerHTML = ids.map(id => '<button type="button" role="radio" aria-checked="' + (id === cur) + '" data-tid="' + esc(id) + '" class="' + (id === cur ? 'on' : '') + '"><i></i>' + esc(names[id] || '読み込み中…') + '</button>').join('');
}

async function switchTo(id) {
  if (!id || busy || id === C.team()) return;
  busy = true;
  try { await fb().Fs.setDoc(userRef(), { teamId: id }, { merge: true }); C.toast('「' + (names[id] || 'チーム') + '」に切り替えました'); }
  catch (err) { console.warn(err); C.toast('切り替えられませんでした'); }
  busy = false;
}
$('#tsw-l').addEventListener('click', e => { const b = e.target.closest('[data-tid]'); if (b) switchTo(b.dataset.tid); });
$('#ctsw-s').addEventListener('change', e => switchTo(e.target.value));

async function onUser(s) {
  const d = (s.exists() && s.data()) || {}, F = fb().Fs;
  let teams = Array.isArray(d.teams) ? d.teams : [];
  // 前の仕組みで参加していたチームも一覧に入れる
  if (d.teamId && !teams.includes(d.teamId)) { F.setDoc(userRef(), { teams: F.arrayUnion(d.teamId) }, { merge: true }).catch(() => {}); teams = [...teams, d.teamId]; }
  list = teams;
  await loadNames(list);
  // 表示中のチームを抜けたときは、残っているチームに自動で切り替える
  const alive = list.filter(id => names[id] !== null);
  if (!d.teamId && alive.length) F.setDoc(userRef(), { teamId: alive[0] }, { merge: true }).catch(() => {});
  draw();
}

function connect() {
  const k = C.mode() + ':' + C.me();
  if (k !== key) {
    key = k; list = [];
    if (unsub) { unsub(); unsub = null; }
    if (C.mode() === 'cloud' && C.me()) unsub = fb().Fs.onSnapshot(userRef(), s => { onUser(s); }, e => console.warn(e));
    draw();
  }
  // 選んでいるチームの名前が変わったときなどに表示をそろえる
  const on = $('#tsw-l .on');
  if ((on && on.dataset.tid !== C.team()) || ($('#ctsw-s').value && $('#ctsw-s').value !== C.team() && document.activeElement !== $('#ctsw-s'))) draw();
}
setInterval(connect, 1000);
connect();
