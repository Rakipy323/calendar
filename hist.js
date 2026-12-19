// 変更履歴：予定の作成・変更・削除を、だれが・いつ・何を変えたか記録して見られるようにする
// ・予定の編集画面の下に、その予定の履歴
// ・チームのタブに、チームの予定の「最近の変更」
// 記録先：自分の予定は users/{自分}/log、チームの予定は teams/{チーム}/log（お試しモードはこの端末の中）
const C = window.__cal;
const $ = s => document.querySelector(s);
const LK = 'shinko-log';
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => { if (!s) return 'なし'; const p = String(s).split('-').map(Number); return p[1] + '/' + p[2]; };
const when = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const CAT = { work: '作業', mtg: '打合せ', due: '締切', out: '外出', life: '私用' };
const REP = { '': 'しない', d: '毎日', w: '毎週', '2w': '隔週', m: '毎月' };
const tm = o => (o.start ? o.start + (o.end ? '–' + o.end : '') : '終日');

const css = document.createElement('style');
css.textContent =
  '.hs{margin-top:4px;border-top:1px solid var(--line);padding-top:10px}' +
  '.hs summary{cursor:pointer;font-size:13px;color:var(--mute);list-style:none;display:flex;align-items:center;gap:6px}' +
  '.hs summary::-webkit-details-marker{display:none}.hs summary::before{content:"▸";transition:transform .15s}.hs[open] summary::before{transform:rotate(90deg)}' +
  '.hs-l{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:8px;max-height:220px;overflow:auto}' +
  '.hs-l li{font-size:13px;line-height:1.55;display:grid;gap:1px}' +
  '.hs-l li small{color:var(--mute);font-size:11.5px}.hs-l li b{font-weight:600}' +
  '.hs-l .ad{color:#12a383}.hs-l .dl{color:#d84a3a}' +
  '.hs-e{color:var(--mute);font-size:13px;margin:8px 0 0}' +
  '.hs-team{margin-top:18px}';
document.head.appendChild(css);

// 何が変わったか、ことばにする
function diff(a, b) {
  const out = [];
  if ((a.title || '') !== (b.title || '')) out.push('タイトル「' + (a.title || '') + '」→「' + (b.title || '') + '」');
  if ((a.date || '') !== (b.date || '')) out.push('日付 ' + md(a.date) + ' → ' + md(b.date));
  if ((a.start || '') !== (b.start || '') || (a.end || '') !== (b.end || '')) out.push('時間 ' + tm(a) + ' → ' + tm(b));
  if ((a.cat || 'work') !== (b.cat || 'work')) out.push('種類 ' + (CAT[a.cat || 'work'] || a.cat) + ' → ' + (CAT[b.cat || 'work'] || b.cat));
  if ((a.rep || '') !== (b.rep || '')) out.push('繰り返し ' + REP[a.rep || ''] + ' → ' + REP[b.rep || '']);
  if ((a.until || '') !== (b.until || '')) out.push(b.until ? '繰り返しを' + md(b.until) + 'までにした' : '繰り返しの終わりをなくした');
  const ea = a.ex || [], eb = b.ex || [];
  const added = eb.filter(x => !ea.includes(x));
  if (added.length) out.push(added.map(md).join('・') + 'の回だけ変更／削除');
  if ((a.memo || '') !== (b.memo || '')) out.push('メモを変更');
  return out;
}

function path(k) { return k === 'sev' ? ['teams', C.team(), 'log'] : ['users', C.me(), 'log']; }
const fb = () => C.fb();
const cloud = () => C.mode() === 'cloud';

window.__calLog = (op, k, before, after) => {
  if (k !== 'pev' && k !== 'sev') return;
  const o = after || before;
  let text = [];
  if (op === 'edit') { text = diff(before, after); if (!text.length) return; }
  const e = { eid: o.id, title: o.title || '予定', op, text, by: C.me() || 'local', name: (C.myName && C.myName()) || '自分', at: Date.now(), k };
  if (cloud()) {
    if (k === 'sev' && !C.team()) return;
    const F = fb().Fs;
    F.addDoc(F.collection(fb().fs, ...path(k)), e).catch(err => console.warn('履歴を保存できませんでした', err));
  } else if (C.mode() === 'local') {
    local.unshift(e); local = local.slice(0, 500);
    try { localStorage.setItem(LK, JSON.stringify(local)); } catch (err) {}
    draw();
  }
};

let local = [];
try { local = JSON.parse(localStorage.getItem(LK) || '[]'); } catch (e) {}
let mine = [], team = [], key = '', subs = [];

function connect() {
  const k = C.mode() + ':' + C.me() + ':' + (C.team() || '');
  if (k === key) return;
  key = k; subs.forEach(u => u()); subs = []; mine = []; team = [];
  if (cloud() && C.me()) {
    const F = fb().Fs;
    const listen = (p, set) => subs.push(F.onSnapshot(F.query(F.collection(fb().fs, ...p), F.orderBy('at', 'desc'), F.limit(300)),
      s => { set(s.docs.map(d => d.data())); draw(); }, e => console.warn(e)));
    listen(['users', C.me(), 'log'], v => { mine = v; });
    if (C.team()) listen(['teams', C.team(), 'log'], v => { team = v; });
  }
  draw();
}
const all = () => (cloud() ? [...mine, ...team] : C.mode() === 'local' ? local : []).sort((a, b) => b.at - a.at);

const verb = e => (e.op === 'add' ? '<b class="ad">作成</b>' : e.op === 'del' ? '<b class="dl">削除</b>' : '<b>変更</b>');
function item(e, withTitle) {
  return '<li><span>' + verb(e) + (withTitle ? '「' + esc(e.title) + '」' : '') + (e.text && e.text.length ? '：' + esc(e.text.join('、')) : '') + '</span>' +
    '<small>' + when(e.at) + '・' + esc(e.name || '') + '</small></li>';
}

// 予定の編集画面：その予定の履歴
const box = document.createElement('details');
box.className = 'hs hide';
box.innerHTML = '<summary>変更履歴</summary><ul class="hs-l" id="hs-l"></ul>';
const fl = $('#f-ev .fl');
fl.parentNode.insertBefore(box, fl.nextSibling);

function drawForm() {
  const ed = C.editing();
  if (!ed || ed.type !== 'ev' || !ed.id || $('#ov').classList.contains('hide')) { box.classList.add('hide'); return; }
  const list = all().filter(e => e.eid === ed.id);
  box.classList.remove('hide');
  box.querySelector('summary').textContent = '変更履歴（' + list.length + '件）';
  $('#hs-l').innerHTML = list.length ? list.map(e => item(e, false)).join('') : '<li class="hs-e">まだ記録がありません（この機能を入れる前の変更は残っていません）</li>';
}
new MutationObserver(() => { box.open = false; setTimeout(drawForm, 0); }).observe($('#ov'), { attributes: true, attributeFilter: ['class'] });

// チームのタブ：最近の変更
const tc = document.createElement('div');
tc.className = 'card hs-team';
tc.innerHTML = '<h2>最近の変更 <small>チームの予定</small></h2><ul class="hs-l" id="hs-t" style="max-height:none"></ul>';
$('#m-main').appendChild(tc);
function drawTeam() {
  const list = team.slice(0, 20);
  $('#hs-t').innerHTML = list.length ? list.map(e => item(e, true)).join('') : '<li class="hs-e">まだ変更の記録がありません</li>';
}

function draw() { drawForm(); drawTeam(); }
setInterval(connect, 1000);
connect();
