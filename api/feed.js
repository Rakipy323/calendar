// アイフォンのカレンダーに「照会（購読）」してもらうための窓口（Vercelで動く）
// 秘密の住所（t）に対応する予定の写しを読み、カレンダー形式で返す。
const PROJECT = 'calendar-a8c1c';
const pad = n => String(n).padStart(2, '0');

const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const d8 = s => String(s).replace(/-/g, '');
const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const okTime = s => /^\d{2}:\d{2}$/.test(String(s || ''));
const nextDay = s => { const p = s.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + 1)); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()); };
const plus1h = t => { const [h, m] = t.split(':').map(Number), x = Math.min(h * 60 + m + 60, 23 * 60 + 59); return pad(Math.floor(x / 60)) + ':' + pad(x % 60); };
// 日本時間のその日の終わり（23:59:59）を世界標準時で表す
const untilUtc = s => { const p = s.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2], 23 - 9, 59, 59)); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z'; };

// 1行75バイトごとに折り返す（カレンダー形式の決まり）
function fold(line) {
  const out = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

function rrule(e) {
  let r;
  if (e.rep === 'd') r = 'FREQ=DAILY';
  else if (e.rep === 'w') r = 'FREQ=WEEKLY';
  else if (e.rep === '2w') r = 'FREQ=WEEKLY;INTERVAL=2';
  else if (e.rep === 'm') {
    const day = +e.date.slice(8, 10);
    // 29〜31日は、その日がない月は月末にする（アプリの表示と合わせる）
    if (day >= 29) { const days = []; for (let i = 28; i <= day; i++) days.push(i); r = 'FREQ=MONTHLY;BYMONTHDAY=' + days.join(',') + ';BYSETPOS=-1'; }
    else r = 'FREQ=MONTHLY';
  } else return '';
  if (okDate(e.until)) r += ';UNTIL=' + (e.start ? untilUtc(e.until) : d8(e.until));
  return r;
}

function build(list, stamp) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//rakipy323//calendar//JA', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:カレンダー', 'X-WR-TIMEZONE:Asia/Tokyo', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    'BEGIN:VTIMEZONE', 'TZID:Asia/Tokyo', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0900', 'TZOFFSETTO:+0900', 'TZNAME:JST', 'END:STANDARD', 'END:VTIMEZONE'];
  for (const e of list) {
    if (!e || !okDate(e.date)) continue;
    const timed = okTime(e.start);
    const st = timed ? e.start.replace(':', '') + '00' : '';
    L.push('BEGIN:VEVENT', 'UID:' + String(e.id || Math.random().toString(36).slice(2)).replace(/[^\w-]/g, '') + '@rakipy323.github.io',
      'DTSTAMP:' + stamp, 'SUMMARY:' + esc((e.title || '予定') + (e.who ? '（' + e.who + '）' : '')));
    // 何日かにまたがる予定（旅行・試験期間など）
    const multi = okDate(e.edate) && e.edate > e.date && !e.rep;
    if (multi) {
      if (timed) {
        const end = okTime(e.end) ? e.end : '23:59';
        L.push('DTSTART;TZID=Asia/Tokyo:' + d8(e.date) + 'T' + st, 'DTEND;TZID=Asia/Tokyo:' + d8(e.edate) + 'T' + end.replace(':', '') + '00');
      } else {
        L.push('DTSTART;VALUE=DATE:' + d8(e.date), 'DTEND;VALUE=DATE:' + nextDay(e.edate));
      }
    } else if (timed) {
      // 終わりが始まりより前なら、0時をまたいで次の日に終わる予定
      const over = okTime(e.end) && e.end < e.start;
      const end = okTime(e.end) && e.end !== e.start ? e.end : plus1h(e.start);
      L.push('DTSTART;TZID=Asia/Tokyo:' + d8(e.date) + 'T' + st, 'DTEND;TZID=Asia/Tokyo:' + (over ? nextDay(e.date) : d8(e.date)) + 'T' + end.replace(':', '') + '00');
    } else {
      L.push('DTSTART;VALUE=DATE:' + d8(e.date), 'DTEND;VALUE=DATE:' + nextDay(e.date));
    }
    const r = rrule(e);
    if (r) {
      L.push('RRULE:' + r);
      for (const x of Array.isArray(e.ex) ? e.ex : []) if (okDate(x)) L.push(timed ? 'EXDATE;TZID=Asia/Tokyo:' + d8(x) + 'T' + st : 'EXDATE;VALUE=DATE:' + d8(x));
    }
    if (e.memo) L.push('DESCRIPTION:' + esc(e.memo));
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

module.exports = async (req, res) => {
  const t = String((req.query && req.query.t) || '').replace(/\.ics$/, '');
  const fail = (code, msg) => { res.statusCode = code; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(msg); };
  if (!/^[A-Za-z0-9_-]{24,64}$/.test(t)) return fail(400, 'この住所は使えません');
  let doc;
  try {
    const r = await fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/feeds/' + t);
    if (r.status === 404 || r.status === 403) return fail(404, 'この住所は無効になっています。アプリで新しい住所を作ってください');
    if (!r.ok) return fail(502, '予定を読み込めませんでした');
    doc = await r.json();
  } catch (e) { return fail(502, '予定を読み込めませんでした'); }
  let list = [];
  try { list = JSON.parse((doc.fields && doc.fields.data && doc.fields.data.stringValue) || '[]'); } catch (e) { list = []; }
  const n = new Date();
  const stamp = n.getUTCFullYear() + pad(n.getUTCMonth() + 1) + pad(n.getUTCDate()) + 'T' + pad(n.getUTCHours()) + pad(n.getUTCMinutes()) + pad(n.getUTCSeconds()) + 'Z';
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="calendar.ics"');
  res.setHeader('Cache-Control', 'no-store');
  res.end(build(Array.isArray(list) ? list : [], stamp));
};
module.exports.build = build;
