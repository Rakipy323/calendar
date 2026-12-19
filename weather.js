// 天気：その日の天気・最高／最低気温・降水確率を表示（16日先まで）
// 「今日」の日付の横、カレンダーの各日、その日の一覧の見出しに出す。
// 天気予報は Open-Meteo（無料・登録不要）から取得。場所は最初は東京、「現在地」に切り替え可。
const C = window.__cal;
const $ = s => document.querySelector(s);
const LK = 'shinko-wx', PK = 'shinko-wx-place';
const TOKYO = { lat: 35.6812, lon: 139.7671, name: '東京' };

// 天気の種類（WMOの天気コード）→ 絵と名前
function kind(c) {
  if (c === 0) return ['☀️', '快晴'];
  if (c === 1) return ['🌤️', '晴れ'];
  if (c === 2) return ['⛅', '晴れ時々くもり'];
  if (c === 3) return ['☁️', 'くもり'];
  if (c === 45 || c === 48) return ['🌫️', '霧'];
  if (c >= 51 && c <= 57) return ['🌦️', '霧雨'];
  if (c >= 61 && c <= 67) return ['🌧️', '雨'];
  if (c >= 71 && c <= 77) return ['🌨️', '雪'];
  if (c >= 80 && c <= 82) return ['🌦️', 'にわか雨'];
  if (c >= 85 && c <= 86) return ['🌨️', 'にわか雪'];
  if (c >= 95) return ['⛈️', '雷雨'];
  return ['', ''];
}

const css = document.createElement('style');
css.textContent =
  '.wx{display:flex;align-items:center;gap:12px;padding:10px 14px;border:1px solid var(--line);border-radius:14px;background:var(--panel)}' +
  '.wx .ic{font-size:30px;line-height:1}' +
  '.wx .tx{display:grid;gap:1px}.wx .tx b{font-size:15px;font-weight:600}.wx .tx small{color:var(--mute);font-size:12.5px}' +
  '.wx .hi{color:#d84a3a}.wx .lo{color:#3a6df0}' +
  '.wx-pl{border:0;background:none;color:var(--mute);font-size:12px;padding:2px 0;cursor:pointer;text-decoration:underline;text-underline-offset:3px;justify-self:start}' +
  '.wx-m{position:absolute;top:6px;right:20px;font-size:13px;line-height:1;pointer-events:none}' +
  '@media(max-width:860px){.wx-m{top:4px;right:12px;font-size:10px}}' +
  '.wx-d{font-size:13px;font-weight:400;color:var(--mute);white-space:nowrap}.wx-d .hi{color:#d84a3a}.wx-d .lo{color:#3a6df0}';
document.head.appendChild(css);

let place = TOKYO, data = null, loading = false;
try { const p = JSON.parse(localStorage.getItem(PK) || 'null'); if (p && p.lat) place = p; } catch (e) {}
try { const d = JSON.parse(localStorage.getItem(LK) || 'null'); if (d && d.lat === place.lat && d.lon === place.lon && Date.now() - d.t < 3 * 3600e3) data = d; } catch (e) {}

async function load(force) {
  if (loading || (!force && data && Date.now() - data.t < 3 * 3600e3)) return;
  loading = true;
  try {
    const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + place.lat + '&longitude=' + place.lon +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo&forecast_days=16';
    const r = await fetch(u);
    if (!r.ok) throw new Error(r.status);
    const j = await r.json(), d = j.daily, days = {};
    d.time.forEach((t, i) => { days[t] = { c: d.weather_code[i], hi: d.temperature_2m_max[i], lo: d.temperature_2m_min[i], p: d.precipitation_probability_max[i] }; });
    data = { t: Date.now(), lat: place.lat, lon: place.lon, days };
    try { localStorage.setItem(LK, JSON.stringify(data)); } catch (e) {}
  } catch (e) { console.warn('天気を取得できませんでした', e); }
  loading = false;
  paint();
}

const day = d => data && data.days && data.days[d];
const r0 = n => (n == null ? '–' : Math.round(n));

// 「今日」の画面：日付の横に天気
const today = document.createElement('div');
today.className = 'wx hide';
const ro = $('#v-today .readout');
ro.insertBefore(today, $('#t-stats'));

function paintToday() {
  const d = C.lday ? C.lday() : '', w = day(d);
  today.classList.toggle('hide', !w);
  if (!w) return;
  const [ic, nm] = kind(w.c);
  today.innerHTML = '<span class="ic">' + ic + '</span><div class="tx"><b>' + nm + '</b>' +
    '<small><span class="hi">' + r0(w.hi) + '°</span> / <span class="lo">' + r0(w.lo) + '°</span>・降水' + r0(w.p) + '%</small>' +
    '<button type="button" class="wx-pl" title="天気の場所を切り替え">' + (place.name || '現在地') + 'の天気' + (place === TOKYO || place.name === '東京' ? '・現在地にする' : '・東京にする') + '</button></div>';
}

// カレンダー：月の各日に小さく、その日の一覧の見出しに詳しく
function paintCal() {
  const body = $('#c-body');
  if (body) {
    body.querySelectorAll('.wx-m').forEach(x => x.remove());
    body.querySelectorAll('.day[data-d]').forEach(c => {
      const w = day(c.dataset.d); if (!w) return;
      const s = document.createElement('span'); s.className = 'wx-m'; s.textContent = kind(w.c)[0]; c.appendChild(s);
    });
  }
  const h = $('#c-day h2');
  if (h) {
    h.querySelectorAll('.wx-d').forEach(x => x.remove());
    const w = day(C.cur && C.cur());
    if (w) {
      const s = document.createElement('span'); s.className = 'wx-d';
      const [ic, nm] = kind(w.c);
      s.innerHTML = ic + ' ' + nm + ' <span class="hi">' + r0(w.hi) + '°</span>/<span class="lo">' + r0(w.lo) + '°</span> ' + r0(w.p) + '%';
      s.title = '最高／最低気温・降水確率（' + (place.name || '現在地') + '）';
      const sb = h.querySelector('.sh-b') || h.querySelector('[data-act=newev]');
      h.insertBefore(s, sb);
    }
  }
}
function paint() { paintToday(); paintCal(); }

today.addEventListener('click', e => {
  if (!e.target.closest('.wx-pl')) return;
  if (place.name !== '東京') { place = TOKYO; save(); return; }
  if (!navigator.geolocation) { C.toast('この端末では現在地を使えません'); return; }
  C.toast('現在地を確認しています…');
  navigator.geolocation.getCurrentPosition(
    p => { place = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: '現在地' }; save(); C.toast('現在地の天気にしました'); },
    () => C.toast('現在地を使えませんでした（設定で位置情報を許可してください）'),
    { timeout: 10000, maximumAge: 3600e3 }
  );
});
function save() { try { localStorage.setItem(PK, JSON.stringify(place)); } catch (e) {} data = null; load(true); }

new MutationObserver(paintCal).observe($('#c-body'), { childList: true });
new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeName === 'H2'))) setTimeout(paintCal, 0); }).observe($('#c-day'), { childList: true });
new MutationObserver(paintToday).observe($('#t-date'), { childList: true });

paint();
load(false);
setInterval(() => load(false), 15 * 60e3);
