/* Player accounts for «حلّها صح!»: sign in with the phone's Google account through Google Play Games Services,
   and keep the progress in Play Games «Saved Games» (stored by Google with the player's account).
   No server of our own, no passwords. The native side lives in MainActivity (Android.games*).
   window.CLOUD_CONFIG.mock = true swaps Google for a local fake (used by the automatic tests). */
(function(){
'use strict';
const CFG=window.CLOUD_CONFIG||(window.CLOUD_CONFIG={}),AUTH_KEY='hilha-auth-v2';
const ls={get:k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
let auth=ls.get(AUTH_KEY);
const MSG={OFF:'الدخول بحساب Google غير مفعّل بعد. العب كضيف الآن، وتقدّمك محفوظ على جوالك.',
  SIGNIN:'ما قدرنا نسجّل دخولك بحساب Google. تأكد من الإنترنت وجرّب مرة ثانية.',
  SYNC:'ما قدرنا نزامن تقدّمك الآن. سنحاول مرة ثانية تلقائياً.'};
const fail=c=>{const e=new Error(MSG[c]||c);e.code=c;return e};

/* ---------- Google Play Games (native bridge, answers through window.__gcb) ---------- */
const cbs={};let seq=0;
window.__gcb=(id,ok,data)=>{const f=cbs[id];delete cbs[id];if(f)f(!!ok,data)};
const call=(fn,...a)=>new Promise(res=>{const id='g'+(++seq);cbs[id]=(ok,d)=>res({ok,d});
  try{Android[fn](id,...a)}catch(e){delete cbs[id];res({ok:false})}});
const hasNative=()=>{try{return !!(window.Android&&Android.gamesEnabled&&Android.gamesEnabled())}catch(e){return false}};
const parse=s=>{try{return s?JSON.parse(s):null}catch(e){return null}};
const real={
  async signIn(){const r=await call('gamesSignIn');if(!r.ok)throw fail('SIGNIN');return parse(r.d)},
  async check(){const r=await call('gamesCheck');return r.ok?parse(r.d):null},
  async pull(){const r=await call('gamesLoad');if(!r.ok)throw fail('SYNC');return parse(r.d)},
  async push(data,progress){const r=await call('gamesSave',JSON.stringify(data),Math.max(0,Math.floor(progress||0)));if(!r.ok)throw fail('SYNC')},
  async remove(){const r=await call('gamesDelete');if(!r.ok)throw fail('SYNC')}};

/* ---------- fake Google for tests: hilha-mock-google = the account on this "phone", hilha-mock-db = saved games ---------- */
const MG='hilha-mock-google',MD='hilha-mock-db';
const mock={
  async signIn(){const g=ls.get(MG);if(!g)throw fail('SIGNIN');return g},
  async check(){return ls.get(MG)},
  async pull(){return (ls.get(MD)||{})[auth.id]||null},
  async push(data){const d=ls.get(MD)||{};d[auth.id]=JSON.parse(JSON.stringify(data));ls.set(MD,d)},
  async remove(){const d=ls.get(MD)||{};delete d[auth.id];ls.set(MD,d)}};
const S=()=>CFG.mock?mock:real;
const configured=()=>!!(CFG.mock||hasNative());
const keep=p=>{auth=p&&p.id?{id:p.id,name:p.name||'لاعب Google'}:null;if(auth)ls.set(AUTH_KEY,auth);return auth};

window.Cloud={
  configured,
  user:()=>auth?{id:auth.id,name:auth.name}:null,
  // the player taps «الدخول بحساب Google»
  async signIn(){if(!configured())throw fail('OFF');const p=keep(await S().signIn());if(!p)throw fail('SIGNIN');return p},
  // silent check at start (Play Games signs the player in automatically on a phone they used before)
  async check(){if(!configured())return null;try{const p=await S().check();if(p&&p.id)keep(p);return this.user()}catch(e){return this.user()}},
  // Play Games has no sign-out: this only stops syncing on this phone
  signOut(){auth=null;ls.del(AUTH_KEY)},
  async pull(){if(!auth)return null;return S().pull()},
  async push(data,progress){if(!auth)return;await S().push(data,progress)},
  async deleteAccount(){if(!auth)return;await S().remove();this.signOut()}};
})();
