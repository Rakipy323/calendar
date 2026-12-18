// iPhoneのカレンダーに追加：予定を .ics（カレンダー用ファイル）にして、通知（アラーム）付きでiPhoneのカレンダーに入れる
const C = window.__cal;
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');

const css = document.createElement('style');
css.textContent =
  '.ics{display:grid;gap:6px;padding-top:12px;border-top:1px solid var(--line)}' +
  '.ics-l{font-size:12.5px;color:var(--mute);font-weight:500}' +
  '.ics-r{display:flex;gap:8px;flex-wrap:wrap}' +
  '.ics-r select{flex:1 1 140px;min-height:44px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px;font-size:16px;color:var(--ink)}' +
  '.ics small{color:var(--mute);font-size:12px;line-height:1.5}';
document.head.appendChild(css);

const row = document.createElement('div');
row.className = 'ics';
row.innerHTML = '<div class="ics-l">通知（iPhoneのカレンダー）</div>' +
  '<div class="ics-r"><select id="f-alarm" aria-label="通知のタイミング">' +
  '<option value="0">予定の時刻</option><option value="10" selected>10分前</option><option value="30">30分前</option>' +
  '<option value="60">1時間前</option><option value="1440">1日前</option></select>' +
  '<button type="button" class="btn" id="f-ics">iPhoneのカレンダーに追加</button></div>' +
  '<small>終日の予定は当日（「1日前」なら前日）の朝9時に通知します。あとでここで予定を変えても、iPhone側は自動では変わりません。</small>';
$('#f-ev .fl').appendChild(row);

const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const d8 = s => s.replace(/-/g, '');
const nextDay = s => { const p = s.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2] + 1); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); };
const plus1h = t => { const [h, m] = t.split(':').map(Number), x = Math.min(h * 60 + m + 60, 23 * 60 + 59); return pad(Math.floor(x / 60)) + ':' + pad(x % 60); };
const stamp = () => { const d = new Date(); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z'; };

// 今フォームに入っている内容から .ics の文字列を作る
function build() {
  const title = $('#f-title').value.trim() || '予定';
  const date = $('#f-date').value;
  const allday = $('#f-all').checked || !$('#f-start').value;
  const start = $('#f-start').value, end = $('#f-end').value;
  const rep = $('#f-rep').disabled ? '' : $('#f-rep').value;
  const memo = $('#f-memo').value.trim();
  const alarm = +$('#f-alarm').value;
  const ed = C.editing && C.editing();
  const series = rep && ed && ed.o && ed.o.rep ? ed.o : null;
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//rakipy323//calendar//JA', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:' + ((ed && ed.id) || Date.now().toString(36)) + (rep ? '' : '-' + d8(date)) + '@rakipy323.github.io',
    'DTSTAMP:' + stamp(), 'SUMMARY:' + esc(title)];
  if (allday) L.push('DTSTART;VALUE=DATE:' + d8(date), 'DTEND;VALUE=DATE:' + nextDay(date));
  else L.push('DTSTART:' + d8(date) + 'T' + start.replace(':', '') + '00', 'DTEND:' + d8(date) + 'T' + (end && end > start ? end : plus1h(start)).replace(':', '') + '00');
  if (rep) {
    let r = { d: 'FREQ=DAILY', w: 'FREQ=WEEKLY', '2w': 'FREQ=WEEKLY;INTERVAL=2', m: 'FREQ=MONTHLY' }[rep];
    if (series && series.until) r += ';UNTIL=' + d8(series.until) + (allday ? '' : 'T235959');
    L.push('RRULE:' + r);
    for (const x of (series && series.ex) || []) if (x >= date) L.push(allday ? 'EXDATE;VALUE=DATE:' + d8(x) : 'EXDATE:' + d8(x) + 'T' + start.replace(':', '') + '00');
  }
  if (memo) L.push('DESCRIPTION:' + esc(memo));
  const trig = allday ? (alarm >= 1440 ? '-PT15H' : 'PT9H') : (alarm === 0 ? 'PT0M' : alarm >= 1440 ? '-P1D' : '-PT' + alarm + 'M');
  L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:' + trig, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}
window.__ics = build;

$('#f-ics').addEventListener('click', () => {
  if (!$('#f-date').value) { C.toast('日付を入れてください'); return; }
  const text = build();
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) {
    // iPhoneでは、カレンダーの「追加」画面を開く
    const b = new TextEncoder().encode(text); let s = ''; for (const c of b) s += String.fromCharCode(c); const url = 'https://calendar-wine-xi.vercel.app/api/ics?d=' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (!window.open(url, '_blank')) location.href = url;
    return;
  }
  // パソコンでは .ics ファイルとして保存（開くとカレンダーアプリに追加できる）
  const name = ($('#f-title').value.trim() || 'event').replace(/[\\/:*?"<>|]/g, '') + '.ics';
  const href = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 5000);
  C.toast('カレンダー用のファイルを保存しました。開くとカレンダーに追加できます');
});
