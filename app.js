// カレンダー — app logic (Firebase Auth + Firestore, with a local demo mode)
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const[a,b,c]=String(s).split('-').map(Number);return new Date(a,b-1,c)};
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const diffD=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const WD=['日','月','火','水','木','金','土'];
const CATS={work:['作業','var(--c-work)'],mtg:['打合せ','var(--c-mtg)'],due:['締切','var(--acc)'],out:['外出','var(--c-out)'],life:['私用','var(--c-life)']};
const MC=['#3a6df0','#12a383','#c0399b','#d98e04','#6d5bd0','#0f8fb3','#d14d28'];
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const toMin=t=>{if(!t)return null;const[h,m]=t.split(':').map(Number);return h*60+(m||0)};
const today=()=>ymd(new Date());
const md=s=>{const d=pd(s);return `${d.getMonth()+1}/${d.getDate()}(${WD[d.getDay()]})`};
const HOLC={};function hols(y){if(HOLC[y])return HOLC[y];const m=new Map,k=(mo,d)=>y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0'),nth=(mo,n)=>{const f=new Date(y,mo-1,1).getDay();return 1+((8-f)%7)+(n-1)*7},add=(mo,d,n)=>m.set(k(mo,d),n);add(1,1,'元日');add(1,nth(1,2),'成人の日');add(2,11,'建国記念の日');if(y>=2020)add(2,23,'天皇誕生日');add(3,Math.floor(20.8431+0.242194*(y-1980)-Math.floor((y-1980)/4)),'春分の日');add(4,29,'昭和の日');add(5,3,'憲法記念日');add(5,4,'みどりの日');add(5,5,'こどもの日');if(y===2020){add(7,23,'海の日');add(7,24,'スポーツの日');add(8,10,'山の日')}else if(y===2021){add(7,22,'海の日');add(7,23,'スポーツの日');add(8,8,'山の日')}else{add(7,nth(7,3),'海の日');add(8,11,'山の日');add(10,nth(10,2),'スポーツの日')}add(9,nth(9,3),'敬老の日');add(9,Math.floor(23.2488+0.242194*(y-1980)-Math.floor((y-1980)/4)),'秋分の日');add(11,3,'文化の日');add(11,23,'勤労感謝の日');const base=[...m.keys()].sort();for(const s of base){const d=pd(s);if(d.getDay()===0){let x=addD(d,1);while(m.has(ymd(x)))x=addD(x,1);m.set(ymd(x),'振替休日')}}for(const s of base){const n=ymd(addD(pd(s),2)),mid=ymd(addD(pd(s),1));if(m.has(n)&&!m.has(mid)&&pd(mid).getDay()!==0)m.set(mid,'国民の休日')}return HOLC[y]=m}const hol=s=>hols(+s.slice(0,4)).get(s)||'';
const CK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const FB_VER='10.12.2';

let fb=null,me=null,myName='',mode='loading',teamId='',team=null,pendingJoin='';
const S={pev:new Map,ptd:new Map,sev:new Map,std:new Map};
let P={},got={},unsubs={};
const names={};
let st={view:'today',cur:today(),cal:'month',ly:{me:true,team:true},scope:'me',filter:'open',late:false,vm:'all'};
try{Object.assign(st,JSON.parse(localStorage.getItem('shinko-ui')||'{}'),{cur:today()})}catch{}
let editing=null,lastDel=null,toastT=0,scrolled=0;

/* ---------- data ---------- */
const LKEY='shinko-local-v1';
const cloud=()=>mode==='cloud'||(mode==='loading'&&fb&&me&&me!=='local');
function persistLocal(){if(mode!=='local')return;try{localStorage.setItem(LKEY,JSON.stringify({pev:[...S.pev.values()],ptd:[...S.ptd.values()]}))}catch{}}
function banner(text,withLogin){
 const b=$('#banner');b.innerHTML='';const s=document.createElement('span');s.textContent=text;b.appendChild(s);
 if(withLogin){const x=document.createElement('button');x.className='btn';x.dataset.act='login';x.textContent='Googleでログイン';b.appendChild(x)}
 b.classList.toggle('hide',!text);
}
function goLocal(why){
 stopAll();mode='local';me='local';myName='';showLogin(false);
 try{const o=JSON.parse(localStorage.getItem(LKEY)||'{}');S.pev=new Map((o.pev||[]).map(x=>[x.id,x]));S.ptd=new Map((o.ptd||[]).map(x=>[x.id,x]))}catch{}
 banner((why?why+' ':'')+'いまはこのブラウザの中だけに保存しています（お試しモード）。'+(fb?'ログインすると、どの端末からでも同じ予定が見られ、チームとも共有できます。':''),!!fb);
 render();
}
function stopAll(){for(const k in unsubs){try{unsubs[k]()}catch{}}unsubs={};P={};got={};teamId='';team=null;for(const k in S)S[k]=new Map}
function sub(k){
 const F=fb.Fs;unsubs[k]?.();
 unsubs[k]=F.onSnapshot(F.collection(fb.fs,P[k]),s=>{
  const m=new Map();s.docs.forEach(d=>{const v=d.data()||{};m.set(d.id,{...v,id:d.id})});
  S[k]=m;got[k]=true;ready();render();
 },e=>{console.warn('firestore',k,e);got[k]=true;ready();render()});
}
function ready(){if(mode==='loading'&&got.pev&&got.ptd)mode='cloud'}
function save(k,o){
 if(k[0]==='s'&&!teamId){toast('先にチームを作成するか、参加してください');return}
 const before=S[k].get(o.id);o.updated=Date.now();S[k].set(o.id,{...o});render();
 try{window.__calLog&&window.__calLog(before?'edit':'add',k,before,o)}catch{}
 if(cloud()){const F=fb.Fs;F.setDoc(F.doc(fb.fs,P[k],o.id),o).catch(e=>{console.warn(e);toast('保存できませんでした')})}
 else persistLocal();
}
function del(k,id,silent){
 const o=S[k].get(id);if(!o)return;S[k].delete(id);render();
 try{window.__calLog&&window.__calLog('del',k,o,null)}catch{}
 if(cloud()){const F=fb.Fs;F.deleteDoc(F.doc(fb.fs,P[k],id)).catch(()=>toast('削除できませんでした'))}else persistLocal();
 if(!silent){lastDel={k,o};toast('削除しました',true)}
}
async function boot(){
 render();
 let cfg=null;
 try{cfg=(await import('./firebase-config.js')).firebaseConfig}catch{}
 if(!cfg||!cfg.apiKey||/^PASTE/.test(cfg.apiKey)){goLocal('Firebaseの設定がまだ入っていません。');return}
 try{
  const B=`https://www.gstatic.com/firebasejs/${FB_VER}/`;
  const[A,Au,Fs]=await Promise.all([import(B+'firebase-app.js'),import(B+'firebase-auth.js'),import(B+'firebase-firestore.js')]);
  const app=A.initializeApp(cfg);
  fb={auth:Au.getAuth(app),fs:Fs.getFirestore(app),Au,Fs};
 }catch(e){console.warn(e);goLocal('サーバーに接続できませんでした。');return}
 fb.Au.onAuthStateChanged(fb.auth,u=>{
  if(u)startCloud(u);
  else{stopAll();me=null;if(mode!=='local'){mode='out';render();showLogin(true)}}
 });
}
function startCloud(u){
 stopAll();showLogin(false);banner('');
 me=u.uid;myName=u.displayName||'';names[me]=myName;mode='loading';render();
 const F=fb.Fs;
 P.pev=`users/${me}/events`;P.ptd=`users/${me}/todos`;sub('pev');sub('ptd');
 const ud=F.doc(fb.fs,'users',me);
 F.getDoc(ud).then(s=>{if(!(s.exists()&&s.data().nameSet))F.setDoc(ud,{name:myName},{merge:true}).catch(()=>{})}).catch(()=>{});
 unsubs.user=F.onSnapshot(ud,s=>{const d=(s.exists()&&s.data())||{};if(d.nameSet&&d.name&&d.name!==myName){myName=d.name;names[me]=myName;render()}setTeam(d.teamId||'')},e=>console.warn(e));
}
function setTeam(tid){
 if(tid===teamId)return;
 for(const k of['sev','std','team']){try{unsubs[k]?.()}catch{}delete unsubs[k]}
 S.sev=new Map;S.std=new Map;team=null;teamId=tid;delete P.sev;delete P.std;
 if(tid){
  const F=fb.Fs;P.sev=`teams/${tid}/events`;P.std=`teams/${tid}/todos`;sub('sev');sub('std');
  unsubs.team=F.onSnapshot(F.doc(fb.fs,'teams',tid),s=>{team=s.exists()?s.data():null;if(team)Object.assign(names,team.memberNames||{});render()},e=>{console.warn(e);team=null;render()});
 }
 render();
}
async function createTeam(name){
 const F=fb.Fs,tid=Math.random().toString(36).slice(2,8)+Math.random().toString(36).slice(2,8);
 try{
  await F.setDoc(F.doc(fb.fs,'teams',tid),{name:name||'チーム',owner:me,members:[me],memberNames:{[me]:myName||'メンバー'},created:Date.now()});
  await F.setDoc(F.doc(fb.fs,'users',me),{teamId:tid,teams:F.arrayUnion(tid)},{merge:true});
  $('#m-cname').value='';toast('チームを作成しました');
 }catch(e){console.warn(e);toast('チームを作成できませんでした')}
}
async function joinTeam(code){
 const F=fb.Fs;code=code.trim().replace(/^.*join=/,'');if(!code)return;
 try{
  await F.updateDoc(F.doc(fb.fs,'teams',code),{members:F.arrayUnion(me),['memberNames.'+me]:myName||'メンバー'});
  await F.setDoc(F.doc(fb.fs,'users',me),{teamId:code,teams:F.arrayUnion(code)},{merge:true});
  pendingJoin='';$('#m-code').value='';toast('チームに参加しました');
 }catch(e){console.warn(e);toast('参加できませんでした。招待コードを確認してください')}
}
async function leaveTeam(){
 const F=fb.Fs,tid=teamId;
 try{
  await F.setDoc(F.doc(fb.fs,'users',me),{teamId:'',teams:F.arrayRemove(tid)},{merge:true});
  await F.updateDoc(F.doc(fb.fs,'teams',tid),{members:F.arrayRemove(me)});
 }catch(e){console.warn(e)}
}
function showLogin(on){$('#login').classList.toggle('hide',!on)}

/* ---------- helpers ---------- */
const nm=id=>id===me?(names[id]||myName||'あなた'):(names[id]||'メンバー');
const mcol=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;return MC[h%MC.length]};
const av=id=>`<i class="av" style="--mc:${mcol(id)}" title="${esc(nm(id))}">${esc((nm(id)||'?').trim().charAt(0))}</i>`;
// 表示モード：全部／学業だけ（作業・打合せ・締切）／プライベートだけ（外出・私用）
const STUDY=['work','mtg','due'],VM={all:'全部',study:'学業',priv:'プライベート'};
const inVm=e=>st.vm==='all'||!VM[st.vm]||(st.vm==='study')===STUDY.includes(e.cat||'work');
function allEv(){
 const a=[];
 if(st.ly.me)for(const e of S.pev.values())if(inVm(e))a.push({...e,_k:'pev'});
 if(st.ly.team)for(const e of S.sev.values())if(inVm(e))a.push({...e,_k:'sev'});
 return a;
}
const multi=e=>!!(e.edate&&e.edate>e.date&&!e.rep);
const occurs=(e,d)=>{if(e.ex&&e.ex.includes(d))return false;if(e.until&&d>e.until)return false;if(multi(e))return d>=e.date&&d<=e.edate;if(e.date===d)return true;if(!e.rep||d<e.date)return false;const n=diffD(e.date,d);if(e.rep==='d')return true;if(e.rep==='w')return n%7===0;if(e.rep==='2w')return n%14===0;if(e.rep==='m'){const a=pd(e.date),b=pd(d);return b.getDate()===Math.min(a.getDate(),new Date(b.getFullYear(),b.getMonth()+1,0).getDate())}return false};const mdS=s=>{const x=pd(s);return (x.getMonth()+1)+'/'+x.getDate()};
const evOn=(d,list=allEv())=>list.filter(e=>occurs(e,d)).map(e=>multi(e)?{...e,start:'',end:'',title:e.title+' '+(diffD(e.date,d)+1)+'/'+(diffD(e.date,e.edate)+1),_rng:mdS(e.date)+'〜'+mdS(e.edate)}:e).sort((a,b)=>(a.start||'').localeCompare(b.start||''));
const span=e=>{const o=e._off||0;let s=(toMin(e.start)??0)+o,en=toMin(e.end);if(en!=null){en+=o;if(en<=s&&st.late)en+=1440}if(en==null||en<=s)en=s+60;return{s,e:en}};
const hm=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const tlabel=e=>{if(e._rng)return e._rng;if(!e.start)return'終日';if(!st.late)return e.start+(e.end?'–'+e.end:'');const x=span(e);return hm(x.s)+(e.end?'–'+hm(x.e):'')};
function lanes(items){items.sort((a,b)=>a.s-b.s||b.e-a.e);const ends=[];for(const it of items){let l=ends.findIndex(x=>x<=it.s);if(l<0){l=ends.length;ends.push(0)}ends[l]=it.e;it.lane=l}return Math.max(1,ends.length)}
const cc=e=>(CATS[e.cat]||CATS.work)[1];
const chip=e=>`<button class="chip" style="--cc:${cc(e)}" data-act="ev" data-k="${e._k}" data-id="${esc(e.id)}"${e._od?` data-od="${e._od}"`:''}>${e._k==='sev'?av(e.owner):''}${e.start?`<time>${esc(e._off?hm(toMin(e.start)+e._off):e.start)}</time>`:''}${e.rep?'<i class="rp">↻</i>':''}<span>${esc(e.title)}</span></button>`;
function dueText(d){if(!d)return'';const n=diffD(today(),d);return n<0?`<span class="late">${-n}日超過</span>`:n===0?'<span class="late">今日まで</span>':n===1?'明日まで':md(d)+'まで'}
function tdRow(o,k){
 const meta=[dueText(o.due),o.tag?`<span class="tag" style="--cc:var(--c-mtg)">${esc(o.tag)}</span>`:'',k==='std'&&o.asg?`${av(o.asg)}${esc(nm(o.asg))}`:''].filter(Boolean).join('');
 return `<li class="trow${o.done?' done':''}" data-k="${k}" data-id="${esc(o.id)}"><button class="ck" data-act="toggle" aria-label="完了にする">${CK}</button><div class="tt" data-act="edtd"><span>${esc(o.title)}</span>${meta?`<small>${meta}</small>`:''}</div><i class="pd p${o.pri|0}" title="優先度"></i><button class="x" data-act="deltd" aria-label="削除">×</button></li>`;
}
const sortTd=(a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(b.pri|0)-(a.pri|0)||(a.created||0)-(b.created||0);

/* ---------- render ---------- */
function render(){
 const v=st.view;
 $$('nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===v));
 $$('.view').forEach(s=>s.classList.toggle('hide',s.id!=='v-'+v));
 const sy=$('#sync');sy.className=mode==='cloud'?'ok':mode==='local'?'local':'';
 sy.querySelector('span').textContent=mode==='cloud'?(myName||'ログイン中'):mode==='local'?'お試しモード':mode==='out'?'未ログイン':'読み込み中…';
 $('#logout').classList.toggle('hide',mode!=='cloud');
 const vb=$('#vm');if(vb){vb.querySelector('span').textContent=VM[st.vm]||VM.all;vb.classList.toggle('vm-on',st.vm!=='all'&&!!VM[st.vm])}
 if(v==='today')rToday();else if(v==='calendar')rCal();else if(v==='todo')rTodo();else if(v==='team')rTeam();
 try{localStorage.setItem('shinko-ui',JSON.stringify({view:st.view,cal:st.cal,ly:st.ly,scope:st.scope,filter:st.filter,late:st.late,vm:st.vm}))}catch{}
}

const H0=6,H1=24;
// 深夜帯：オンのとき、0:00〜3:59の予定を前の日の24:00〜27:59として続けて表示する
const HE=()=>st.late?28:24;
const lday=()=>{const n=new Date();return st.late&&n.getHours()<4?ymd(addD(n,-1)):today()};
function evOnL(d,list=allEv()){if(!st.late)return evOn(d,list);const n=ymd(addD(pd(d),1)),key=e=>e.start?toMin(e.start)+(e._off||0):-1;return[...evOn(d,list).filter(e=>!e.start||toMin(e.start)>=240),...evOn(n,list).filter(e=>e.start&&toMin(e.start)<240).map(e=>({...e,_od:n,_off:1440}))].sort((a,b)=>key(a)-key(b))}
function rToday(){
 const now=new Date(),td=lday(),dd=pd(td);
 $('#t-date').innerHTML=`<span class="big">${dd.getMonth()+1}月${dd.getDate()}日</span><span class="wd">${dd.getFullYear()}年・${WD[dd.getDay()]}曜日${hol(td)?'・'+hol(td):''}</span>`;
 const evs=evOnL(td,[...[...S.pev.values()].map(e=>({...e,_k:'pev'})),...[...S.sev.values()].map(e=>({...e,_k:'sev'}))].filter(inVm));
 const mine=[...S.ptd.values()].filter(t=>!t.done&&t.due&&t.due<=td);
 const teamMine=[...S.std.values()].filter(t=>!t.done&&t.asg===me&&t.due&&t.due<=td);
 const rad=radar();const nx=rad[0];
 $('#t-stats').innerHTML=[['今日の予定',evs.length+'件'],['今日やること',(mine.length+teamMine.length)+'件'],['次の締切',nx?(nx.left===0?'今日':'あと'+nx.left+'日'):'なし',nx&&nx.left<=2]].map(([a,b,h])=>`<div class="stat${h?' hot':''}"><small>${a}</small><b>${b}</b></div>`).join('');
 const R=(HE()-H0)*60;let tk='';
 for(let h=H0;h<=HE();h++){tk+=`<span style="left:${(h-H0)/(HE()-H0)*100}%">${h}</span>`;if(h<HE())tk+=`<span class="q" style="left:${(h-H0+.5)/(HE()-H0)*100}%"></span>`}
 $('#t-ticks').innerHTML=tk;
 const timed=evs.filter(e=>e.start).map(e=>({ev:e,...span(e)}));
 const n=lanes(timed);
 let lh='';
 for(const it of timed){const s=Math.max(it.s,H0*60),en=Math.min(it.e,HE()*60);if(en<=H0*60||s>=HE()*60)continue;
  lh+=`<button class="blk" data-act="ev" data-k="${it.ev._k}" data-id="${esc(it.ev.id)}"${it.ev._od?` data-od="${it.ev._od}"`:''} style="--cc:${cc(it.ev)};left:${(s-H0*60)/R*100}%;width:calc(${(en-s)/R*100}% - 3px);top:${it.lane*52}px"><small>${esc(tlabel(it.ev))}</small><span>${it.ev._k==='sev'?av(it.ev.owner)+' ':''}${esc(it.ev.title)}</span></button>`}
 const cm=now.getHours()*60+now.getMinutes()+(td!==today()?1440:0);
 if(cm>=H0*60&&cm<=HE()*60)lh+=`<i class="now" data-t="${pad(now.getHours())}:${pad(now.getMinutes())}" style="left:${(cm-H0*60)/R*100}%"></i>`;
 if(!timed.length)lh+=`<div class="empty" style="position:absolute;left:12px;top:6px">時間の決まった予定はありません</div>`;
 const L=$('#t-lanes');L.style.height=(n*52+6)+'px';L.innerHTML=lh;
 if(!scrolled&&(mode==='cloud'||mode==='local')){const sc=L.closest('.scroll');if(sc&&sc.scrollWidth>sc.clientWidth){scrolled=1;const tgt=timed.length?Math.min(...timed.map(x=>x.s)):cm;sc.scrollLeft=Math.max(0,(Math.max(H0*60,Math.min(tgt,cm)-60)-H0*60)/R*sc.scrollWidth)}}
 $('#t-allday').innerHTML=evs.filter(e=>!e.start).map(e=>`<span>${chip(e)}</span>`).join('');
 const list=[...mine.map(t=>[t,'ptd']),...teamMine.map(t=>[t,'std'])].sort((a,b)=>sortTd(a[0],b[0]));
 const nodue=[...S.ptd.values()].filter(t=>!t.done&&!t.due).length;
 $('#t-tdc').textContent=list.length?list.length+'件':'';
 $('#t-todos').innerHTML=list.map(([t,k])=>tdRow(t,k)).join('')+(list.length?'':'<li class="empty">今日までのToDoはありません</li>')+(nodue?`<li class="empty"><a href="#todo" style="color:inherit">期限なしのToDoが${nodue}件あります →</a></li>`:'');
 $('#t-radar').innerHTML=rad.length?rad.slice(0,7).map(r=>`<button class="rd${r.left<=2?' hot':''}" data-d="${r.date}" data-act="${r.act}" data-k="${r.k}" data-id="${esc(r.id)}"><span class="dt">${md(r.date)}</span><span class="tl">${esc(r.title)}</span><span class="left">${r.left===0?'今日':'あと'+r.left+'日'}</span><span class="bar"><i style="width:${Math.max(6,100-r.left/14*100)}%"></i></span></button>`).join(''):'<div class="empty">14日以内の締切はありません。予定の種類を「締切」にするか、ToDoに期限を入れるとここに並びます。</div>';
 const emptyAll=(mode==='cloud'||mode==='local')&&!S.pev.size&&!S.ptd.size&&!S.sev.size&&!S.std.size;
 $('#t-seed').classList.toggle('hide',!emptyAll);
}
function radar(){
 const td=today(),out=[];
 for(const[k,m]of[['pev',S.pev],['sev',S.sev]])for(const e of m.values())if(e.cat==='due'){for(let l=0;l<=14;l++){const d=ymd(addD(pd(td),l));if(occurs(e,d)){out.push({k,id:e.id,date:d,title:e.title,left:l,act:'ev'});break}}}
 for(const[k,m]of[['ptd',S.ptd],['std',S.std]])for(const t of m.values())if(!t.done&&t.due&&(k==='ptd'||t.asg===me)){const l=diffD(td,t.due);if(l>=0&&l<=14)out.push({k,id:t.id,date:t.due,title:t.title,left:l,act:'edtd'})}
 return out.sort((a,b)=>a.left-b.left);
}

function rCal(){
 $('#opt-late').checked=st.late;
 $('#ly-me').checked=st.ly.me;$('#ly-team').checked=st.ly.team;
 $$('#c-mode button').forEach(b=>b.classList.toggle('on',b.dataset.m===st.cal));
 const c=pd(st.cur),td=today(),evs=allEv();
 if(st.cal==='month'){
  $('#c-title').textContent=`${c.getFullYear()}年${c.getMonth()+1}月`;
  const f=new Date(c.getFullYear(),c.getMonth(),1),s=addD(f,-f.getDay());
  let h=WD.map(w=>`<div class="wh">${w}</div>`).join('');
  for(let i=0;i<42;i++){const d=addD(s,i),k=ymd(d),list=evOnL(k,evs);
   h+=`<div class="day${d.getMonth()!==c.getMonth()?' out':''}${k===td?' is-today':''}${d.getDay()===6&&!hol(k)?' sat':''}${d.getDay()===0||hol(k)?' sun':''}${k===st.cur?' sel':''}" data-act="day" data-d="${k}" role="button" tabindex="0"><span class="dn">${d.getDate()}</span>${hol(k)?`<span class="hn">${hol(k)}</span>`:''}${list.slice(0,3).map(chip).join('')}${list.length>3?`<span class="more">他${list.length-3}件</span>`:''}</div>`}
  $('#c-body').innerHTML=`<div class="month">${h}</div>`;
 }else{
  const s=addD(c,-c.getDay()),days=[...Array(7)].map((_,i)=>addD(s,i)),e2=days[6];
  $('#c-title').textContent=`${s.getMonth()+1}/${s.getDate()} – ${e2.getMonth()+1}/${e2.getDate()}`;
  const HH=44,now=new Date(),ltd=lday(),cm=now.getHours()*60+now.getMinutes()+(ltd!==today()?1440:0);
  let hd='<div></div>',al='<div>終日</div>',cols='';
  for(const d of days){const k=ymd(d),list=evOnL(k,evs);
   hd+=`<div class="${k===td?'is-today':''}${d.getDay()===6&&!hol(k)?' sat':''}${d.getDay()===0||hol(k)?' sun':''}">${WD[d.getDay()]}<b>${d.getDate()}</b>${hol(k)?`<i class="hn">${hol(k)}</i>`:''}</div>`;
   al+=`<div data-d="${k}">${list.filter(e=>!e.start).map(chip).join('')}</div>`;
   const it=list.filter(e=>e.start).map(e=>({ev:e,...span(e)}));const n=lanes(it);
   cols+=`<div class="col${k===td?' is-today':''}" data-act="slot" data-d="${k}" style="height:${(HE()-H0)*HH}px">`+it.map(x=>{const a=Math.max(x.s,H0*60),b=Math.min(x.e,HE()*60);if(b<=H0*60||a>=HE()*60)return'';return `<button class="blk" data-act="ev" data-k="${x.ev._k}" data-id="${esc(x.ev.id)}"${x.ev._od?` data-od="${x.ev._od}"`:''} style="--cc:${cc(x.ev)};top:${(a-H0*60)/60*HH}px;height:${Math.max(22,(b-a)/60*HH-2)}px;left:calc(${x.lane/n*100}% + 2px);right:auto;width:calc(${100/n}% - 4px)"><small>${esc(tlabel(x.ev).split('–')[0])}</small><span>${x.ev._k==='sev'?av(x.ev.owner)+' ':''}${esc(x.ev.title)}</span></button>`}).join('')+(k===ltd&&cm>=H0*60&&cm<=HE()*60?`<i class="now" style="top:${(cm-H0*60)/60*HH}px"></i>`:'')+'</div>'}
  let hrs='<div class="hrs">';for(let h=H0;h<HE();h++)hrs+=`<div>${h===H0?'':h+':00'}</div>`;hrs+='</div>';
  $('#c-body').innerHTML=`<div class="scroll"><div class="week"><div class="wk-h">${hd}</div><div class="wk-a">${al}</div><div class="wk-g">${hrs}${cols}</div></div></div>`;
 }
 const sel=st.cur,list=evOnL(sel,evs),d=pd(sel);
 $('#c-day').innerHTML=`<h2>${d.getMonth()+1}月${d.getDate()}日（${WD[d.getDay()]}）${hol(sel)?`<span class="hn2">${hol(sel)}</span>`:''} <button class="btn" data-act="newev">＋ この日に追加</button></h2>`+(list.length?`<ul class="evl">${list.map(e=>`<li><button class="evr" style="--cc:${cc(e)}" data-act="ev" data-k="${e._k}" data-id="${esc(e.id)}"${e._od?` data-od="${e._od}"`:''}><time>${esc(tlabel(e))}</time><span><b>${esc(e.title)}</b>${e.memo?`<small>${esc(e.memo.slice(0,60))}</small>`:''}</span><span style="display:flex;gap:6px;align-items:center">${e._k==='sev'?av(e.owner):''}<span class="tag">${(CATS[e.cat]||CATS.work)[0]}</span></span></button></li>`).join('')}</ul>`:'<div class="empty">予定はありません</div>');
}

function rTodo(){
 $$('#d-scope button').forEach(b=>b.classList.toggle('on',b.dataset.s===st.scope));
 $$('#d-filter button').forEach(b=>b.classList.toggle('on',b.dataset.f===st.filter));
 const k=st.scope==='team'?'std':'ptd',all=[...S[k].values()],td=today(),wk=ymd(addD(new Date(),7-new Date().getDay()));
 const done=all.filter(t=>t.done).length;
 $('#d-prog').innerHTML=all.length?`<span>${done} / ${all.length} 完了</span><span class="pb"><i style="width:${done/all.length*100}%"></i></span>`:'';
 let groups;
 if(st.filter==='done')groups=[['完了',all.filter(t=>t.done).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0))]];
 else{
  const open=all.filter(t=>!t.done).sort(sortTd);
  const g={late:[],today:[],tom:[],week:[],later:[],none:[]};const tm=ymd(addD(new Date(),1));
  for(const t of open){if(!t.due)g.none.push(t);else if(t.due<td)g.late.push(t);else if(t.due===td)g.today.push(t);else if(t.due===tm)g.tom.push(t);else if(t.due<=wk)g.week.push(t);else g.later.push(t)}
  groups=[['期限切れ',g.late,'late'],['今日',g.today],['明日',g.tom],['今週',g.week]];
  if(st.filter==='open')groups.push(['それ以降',g.later],['期限なし',g.none]);
  if(st.filter==='today')groups=groups.slice(0,2);
 }
 const h=groups.filter(x=>x[1].length).map(([t,l,c])=>`<div class="grp ${c||''}"><h3>${t} <b>${l.length}</b></h3><ul class="tdl">${l.map(o=>tdRow(o,k)).join('')}</ul></div>`).join('');
 const noTeam=k==='std'&&!teamId;
 $('#d-list').innerHTML=noTeam?'<div class="empty">チームに参加すると、チームのToDoがここに並びます。<a href="#team" style="color:inherit">チームのページへ →</a></div>':(h||`<div class="empty">${st.filter==='done'?'完了したToDoはまだありません':'該当するToDoはありません。上の欄から追加できます。'}</div>`);
}

function rTeam(){
 const hasTeam=mode==='cloud'&&!!teamId;
 $('#m-setup').classList.remove('hide');$('#m-setup h2').textContent=hasTeam?'別のチームを作る・参加する':'チームで一緒に管理する';$('#m-setup > p').classList.toggle('hide',hasTeam);
 $('#m-main').classList.toggle('hide',!hasTeam);
 $('#m-newev').classList.toggle('hide',!hasTeam);
 $('#m-name').textContent=hasTeam&&team?.name?team.name:'チーム';
 const canTeam=mode==='cloud';
 $('#m-need').classList.toggle('hide',canTeam);
 $('#m-forms').classList.toggle('hide',!canTeam);
 if(pendingJoin&&$('#m-code')!==document.activeElement&&!$('#m-code').value)$('#m-code').value=pendingJoin;
 if(!hasTeam)return;
 $('#m-codev').textContent=teamId;
 const ids=team?.members?.length?team.members:[me];
 const cnt=id=>[...S.sev.values()].filter(e=>e.owner===id).length;
 const open=id=>[...S.std.values()].filter(t=>!t.done&&t.asg===id).length;
 $('#m-cnt').textContent=ids.length+'人';
 $('#m-list').innerHTML=ids.map(id=>`<div class="mm">${av(id)}<div>${esc(nm(id))}${id===me?'（自分）':''}<small>予定 ${cnt(id)}件・担当ToDo ${open(id)}件</small></div></div>`).join('');
 const td=today(),end=ymd(addD(new Date(),14));
 const evs=[...Array(15)].flatMap((_,i)=>{const d=ymd(addD(new Date(),i));return [...S.sev.values()].filter(e=>occurs(e,d)).map(e=>({...e,date:d,_k:'sev'}))}).sort((a,b)=>(a.date+(a.start||'')).localeCompare(b.date+(b.start||'')));
 const byD={};for(const e of evs)(byD[e.date]||=[]).push(e);
 $('#m-ev').innerHTML=Object.keys(byD).length?Object.entries(byD).map(([d,l])=>`<div class="dg" data-d="${d}"><h3>${md(d)}${d===td?'・今日':''}</h3><ul class="evl">${l.map(e=>`<li><button class="evr" style="--cc:${cc(e)}" data-act="ev" data-k="sev" data-id="${esc(e.id)}"><time>${esc(tlabel(e))}</time><span><b>${esc(e.title)}</b><small>${esc(nm(e.owner))}</small></span>${av(e.owner)}</button></li>`).join('')}</ul></div>`).join(''):'<div class="empty">チームの予定はまだありません。予定を作るときに「チームの予定にする」をオンにしてください。</div>';
 const tl=[...S.std.values()].filter(t=>!t.done).sort(sortTd);
 $('#m-tdc').textContent=tl.length?'未完了 '+tl.length+'件':'';
 $('#m-td').innerHTML=tl.map(t=>tdRow(t,'std')).join('')||'<li class="empty">チームのToDoはありません</li>';
}

/* ---------- modals ---------- */
$('#f-cats').innerHTML=Object.entries(CATS).map(([k,[l,c]])=>`<label style="--cc:${c}"><input type="radio" name="f-cat" value="${k}"><i></i>${l}</label>`).join('');
function teamToggle(id,on){const el=$(id);el.checked=!!on&&!!teamId;el.disabled=!teamId;el.closest('label').title=teamId?'':'チームに参加すると使えます';el.closest('label').style.opacity=teamId?1:.5}
function openEv(e,preset={}){
 editing=e?{type:'ev',k:e._k||'pev',id:e.id,o:e,od:preset.od||e.date}:{type:'ev',k:null};
 $('#f-h').textContent=e?'予定を編集':'予定を追加';
 $('#f-title').value=e?.title||'';$('#f-date').value=(e?.rep&&preset.od)?preset.od:(e?.date||preset.date||st.cur||today());
 $('#f-start').value=e?.start||preset.start||'10:00';$('#f-end').value=e?.end||preset.end||'11:00';
 $('#f-all').checked=e?!e.start:!!preset.all;syncAll();
 ($$('#f-cats input').find(i=>i.value===(e?.cat||preset.cat||'work'))||{}).checked=true;
 $('#f-rep').value=e?.rep||preset.rep||'';teamToggle('#f-team',e?e._k==='sev':preset.team);if(e?._k==='sev')$('#f-team').checked=true;
 $('#f-memo').value=e?.memo||'';$('#f-edate').value=e?.edate||'';syncMulti();
 $('#f-del').classList.toggle('hide',!e);const rec=!!e?.rep;$('#f-scope').classList.toggle('hide',!rec);$('#f-scope-one').checked=true;$('#f-rep').disabled=rec;
 if(rec){$('#f-edate').value='';$('#f-edate').disabled=true}else syncMulti();
 show('f-ev');setTimeout(()=>$('#f-title').focus(),30);
}
// 複数日の予定：最終日を入れたら繰り返しは使えない（どちらか一方）
function syncMulti(){const m=!!$('#f-edate').value;$('#f-edate').disabled=false;if(m){$('#f-rep').value=''};$('#f-rep').disabled=m||!!editing?.o?.rep}
$('#f-edate').addEventListener('change',syncMulti);
$('#f-date').addEventListener('change',()=>{const a=$('#f-date').value,b=$('#f-edate').value;if(b&&a&&b<a)$('#f-edate').value=a});
function syncAll(){const a=$('#f-all').checked;$('#f-start').disabled=a;$('#f-end').disabled=a}
$('#f-all').addEventListener('change',syncAll);
$('#f-start').addEventListener('change',()=>{const s=toMin($('#f-start').value),e=toMin($('#f-end').value);if(s!=null&&(e==null||e<=s)){const n=Math.min(s+60,23*60+55);$('#f-end').value=`${pad(Math.floor(n/60))}:${pad(n%60)}`}});
$('#f-ev').addEventListener('submit',ev=>{ev.preventDefault();
 const title=$('#f-title').value.trim();if(!title)return;
 const all=$('#f-all').checked,k=$('#f-team').checked?'sev':'pev';
 if(editing?.o?.rep&&editing.od){saveSeries(k,all);return}const base=editing?.o?{...editing.o}:{id:newId(),owner:me,created:Date.now()};delete base._k;
 const o={...base,title,date:$('#f-date').value||today(),start:all?'':$('#f-start').value,end:all?'':$('#f-end').value,cat:($$('#f-cats input').find(i=>i.checked)||{}).value||'work',memo:$('#f-memo').value.trim(),rep:$('#f-rep').value};
 {const ed=$('#f-edate').value;o.edate=ed&&ed>o.date&&!o.rep?ed:''}
 if(!o.owner)o.owner=me;
 if(editing?.k&&editing.k!==k)del(editing.k,o.id,true);
 save(k,o);st.cur=o.date;hide();
});
function formVals(all){return{title:$('#f-title').value.trim(),date:$('#f-date').value||today(),start:all?'':$('#f-start').value,end:all?'':$('#f-end').value,cat:($$('#f-cats input').find(i=>i.checked)||{}).value||'work',memo:$('#f-memo').value.trim(),rep:$('#f-rep').disabled?'':$('#f-rep').value}}function scopeVal(){return($('#f-scope input:checked')||{}).value||'one'}function saveSeries(k,all){const E=editing,s={...E.o},v=formVals(all),u=s.until;delete s._k;if(scopeVal()==='one'){s.ex=[...(s.ex||[]),E.od];save(E.k,s);save(k,{id:newId(),owner:me,created:Date.now(),...v,rep:''})}else if(E.od===s.date){if(E.k!==k)del(E.k,s.id,true);save(k,{...s,...v})}else{s.until=ymd(addD(pd(E.od),-1));save(E.k,s);const n={id:newId(),owner:me,created:Date.now(),...v,ex:(s.ex||[]).filter(x=>x>=v.date)};if(u)n.until=u;save(k,n)}st.cur=v.date;hide()}$('#f-del').addEventListener('click',()=>{const E=editing;if(!E?.k){hide();return}if(E.o?.rep&&E.od){const s={...E.o},prev={...E.o},sc=scopeVal();delete s._k;delete prev._k;if(sc==='future'&&E.od===s.date)del(E.k,s.id);else{if(sc==='one')s.ex=[...(s.ex||[]),E.od];else s.until=ymd(addD(pd(E.od),-1));save(E.k,s);lastDel={k:E.k,o:prev};toast(sc==='one'?'この日の予定を削除しました':'この日以降の予定を削除しました',true)}hide();return}del(E.k,E.id);hide()});$('#f-scope').addEventListener('change',()=>{$('#f-rep').disabled=scopeVal()==='one'});

function fillAsg(sel){
 const ids=team?.members?.length?team.members:[me];
 const s=$('#g-asg');s.innerHTML='<option value="">未割当</option>';
 for(const id of ids){const op=document.createElement('option');op.value=id;op.textContent=nm(id)+(id===me?'（自分）':'');s.appendChild(op)}
 s.value=sel||'';
}
function openTd(t,k,preset={}){
 editing=t?{type:'td',k,id:t.id,o:t}:{type:'td',k:null};
 $('#g-h').textContent=t?'ToDoを編集':'ToDoを追加';
 $('#g-title').value=t?.title||'';$('#g-due').value=t?.due??preset.due??'';$('#g-pri').value=String(t?.pri|0);
 $('#g-tag').value=t?.tag||'';$('#g-memo').value=t?.memo||'';
 teamToggle('#g-team',t?k==='std':preset.team);if(k==='std')$('#g-team').checked=true;
 syncTeam();fillAsg(t?.asg);
 $('#g-del').classList.toggle('hide',!t);
 show('f-td');setTimeout(()=>$('#g-title').focus(),30);
}
function syncTeam(){$('#g-asgw').classList.toggle('hide',!$('#g-team').checked)}
$('#g-team').addEventListener('change',syncTeam);
$('#f-td').addEventListener('submit',ev=>{ev.preventDefault();
 const title=$('#g-title').value.trim();if(!title)return;
 const k=$('#g-team').checked?'std':'ptd';
 const o={...(editing?.o||{id:newId(),owner:me,created:Date.now(),done:false}),title,due:$('#g-due').value,pri:+$('#g-pri').value,tag:$('#g-tag').value.trim(),memo:$('#g-memo').value.trim(),asg:k==='std'?$('#g-asg').value:''};
 if(editing?.k&&editing.k!==k)del(editing.k,o.id,true);
 save(k,o);hide();
});
$('#g-del').addEventListener('click',()=>{if(editing?.k)del(editing.k,editing.id);hide()});
function show(id){$('#ov').classList.remove('hide');$('#f-ev').classList.toggle('hide',id!=='f-ev');$('#f-td').classList.toggle('hide',id!=='f-td')}
function hide(){$('#ov').classList.add('hide');editing=null}
$('#ov').addEventListener('mousedown',e=>{if(e.target.id==='ov')hide()});

function toast(msg,undo){
 const t=$('#toast');t.innerHTML='';const s=document.createElement('span');s.textContent=msg;t.appendChild(s);
 if(undo){const b=document.createElement('button');b.textContent='元に戻す';b.onclick=()=>{if(lastDel){save(lastDel.k,lastDel.o);lastDel=null}t.classList.add('hide')};t.appendChild(b)}
 t.classList.remove('hide');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.add('hide'),5000);
}

/* ---------- events ---------- */
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-act]');if(!a)return;
 const act=a.dataset.act,row=a.closest('[data-id]'),id=row?.dataset.id,k=row?.dataset.k;
 switch(act){
  case'newev':openEv(null,{date:st.view==='calendar'?st.cur:today()});break;
  case'newteamev':openEv(null,{date:today(),team:true});break;
  case'ev':{const o=S[k]?.get(id);if(o)openEv({...o,_k:k},{od:a.dataset.od||a.closest('[data-d]')?.dataset.d||(st.view==='calendar'?st.cur:today())});break}
  case'day':st.cur=a.dataset.d;render();break;
  case'slot':{const r=a.getBoundingClientRect(),h=Math.min(HE()-1,H0+Math.floor((e.clientY-r.top)/44)),nx=h>=24,hh=nx?h-24:h;openEv(null,{date:nx?ymd(addD(pd(a.dataset.d),1)):a.dataset.d,start:pad(hh)+':00',end:hh+1>23?'23:55':pad(hh+1)+':00'});break}
  case'prev':case'next':{const d=pd(st.cur),s=act==='prev'?-1:1;st.cur=ymd(st.cal==='month'?new Date(d.getFullYear(),d.getMonth()+s,Math.min(d.getDate(),new Date(d.getFullYear(),d.getMonth()+s+1,0).getDate())):addD(d,7*s));render();break}
  case'gotoday':st.cur=today();render();break;
  case'vm':{const ks=Object.keys(VM);st.vm=ks[(ks.indexOf(st.vm)+1)%ks.length];render();toast('表示：'+(st.vm==='all'?'全部の予定':VM[st.vm]+'の予定だけ'));break}
  case'toggle':{const o=S[k]?.get(id);if(o)save(k,{...o,done:!o.done,doneAt:o.done?0:Date.now()});break}
  case'edtd':{const o=S[k]?.get(id);if(o)openTd(o,k);break}
  case'deltd':del(k,id);break;
  case'close':hide();break;
  case'seed':seed();break;
  case'login':if(fb)fb.Au.signInWithPopup(fb.auth,new fb.Au.GoogleAuthProvider()).catch(err=>{console.warn(err);if(err?.code!=='auth/popup-closed-by-user')toast('ログインできませんでした（'+(err?.code||'error')+'）')});break;
  case'demo':goLocal('');break;
  case'logout':if(fb)fb.Au.signOut(fb.auth);break;
  case'copycode':{const url=location.origin+location.pathname+'#join='+teamId;navigator.clipboard?.writeText(url).then(()=>toast('招待リンクをコピーしました'),()=>toast('コピーできませんでした。コードを手で選んでコピーしてください'));break}
  case'leave':if(a.dataset.sure){leaveTeam()}else{a.dataset.sure='1';a.textContent='本当に抜ける？（もう一度押す）';setTimeout(()=>{delete a.dataset.sure;a.textContent='チームを抜ける'},4000)}break;
 }
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('#ov').classList.contains('hide'))hide();
 if(e.key==='Enter'&&e.target.dataset?.act==='day'){st.cur=e.target.dataset.d;render()}
 if(e.key==='n'&&!e.metaKey&&!e.ctrlKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&$('#ov').classList.contains('hide')&&$('#login').classList.contains('hide')){e.preventDefault();openEv(null,{date:st.view==='calendar'?st.cur:today()})}
});
$('#c-mode').addEventListener('click',e=>{const b=e.target.closest('button');if(b){st.cal=b.dataset.m;render()}});
$('#d-scope').addEventListener('click',e=>{const b=e.target.closest('button');if(b){st.scope=b.dataset.s;render()}});
$('#d-filter').addEventListener('click',e=>{const b=e.target.closest('button');if(b){st.filter=b.dataset.f;render()}});
$('#ly-me').addEventListener('change',e=>{st.ly.me=e.target.checked;render()});
$('#ly-team').addEventListener('change',e=>{st.ly.team=e.target.checked;render()});
$('#opt-late').addEventListener('change',e=>{st.late=e.target.checked;render()});
$('#t-add').addEventListener('submit',e=>{e.preventDefault();const i=$('#t-add-in'),v=i.value.trim();if(!v)return;save('ptd',{id:newId(),title:v,due:today(),pri:0,done:false,owner:me,created:Date.now()});i.value=''});
$('#d-add').addEventListener('submit',e=>{e.preventDefault();const i=$('#d-in'),v=i.value.trim();if(!v)return;const k=st.scope==='team'?'std':'ptd';save(k,{id:newId(),title:v,due:$('#d-due').value,pri:+$('#d-pri').value,done:false,owner:me,asg:'',created:Date.now()});i.value='';if(st.filter==='done')st.filter='open'});
$('#m-add').addEventListener('submit',e=>{e.preventDefault();const i=$('#m-in'),v=i.value.trim();if(!v)return;save('std',{id:newId(),title:v,due:'',pri:0,done:false,owner:me,asg:'',created:Date.now()});i.value=''});
$('#m-create').addEventListener('submit',e=>{e.preventDefault();createTeam($('#m-cname').value.trim())});
$('#m-join').addEventListener('submit',e=>{e.preventDefault();joinTeam($('#m-code').value)});
function route(){
 let h=location.hash.slice(1);
 if(h.startsWith('join=')){pendingJoin=h.slice(5);h='team';history.replaceState(null,'','#team')}
 st.view=['today','calendar','todo','team','settings'].includes(h)?h:'today';render();
}
addEventListener('hashchange',route);
setInterval(()=>{if(st.view==='today'&&$('#ov').classList.contains('hide'))render()},60000);

function seed(){
 const d=n=>ymd(addD(new Date(),n));
 [['歯医者',0,'10:00','11:00','out'],['友だちとランチ',0,'12:30','14:00','life'],['オンライン打合せ',0,'16:00','17:00','mtg'],['レポート提出締切',3,'','','due'],['買い物',1,'15:00','16:00','life'],['ジム',2,'20:00','21:00','life'],['公共料金の支払い期限',6,'','','due']]
 .forEach(([t,n,s,e,c])=>save('pev',{id:newId(),title:t,date:d(n),start:s,end:e,cat:c,memo:'',owner:me,created:Date.now()}));
 [['洗濯物をたたむ',0,2],['部屋の掃除',0,1],['牛乳を買う',1,0],['誕生日プレゼントを選ぶ',4,0],['図書館の本を返す',null,0]]
 .forEach(([t,n,p])=>save('ptd',{id:newId(),title:t,due:n==null?'':d(n),pri:p,done:false,owner:me,created:Date.now()}));
 toast('サンプルを追加しました（あとで個別に削除できます）');
}

window.__cal={setMyName:n=>{myName=n;names[me]=n;render()},save,del:(k,id)=>del(k,id,true),toast:m=>toast(m),team:()=>teamId,me:()=>me,goto:d=>{st.cur=d;render()},cur:()=>st.cur,fb:()=>fb,mode:()=>mode,editing:()=>editing,data:()=>({pev:[...S.pev.values()],sev:[...S.sev.values()]}),nm:id=>nm(id),newEv:p=>openEv(null,p),get:(k,id)=>S[k]?.get(id),view:()=>st.view,late:()=>st.late,lday:()=>lday(),todos:()=>({ptd:[...S.ptd.values()],std:[...S.std.values()]}),vm:()=>st.vm,myName:()=>myName,hol:x=>hol(x),on:d=>evOn(d,[...[...S.pev.values()].map(e=>({...e,_k:'pev'})),...[...S.sev.values()].filter(e=>e.owner===me).map(e=>({...e,_k:'sev'}))]),toastU:(m,fn)=>{toast(m);const t=$('#toast'),b=document.createElement('button');b.textContent='元に戻す';b.onclick=()=>{fn();t.classList.add('hide')};t.appendChild(b)}};route();boot();
