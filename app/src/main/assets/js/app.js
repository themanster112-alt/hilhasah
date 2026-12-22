/* حلّها صح! — sections (word grid + 6 quiz sections), maps, crossword, quiz with explanations, daily challenges,
   achievements, sharing, free coins by rewarded ads, daily gifts, settings. */
(function(){
'use strict';
const $=s=>document.querySelector(s),LV=window.LEVELS,BONUS=new Set(window.BONUS.split(' ')),KEY='hilha-save-v1';
const STAR3_COINS=10,HINT=25,LEVEL_COINS=10,BONUS_COINS=3,AD_COINS=30,Q_TIME=30,PASS=7,COST={c5050:20,cTime:15,cSkip:30};
// a «مرحلة» for the player is a whole chapter on the map (10 rounds: كثبان الرمال، شاطئ البحر…), so the rules follow the chapter
const chapOf=i=>Math.floor(i/10);
// mistakes allowed: 4 in the first two chapters (rounds 1–20), 3 in the third (21–30), then 2 (pass mark 6, 7, then 8 of 10)
// «سين جيم» rounds grow with the journey (the user's rule): 5 questions in the first country, one more in each next country
// (QuizGen.mixSize); the mistakes allowed shrink in proportion. Other sections keep 10 questions per round.
const qCount=(i,sec)=>sec==='mix'?window.QuizGen.mixSize(i):10;
const mistakesOf=(i,sec)=>{const m=chapOf(i)<2?4:chapOf(i)===2?3:2;return sec==='mix'?(i>=10?3:Math.max(1,Math.round(m*qCount(i,sec)/10))):m},passOf=(i,sec)=>qCount(i,sec)-mistakesOf(i,sec);   // «سين جيم»: 3 mistakes allowed after round 10 (the user's rule)
const mistakesTxt=n=>n===1?'خطأ واحد':n===2?'خطآن':n+' أخطاء';
const DAILY_Q_REWARD=20,PLAY_URL='https://play.google.com/store/apps/details?id=com.hilhasah.words';
const SECS=[{id:'mix',name:'سين جيم',ic:'🎤'},{id:'words',name:'شبكة الكلمات',ic:'🧩'},{id:'geo',name:'جغرافيا',ic:'🌍'},
  {id:'proverbs',name:'أمثال شعبية',ic:'📜'},{id:'religion',name:'أسئلة دينية',ic:'🕌'},{id:'trivia',name:'فكّر بسرعة',ic:'⚡'},{id:'sports',name:'رياضة',ic:'⚽'}];
const QSECS=SECS.filter(s=>s.id!=='words').map(s=>s.id);
const MAPS=window.MAPS||[];   // «سين جيم» country maps (js/maps.js, built by tools/build_maps.html)

/* ---------- save ---------- */
function def(){const q={};QSECS.forEach(s=>q[s]={li:0,stars:{}});
  return {li:0,coins:100,bonusTotal:0,sound:true,haptic:true,tut:false,cur:null,daily:{last:null,streak:0},done:0,q,
    dq:{},dstreak:{last:null,n:0,best:0},ach:{},st:{correct:0,perfect:0,stages:0,shares:0,dailies:0},freeHints:0,font:1,remind:true,remindAsked:false}}
let save=(()=>{let s;try{s=Object.assign(def(),JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){s=def()}const d=def();
  // the old «flags» and «capitals» sections became «geo»: keep the further of the two
  if(s.q&&!s.q.geo&&(s.q.flags||s.q.capitals)){const a=s.q.flags||{li:0},b=s.q.capitals||{li:0};s.q.geo=a.li>=b.li?a:b}
  if(s.q){delete s.q.flags;delete s.q.capitals}
  QSECS.forEach(id=>{s.q[id]=Object.assign({li:0,stars:{}},s.q[id]||{})});s.st=Object.assign(d.st,s.st||{});s.dstreak=Object.assign(d.dstreak,s.dstreak||{});return s})();
// a signed-in player's save also goes to the cloud, a few seconds after the last change (see syncNow)
let pushT=null;
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}
  if(window.Cloud&&Cloud.user()){clearTimeout(pushT);pushT=setTimeout(()=>syncNow(true),8000)}};

/* ---------- accounts: merge rule = the higher progress wins, field by field ---------- */
const dnum=s=>{if(!s)return 0;const [y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1).getTime()||0};
function mergeSaves(a,b){if(!b)return a;const m=JSON.parse(JSON.stringify(a)),mx=(x,y)=>Math.max(+x||0,+y||0);
  m.li=mx(a.li,b.li);if((+b.li||0)>(+a.li||0))m.cur=b.cur||null;
  ['done','coins','bonusTotal','freeHints','reports'].forEach(k=>m[k]=mx(a[k],b[k]));
  m.tut=!!(a.tut||b.tut);
  QSECS.forEach(s=>{const A=(a.q||{})[s]||{li:0,stars:{}},B=(b.q||{})[s]||{li:0,stars:{}},st=Object.assign({},A.stars||{});
    for(const k in (B.stars||{}))st[k]=mx(st[k],B.stars[k]);m.q[s]={li:mx(A.li,B.li),stars:st}});
  m.st=Object.assign({},a.st||{});for(const k in (b.st||{}))m.st[k]=mx(m.st[k],b.st[k]);
  m.ach=Object.assign({},b.ach||{},a.ach||{});
  m.dq=JSON.parse(JSON.stringify(b.dq||{}));for(const day in (a.dq||{})){m.dq[day]=m.dq[day]||{};for(const s in a.dq[day])m.dq[day][s]=mx(m.dq[day][s],a.dq[day][s])}
  const later=(x,y)=>dnum((y||{}).last)>dnum((x||{}).last)?y:x;
  m.dstreak=Object.assign({},later(a.dstreak,b.dstreak));m.dstreak.best=mx((a.dstreak||{}).best,(b.dstreak||{}).best);
  m.daily=Object.assign({},later(a.daily,b.daily));
  m.tries=Object.assign({},b.tries||{});for(const k in (a.tries||{}))m.tries[k]=mx(m.tries[k],a.tries[k]);
  return m}   // device settings (sound, font, reminder…) stay as they are on this phone
// pull the cloud save, merge, keep the result here and send it back
let syncing=null;
function syncNow(quiet){if(!window.Cloud||!Cloud.user())return Promise.resolve(false);if(syncing)return syncing;clearTimeout(pushT);
  syncing=(async()=>{try{const cloud=await Cloud.pull(),merged=mergeSaves(save,cloud),changed=JSON.stringify(merged)!==JSON.stringify(save);
      save=merged;try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}
      await Cloud.push(save,stagesDone());if(changed&&typeof current==='function'&&current()==='home')renderHome();return true}
    catch(e){if(!quiet)toast(e.message,2800);return false}finally{syncing=null}})();
  return syncing}
const today=(o=0)=>{const d=new Date();d.setDate(d.getDate()+o);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};

/* ---------- sound + haptics ---------- */
let AC=null;
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return null}}if(AC.state==='suspended')AC.resume().catch(()=>{});return AC}
function tone(f,d,o){o=o||{};if(!save.sound)return;const a=ac();if(!a)return;const t=a.currentTime+(o.at||0),os=a.createOscillator(),g=a.createGain();os.type=o.type||'sine';os.frequency.setValueAtTime(f,t);if(o.slide)os.frequency.exponentialRampToValueAtTime(o.slide,t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(o.v||.12,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);os.connect(g).connect(a.destination);os.start(t);os.stop(t+d+.05)}
const NOTES=[523,587,659,698,784,880,988,1047];
const SFX={pick:i=>tone(NOTES[Math.min(i,7)],.12,{type:'triangle',v:.1}),good:()=>[784,988,1175].forEach((f,i)=>tone(f,.18,{v:.1,at:i*.07})),bad:()=>tone(220,.22,{type:'square',v:.05,slide:150}),
  coin:()=>{tone(1319,.08,{type:'square',v:.04});tone(1760,.16,{type:'square',v:.04,at:.07})},dup:()=>tone(440,.15,{type:'triangle',v:.07}),
  win:()=>[523,659,784,1047,1319].forEach((f,i)=>tone(f,.3,{v:.1,at:i*.09})),reveal:()=>tone(1046,.15,{type:'triangle',v:.08}),click:()=>tone(700,.04,{type:'triangle',v:.05}),shuf:()=>[400,500,600].forEach((f,i)=>tone(f,.06,{type:'triangle',v:.05,at:i*.04})),
  tick:()=>tone(1500,.03,{type:'square',v:.03}),lose:()=>[392,330,262].forEach((f,i)=>tone(f,.3,{type:'triangle',v:.09,at:i*.14})),
  ach:()=>[659,784,988,1319].forEach((f,i)=>tone(f,.22,{type:'triangle',v:.09,at:i*.08}))};
const BUZ={good:'25',bad:'40,40,40',win:'40,60,40,60,120',coin:'15',pick:'8',lose:'200',ach:'30,50,30'};
function sfx(n,a){try{SFX[n](a)}catch(e){}if(save.haptic&&BUZ[n]&&window.Android&&Android.vibrate)try{Android.vibrate(BUZ[n])}catch(e){}}

/* ---------- ui helpers ---------- */
let modalKind=null,toastT=null,mapSec='words';
function toast(m,ms){const s=$('#toast span');s.textContent=m;s.classList.remove('hide');clearTimeout(toastT);toastT=setTimeout(()=>s.classList.add('hide'),ms||2200)}
function openModal(html,kind){$('#sheet').innerHTML=html;$('#modal').hidden=false;modalKind=kind||'info';$('#modal').classList.toggle('welcome',modalKind==='auth')}
function closeModal(){$('#modal').hidden=true;modalKind=null;$('#modal').classList.remove('welcome')}
function coins(n,from){save.coins=Math.max(0,save.coins+n);persist();document.querySelectorAll('.coinsv').forEach(e=>e.textContent=save.coins);
  const tc=document.querySelector('#'+current()+' .pill .coin');
  if(n>0&&from&&tc){const r=from.getBoundingClientRect(),tgt=tc.getBoundingClientRect(),f=document.createElement('div');f.className='fly';f.textContent='+'+n;
    f.style.left=r.left+r.width/2+'px';f.style.top=r.top+'px';document.body.appendChild(f);requestAnimationFrame(()=>{f.style.transform=`translate(${tgt.left-r.left-r.width/2}px,${tgt.top-r.top}px) scale(.7)`;f.style.opacity=.2});setTimeout(()=>f.remove(),750)}}
const SCREENS=['home','game','map','quiz'];
function current(){return SCREENS.find(s=>!$('#'+s).hidden)||'home'}
function setBg(li){$('#bg').innerHTML=Scenes.svg(Math.floor(li/10))}
function show(id,sec){if(id!=='quiz')stopTimer();closeMapCard();SCREENS.forEach(s=>$('#'+s).hidden=s!==id);if(id==='home')renderHome();if(id==='map'){if(sec)mapSec=sec;renderMap()}}
const secName=id=>SECS.find(s=>s.id===id).name;
const total=id=>id==='words'?LV.length:id==='mix'?mixTotal():bank(id).length;
/* ---------- journey (مساري): quiz stages, with a word-grid stage after every 2 quiz stages when the player kept it on ---------- */
// the owner moved the word grid back into its own section, so «سين جيم» is questions only
const wordsOn=()=>false;
const mixTotal=()=>{const n=bank('mix').length;return wordsOn()?n+Math.floor(n/2):n};
const jType=j=>wordsOn()&&j%3===2?'w':'q';
const jQ=j=>wordsOn()?j-Math.floor(j/3):j;
let JW=null;
const SI={geo:['🌍','#3db9e8','#1f78c4','جغرافيا'],proverbs:['📜','#e3a24a','#b96b1e','أمثال شعبية'],religion:['🕌','#2bb5a0','#127a6e','أسئلة دينية'],trivia:['⚡','#ff6a8a','#d83b6a','فكّر بسرعة'],sports:['⚽','#46c46e','#1f9a58','رياضة'],science:['🔬','#26c6da','#00838f','علوم'],history:['🏛️','#c49a6c','#8d6e3f','تاريخ'],lang:['📚','#9c7cf4','#5e35b1','لغة وأدب'],culture:['🎬','#f06292','#ad1457','فن وثقافة'],words:['🧩','#ff9a4a','#ff5e1a','شبكة الكلمات'],mix:['🎤','#5b6cff','#8a3ffc','سين جيم']};
const ordMix=qs=>{const o=k=>{const i=MIXABLE.indexOf((k||'').split(':')[0]);return i<0?9:i};return qs.map((q,n)=>[q,n]).sort((a,b)=>o(a[0].k)-o(b[0].k)||a[1]-b[1]).map(x=>x[0])};
function openJ(j){if(j>=mixTotal()){show('map','mix');return}if(jType(j)==='w'){JW=j;mapSec='mix';loadLevel(Math.floor(j/3));JW=j}else startQuiz('mix',jQ(j),false,j)}
const reached=id=>id==='words'?save.li:save.q[id].li;
const stagesDone=()=>save.li+QSECS.reduce((a,s)=>a+save.q[s].li,0);
function applyFont(){document.documentElement.style.setProperty('--fs',save.font||1)}

/* ---------- quiz banks: built once per section, sorted easy → hard, ten questions per stage ---------- */
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
const shufR=(r,a)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const flagOf=iso=>String.fromCodePoint(...[...iso].map(c=>0x1F1E6+c.charCodeAt(0)-65));
function pick3(r,correct,pool,prefer){const used=new Set([correct]),out=[];for(const list of [prefer||[],pool])for(const v of shufR(r,list)){if(out.length===3)break;if(!used.has(v)){used.add(v);out.push(v)}}return out}
const BANKS={};
// 100 stages per section, built from hand-written questions + verified generated ones (js/quizgen.js)
// «كل الأبواب» is built from the sections the player picked (save.mixSecs; all five by default)
const MIXABLE=['geo','proverbs','religion','trivia','sports','science','history','lang','culture'];
const mixSel=()=>{const s=(save.mixSecs||[]).filter(x=>MIXABLE.includes(x));return s.length?MIXABLE.filter(x=>s.includes(x)):MIXABLE};
function bank(id){if(id==='mix'){const k='mix:'+mixSel().join(',');return BANKS[k]||(BANKS[k]=window.QuizGen.mixOf(mixSel()))}
  return BANKS[id]||(BANKS[id]=window.QuizGen.build(id))}
function fieldsHtml(){const sel=new Set(mixSel()),w=wordsOn();
  return `<div class="mixch">${MIXABLE.map(id=>{const x=SI[id];return `<button class="mixc ${sel.has(id)?'on':''}" data-mixsec="${id}" style="--c1:${x[1]}">${x[0]} ${x[3]}</button>`}).join('')}</div>`}
function saveFields(){const on=[...document.querySelectorAll('.mixc.on')].map(x=>x.dataset.mixsec),q=on.filter(x=>x!=='words');
  if(q.length<2){toast('اختر مجالين على الأقل');return false}save.mixSecs=q;persist();return true}
function mixChooser(){openModal(`<h2>🧭 اختر مجالاتك</h2><p class="sub">اختر مجالين على الأقل. أسئلة كل جولة موزّعة بينها بالدور، ولكل مجال لونه. وتقدر تغيّرها لاحقاً من «ملفك الشخصي».</p>${fieldsHtml()}
    <button class="btn primary" data-mixgo>ابدأ رحلتي</button><button class="btn" data-close>رجوع</button>`,'mix')}
function profile(){const r=rankInfo(),u=window.Cloud&&Cloud.user(),st=save.st;
  openModal(`<h2>👤 ملفك الشخصي</h2><div class="acct">${u?escH(u.name):'لاعب ضيف'}<small>${r.cur[2]} ${r.cur[1]} · ${r.nx?`باقي ${r.nx[0]-r.n} مرحلة لتصير «${r.nx[1]}»`:'وصلت لأعلى لقب!'}</small></div>
    <div class="pstats"><span><b>${r.n}</b>مرحلة</span><span><b>${st.perfect||0}</b>جولات 10/10</span><span><b>${save.dstreak.best||0}</b>أفضل سلسلة</span></div>
    <p class="sub">مجالاتك في «سين جيم» (مجالان على الأقل):</p>${fieldsHtml()}
    <button class="btn primary" data-profsave>حفظ مجالاتي</button><button class="btn" data-settings>⚙️ الإعدادات</button><button class="btn" data-close>رجوع</button>`,'profile')}
// time per question shrinks a little as the player advances
const qTime=i=>chapOf(i)<2?30:chapOf(i)===2?25:20;   // like the mistakes, by chapter: 30 s in the first two chapters, 25 in the third, then 20
// a replayed stage gets a fresh set: 10 spare questions of about the same difficulty, different on every attempt
function altSet(sec,i,n){const B=bank(sec),E=B.extra||[],cur=new Set(B[i].map(q=>q.t+'|'+q.o[0])),d0=B[i].reduce((a,q)=>a+q.d,0)/B[i].length;
  const near=E.filter(q=>!cur.has(q.t+'|'+q.o[0])).map(q=>[Math.abs(q.d-d0),q]).sort((a,b)=>a[0]-b[0]).slice(0,90).map(x=>x[1]);
  // the questions about the journey's country stay with their stage
  const N=B[i].length,out=B[i].filter(q=>q.ty==='land'),keys=new Set();for(const q of shufR(rng(hashStr(sec+'|'+i+'|'+n)),near)){if(out.length===N)break;if(keys.has(q.k))continue;keys.add(q.k);out.push(q)}
  for(const q of B[i])if(out.length<N&&!out.includes(q))out.push(q);return out}
// daily challenge: ten questions picked from the whole section, the same for everyone on the same day
function dailyQs(sec){const all=bank(sec).flat();return shufR(rng(hashStr(today()+sec)),all).slice(0,10)}
const dailyDone=sec=>!!(save.dq[today()]&&save.dq[today()][sec]!=null);

/* ---------- achievements ---------- */
const ACH=[
 ['first','أول خطوة','أنهِ أول مرحلة في أي باب',20,s=>s.st.stages>=1],['st10','منطلق','أنهِ 10 مراحل',30,s=>s.st.stages>=10],
 ['st50','لا يُوقَف','أنهِ 50 مرحلة',60,s=>s.st.stages>=50],['st150','أسطورة','أنهِ 150 مرحلة',120,s=>s.st.stages>=150],
 ['p1','حلّيتها صح!','أجب 10 من 10 في مرحلة',25,s=>s.st.perfect>=1],['p10','عبقري','10 مراحل كاملة بلا خطأ',80,s=>s.st.perfect>=10],
 ['c100','مئة جواب','100 إجابة صحيحة',30,s=>s.st.correct>=100],['c500','موسوعة','500 إجابة صحيحة',80,s=>s.st.correct>=500],
 ['w20','صائد الكلمات','أنهِ 20 مرحلة من شبكة الكلمات',40,s=>s.li>=20],['w100','سيد الحروف','أنهِ 100 مرحلة من شبكة الكلمات',100,s=>s.li>=100],
 ['b50','الجرّة الممتلئة','اجمع 50 كلمة إضافية',50,s=>s.bonusTotal>=50],['all7','رحّالة','أنهِ مرحلة في كل الأبواب',40,s=>s.li>=1&&QSECS.every(k=>s.q[k].li>=1)],
 ['d1','تحدي اليوم','أنهِ أول تحدٍّ يومي',20,s=>s.st.dailies>=1],['d7','مواظب','أنهِ تحدياً يومياً 7 أيام متتالية',100,s=>s.dstreak.best>=7],
 ['sh1','نشر الخبر','شارك نتيجتك مع صديق',20,s=>s.st.shares>=1]];
function checkAch(){const got=[];ACH.forEach(([id,name,,reward,test])=>{if(!save.ach[id]&&test(save)){save.ach[id]=Date.now();save.coins+=reward;got.push([name,reward])}});
  if(got.length){persist();coins(0);sfx('ach');got.forEach(([n,r],k)=>setTimeout(()=>toast(`🏆 إنجاز جديد: ${n} (+${r})`,2600),k*2700))}}
function achievements(){const n=ACH.filter(a=>save.ach[a[0]]).length;
  openModal(`<h2>إنجازاتي 🏆</h2><p class="sub">${n} من ${ACH.length}</p><div class="achs">${ACH.map(([id,name,desc,reward])=>`<div class="ach ${save.ach[id]?'got':''}"><span class="ai">${save.ach[id]?'🏆':'🔒'}</span><div><b>${name}</b><small>${desc}</small></div><i><span class="coin"></span>${reward}</i></div>`).join('')}</div><button class="btn primary" data-close>رجوع</button>`,'ach')}

/* ---------- share ---------- */
function share(text){save.st.shares++;persist();checkAch();const full=`${text}\n${PLAY_URL}`;
  if(window.Android&&Android.shareText){Android.shareText(full);return}
  if(navigator.share){navigator.share({text:full}).catch(()=>{});return}
  try{navigator.clipboard.writeText(full).then(()=>toast('نُسخ النص. الصقه في أي محادثة لتشاركه.'),()=>toast('شارك اللعبة مع أصدقائك!'))}catch(e){toast('شارك اللعبة مع أصدقائك!')}}

/* ---------- free coins: the only way to get more coins is a rewarded ad ---------- */
function shop(){
  openModal(`<h2>عملات مجانية 🎬</h2>
   <p class="sub">شاهد إعلاناً قصيراً واربح عملات تستعملها في التلميحات والمساعدات.</p>
   <button class="btn green" data-adcoins>🎬 شاهد إعلاناً واربح ${AD_COINS} عملة</button>
   <p class="small">تكسب عملات أيضاً من حل المراحل والهدية اليومية والإنجازات.</p>
   <button class="btn" data-close>رجوع</button>`,'shop')}

/* ---------- ranks: the player's goal, driven by stages cleared ---------- */
const RANKS=[[0,'مبتدئ','🌱'],[10,'هاوي','📘'],[30,'فصيح','🗣️'],[70,'أديب','✍️'],[130,'عالِم','🎓'],[220,'حكيم','🦉'],[350,'أمير الكلمات','👑'],[500,'أسطورة حلّها صح','🏅']];
function rankInfo(){const n=stagesDone();let i=0;RANKS.forEach((r,k)=>{if(n>=r[0])i=k});const nx=RANKS[i+1];return {i,n,cur:RANKS[i],nx,pct:nx?Math.round((n-RANKS[i][0])/(nx[0]-RANKS[i][0])*100):100}}
function renderRank(){const r=rankInfo();
  if(save.rk==null)save.rk=r.i;else if(r.i>save.rk){save.rk=r.i;persist();setTimeout(()=>toast('🎉 ترقيت إلى لقب «'+r.cur[1]+'»!'),500)}
  $('#rank').innerHTML=`<span class="rk">${r.cur[2]}</span><div class="rkt"><b>${r.cur[1]}</b><small>${r.nx?`باقي ${r.nx[0]-r.n} مرحلة لتصير «${r.nx[1]}»`:'وصلت لأعلى لقب! 👑'}</small><span class="bar"><i style="width:${r.pct}%"></i></span></div>`}
/* ---------- home ---------- */
function renderHome(){setBg(Math.min(save.li,LV.length-1));coins(0);renderRank();
  const t=total('mix'),r=Math.min(reached('mix'),t),first=!save.mixSecs,fire=!dailyDone('mix')?'<span class="dot" title="تحدي اليوم">🔥</span>':'';
  // two sections: «سين جيم» (all the question fields, a journey through Arab countries) and «شبكة الكلمات» on its own
  const nowC=MAPS.length&&r<t?cityOf(r):null,wt=LV.length,wr=Math.min(save.li,wt);
  $('#secs').innerHTML=`<button class="sec s-mix" data-sec="mix">${fire}<span class="ic">🎤</span><b>سين جيم</b><small>${first?'اختر مجالاتك وابدأ رحلتك بين الدول العربية':r>=t?'أنهيت الرحلة كلها! 🏆':`${nowC?`${FL(flagOf(nowC.m.iso))} ${nowC.m.n} · ${nowC.c[0]} · `:''}الجولة ${r+1} من ${t}`}</small><span class="bar"><i style="width:${Math.round(r/t*100)}%"></i></span></button>
    <button class="sec s-words" data-sec="words"><span class="ic">🧩</span><b>شبكة الكلمات</b><small>${wr>=wt?'أنهيته كله! 🏆':`المرحلة ${wr+1} من ${wt}`}</small><span class="bar"><i style="width:${Math.round(wr/wt*100)}%"></i></span></button>`;
  const gift=save.daily.last!==today();$('#bDaily').innerHTML=gift?'🎁 هدية اليوم':'✅ الهدية';$('#bDaily').style.animation=gift?'bob 1.6s ease-in-out infinite':'';
  $('#bAch').innerHTML=`🏆 ${ACH.filter(a=>save.ach[a[0]]).length}/${ACH.length}`;
  const sk=save.dstreak;$('#streak').hidden=!(sk.n>0&&(sk.last===today()||sk.last===today(-1)));$('#streak').textContent=`🔥 ${sk.n}`}
function daily(){if(save.daily.last===today()){toast('عُد غداً لهدية جديدة!');return}
  const streak=save.daily.last===today(-1)?save.daily.streak+1:1,amt=Math.min(50,15+streak*5);save.daily={last:today(),streak};persist();
  openModal(`<h2>هدية اليوم 🎁</h2><p class="sub">${streak>1?`${streak} أيام متتالية! كلما داومت زادت الهدية.`:'ارجع كل يوم لتكبر الهدية.'}</p><div class="reward"><span class="coin"></span>+${amt}</div>
   <button class="btn primary" data-claim="${amt}">خذ الهدية</button>${save.remindAsked?'':'<button class="btn" data-claim="'+amt+'" data-remind>خذها وذكّرني غداً 🔔</button>'}`,'gift')}
let howFirst=false;
function howTo(first,pg){howFirst=!!first;pg=pg||1;
  const P={1:`<p><b>🧩 شبكة الكلمات:</b> اسحب إصبعك على الحروف لتكوّن كلمة واملأ الشبكة. الكلمات الإضافية الصحيحة تربحك ${BONUS_COINS} عملات.</p><p><b>أبواب الأسئلة:</b> في أول مرحلتين على الخريطة (أول 20 جولة): 30 ثانية لكل سؤال، وفي المرحلة الثالثة: 25 ثانية، ثم 20 ثانية. في «سين جيم» مسموح خطآن في أول 10 جولات، وبعدها 3 أخطاء. عدد الأخطاء المسموحة مكتوب أعلى كل جولة. انجح لتفتح المرحلة التالية وتربح ${LEVEL_COINS} عملات. بعد كل جواب يظهر لك الحل ومعلومة.</p>`,
    2:`<p><b>🎤 سين جيم:</b> اختر مجالين على الأقل (جغرافيا، رياضة، أمثال، دينية، فكّر بسرعة، علوم، تاريخ، لغة وأدب، فن وثقافة). أول دولة جولاتها 5 أسئلة، ومع كل دولة جديدة يزيد سؤال، والأسئلة تصعب شوي شوي. الأسئلة مقسّمة بين مجالاتك، ولكل مجال لونه وأيقونته. وأنت تسافر بين الدول العربية: كل دولة 10 مدن على خريطتها، وكل جولة تنجح فيها توصلك لمدينة جديدة وتعرّفك عليها. غيّر مجالاتك متى شئت من «ملفك الشخصي» 👤.</p>
    <p><b>💾 تقدّمك:</b> يُحفظ تلقائياً في Google Play Games على جوالك، فإذا غيّرت جوالك تكمل من حيث وصلت.</p>`,
    3:`<p><b>⭐⭐⭐ النجوم الثلاث:</b> أجب عن كل أسئلة الجولة صحيحة لتربح ${STAR3_COINS} عملات إضافية.</p><p><b>⚑ بلّغ عن خطأ:</b> رأيت سؤالاً فيه خطأ؟ اضغط ⚑ في زاوية السؤال وأخبرنا.</p><p><b>تريد عملات أكثر؟</b> اضغط «+» بجانب رصيدك وشاهد إعلاناً قصيراً لتربح ${AD_COINS} عملة.</p><p><b>🔥 تحدي اليوم:</b> في كل باب أسئلة جديدة كل يوم ومكافأة. داوم عليها لتكبر سلسلتك.</p><p class="small">الهمزة على الألف لا تُكتب في شبكة الكلمات: «أكل» تُكتب «اكل».</p>`};
  openModal(`<h2>طريقة اللعب <small>${pg}/3</small></h2>${P[pg]}${pg<3?`<button class="btn primary" data-howpg="${pg+1}">متابعة</button>`:`<button class="btn primary" data-close>${first?'يلّا نبدأ!':'فهمت'}</button>`}`,'info')}
function settings(){const sw=on=>`<span class="sw ${on?'on':''}"></span>`,fs=[[1,'عادي'],[1.15,'كبير'],[1.3,'كبير جداً']];
  // progress is saved automatically: in Google Play Games when the phone is signed in to it, otherwise on this phone
  const u=window.Cloud&&Cloud.user();
  const acc=`<div class="acct">💾 ${u?escH(u.name):'تقدّمك محفوظ'}<small>${u?'تقدّمك يُحفظ تلقائياً في Google Play Games':'على هذا الجوال، ويُحفظ في Google Play Games تلقائياً عند توفّره'}</small></div>`;
  openModal(`<h2>الإعدادات</h2>${acc}<div class="set"><label data-tog="sound">الأصوات ${sw(save.sound)}</label><label data-tog="haptic">الاهتزاز ${sw(save.haptic)}</label><label data-tog="remind">تذكير يومي بالهدية ${sw(save.remind)}</label></div>
  <div class="fsrow"><span>حجم الخط</span>${fs.map(([v,n])=>`<button class="fsb ${save.font===v?'on':''}" data-font="${v}">${n}</button>`).join('')}</div>
  <button class="btn" data-how>طريقة اللعب</button>
  ${Ads.privacyOptionsAvailable()?'<button class="btn" data-privacy>خيارات الخصوصية والإعلانات</button>':''}
  <button class="btn" data-reset>ابدأ من جديد</button>
  <p class="small">قائمة الكلمات الإضافية مأخوذة من مشروع FrequencyWords لـ Hermit Dave (CC BY-SA 4.0). الخطوط IBM Plex Sans Arabic وReem Kufi (OFL).</p>
  <button class="btn primary" data-close>تم</button>`,'settings')}
const escH=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* ---------- automatic saving in Google Play Games: no sign-in screen, no buttons.
   Play Games signs the phone's player in by itself when the game opens; we only check quietly and sync. ---------- */
let cloudChecking=false;
function cloudAuto(){if(!window.Cloud||cloudChecking)return;cloudChecking=true;
  Cloud.check().then(u=>{cloudChecking=false;if(u)syncNow(true)},()=>{cloudChecking=false})}
function setReminder(on,ask){if(window.Android&&Android.setReminder)try{Android.setReminder(!!on,!!ask)}catch(e){}}

/* ---------- level map (any section): one card per chapter, ten nodes on a winding path ---------- */
function renderMap(){const sec=mapSec,T=total(sec),R=reached(sec),cur=Math.min(R,T-1),chapters=Math.ceil(T/10);setBg(cur);coins(0);
  $('#map .ttl b').textContent=secName(sec);const bn=$('#mBanner');if(sec==='mix'){bn.hidden=false;bn.innerHTML=mixSel().map(id=>`<i style="background:linear-gradient(135deg,${SI[id][1]},${SI[id][2]})">${SI[id][0]} ${SI[id][3]}</i>`).join('')+'<button class="medit" data-mixedit>✏️ غيّر</button>'}else bn.hidden=true;$('#mSum').textContent=`أنهيت ${Math.min(R,T)} من ${T}`;
  const db=$('#mDaily');db.hidden=sec==='words';if(sec!=='words'){const d=dailyDone(sec);db.className='dailybtn'+(d?' done':'');db.innerHTML=d?`✅ أنجزت تحدي اليوم (${save.dq[today()][sec]}/10)`:`🔥 تحدي اليوم · 10 أسئلة جديدة <small>+${DAILY_Q_REWARD}</small>`}
  const W=Math.min(innerWidth-28,460),xs=[.5,.78,.82,.55,.22,.18,.45,.78,.8,.5],H=820,step=H/10,stars=sec==='words'?null:save.q[sec].stars;
  const curve=pts=>pts.map((p,k)=>{if(!k)return `M${p[0]} ${p[1]}`;const q=pts[k-1],my=(p[1]+q[1])/2;return `C${q[0]} ${my} ${p[0]} ${my} ${p[0]} ${p[1]}`}).join(' ');
  let html='';
  for(let c=0;c<chapters;c++){const first=c*10,n=Math.min(10,T-first),done=Math.max(0,Math.min(n,R-first)),locked=R<first;
    if(sec==='mix'){html+=countryChapter(c,first,n,done,locked,R,stars,W);continue}
    const pts=[];for(let k=0;k<n;k++)pts.push([xs[k]*W,step*(k+.5)]);const d2=done>0?curve(pts.slice(0,Math.min(n,done+1))):'';
    const nodes=pts.map((p,k)=>{const i=first+k,st=i<R?'done':i===R?'cur':'lock',sv=stars&&stars[i]?`<span class="here" style="top:auto;bottom:-24px;background:#ffb238;color:#fff">${'★'.repeat(stars[i])}</span>`:'';
      return `<button class="node ${st}" data-lvl="${i}" style="left:${p[0]}px;top:${p[1]}px" aria-label="المرحلة ${i+1}${st==='lock'?' مقفلة':''}">${st==='lock'?'🔒':(sec==='mix'&&jType(i)==='w'?'🧩':i+1)}${st==='cur'?'<span class="here">أنت هنا</span>':''}${st==='done'?sv:''}</button>`}).join('');
    html+=`<div class="chap ${locked?'locked':''}"><div class="card">${Scenes.svg(c).replace('xMidYMid slice','xMidYMax slice')}<div class="info"><b>${Scenes.name(c)}</b><small>${done}/${n}</small></div>${locked?'<span class="lockic">🔒</span>':''}</div>
      <div class="path" style="width:${W}px;margin:0 auto"><svg viewBox="0 0 ${W} ${H}"><path d="${curve(pts)}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="8" stroke-dasharray="2 16" stroke-linecap="round"/>${d2?`<path d="${d2}" fill="none" stroke="#46d388" stroke-width="8" stroke-linecap="round" opacity=".9"/>`:''}</svg>${nodes}</div></div>`}
  const list=$('#mapList');list.innerHTML=html;
  // a country the player has not been welcomed to yet (the first one, or after coming back) gets its welcome card
  if(sec==='mix'&&MAPS.length&&!journeyBusy&&R<T&&(save.cSeen||0)<=Math.floor(R/10))setTimeout(()=>{if(current()==='map'&&mapSec==='mix'&&!$('#mapCard')&&$('#modal').hidden&&!journeyBusy)countryArrive(R)},500);
  requestAnimationFrame(()=>{const n=list.querySelector('.node.cur')||[...list.querySelectorAll('.node.done')].pop();if(n)n.scrollIntoView({block:'center'})})}
/* «سين جيم» travels through Arab countries: each chapter is a country map (js/maps.js), each round a real city on it */
const countryOf=c=>MAPS[c%MAPS.length],cityOf=j=>{const m=countryOf(Math.floor(j/10));return {m,c:m.c[j%10]}};
function countryChapter(c,first,n,done,locked,R,stars,W){const m=countryOf(c),s=W/360,ox=(360-m.w)/2,X=x=>(x+ox)*s,Y=y=>y*s,H=Math.round(m.h*s);
  const pts=m.c.slice(0,n).map(p=>[X(p[1]),Y(p[2])]),line=a=>a.map((p,k)=>(k?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  const nodes=pts.map((p,k)=>{const i=first+k,st=i<R?'done':i===R?'cur':'lock',sv=stars&&stars[i]?`<span class="cst">${'★'.repeat(stars[i])}</span>`:'';
    return `<button class="node ${st}" data-lvl="${i}" style="left:${p[0]}px;top:${p[1]}px" aria-label="${m.c[k][0]}${st==='lock'?' مقفلة':''}">${st==='lock'?'':i+1}${st==='cur'?'<span class="here">أنت هنا</span>':''}${st==='done'?sv:''}<span class="cname">${m.c[k][0]}</span></button>`}).join('');
  return `<div class="chap cchap ${locked?'locked':''}"><div class="chead"><span class="cfl">${FL(flagOf(m.iso))}</span><b>${m.n}</b><small>${done}/${n}</small>${locked?'<span>🔒</span>':''}</div>
    <div class="cmap" style="width:${W}px;height:${H}px"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><clipPath id="cl${c}"><path d="${m.d}"/></clipPath></defs>
      <g transform="translate(${ox*s} 0) scale(${s})"><path d="${m.d}" class="cedge"/><g clip-path="url(#cl${c})">${flagArt(m.iso,8,8,m.w-16,m.h-16)}</g></g>
      <path d="${line(pts)}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="5" stroke-linecap="round"/><path d="${line(pts)}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4 7" stroke-linecap="round"/>${done>0?`<path d="${line(pts.slice(0,Math.min(n,done+1)))}" fill="none" stroke="#ffd23f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`:''}</svg>${nodes}</div></div>`}
/* each country map is painted with its own flag, cut to the country's shape (drawn in the map's own coordinates) */
const starP=(cx,cy,r,n,inner)=>{let d='';for(let i=0;i<n*2;i++){const a=(-90+i*180/n)*Math.PI/180,rr=i%2?r*inner:r;d+=(i?'L':'M')+(cx+rr*Math.cos(a)).toFixed(1)+' '+(cy+rr*Math.sin(a)).toFixed(1)}return d+'Z'};
const pentagram=(cx,cy,r)=>[0,2,4,1,3].map((k,i)=>{const a=(-90+k*72)*Math.PI/180;return (i?'L':'M')+(cx+r*Math.cos(a)).toFixed(1)+' '+(cy+r*Math.sin(a)).toFixed(1)}).join('')+'Z';
// a crescent: the big circle (R) minus a smaller one (r) moved right by o, opening to the right
function crescentP(cx,cy,R,r,o){const xi=(R*R-r*r+o*o)/(2*o),yi=Math.sqrt(Math.max(0,R*R-xi*xi));
  return `M${(cx+xi).toFixed(1)} ${(cy-yi).toFixed(1)}A${R} ${R} 0 1 0 ${(cx+xi).toFixed(1)} ${(cy+yi).toFixed(1)}A${r} ${r} 0 0 1 ${(cx+xi).toFixed(1)} ${(cy-yi).toFixed(1)}Z`}
const bands=(x,y,w,h,cols)=>cols.map((c,i)=>`<rect x="${x}" y="${(y+i*h/cols.length).toFixed(1)}" width="${w}" height="${(h/cols.length+.6).toFixed(1)}" fill="${c}"/>`).join('');
function flagArt(iso,x,y,w,h){const cx=x+w/2,cy=y+h/2,e=Math.min(w,h),tip=x+Math.min(w*.5,h*.55),tri=c=>`<path d="M${x} ${y}L${tip} ${cy}L${x} ${y+h}Z" fill="${c}"/>`,RWB=['#ce1126','#ffffff','#000000'];
  switch(iso){
    case 'JO':return bands(x,y,w,h,['#000000','#ffffff','#007a3d'])+tri('#ce1126')+`<path d="${starP(x+(tip-x)*.33,cy,e*.07,7,.5)}" fill="#fff"/>`;
    case 'PS':return bands(x,y,w,h,['#000000','#ffffff','#149954'])+tri('#e4312b');
    case 'SY':return bands(x,y,w,h,['#007a3d','#ffffff','#000000'])+[-1,0,1].map(k=>`<path d="${starP(cx+k*e*.2,cy,e*.07,5,.382)}" fill="#ce1126"/>`).join('');
    case 'LB':return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ed1c24"/><rect x="${x}" y="${y+h/4}" width="${w}" height="${h/2}" fill="#fff"/>`+
      `<path d="M${cx} ${cy-e*.2}L${cx+e*.08} ${cy-e*.07}L${cx+e*.04} ${cy-e*.07}L${cx+e*.13} ${cy+e*.06}L${cx+e*.06} ${cy+e*.06}L${cx+e*.16} ${cy+e*.16}L${cx-e*.16} ${cy+e*.16}L${cx-e*.06} ${cy+e*.06}L${cx-e*.13} ${cy+e*.06}L${cx-e*.04} ${cy-e*.07}L${cx-e*.08} ${cy-e*.07}Z" fill="#00a651"/><rect x="${cx-e*.02}" y="${cy+e*.16}" width="${e*.04}" height="${e*.06}" fill="#00a651"/>`;
    case 'IQ':return bands(x,y,w,h,RWB)+`<text x="${cx}" y="${cy+e*.045}" text-anchor="middle" font-size="${(e*.13).toFixed(1)}" font-weight="700" fill="#007a3d" font-family="Reem Kufi,serif">الله أكبر</text>`;
    case 'SA':return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#006c35"/><text x="${cx}" y="${cy-e*.02}" text-anchor="middle" font-size="${(e*.075).toFixed(1)}" font-weight="700" fill="#fff" font-family="Reem Kufi,serif">لا إله إلا الله محمد رسول الله</text>`+
      `<path d="M${cx-e*.3} ${cy+e*.08}L${cx+e*.26} ${cy+e*.08}L${cx+e*.3} ${cy+e*.1}L${cx-e*.3} ${cy+e*.1}Z" fill="#fff"/><rect x="${cx+e*.18}" y="${cy+e*.065}" width="${e*.015}" height="${e*.05}" fill="#fff"/>`;
    case 'EG':return bands(x,y,w,h,RWB)+`<g fill="#c09300"><path d="M${cx} ${cy-e*.11}C${cx-e*.03} ${cy-e*.11} ${cx-e*.04} ${cy-e*.07} ${cx-e*.03} ${cy-e*.05}L${cx-e*.17} ${cy-e*.09}L${cx-e*.1} ${cy+e*.06}L${cx-e*.05} ${cy+e*.04}L${cx-e*.06} ${cy+e*.11}L${cx+e*.06} ${cy+e*.11}L${cx+e*.05} ${cy+e*.04}L${cx+e*.1} ${cy+e*.06}L${cx+e*.17} ${cy-e*.09}L${cx+e*.03} ${cy-e*.05}C${cx+e*.04} ${cy-e*.07} ${cx+e*.03} ${cy-e*.11} ${cx} ${cy-e*.11}Z"/></g>`;
    case 'TN':return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#e70013"/><circle cx="${cx}" cy="${cy}" r="${e*.22}" fill="#fff"/><path d="${crescentP(cx-e*.02,cy,e*.165,e*.13,e*.045)}" fill="#e70013"/><path d="${starP(cx+e*.05,cy,e*.07,5,.382)}" fill="#e70013"/>`;
    case 'DZ':return `<rect x="${x}" y="${y}" width="${w/2}" height="${h}" fill="#006233"/><rect x="${cx}" y="${y}" width="${w/2}" height="${h}" fill="#fff"/><path d="${crescentP(cx,cy,e*.2,e*.16,e*.05)}" fill="#d21034"/><path d="${starP(cx+e*.06,cy,e*.08,5,.382)}" fill="#d21034"/>`;
    case 'MA':return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#c1272d"/><path d="${pentagram(cx,cy-e*.02,e*.17)}" fill="none" stroke="#006233" stroke-width="${(e*.025).toFixed(1)}" stroke-linejoin="miter"/>`;
    case 'AE':return bands(x+w*.25,y,w*.75,h,['#00732f','#ffffff','#000000'])+`<rect x="${x}" y="${y}" width="${w*.25}" height="${h}" fill="#ff0000"/>`;
    case 'OM':return bands(x,y,w,h,['#ffffff','#db161b','#008000'])+`<rect x="${x}" y="${y}" width="${w*.3}" height="${h}" fill="#db161b"/>`;
    case 'YE':return bands(x,y,w,h,RWB);
    default:return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f6d39a"/>`}}

/* the journey on the map: after a passed round the player goes back to the map, travels to the new city and reads about
   it; «التالي» opens the next round. After the 10th city the map moves on to the next country with a welcome card. */
function mapCard(html){let c=$('#mapCard');if(!c){c=document.createElement('div');c.id='mapCard';c.className='mapcard';$('#map').appendChild(c)}c.innerHTML=html;c.hidden=false;sfx('reveal')}
function closeMapCard(){const c=$('#mapCard');if(c)c.remove()}
let journeyBusy=false;
function journeyArrive(j){journeyBusy=true;show('map','mix');setTimeout(()=>journeyBusy=false,2500);const list=$('#mapList'),node=list.querySelector(`.node[data-lvl="${j}"]`);if(!node)return;
  const prev=list.querySelector(`.node[data-lvl="${j-1}"]`),box=node.parentElement,from=prev&&prev.parentElement===box?prev:null;
  setTimeout(()=>node.scrollIntoView({block:'center',behavior:'smooth'}),60);
  const tr=document.createElement('div');tr.className='trav';tr.textContent='🚗';const at=from||node;tr.style.left=at.style.left;tr.style.top=at.style.top;box.appendChild(tr);
  setTimeout(()=>{tr.style.left=node.style.left;tr.style.top=node.style.top},450);
  setTimeout(()=>{tr.remove();node.classList.add('arrived');const {m,c}=cityOf(j),last=j%10===9,end=j+1>=total('mix');
    mapCard(`<div class="arr-h"><span class="pin">📍</span><b>وصلت إلى ${c[0]}</b><small>${FL(flagOf(m.iso))} ${m.n}</small></div><p>${c[3]}</p>
      ${last?`<p class="arr-n">🎉 أنهيت رحلتك في ${m.n}!</p>`:''}${end?'<p class="arr-n">🏆 أنهيت الرحلة كلها!</p>':''}
      <div class="row2b">${end?'':`<button class="btn primary" data-jnext="${j}">التالي</button>`}<button class="btn" data-jclose>الخريطة</button></div>`)},from?1700:500)}
function countryArrive(j){const c=Math.floor(j/10),m=countryOf(c);save.cSeen=Math.max(save.cSeen||0,c+1);persist();
  const ch=$('#mapList').querySelectorAll('.cchap')[c];if(ch)setTimeout(()=>ch.scrollIntoView({block:'start',behavior:'smooth'}),60);
  mapCard(`<div class="arr-h arr-c"><span class="cfl big">${FL(flagOf(m.iso))}</span><b>${c?'لقد وصلت إلى':'رحلتك تبدأ من'} ${m.n}!</b></div><p>${m.i}</p>
    <p class="sub">أمامك 10 مدن: ${m.c.map(x=>x[0]).join('، ')}.</p><div class="row2b"><button class="btn primary" data-jgo="${j}">ابدأ الرحلة في ${m.n}</button><button class="btn" data-jclose>الخريطة</button></div>`)}
function openStage(i){const R=reached(mapSec);if(i>R){sfx('bad');toast(`أنهِ المرحلة ${R+1} أولاً لتفتح هذه.`);return}sfx('click');if(mapSec==='words'){JW=null;loadLevel(i)}else if(mapSec==='mix')openJ(i);else startQuiz(mapSec,i)}

/* ---------- word grid level ---------- */
let L=null,cells=null,found=null,wheelLetters=[],order=[],li=0,prog=null;
function loadLevel(i){closeModal();mapSec='words';if(i>=LV.length){openModal(`<h2>أنت بطل! 🏆</h2><p class="sub">أنهيت كل مراحل الشبكة. جرّب أبواب الأسئلة!</p><button class="btn primary" data-replay>العب مرحلة عشوائية</button><button class="btn" data-home>الرئيسية</button>`,'end');return}
  li=i;L=LV[i];setBg(i);show('game');$('#gLv').textContent=`المرحلة ${i+1}`;$('#gCh').textContent=Scenes.name(Math.floor(i/10));
  cells=new Map();found=new Set();
  L.w.forEach(([w,x,y,d],wi)=>[...w].forEach((c,k)=>{const cx=d==='h'?x-k:x,cy=d==='h'?y:y+k,key=cx+','+cy;const o=cells.get(key)||{c,x:cx,y:cy,words:[],on:false,hint:false};o.words.push(wi);cells.set(key,o)}));
  // progress inside the frontier level is saved; replaying an old level uses a throwaway record
  const cur=i===save.li&&save.cur&&save.cur.li===i?save.cur:null;
  if(cur){prog=cur;cur.found.forEach(wi=>found.add(wi));cur.hints.forEach(k=>{const c=cells.get(k);if(c){c.on=true;c.hint=true}});found.forEach(wi=>wordCells(wi).forEach(c=>{c.on=true;c.hint=false}))}
  else{prog={li:i,found:[],hints:[],bonus:[]};if(i===save.li)save.cur=prog}
  wheelLetters=[...L.l];order=wheelLetters.map((_,k)=>k);
  $('#jarN').textContent=save.bonusTotal;coins(0);hintLabels();persist();layout()}
const wordCells=wi=>{const [w,x,y,d]=L.w[wi];return [...w].map((_,k)=>cells.get((d==='h'?x-k:x)+','+(d==='h'?y:y+k)))};
function layout(){const g=$('#grid'),board=$('.board').getBoundingClientRect(),[W,H]=L.g;
  const s=Math.floor(Math.min((board.width-4)/W,(board.height-8)/H,62));g.style.width=W*s+'px';g.style.height=H*s+'px';g.dir='ltr';g.innerHTML='';
  cells.forEach(c=>{const e=document.createElement('div');e.className='cell'+(c.on?' on':'')+(c.hint&&c.on?' hint':'');e.style.cssText=`left:${c.x*s+s*.05}px;top:${c.y*s+s*.05}px;width:${s*.9}px;height:${s*.9}px;font-size:${s*.55}px`;e.innerHTML=c.on?`<span>${c.c}</span>`:'';c.el=e;g.appendChild(e)});
  drawWheel()}
function drawWheel(){const n=wheelLetters.length,size=Math.min(innerWidth-150,300,Math.max(200,innerHeight*.34));
  const wh=$('#wheel');wh.style.width=wh.style.height=size+'px';wh.querySelectorAll('.lt').forEach(e=>e.remove());
  const t=n<=4?size*.3:n<=5?size*.27:size*.23,r=size/2-t/2-8;
  order.forEach((li2,k)=>{const a=-Math.PI/2+k*2*Math.PI/n,x=size/2+Math.cos(a)*r,y=size/2+Math.sin(a)*r,e=document.createElement('div');e.className='lt';e.dataset.i=li2;
    e.style.cssText=`width:${t}px;height:${t}px;left:${x-t/2}px;top:${y-t/2}px;font-size:${t*.55}px`;e.textContent=wheelLetters[li2];e._c={x,y,r:t*.55};wh.appendChild(e)})}
window.addEventListener('resize',()=>{if(L&&current()==='game')layout()});

let sel=[],ptr=null;const wheel=$('#wheel');
function hit(px,py){for(const e of wheel.querySelectorAll('.lt')){const c=e._c;if(Math.hypot(px-c.x,py-c.y)<c.r)return e}return null}
function local(e){const r=wheel.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function drawSel(px,py){wheel.querySelectorAll('.lt').forEach(e=>e.classList.toggle('sel',sel.includes(e)));
  const pts=sel.map(e=>e._c.x+','+e._c.y);if(ptr&&px!=null)pts.push(px+','+py);
  $('#lines').innerHTML=sel.length?`<polyline points="${pts.join(' ')}" fill="none" stroke="#ff7a2f" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`:'';
  const pv=$('#pv');if(sel.length){pv.hidden=false;pv.className='w';pv.textContent=sel.map(e=>wheelLetters[+e.dataset.i]).join('')}else if(!pv._hold)pv.hidden=true}
wheel.addEventListener('pointerdown',e=>{if(modalKind)return;ac();const [x,y]=local(e),h=hit(x,y);if(!h)return;ptr=e.pointerId;sel=[h];sfx('pick',0);try{wheel.setPointerCapture(e.pointerId)}catch(_){}drawSel(x,y)});
wheel.addEventListener('pointermove',e=>{if(e.pointerId!==ptr)return;const [x,y]=local(e),h=hit(x,y);
  if(h){if(!sel.includes(h)){sel.push(h);sfx('pick',sel.length-1)}else if(sel.length>1&&sel[sel.length-2]===h){sel.pop()}}drawSel(x,y)});
const end=e=>{if(e.pointerId!==ptr)return;ptr=null;const w=sel.map(e=>wheelLetters[+e.dataset.i]).join('');sel=[];drawSel();if(w.length>=2)submit(w)};
wheel.addEventListener('pointerup',end);wheel.addEventListener('pointercancel',end);
function flashPv(w,cls,ms){const pv=$('#pv');pv.hidden=false;pv.textContent=w;pv.className='w '+cls;pv._hold=true;clearTimeout(pv._t);pv._t=setTimeout(()=>{pv._hold=false;pv.hidden=true},ms||700)}
function submit(w){const wi=L.w.findIndex(x=>x[0]===w);
  if(wi>=0){if(found.has(wi)){flashPv(w,'dup');sfx('dup');toast('وجدتها من قبل!');return}markFound(wi,true);flashPv(w,'good');sfx('good');return}
  if(w.length>=3&&BONUS.has(w)){const b=prog.bonus;if(b.includes(w)){flashPv(w,'dup');sfx('dup');toast('في الجرّة من قبل');return}
    b.push(w);save.bonusTotal++;$('#jarN').textContent=save.bonusTotal;flashPv(w,'bonus');sfx('coin');coins(BONUS_COINS,$('#tJar'));toast(`كلمة إضافية: ${w}`);persist();checkAch();return}
  flashPv(w,'bad');sfx('bad')}
function markFound(wi,anim){found.add(wi);prog.found=[...found];wordCells(wi).forEach((c,k)=>{const was=c.on;c.on=true;c.hint=false;if(c.el){c.el.className='cell on';
    if(!was||anim){c.el.innerHTML=`<span style="animation-delay:${k*.06}s">${c.c}</span>`;c.el.classList.add('flash');setTimeout(()=>c.el&&c.el.classList.remove('flash'),500)}}});
  persist();if(found.size===L.w.length)setTimeout(levelDone,700)}
function revealOne(){const pool=[];cells.forEach(c=>{if(!c.on)pool.push(c)});if(!pool.length)return false;
  let pick=null;for(let wi=0;wi<L.w.length&&!pick;wi++){if(found.has(wi))continue;pick=wordCells(wi).find(c=>!c.on)||null}
  pick=pick||pool[0];pick.on=true;pick.hint=true;pick.el.className='cell on hint';pick.el.innerHTML=`<span>${pick.c}</span>`;
  prog.hints.push(pick.x+','+pick.y);sfx('reveal');
  L.w.forEach((_,wi)=>{if(!found.has(wi)&&wordCells(wi).every(c=>c.on))markFound(wi,false)});persist();return true}
// free hints (member gifts) are spent before coins
function hintLabels(){const f=save.freeHints>0,h=$('#tHint .cost'),q=$('#l5050 i');
  if(h)h.innerHTML=f?`مجاني ×${save.freeHints}`:`<span class="coin"></span>${HINT}`;if(q)q.innerHTML=f?`مجاني ×${save.freeHints}`:`<span class="coin"></span>${COST.c5050}`}
function useFree(){if(save.freeHints>0){save.freeHints--;persist();hintLabels();return true}return false}
function hintPaid(){if(save.freeHints>0){if(revealOne())useFree();return}if(save.coins<HINT){toast(`تحتاج ${HINT} عملة. افتح المتجر لتحصل على عملات.`);sfx('bad');return}if(revealOne())coins(-HINT)}
function adFail(why,min){if(why==='cap')toast(`وصلت إلى حدّ الإعلانات. متاح بعد ${min} دقيقة.`);else if(why==='notready')toast('الإعلان غير جاهز بعد. حاول بعد قليل.')}
function hintAd(){Ads.showRewarded((ok,why,min)=>{if(ok){revealOne();toast('حرف مجاني!')}else adFail(why,min)})}
function adCoins(btn){const wasRunning=QZ&&QZ.running;if(wasRunning)pauseTimer();Ads.showRewarded((ok,why,min)=>{if(ok){coins(AD_COINS,btn);sfx('coin')}else adFail(why,min);if(wasRunning)resumeTimer()})}
function shuffle(){for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}sfx('shuf');drawWheel()}
function jar(){const b=prog.bonus;openModal(`<h2>الجرّة</h2><p class="sub">كل كلمة إضافية صحيحة تعطيك ${BONUS_COINS} عملات. مجموعك: ${save.bonusTotal} كلمة.</p>${b.length?`<div class="bonuslist">${b.map(w=>`<span>${w}</span>`).join('')}</div>`:'<p class="small">لم تجد كلمات إضافية في هذه المرحلة بعد.</p>'}<button class="btn primary" data-close>رجوع</button>`,'jar')}
function levelDone(){const first=li>=save.li;sfx('win');confetti();const earn=first?LEVEL_COINS:0;
  if(first){save.li=li+1;save.done++;save.cur=null;save.st.stages++}if(JW!=null){const P=save.q.mix;if(JW>=P.li)P.li=JW+1}persist();checkAch();const lvAt=L,num=li+1;
  // only show the result if the player is still on this level (they may have pressed back meanwhile)
  setTimeout(()=>{if(current()!=='game'||L!==lvAt)return;openModal(`<h2>${['أحسنت!','رائع!','ممتاز!','حلّيتها صح!','يا سلام!'][li%5]}</h2><div class="stars">★★★</div>
    ${earn?`<div class="reward"><span class="coin"></span>+${earn}</div>`:''}<p class="sub">${(LV[li].b||[]).length?`في هذه المرحلة ${LV[li].b.length} كلمات إضافية مخفية.`:''}</p>
    <button class="btn primary" data-next>المرحلة التالية</button><div class="row2b"><button class="btn" data-share="${encodeURIComponent(`حلّيت المرحلة ${num} من «شبكة الكلمات» في لعبة «حلّها صح!» 🧩 قدّك تلحقني؟`)}">📤 شارك</button><button class="btn" data-tomap>الخريطة</button></div>`,'done');if(earn)coins(earn)},900)}
function nextWords(){closeModal();const go=()=>{if(JW!=null)openJ(JW+1);else loadLevel(li+1)};if((JW!=null?JW:li)%10===9)Ads.afterChapter(go);else go()}
function confetti(){const c=$('#conf');c.hidden=false;c.width=innerWidth;c.height=innerHeight;const g=c.getContext('2d'),P=[];const cols=['#ff7a2f','#ffb238','#2fbf71','#4fb3e8','#e5484d','#fff'];
  for(let i=0;i<140;i++)P.push({x:innerWidth/2,y:innerHeight*.4,vx:(Math.random()-.5)*14,vy:-Math.random()*14-4,r:Math.random()*6+3,c:cols[i%6],a:Math.random()*6});
  let t=0;const step=()=>{g.clearRect(0,0,c.width,c.height);P.forEach(p=>{p.vy+=.45;p.x+=p.vx;p.y+=p.vy;p.a+=.2;g.save();g.translate(p.x,p.y);g.rotate(p.a);g.fillStyle=p.c;g.fillRect(-p.r/2,-p.r/4,p.r,p.r/2);g.restore()});if(++t<110)requestAnimationFrame(step);else c.hidden=true};step()}

/* ---------- quiz stage: 10 questions, 30 s each, pass with 7 ---------- */
let QZ=null,qTimer=null;
const sh=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function startQuiz(sec,i,daily,jj){closeModal();mapSec=sec;JW=null;
  const T=save.tries||(save.tries={}),tk=sec+':'+i,n=daily?0:(T[tk]||0);
  const st=daily?dailyQs(sec):!bank(sec)[i]?null:n>0?(sec==='mix'?ordMix(altSet(sec,i,n)):altSet(sec,i,n)):bank(sec)[i];if(!st){show('map',sec);return}
  if(!daily){T[tk]=n+1;persist()}
  QZ={sec,i,j:jj==null?null:jj,daily:!!daily,qs:(daily||sec==='mix'?st:sh(st)).map(q=>Object.assign({},q,{ord:sh(q.o.map((_,j)=>j))})),k:0,ok:0,res:[],running:false};
  setBg(daily?Math.floor(Math.random()*200):(jj==null?i:jj));show('quiz');$('#qTitle').textContent=daily?`🔥 تحدي اليوم · ${secName(sec)}`:sec==='mix'&&MAPS.length?`📍 في الطريق إلى ${cityOf(jj==null?i:jj).c[0]} · ${(jj==null?i:jj)+1}`:`${secName(sec)} · المرحلة ${(jj==null?i:jj)+1}`;
  $('#qSub').textContent=daily?'10 أسئلة جديدة اليوم':`${QZ.qs.length<=10?QZ.qs.length+' أسئلة':QZ.qs.length+' سؤالاً'} · مسموح ${mistakesTxt(mistakesOf(i,sec))} فقط`;coins(0);hintLabels();renderQ()}
// flags whose emoji is outdated on many phones are drawn from our own image (Syria: the new green flag)
const FLAG_IMG={'🇸🇾':'img/flag-sy.svg'},FL=s=>String(s).replace(/🇸🇾/g,m=>`<img class="emf" src="${FLAG_IMG[m]}" alt="">`);
function renderQ(){const q=QZ.qs[QZ.k];QZ.answered=false;$('#qInfo').hidden=true;
  $('#qDots').innerHTML=QZ.qs.map((_,k)=>`<i class="${k<QZ.k?(QZ.res[k]?'ok':'no'):k===QZ.k?'now':''}"></i>`).join('');
  $('#qCard').innerHTML=`<button class="qrep" data-report title="بلّغ عن خطأ في هذا السؤال">⚑</button>`+FL((q.flag||q.pic?`<div class="flag">${q.flag||q.pic}</div>`:'')+`<div class="q">${q.t}</div>`+(q.big?`<div class="q big">${q.big}</div>`:''));
  {const c0=(q.k||'').split(':')[0],key=SI[c0]&&c0!=='mix'?c0:(SI[QZ.sec]?QZ.sec:'mix'),si=SI[key],qz=$('#quiz'),ce=$('#qCat');qz.style.setProperty('--c1',si[1]);qz.style.setProperty('--c2',si[2]);
    if(ce.dataset.k!==key){ce.dataset.k=key;ce.classList.remove('pop');void ce.offsetWidth;ce.classList.add('pop')}ce.innerHTML=`<span>${si[0]}</span> ${si[3]}`}
  const box=$('#qOpts');box.className='qopts'+(q.fo?' flags':'');box.innerHTML=q.ord.map(j=>`<button class="opt" data-opt="${j}">${FL(q.o[j])}</button>`).join('');
  // with three options the lifeline removes one wrong answer, so its label says so
  const lt=[...$('#l5050').childNodes].find(n=>n.nodeType===3&&n.nodeValue.trim());if(lt)lt.nodeValue=q.o.length>3?'احذف اثنين':'احذف خياراً';
  ['l5050','lTime','lSkip'].forEach(id=>$('#'+id).disabled=false);startTimer(QZ.daily?25:qTime(QZ.i))}
function drawTimer(){const left=Math.max(0,QZ.left!=null&&!QZ.running?QZ.left:QZ.end-performance.now())/1000,s=Math.ceil(left);
  $('#qSec').textContent=s;$('#qArc').setAttribute('stroke-dashoffset',(131.95*(1-left/QZ.dur)).toFixed(2));$('.qtimer').classList.toggle('low',left<=10);
  if(s!==QZ.lastS){QZ.lastS=s;if(s<=5&&s>0)sfx('tick')}return left}
function startTimer(sec){stopTimer();QZ.dur=sec;QZ.end=performance.now()+sec*1000;QZ.left=null;QZ.running=true;qTimer=setInterval(()=>{if(drawTimer()<=0)answer(-1)},100);drawTimer()}
function stopTimer(){clearInterval(qTimer);qTimer=null;if(QZ)QZ.running=false}
/* «بلّغ عن خطأ»: the player picks a reason; the report goes out by e-mail (see MainActivity.sendReport) */
const REPORT_REASONS=['الجواب المعتمد خطأ','أكثر من خيار صحيح','السؤال غير واضح','خطأ إملائي أو لغوي','غير ذلك'];
let repWasRunning=false;
function reportQ(){if(!QZ||!QZ.qs[QZ.k])return;repWasRunning=QZ.running;pauseTimer();
  openModal(`<h2>بلّغ عن خطأ ⚑</h2><p class="sub">شكراً لمساعدتك! ما المشكلة في هذا السؤال؟</p>${REPORT_REASONS.map((x,j)=>`<button class="btn${j?'':' primary'}" data-rep="${j}">${x}</button>`).join('')}<button class="btn" data-repcancel>إلغاء</button>`,'report')}
function sendReport(j){const q=QZ.qs[QZ.k],plain=s=>String(s).replace(/<[^>]+>/g,'');
  const body=`بلاغ عن سؤال – لعبة «حلّها صح!»\nالباب: ${secName(QZ.sec)}${QZ.daily?' (تحدي اليوم)':` · المرحلة ${QZ.i+1}`}\nالسؤال: ${plain(q.t)} ${q.big?plain(q.big):''}\nالخيارات: ${q.o.join(' / ')}\nالجواب المعتمد: ${q.o[0]}\nسبب البلاغ: ${REPORT_REASONS[j]}\nرمز السؤال: ${QZ.sec}/${q.k}\n\nملاحظتك (اختياري):\n`;
  const subject=`بلاغ: ${REPORT_REASONS[j]} – ${secName(QZ.sec)}`;
  save.reports=(save.reports||0)+1;persist();closeModal();
  if(window.Android&&Android.sendReport)Android.sendReport(subject,body);else console.log(subject+'\n'+body);
  toast('شكراً! وصلنا بلاغك وسنراجع السؤال 🙏',2400);if(repWasRunning)resumeTimer()}
function pauseTimer(){if(!QZ||!QZ.running)return;QZ.left=QZ.end-performance.now();stopTimer()}
function resumeTimer(){if(!QZ||QZ.running||QZ.answered||QZ.left==null||current()!=='quiz')return;QZ.end=performance.now()+QZ.left;QZ.left=null;QZ.running=true;qTimer=setInterval(()=>{if(drawTimer()<=0)answer(-1)},100)}
function answer(j,skipped){if(!QZ||QZ.answered)return;QZ.answered=true;const left=Math.max(0,QZ.end-performance.now())/1000;stopTimer();
  const q=QZ.qs[QZ.k],ok=j===0||!!skipped;QZ.res.push(ok);if(ok)QZ.ok++;if(ok&&!skipped){save.st.correct++;persist()}
  document.querySelectorAll('#qOpts .opt').forEach(b=>{const v=+b.dataset.opt;if(v===0)b.classList.add('ok');else if(v===j)b.classList.add('no');b.disabled=true});
  ['l5050','lTime','lSkip'].forEach(id=>$('#'+id).disabled=true);
  // coins come per stage (LEVEL_COINS on a first pass), not per answer; more coins = watch an ad
  if(ok&&!skipped)sfx('good');else if(!ok)sfx('bad');
  // explanation: after a wrong answer the player reads at their own pace and taps «التالي»
  const info=$('#qInfo');let html='';const ans=q.fo?`<span class="fl">${q.o[0]}</span>`:q.o[0];
  if(!ok)html=`<b class="bad">${j===-1?'⏰ انتهى الوقت! ':'✗ '}الجواب الصحيح: ${ans}</b>${q.ex?`<p>${q.ex}</p>`:''}<button class="btn primary" id="qNext">التالي</button>`;
  else if(q.ex&&!skipped)html=`<b class="good">✓ صحيح!</b><p>${q.ex}</p>`;
  info.innerHTML=FL(html);info.hidden=!html;
  if(ok)setTimeout(nextQ,q.ex&&!skipped?2000:850)}
function nextQ(){if(!QZ||!QZ.answered)return;$('#qInfo').hidden=true;QZ.k++;if(QZ.k<QZ.qs.length)renderQ();else finishQuiz()}
function finishQuiz(){const {sec,i,ok,daily}=QZ,ii=QZ.j!=null?QZ.j:i,N=QZ.qs.length,need=daily?PASS:passOf(i,sec),pass=ok>=need,st=ok>=N?3:ok>=Math.min(N-1,need+1)?2:ok>=need?1:0,P=save.q[sec];
  $('#qDots').innerHTML=QZ.qs.map((_,k)=>`<i class="${QZ.res[k]?'ok':'no'}"></i>`).join('');QZ.k=QZ.qs.length;
  let bonus=0;if(ok>=N)save.st.perfect++;
  if(daily){if(!dailyDone(sec)){bonus=DAILY_Q_REWARD+ok*2;save.dq={[today()]:Object.assign({},save.dq[today()]||{},{[sec]:ok})};save.st.dailies++;
      const sk=save.dstreak;if(sk.last!==today()){sk.n=sk.last===today(-1)?sk.n+1:1;sk.last=today();sk.best=Math.max(sk.best,sk.n)}}sfx(ok>=PASS?'win':'lose');if(ok>=PASS)confetti()}
  // three stars (all 10 right) pays STAR3_COINS once per stage
  let star3=false;
  if(!daily){if(pass){if(ii>=P.li){P.li=ii+1;bonus=LEVEL_COINS;save.st.stages++}if(st===3&&(P.stars[ii]||0)<3){bonus+=STAR3_COINS;star3=true}P.stars[ii]=Math.max(P.stars[ii]||0,st);sfx('win');confetti()}else sfx('lose')}
  persist();checkAch();
  const more=!daily&&ii+1<total(sec),qzAt=QZ,shareTxt=encodeURIComponent(daily?`جبت ${ok}/10 في «تحدي اليوم» بباب «${secName(sec)}» في لعبة «حلّها صح!» 🔥 جرّب وشوف إذا بتغلبني!`:`جبت ${ok}/${N} في «${secName(sec)}» – المرحلة ${ii+1} بلعبة «حلّها صح!» 🧠 قدّك تتحداني؟`);
  setTimeout(()=>{if(current()!=='quiz'||QZ!==qzAt)return;openModal(`<h2>${daily?'تحدي اليوم 🔥':pass?['أحسنت!','رائع!','ممتاز!','حلّيتها صح!'][i%4]:'حاول مرة ثانية'}</h2>
    <div class="score">${ok} / ${N}</div>${daily?(save.dstreak.n>1?`<p class="sub">سلسلة ${save.dstreak.n} أيام متتالية 🔥</p>`:''):`<div class="stars">${pass?'★'.repeat(st)+'<span style="opacity:.25">'+'★'.repeat(3-st)+'</span>':''}</div>`}
    ${bonus?`<div class="reward"><span class="coin"></span>+${bonus}</div>`:''}${star3?`<p class="sub">⭐⭐⭐ كل الأسئلة صح! مكافأة إضافية +${STAR3_COINS}</p>`:''}<p class="sub">${!daily&&!pass?`المسموح في هذه المرحلة ${mistakesTxt(mistakesOf(i,sec))} فقط، وأخطأت في ${N-ok}. حاول مرة ثانية.`:''}</p>
    ${sec==='mix'&&pass&&!daily&&MAPS.length?`<button class="btn primary" data-jarr="${ii}">🗺️ تابع الرحلة</button>`:pass&&more?'<button class="btn primary" data-qnext>المرحلة التالية</button>':''}${daily?'':`<button class="btn ${pass?'':'primary'}" data-qretry>أعد المرحلة</button>`}
    <div class="row2b"><button class="btn" data-share="${shareTxt}">📤 شارك نتيجتك</button><button class="btn" data-tomap>الخريطة</button></div>`,'qdone');if(bonus)coins(bonus)},pass||daily?900:500)}
function lifeline(kind){if(!QZ||QZ.answered)return;const free=kind==='c5050'&&save.freeHints>0,c=COST[kind];if(!free&&save.coins<c){toast(`تحتاج ${c} عملة. افتح المتجر لتحصل على عملات.`);sfx('bad');return}
  if(kind==='c5050'){const wrong=[...document.querySelectorAll('#qOpts .opt')].filter(b=>b.dataset.opt!=='0'&&!b.classList.contains('gone'));if(wrong.length<2){toast('استعملتها في هذا السؤال');return}sh(wrong).slice(0,wrong.length-1).forEach(b=>b.classList.add('gone'));$('#l5050').disabled=true}
  if(kind==='cTime'){QZ.end+=15000;QZ.dur+=15;$('#lTime').disabled=true;toast('+15 ثانية')}
  if(kind==='cSkip'){coins(-c);sfx('reveal');answer(0,true);return}
  if(free)useFree();else coins(-c);sfx('reveal')}
function afterQuiz(go,chapterEnd){closeModal();if(chapterEnd)Ads.afterChapter(go);else go()}

/* ---------- events ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('button,label');if(!b)return;ac();
  if(b.hasAttribute('data-mixedit')){sfx('click');return mixChooser()}
  if(b.dataset.sec){sfx('click');return b.dataset.sec==='mix'&&!save.mixSecs?mixChooser():show('map',b.dataset.sec)}
  if(b.id==='bDaily')return daily();
  if(b.id==='bAch')return achievements();
  if(b.id==='bShop'||b.hasAttribute('data-shop'))return shop();
  if(b.id==='mBack'){sfx('click');return show('home')}
  if(b.id==='mDaily'){if(dailyDone(mapSec)){toast('أنجزت تحدي اليوم في هذا الباب. عُد غداً!');return}sfx('click');return startQuiz(mapSec,0,true)}
  if(b.dataset.lvl!=null)return openStage(+b.dataset.lvl);
  if(b.id==='hSet'||b.hasAttribute('data-settings'))return settings();
  if(b.hasAttribute('data-how'))return howTo(false);
  if(b.id==='gHome'){sfx('click');return show('map',JW!=null?'mix':'words')}
  if(b.id==='qBack'){sfx('click');stopTimer();return show('map',QZ?QZ.sec:mapSec)}
  if(b.id==='qNext')return nextQ();
  if(b.id==='tHint')return hintPaid();
  if(b.id==='tAdHint')return hintAd();
  if(b.id==='tShuf')return shuffle();
  if(b.id==='tJar')return jar();
  if(b.id==='l5050')return lifeline('c5050');
  if(b.id==='lTime')return lifeline('cTime');
  if(b.id==='lSkip')return lifeline('cSkip');
  if(b.dataset.opt!=null)return answer(+b.dataset.opt);
  if(b.hasAttribute('data-adcoins'))return adCoins(b);
  if(b.dataset.share)return share(decodeURIComponent(b.dataset.share));
  if(b.dataset.claim){const n=+b.dataset.claim;closeModal();coins(n,$('#bDaily'));sfx('coin');if(b.hasAttribute('data-remind')){save.remind=true;save.remindAsked=true;persist();setReminder(true,true);toast('سنذكّرك غداً 🔔')}return renderHome()}
  if(b.dataset.tog){const k=b.dataset.tog;save[k]=!save[k];persist();b.querySelector('.sw').classList.toggle('on',save[k]);if(k==='remind'){save.remindAsked=true;persist();setReminder(save.remind,save.remind)}return}
  if(b.dataset.font){save.font=+b.dataset.font;persist();applyFont();document.querySelectorAll('.fsb').forEach(x=>x.classList.toggle('on',+x.dataset.font===save.font));return}
  if(b.hasAttribute('data-privacy'))return Ads.openPrivacyOptions();
  if(b.hasAttribute('data-reset'))return openModal(`<h2>البدء من جديد؟</h2><p class="sub">سيُمسح تقدّمك في كل الأبواب وتُصفَّر العملات والإنجازات.</p><button class="btn primary" data-wipe>نعم، ابدأ من جديد</button><button class="btn" data-close>إلغاء</button>`,'confirm');
  if(b.hasAttribute('data-wipe')){const k={sound:save.sound,haptic:save.haptic,tut:true,font:save.font,remind:save.remind,remindAsked:save.remindAsked};save=Object.assign(def(),k);try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}
    // the saved copy in Play Games is replaced too (a normal sync keeps the higher progress and would bring the old one back)
    if(window.Cloud&&Cloud.user()){clearTimeout(pushT);Cloud.push(save,0).catch(()=>{})}
    closeModal();return renderHome()}
  if(b.hasAttribute('data-next'))return nextWords();
  // «سين جيم» journey on the map
  if(b.dataset.jarr!=null){const j=+b.dataset.jarr;return afterQuiz(()=>journeyArrive(j))}
  if(b.dataset.jnext!=null){const j=+b.dataset.jnext;closeMapCard();sfx('click');if(j%10===9)return Ads.afterChapter(()=>countryArrive(j+1));return openJ(j+1)}
  if(b.dataset.jgo!=null){closeMapCard();sfx('click');return openJ(+b.dataset.jgo)}
  if(b.hasAttribute('data-jclose')){closeMapCard();return}
  if(b.hasAttribute('data-qnext')){const s=QZ.sec,i=QZ.i+1,j=QZ.j;return afterQuiz(()=>j!=null?openJ(j+1):startQuiz(s,i),(j!=null?j:QZ.i)%10===9)}
  if(b.hasAttribute('data-qretry')){const s=QZ.sec,i=QZ.i,j=QZ.j;return afterQuiz(()=>j!=null?openJ(j):startQuiz(s,i))}
  if(b.hasAttribute('data-tomap')){const s=current()==='quiz'&&QZ?QZ.sec:(JW!=null?'mix':'words');return afterQuiz(()=>show('map',s))}
  if(b.hasAttribute('data-replay'))return loadLevel(Math.floor(Math.random()*LV.length));
  if(b.hasAttribute('data-home')){closeModal();return show('home')}
  // «كل الأبواب»: the player picks the sections
  if(b.dataset.mixsec){b.classList.toggle('on');return}
  if(b.hasAttribute('data-mixgo')){if(!saveFields())return;closeModal();sfx('click');return show('map','mix')}
  if(b.hasAttribute('data-profsave')){if(!saveFields())return;closeModal();sfx('click');renderHome();toast('تم حفظ مجالاتك ✓');return}
  if(b.id==='hProf'){sfx('click');return profile()}
  if(b.hasAttribute('data-howpg'))return howTo(howFirst,+b.dataset.howpg);
  if(b.hasAttribute('data-report'))return reportQ();
  if(b.dataset.rep!=null)return sendReport(+b.dataset.rep);
  if(b.hasAttribute('data-repcancel')){closeModal();if(repWasRunning)resumeTimer();return}
  if(b.hasAttribute('data-close'))return closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')window.gameBack()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseTimer();syncNow(true)}else{resumeTimer();if(window.Cloud&&!Cloud.user())cloudAuto()}});

/* ---------- android hooks ---------- */
window.gamePause=()=>pauseTimer();window.gameResume=()=>{resumeTimer();if(current()==='home')renderHome()};
window.gameBack=()=>{if($('#mapCard')&&$('#modal').hidden){closeMapCard();return true}if(!$('#modal').hidden){
    if(modalKind==='done'){nextWords();return true}if(modalKind==='qdone'){afterQuiz(()=>show('map',QZ.sec));return true}closeModal();return true}
  const c=current();if(c==='game'){show('map',JW!=null?'mix':'words');return true}if(c==='quiz'){stopTimer();show('map',QZ?QZ.sec:mapSec);return true}if(c==='map'){show('home');return true}return false};

/* ---------- tests: #check verifies word levels and quiz banks ---------- */
function check(){const out=[];let bad=0;LV.forEach((l,i)=>{const bag={};for(const c of l.l)bag[c]=(bag[c]||0)+1;const grid=new Map();const errs=[];
    l.w.forEach(([w,x,y,d])=>{const m=Object.assign({},bag);for(const c of w){if(!m[c])errs.push('cannot form '+w);m[c]--}
      [...w].forEach((c,k)=>{const key=(d==='h'?x-k:x)+','+(d==='h'?y:y+k);if(grid.has(key)&&grid.get(key)!==c)errs.push('clash '+w);grid.set(key,c);const [cx,cy]=key.split(',').map(Number);if(cx<0||cy<0||cx>=l.g[0]||cy>=l.g[1])errs.push('out '+w)})});
    if(new Set(l.w.map(x=>x[0])).size!==l.w.length)errs.push('dup word');if(errs.length){bad++;out.push((i+1)+': '+[...new Set(errs)].join(','))}});
  const qs=[];[...QSECS,'science','history','lang','culture'].forEach(id=>{const B=bank(id),more=!QSECS.includes(id);let n=0,qb=0,ex=0;B.forEach((st,si)=>st.forEach(q=>{n++;if(q.ex)ex++;const o=q.o;if(o.length<3||o.length>4||new Set(o).size!==o.length||o.some(v=>!v||!String(v).trim())){qb++;if(qb<4)out.push(`${id} s${si+1}: bad options [${o.join(' | ')}] for ${q.t}`)}}));
    if(B.some((st,si)=>st.length!==(id==='mix'?window.QuizGen.mixSize(si):10)))qb++;if(!more){const dq=dailyQs(id);if(dq.length!==10)qb++}
    // spacing: the same key may not come back within 30 questions; difficulty must rise overall
    const flat=B.flat();let near=0;flat.forEach((q,j)=>{for(let m=Math.max(0,j-30);m<j;m++)if(flat[m].k===q.k){near++;break}});
    const avg=a=>a.reduce((s,q)=>s+q.d,0)/a.length,d1=avg(B.slice(0,10).flat()),d2=avg(B.slice(-10).flat());if(d2<=d1)qb++;
    const dupT=flat.length-new Set(flat.map(q=>q.uid||(q.t+'|'+(q.big||'')+'|'+(q.flag||'')+'|'+q.o[0]))).size;
    qs.push(`${id}: ${B.length} stages, ${n} q, ${ex} explained, near-repeats ${near}, dup ${dupT}, difficulty ${d1.toFixed(2)}→${d2.toFixed(2)}${qb?', BAD '+qb:''}`);bad+=qb});
  // every pair of fields the player may choose still gives 100 full stages, with no question twice in one stage
  {let pb=0;MIXABLE.forEach((a,i)=>MIXABLE.slice(i+1).forEach(b=>{const M=window.QuizGen.mixOf([a,b]);const bad1=(st,si)=>st.length!==window.QuizGen.mixSize(si)||new Set(st.map(q=>q.uid||(q.t+'|'+(q.big||'')+'|'+q.o[0]))).size!==st.length;if(M.length!==100||M.some(bad1)){pb++;const bs=M.findIndex(bad1);out.push('mix pair short: '+a+'+'+b+' stage '+(bs+1)+' len '+(M[bs]||[]).length)}}));qs.push('mix pairs: '+(pb?'BAD '+pb:'all full'));bad+=pb}
  const verses=window.QuizGen.SURAHS.reduce((a,s)=>a+s[1],0);if(verses!==6236||window.QuizGen.SURAHS.length!==114){bad++;out.push('SURAH DATA WRONG: '+verses)}
  const unk=Object.keys(window.EXPLAIN||{}).filter(k=>![...window.TRIVIA,...window.SPORTS,...window.RELIGION].some(q=>q[0]===k));if(unk.length){bad+=unk.length;out.push('EXPLAIN keys not matching any question: '+unk.join(' | '))}
  if(window.PROVERBS.some(p=>!p[3]))out.push('proverbs without meaning: '+window.PROVERBS.filter(p=>!p[3]).length);
  return `CHECK ${bad?'FAIL '+bad:'PASS'} words=${LV.length} bonusDict=${BONUS.size}\n${qs.join('\n')}\n`+out.join('\n')}

/* ---------- test: text lint over all content ---------- */
function lint(){const out=[],qs=new Map();const add=(sec,i,s)=>out.push(`${sec}#${i+1}: ${s}`);
  const txt=(sec,i,s,role)=>{if(typeof s!=='string')return;
    if(/[A-Za-z]/.test(s)&&!/(H2O|CO2|O2|NaCl|NBA|NFL|MLB|NHL|VAR|AB|O |A |B |Love)/.test(s))add(sec,i,`Latin letters in ${role}: ${s}`);
    if(/\s{2,}/.test(s))add(sec,i,`double space in ${role}: «${s}»`);if(s!==s.trim())add(sec,i,`edge space in ${role}: «${s}»`);
    if(/\?/.test(s))add(sec,i,`ASCII ? in ${role}: ${s}`);if(/ ،|،(?=\S)/.test(s))add(sec,i,`comma spacing in ${role}: ${s}`);
    if((s.match(/«/g)||[]).length!==(s.match(/»/g)||[]).length)add(sec,i,`unbalanced «» in ${role}: ${s}`);
    if(/ىة|ةة|اا|ءء|ةا|ىا/.test(s))add(sec,i,`suspicious letters in ${role}: ${s}`)};
  [['religion',window.RELIGION],['trivia',window.TRIVIA],['sports',window.SPORTS]].forEach(([sec,arr])=>arr.forEach((q,i)=>{
    txt(sec,i,q[0],'question');q.slice(1,5).forEach(o=>txt(sec,i,o,'option'));
    if(/^(ما|من|كم|أي|في|أين|متى|كيف|على|مع|لأي|بماذا|بين|عند|إلى|بأي)/.test(q[0])&&!/؟$/.test(q[0]))add(sec,i,`question without ؟: ${q[0]}`);
    const k=q[0].replace(/\s+/g,' ');if(qs.has(k))add(sec,i,`duplicate question (also in ${qs.get(k)}): ${q[0]}`);else qs.set(k,sec+'#'+(i+1));
    if(![1,2,3].includes(q[5]))add(sec,i,'bad difficulty')}));
  Object.entries(window.MORE||{}).forEach(([sec,M])=>M.hand.forEach((q,i)=>{txt(sec,i,q[0],'question');q.slice(1,5).forEach(o=>txt(sec,i,o,'option'));if(q[6])txt(sec,i,q[6],'explain');
    if(!/؟$/.test(q[0]))add(sec,i,'question without ؟: '+q[0]);if(new Set(q.slice(1,5)).size!==4)add(sec,i,'duplicate option');
    const k=q[0].replace(/\s+/g,' ');if(qs.has(k))add(sec,i,`duplicate question (also in ${qs.get(k)}): ${q[0]}`);else qs.set(k,sec+'#'+(i+1));if(![1,2,3].includes(q[5]))add(sec,i,'bad difficulty')}));
  window.PROVERBS.forEach((p,i)=>{txt('proverbs',i,p[0],'start');txt('proverbs',i,p[1],'end');txt('proverbs',i,p[3],'meaning');const k=p[0]+' '+p[1];if(qs.has(k))add('proverbs',i,'duplicate proverb');qs.set(k,1)});
  Object.entries(window.EXPLAIN||{}).forEach(([k,v],i)=>txt('explain',i,v,'text'));
  window.COUNTRIES.forEach((c,i)=>{txt('countries',i,c[1],'name');txt('countries',i,c[2],'capital');if(!/^[A-Z]{2}$/.test(c[0]))add('countries',i,'bad ISO')});
  const names=window.COUNTRIES.map(c=>c[1]);names.forEach((n,i)=>{if(names.indexOf(n)!==i)out.push('duplicate country '+n)});
  return `LINT ${out.length?'ISSUES '+out.length:'CLEAN'}\n`+out.join('\n')}

/* ---------- test: end-to-end play-through of every section, collecting runtime errors ---------- */
async function e2e(){const errs=[],log=[];window.addEventListener('error',e=>errs.push('error: '+e.message+' @'+(e.lineno||'')));window.addEventListener('unhandledrejection',e=>errs.push('promise: '+(e.reason&&e.reason.message||e.reason)));
  const wait=ms=>new Promise(r=>setTimeout(r,ms));const click=sel=>{const b=document.querySelector(sel);if(!b)throw new Error('missing '+sel);b.click();return b};
  const next=async()=>{const n=document.querySelector('#qNext');if(n){n.click()}await wait(2100)};
  save.sound=false;save.haptic=false;save.coins=900;save.tut=true;save.remindAsked=true;
  try{
    // home: «سين جيم» and «شبكة الكلمات» only (no friend challenge); the single fields are only reached through «سين جيم»
    show('home');const hc=[...document.querySelectorAll('#secs .sec')].map(b=>b.dataset.sec||'?').join(',');if(hc!=='mix,words')errs.push('home cards '+hc);
    if(/تحدّي صديق/.test(document.body.innerHTML))errs.push('friend challenge still shown');
    for(const s of QSECS){if(s==='mix'){click('[data-sec="mix"]');if(modalKind!=='mix')errs.push('mix chooser not shown');click('[data-mixgo]')}else show('map',s);await wait(50);if(current()!=='map')errs.push(s+': map not shown');
      if(s==='mix'){const ch=document.querySelectorAll('#mapList .cchap');if(ch.length!==10||ch[0].querySelectorAll('.node').length!==10||!/الأردن/.test(ch[0].textContent)||!/إربد/.test(ch[0].textContent)||!/فلسطين/.test(ch[1].textContent)||!/المغرب/.test(ch[9].textContent))errs.push('mix: country maps wrong ('+ch.length+')')}
      click('.node.cur');await wait(50);if(current()!=='quiz')errs.push(s+': quiz not shown');
      for(let k=0;k<QZ.qs.length;k++){if(k===1){const nOpt=document.querySelectorAll('#qOpts .opt').length;click('#l5050');if(document.querySelectorAll('#qOpts .opt.gone').length!==nOpt-2)errs.push(s+': 5050 removed wrong count')}
        if(k===2){const before=QZ.end;click('#lTime');if(QZ.end-before<14000)errs.push(s+': +15s failed')}
        if(k===4&&s===QSECS[0]){const r0=save.reports||0;click('[data-report]');if(modalKind!=='report'||QZ.running)errs.push('report: modal/pause failed');
          click('[data-rep="0"]');if((save.reports||0)!==r0+1||modalKind||!QZ.running)errs.push('report: not sent or timer not resumed')}
        if(k===3){click('#lSkip');await wait(1000);continue}
        click('#qOpts .opt[data-opt="0"]');await next()}
      await wait(1000);if(modalKind!=='qdone')errs.push(s+': no result modal');if(save.q[s].li!==1)errs.push(s+': progress not saved '+save.q[s].li);
      if(!/مكافأة إضافية/.test($('#sheet').textContent))errs.push(s+': 3-star bonus not shown');
      if(s==='mix'){   // back to the map, the car drives to the city, its card, then «التالي» opens round 2
        click('[data-jarr]');await wait(2200);const mc=$('#mapCard');if(current()!=='map'||!mc||!/إربد/.test(mc.textContent)||!/عروس الشمال/.test(mc.textContent))errs.push('mix: city card on the map missing');
        if(document.querySelectorAll('#mapList .cmap svg [clip-path]').length!==10)errs.push('mix: maps not painted with flags');
        click('[data-jnext]');await wait(100);if($('#mapCard'))errs.push('mix: city card not closed')}
      else click('[data-qnext]');
      await wait(100);if(!QZ||QZ.i!==1||current()!=='quiz')errs.push(s+': next stage not opened');
      for(let k=0,N=QZ.qs.length;k<N;k++){click(`#qOpts .opt[data-opt="${k<1?0:1}"]`);await wait(100);if(k>=1&&!document.querySelector('#qInfo:not([hidden]) #qNext'))errs.push(s+': no explanation after wrong q'+k);await next()}
      await wait(700);if(save.q[s].li!==1)errs.push(s+': failed stage unlocked next');if(!/حاول/.test($('#sheet').textContent))errs.push(s+': fail text missing');
      const prevQs=new Set(QZ.qs.map(q=>q.t+'|'+q.o[0]));
      click('[data-qretry]');await wait(100);if(QZ.qs.filter(q=>prevQs.has(q.t+'|'+q.o[0])).length>2)errs.push(s+': retry repeated the same questions');QZ.end=performance.now()+50;await wait(400);if(!QZ.answered)errs.push(s+': timeout not handled');await next();
      click('#qBack');await wait(50);
      // daily challenge
      click('#mDaily');await wait(50);if(!QZ.daily)errs.push(s+': daily not started');for(let k=0;k<10;k++){click('#qOpts .opt[data-opt="0"]');await next()}
      await wait(1000);if(!dailyDone(s))errs.push(s+': daily not recorded');closeModal();show('map',s);
      if(!$('#mDaily').classList.contains('done'))errs.push(s+': daily button not marked done');
      click('#mBack');await wait(50);log.push(s+' ok')}
    if(save.dstreak.n!==1)errs.push('daily streak '+save.dstreak.n);
    for(let n=0;n<12;n++){loadLevel(n);await wait(30);submit('ززز');L.w.forEach(w=>submit(w[0]));await wait(1800);
      if(modalKind!=='done')errs.push('words L'+(n+1)+': not completed');if(save.li!==n+1)errs.push('words L'+(n+1)+': progress '+save.li);closeModal()}
    loadLevel(12);const b=LV[12].b[0];if(b){const c0=save.coins;submit(b);if(save.coins<c0+BONUS_COINS)errs.push('bonus coins not paid')}
    hintPaid();shuffle();jar();closeModal();
    const fr=save.li;loadLevel(2);L.w.forEach(w=>submit(w[0]));await wait(1800);closeModal();if(save.li!==fr)errs.push('replay changed progress');
    loadLevel(fr);L.w.forEach(w=>submit(w[0]));show('home');await wait(1800);if(!$('#modal').hidden)errs.push('result modal popped over home');
    // free-coins screen: the rewarded-ad button is the only way to add coins here
    shop();if(!document.querySelector('[data-adcoins]'))errs.push('free coins button missing');closeModal();
    loadLevel(save.li);
    share('test');if(!save.ach.sh1)errs.push('share achievement missing');
    achievements();if(document.querySelectorAll('.ach').length!==ACH.length)errs.push('achievement list');closeModal();
    settings();click('[data-font="1.3"]');if(getComputedStyle(document.documentElement).getPropertyValue('--fs').trim()!=='1.3')errs.push('font size not applied');click('[data-font="1"]');closeModal();
    show('home');daily();closeModal();window.gameBack();
    log.push('words+shop ok, achievements '+Object.keys(save.ach).length);
    // «سين جيم» with the player's own choice of fields (after the first time, the chooser opens from the profile)
    show('home');mixChooser();if(document.querySelector('[data-mixsec="words"]'))errs.push('mix: word grid still offered inside سين جيم');document.querySelectorAll('.mixc.on').forEach(x=>x.click());click('[data-mixgo]');if(modalKind!=='mix')errs.push('mix: empty choice accepted');
    click('[data-mixsec="geo"]');click('[data-mixsec="sports"]');click('[data-mixgo]');await wait(50);if(current()!=='map'||mapSec!=='mix')errs.push('mix: map not shown');
    const MB=bank('mix'),badK=MB.flat().filter(q=>!/^(geo|sports):/.test(q.k)).length,per=MB.slice(0,100).every((st,i)=>{const land=st.filter(q=>q.ty==='land').length,geo=st.filter(q=>/^geo:/.test(q.k)&&q.ty!=='land').length;return st.length===window.QuizGen.mixSize(i)&&land>=1&&land<=2&&geo>=1&&geo<=Math.ceil(st.length/2)});
    if(MB.length!==100||badK||!per)errs.push(`mix: geo+sports bank wrong (stages ${MB.length}, other ${badK}, 5/5 ${per})`);
    if((MB.extra||[]).some(q=>!/^(geo|sports):/.test(q.k)))errs.push('mix: spares from other sections');
    click('.node.cur');await wait(50);if(current()!=='quiz'||QZ.qs.some(q=>!/^(geo|sports):/.test(q.k)))errs.push('mix: quiz not from the chosen sections');click('#qBack');await wait(50);click('#mBack');
    show('map','mix');click('[data-mixedit]');if(document.querySelectorAll('.mixc.on').length!==2)errs.push('mix: choice not remembered');closeModal();
    save.mixSecs=null;log.push('mix chooser ok');
    // automatic saving on the fake Play Games: no sign-in screen or buttons anywhere; the phone's Play Games player is picked up quietly
    window.CLOUD_CONFIG.mock=true;['hilha-mock-google','hilha-mock-db','hilha-auth-v2'].forEach(k=>localStorage.removeItem(k));Cloud.signOut();
    const dbOf=uid=>(JSON.parse(localStorage.getItem('hilha-mock-db')||'{}'))[uid];
    settings();if(document.querySelector('#sheet [data-gsign],#sheet [data-logout],#sheet [data-delacc],#sheet [data-sync]'))errs.push('settings: account buttons still shown');closeModal();
    cloudAuto();await wait(300);if(Cloud.user())errs.push('cloud: signed in without a Play Games player');
    localStorage.setItem('hilha-mock-google',JSON.stringify({id:'g123',name:'لاعب <تجربة>'}));cloudAuto();await wait(400);
    const U0=Cloud.user(),U=U0&&{uid:U0.id};if(!U0||U0.id!=='g123'||!$('#modal').hidden)errs.push('cloud: automatic Play Games pick-up failed (or a screen opened)');
    if(U){if(!dbOf(U.uid)||dbOf(U.uid).q.geo.li!==save.q.geo.li)errs.push('cloud: progress not saved to Play Games');
      // the same account on another phone went further in geography; this phone is ahead in sports
      const d=JSON.parse(localStorage.getItem('hilha-mock-db')),c=d[U.uid];c.q.geo.li=save.q.geo.li+20;c.q.sports.li=0;c.coins=3;c.li=save.li+5;c.ach.zz=1;localStorage.setItem('hilha-mock-db',JSON.stringify(d));
      const sp=save.q.sports.li,co=save.coins;await syncNow();
      if(save.q.geo.li!==c.q.geo.li||save.li!==c.li)errs.push('merge: higher cloud progress not taken');if(save.q.sports.li!==sp||sp<1)errs.push('merge: higher phone progress lost');
      if(save.coins!==co)errs.push('merge: coins');if(!save.ach.zz)errs.push('merge: achievements not joined');
      const after=dbOf(U.uid);if(after.q.sports.li!==sp||after.q.geo.li!==c.q.geo.li)errs.push('merge: result not sent to the account');
      settings();if(!$('#sheet').textContent.includes('لاعب <تجربة>')||$('#sheet .acct').innerHTML.includes('<تجربة>'))errs.push('settings: player name missing or not escaped');closeModal();
      // «ابدأ من جديد» also resets the copy in Play Games, so the next sync does not bring the old progress back
      const keep=JSON.parse(JSON.stringify(save));click('#hSet');click('[data-reset]');click('[data-wipe]');await wait(300);await syncNow();
      if(save.q.geo.li!==0||save.li!==0||(dbOf(U.uid)||{}).li)errs.push('reset: old progress came back from Play Games');
      save=keep;try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}}
    window.CLOUD_CONFIG.mock=false;Cloud.signOut();['hilha-mock-google','hilha-mock-db'].forEach(k=>localStorage.removeItem(k));log.push('cloud ok')
  }catch(e){errs.push('exception: '+e.message)}
  const p=document.createElement('pre');p.id='e2e';p.textContent=`E2E ${errs.length?'FAIL '+errs.length:'PASS'}\n${log.join(', ')}\n${errs.join('\n')}`;document.body.prepend(p)}

/* ---------- boot ---------- */
applyFont();renderHome();setReminder(save.remind,false);
const H=location.hash;
if(H==='#home'){save.tut=true}
else if(H==='#shop'){save.tut=true;shop()}
else if(H==='#ach'){save.tut=true;save.st.stages=12;save.st.correct=120;checkAch();achievements()}
else if(H==='#lint'){const p=document.createElement('pre');p.id='check';p.textContent=lint();document.body.prepend(p)}
else if(H==='#e2e'){e2e()}
else if(H==='#sample'){const out=[];QSECS.forEach(id=>{const B=bank(id);[0,30,60,99].forEach(s=>B[s]&&B[s].slice(0,3).forEach(q=>out.push(`${id} م${s+1} | ${q.t} ${q.big||''} ${q.flag?'[علم]':''} | ✓${q.fo?'[علم]':q.o[0]} | ✗${q.fo?'':q.o.slice(1).join(' / ')}`)))});
  const p=document.createElement('pre');p.id='check';p.textContent=out.join('\n');document.body.prepend(p)}
else if(H==='#check'){const p=document.createElement('pre');p.id='check';p.textContent=check();document.body.prepend(p)}
else if(/^#map-\w+-\d+$/.test(H)){const [,s,n]=H.split('-');save.tut=true;if(s==='words')save.li=+n;else save.q[s].li=+n;show('map',s)}
else if(/^#qf-[A-Z]{2}-\d$/.test(H)){const [,iso,a]=H.split('-'),f=window.QuizGen.flagOf(iso);save.tut=true;
  // #qf-SY-0 shows the flag question, -1..3 also answers it, -9 shows «where is the flag of …» with flag options
  const B=bank('geo'),i=B.findIndex(st=>st.some(q=>q.flag===f||q.fo&&q.o[0]===f));startQuiz('geo',i);
  const q0=+a===9?B.flat().find(q=>q.fo&&q.o[0]===f):QZ.qs.find(q=>q.flag===f);if(q0)QZ.qs[0]=Object.assign({},q0,{ord:q0.o.map((_,j)=>j).reverse()});renderQ();if(+a&&+a<9)setTimeout(()=>answer(+a),300)}
else if(H==='#qrep'){save.tut=true;startQuiz('geo',4);setTimeout(reportQ,300)}
else if(/^#qk-\w+-\w+$/.test(H)){const [,s,f]=H.split('-'),B=bank(s),pred=f==='pic'?q=>q.pic:f==='three'?q=>q.o.length===3&&/^u/.test(q.k):q=>q.k===f,i=B.findIndex(st=>st.some(pred));
  save.tut=true;startQuiz(s,i);const q0=B[i].find(pred);QZ.qs[0]=Object.assign({},q0,{ord:q0.o.map((_,j)=>j).reverse()});renderQ()}
else if(/^#qcar-\d+$/.test(H)){const n=+H.split('-')[1],B=bank('sports'),all=B.flat().filter(q=>q.ty==='car'),q0=all[n%all.length],i=B.findIndex(st=>st.includes(q0));
  save.tut=true;startQuiz('sports',i);QZ.qs[0]=Object.assign({},q0,{ord:q0.o.map((_,j)=>j).reverse()});renderQ()}
else if(/^#q-\w+-\d+(-\d+)?$/.test(H)){const [,s,n,a]=H.split('-');save.tut=true;startQuiz(s,+n-1);if(a)setTimeout(()=>answer(+a),300)}
else{const m=/^#lv-(\d+)(?:-(\d+))?$/.exec(H);if(m){save.tut=true;loadLevel(+m[1]-1);for(let k=0;k<(+m[2]||0)&&k<L.w.length;k++)markFound(k,true)}
  // no sign-in screen: straight into the game (the first time with «طريقة اللعب»)
  else if(!save.tut){save.tut=true;persist();howTo(true)}}
if(H==='#settings'){save.tut=true;settings()}
// #arrive-N: the trip to city N on the map (N counted from 0) · #country-N: the welcome card of the country of round N
else if(/^#arrive-\d+$/.test(H)){const n=+H.split('-')[1];save.tut=true;save.mixSecs=MIXABLE.slice();save.q.mix.li=n+1;save.cSeen=99;closeModal();journeyArrive(n)}
else if(/^#country-\d+$/.test(H)){const n=+H.split('-')[1];save.tut=true;save.mixSecs=MIXABLE.slice();save.q.mix.li=n;save.cSeen=99;closeModal();journeyBusy=true;show('map','mix');journeyBusy=false;countryArrive(n)}
else if(H==='#mixchoose'){save.tut=true;mixChooser()}
// every start: quietly check Google Play Games and bring in the progress saved there (the higher progress wins)
if(H!=='#e2e')cloudAuto();
})();
