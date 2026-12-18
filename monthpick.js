// 月を選んでジャンプする：カレンダー画面のタイトル（例：2026年12月 ▾）を押すと、1月〜12月の一覧が開く
const C = window.__cal;
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');

const css = document.createElement('style');
css.textContent =
  '#v-calendar{position:relative}' +
  '#c-title{cursor:pointer;border-radius:10px;padding:0 6px;margin:0 -6px}' +
  '#c-title:hover{background:color-mix(in srgb,var(--ink) 6%,transparent)}' +
  '#c-title::after{content:"▾";font-size:.5em;color:var(--mute);margin-left:.3em;vertical-align:middle}' +
  '.mp{position:absolute;z-index:30;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:14px;box-shadow:0 20px 50px rgba(0,0,0,.18);width:min(320px,calc(100vw - 32px))}' +
  '.mp-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;font-weight:600;font-size:17px}' +
  '.mp-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}' +
  '.mp-g button{min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--bg);font-weight:500;position:relative}' +
  '.mp-g button:hover{border-color:var(--mute)}' +
  '.mp-g button.on{background:var(--acc);border-color:var(--acc);color:#fff}' +
  '.mp-g button.this-m::after{content:"";position:absolute;left:50%;bottom:6px;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:var(--acc)}' +
  '.mp-g button.on.this-m::after{background:#fff}';
document.head.appendChild(css);

const title = $('#c-title'), host = $('#v-calendar');
title.setAttribute('role', 'button');
title.tabIndex = 0;
title.title = '月を選ぶ';
const mp = document.createElement('div');
mp.className = 'mp hide';
mp.setAttribute('role', 'dialog');
mp.setAttribute('aria-label', '月を選ぶ');
host.appendChild(mp);
mp.addEventListener('click', e => e.stopPropagation());

let year = 0;
function btn(text, label, fn) {
  const b = document.createElement('button');
  b.className = 'btn ib';
  b.textContent = text;
  b.setAttribute('aria-label', label);
  b.onclick = fn;
  return b;
}
function draw() {
  const cur = C.cur().split('-').map(Number), now = new Date();
  mp.textContent = '';
  const h = document.createElement('div');
  h.className = 'mp-h';
  const t = document.createElement('span');
  t.textContent = year + '年';
  h.append(btn('‹', '前の年', () => { year--; draw(); }), t, btn('›', '次の年', () => { year++; draw(); }));
  const g = document.createElement('div');
  g.className = 'mp-g';
  for (let m = 1; m <= 12; m++) {
    const b = document.createElement('button');
    b.textContent = m + '月';
    if (year === cur[0] && m === cur[1]) b.classList.add('on');
    if (year === now.getFullYear() && m === now.getMonth() + 1) b.classList.add('this-m');
    b.onclick = () => {
      const last = new Date(year, m, 0).getDate();
      C.goto(year + '-' + pad(m) + '-' + pad(Math.min(cur[2], last)));
      close();
    };
    g.appendChild(b);
  }
  mp.append(h, g);
}
function open() {
  year = +C.cur().slice(0, 4);
  draw();
  mp.style.top = (title.offsetTop + title.offsetHeight + 8) + 'px';
  mp.classList.remove('hide');
  mp.style.left = Math.max(0, Math.min(title.offsetLeft - 6, host.clientWidth - mp.offsetWidth)) + 'px';
  (mp.querySelector('.mp-g .on') || mp.querySelector('.mp-g button')).focus();
}
function close() { mp.classList.add('hide'); }

title.addEventListener('click', e => { e.stopPropagation(); mp.classList.contains('hide') ? open() : close(); });
title.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
document.addEventListener('click', close);
document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
addEventListener('hashchange', close);
