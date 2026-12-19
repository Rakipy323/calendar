// ひとこと入力：「明日15時 ラッシュチェック」のような短い文から、予定やToDoを作る（AIは使わず、ルールで読み取る）
const C = window.__cal;
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const WD = '日月火水木金土';
const md = s => { const p = s.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2]); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; };
const CAT = { work: '作業', mtg: '打合せ', due: '締切', out: '外出', life: '私用' };
const KW = [
  ['due', /締切|〆切|しめきり|納品|提出|上がり|支払い|振込|期限|レポート|課題/],
  ['mtg', /打ち?合わ?せ|ミーティング|MTG|会議|作打|ラッシュ|試写|面談|面接|アフレコ|ダビング|顔合わせ/i],
  ['out', /外出|移動|巡回|回収|出張|訪問|ロケ|撮影|お出かけ|旅行/],
  ['life', /飲み|ジム|病院|歯医者|美容院|美容室|ご飯|ごはん|ランチ|ディナー|カフェ|誕生日|映画|ライブ|帰省|デート|遊び|買い物|掃除|洗濯|料理|散歩|読書|ゲーム|私用/]
];
const ZEN = { '＃': '#', '＠': '@', '！': '!', '：': ':', '／': '/', '－': '-', '～': '~', '〜': '~' };
const norm = s => s.replace(/[０-９＃＠！：／－～〜]/g, c => ZEN[c] || String.fromCharCode(c.charCodeAt(0) - 0xFEE0));

// 時刻：「15時」「15時半」「15時20分」「午後3時」「10:00」
const TP = '(午前|午後|朝|昼|夕方|夜|深夜)?\\s?(\\d{1,2})(?::(\\d{2})|時(?:(半)|(\\d{1,2})分)?)';
function toTime(per, h, mm, half, mn) {
  h = +h;
  const m = mm != null ? +mm : half ? 30 : mn != null ? +mn : 0;
  if (/午後|夕方|夜/.test(per || '') && h < 12) h += 12;
  if (per === '昼' && h < 6) h += 12;
  if (per === '深夜' && h === 12) h = 0;
  if (h > 23 || m > 59) return null;
  return pad(h) + ':' + pad(m);
}

export function parse(raw) {
  let s = ' ' + norm(raw).replace(/\s+/g, ' ') + ' ';
  if (!s.trim()) return null;
  const now = new Date(), base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let date = null, start = '', end = '', kind = 'ev', team = false, until = false, allday = false, pri = 0, rep = '';
  const take = (re, fn) => { const m = s.match(re); if (!m) return false; s = s.replace(m[0], ' '); fn(m); return true; };

  take(/[#@]チーム/, () => team = true);
  take(/^\s*(todo|やること)\s*:?\s/i, () => kind = 'td');
  take(/!!|至急|急ぎ/, () => pri = 2) || take(/!/, () => pri = 1);
  take(/終日/, () => allday = true); take(/毎日/, () => rep = 'd') || take(/隔週/, () => rep = '2w') || take(/毎週/, () => rep = 'w') || take(/毎月/, () => rep = 'm');

  // 時間（範囲 → 単体の順）
  take(new RegExp(TP + '\\s?(?:-|~|から|–)\\s?' + TP + '(?:まで)?'), m => {
    start = toTime(m[1], m[2], m[3], m[4], m[5]) || '';
    end = toTime(m[6] || m[1], m[7], m[8], m[9], m[10]) || '';
    if (start && end && end <= start) end = '';
  }) || take(new RegExp(TP + '(?:から|に|~)?'), m => { start = toTime(m[1], m[2], m[3], m[4], m[5]) || ''; });

  // 日付
  take(/(\d{4})\/(\d{1,2})\/(\d{1,2})/, m => date = new Date(+m[1], m[2] - 1, +m[3]))
  || take(/(\d{1,2})[\/月](\d{1,2})日?/, m => { const d = new Date(base.getFullYear(), m[1] - 1, +m[2]); if (d < addD(base, -60)) d.setFullYear(d.getFullYear() + 1); date = d; })
  || take(/今日|きょう/, () => date = base)
  || take(/しあさって/, () => date = addD(base, 3))
  || take(/明後日|あさって/, () => date = addD(base, 2))
  || take(/明日|あした/, () => date = addD(base, 1))
  || take(/(\d{1,3})日後/, m => date = addD(base, +m[1]))
  || take(/(再来週|来週|今週)?の?([日月火水木金土])曜日?/, m => {
    const dow = WD.indexOf(m[2]);
    if (m[1] === '今週') date = addD(base, dow - base.getDay());
    else if (m[1]) date = addD(base, 7 - base.getDay() + dow + (m[1] === '再来週' ? 7 : 0));
    else date = addD(base, (dow - base.getDay() + 7) % 7);
  })
  || take(/(\d{1,2})日/, m => { let d = new Date(base.getFullYear(), base.getMonth(), +m[1]); if (d < base) d = new Date(base.getFullYear(), base.getMonth() + 1, +m[1]); date = d; });

  take(/までに|まで/, () => until = true);

  let title = s.replace(/\s+/g, ' ').trim()
    .replace(/^(に|から|の|は|で)\s+/, '').replace(/\s+(に|から|まで|で|を)$/, '')
    .replace(/^[、,・]+|[、,・]+$/g, '').trim();

  if (until || (!date && !start && !allday && !rep)) kind = 'td';
  let cat = 'work';
  for (const [k, re] of KW) if (re.test(raw)) { cat = k; break; }

  if (kind === 'td') return { kind, title: title || 'やること', due: date ? ymd(date) : '', pri, team };
  if (!date) date = base;
  if (allday) { start = ''; end = ''; }
  if (start && !end) { const [h, mi] = start.split(':').map(Number), t = Math.min(h * 60 + mi + 60, 23 * 60 + 55); end = pad(Math.floor(t / 60)) + ':' + pad(t % 60); }
  return { kind, title: title || '予定', date: ymd(date), start, end, cat, team, rep };
}

function previewText(p) {
  if (!p) return [];
  const parts = [];
  if (p.kind === 'td') {
    parts.push(['k', 'ToDo']);
    parts.push(['', p.due ? md(p.due) + 'まで' : '期限なし']);
    if (p.pri) parts.push(['hot', p.pri === 2 ? '最優先' : '優先度：高']);
  } else {
    parts.push(['k', '予定']);
    parts.push(['', md(p.date) + ' ' + (p.start ? p.start + '–' + p.end : '終日')]);
    parts.push(['c-' + p.cat, CAT[p.cat]]); if (p.rep) parts.push(['', { d: '毎日', w: '毎週', '2w': '隔週', m: '毎月' }[p.rep] + 'くり返し']);
  }
  if (p.team) parts.push(['', C.team() ? 'チーム' : 'チーム（未参加なので自分に追加）']);
  parts.push(['t', p.title]);
  return parts;
}

const inp = $('#qk-in'), pv = $('#qk-pv');
function showPreview() {
  const v = inp.value;
  pv.textContent = '';
  if (!v.trim()) {
    pv.classList.toggle('on', document.activeElement === inp);
    const h = document.createElement('span'); h.className = 'hint';
    h.textContent = '例：明日15時 買い物 ／ 金曜までに 部屋の掃除 ／ 12/24 レポート締切 ／ 毎週月曜 19時 ジム ／ 土曜19時 ごはん会 #チーム';
    pv.appendChild(h); return;
  }
  pv.classList.add('on');
  const lab = document.createElement('span'); lab.className = 'hint'; lab.textContent = 'Enterで追加：'; pv.appendChild(lab);
  for (const [cls, txt] of previewText(parse(v))) {
    const e = document.createElement('span'); e.className = 'pc ' + cls; e.textContent = txt; pv.appendChild(e);
  }
}
inp.addEventListener('input', showPreview);
inp.addEventListener('focus', showPreview);
inp.addEventListener('blur', () => setTimeout(() => { if (!inp.value.trim()) pv.classList.remove('on'); }, 150));

$('#qk').addEventListener('submit', e => {
  e.preventDefault();
  const p = parse(inp.value);
  if (!p) return;
  const me = C.me();
  let team = p.team && !!C.team();
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let k, label;
  if (p.kind === 'td') {
    k = team ? 'std' : 'ptd';
    C.save(k, { id, title: p.title, due: p.due, pri: p.pri, done: false, owner: me, asg: team ? me : '', created: Date.now() });
    label = 'ToDoを追加：' + p.title + (p.due ? '（' + md(p.due) + 'まで）' : '');
  } else {
    k = team ? 'sev' : 'pev';
    C.save(k, { id, title: p.title, date: p.date, start: p.start, end: p.end, cat: p.cat, memo: '', rep: p.rep || '', owner: me, created: Date.now() });
    C.goto(p.date);
    label = '予定を追加：' + md(p.date) + ' ' + (p.start || '終日') + ' ' + p.title;
  }
  inp.value = ''; showPreview(); pv.classList.remove('on');
  C.toast(label);
  const t = $('#toast'), b = document.createElement('button');
  b.textContent = '取り消す';
  b.onclick = () => { C.del(k, id); t.classList.add('hide'); };
  t.appendChild(b);
});

function syncView() { const v = location.hash.slice(1), show = !(v === 'todo' || v === 'team' || v === 'settings' || v.startsWith('join=')); $('#qk').style.display = show ? '' : 'none'; pv.style.display = show ? '' : 'none'; } syncView(); addEventListener('hashchange', syncView); document.addEventListener('keydown', e => {
  if (e.key === '/' && $('#qk').style.display !== 'none' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && $('#ov').classList.contains('hide') && $('#login').classList.contains('hide')) { e.preventDefault(); inp.focus(); }
});
