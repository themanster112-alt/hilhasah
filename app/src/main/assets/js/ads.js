/* Ad rules. Rewarded: player-initiated, at most 5 in any rolling hour. Interstitial: display-only unit (set in AdMob),
   shown only when the player finishes a whole chapter (a country on the map) and moves on, never within 3 minutes of another ad. */
(function(){
'use strict';
const KEY='hilha-ads-v1',HOUR=3600e3,REWARDED_PER_HOUR=5,GAP=180e3;
let st={rewarded:[],lastAny:0};try{Object.assign(st,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const native=()=>window.Android&&typeof Android.showRewarded==='function';
let rewardCb=null,interCb=null;

function recent(){const now=Date.now();st.rewarded=st.rewarded.filter(t=>now-t<HOUR);return st.rewarded}
window.Ads={
  /* {ok:true} or {ok:false, minutes:n} until the oldest of the last 5 ads leaves the hour window */
  rewardedStatus(){const r=recent();if(r.length<REWARDED_PER_HOUR)return {ok:true,left:REWARDED_PER_HOUR-r.length};const wait=HOUR-(Date.now()-Math.min(...r));return {ok:false,minutes:Math.max(1,Math.ceil(wait/60e3))}},
  showRewarded(cb){const s=this.rewardedStatus();if(!s.ok){cb(false,'cap',s.minutes);return}
    if(native()){if(Android.isRewardedReady&&!Android.isRewardedReady()){cb(false,'notready');return}rewardCb=cb;Android.showRewarded();return}
    fakeAd('إعلان بمكافأة (تجريبي)',3,ok=>{if(ok){st.rewarded.push(Date.now());st.lastAny=Date.now();save()}cb(ok)})},
  /* called when the player finishes a whole chapter (10 rounds / a country) and moves on; runs cb when they may continue */
  afterChapter(cb){const now=Date.now();if(now-st.lastAny<GAP){cb();return}
    const done=()=>{st.lastAny=Date.now();save();cb()};
    if(native()){if(Android.isInterstitialReady&&!Android.isInterstitialReady()){cb();return}interCb=done;Android.showInterstitial();return}
    fakeAd('إعلان بين الدول (تجريبي)',2,done)},
  privacyOptionsAvailable(){return !!(window.Android&&Android.privacyOptionsRequired&&Android.privacyOptionsRequired())},
  openPrivacyOptions(){if(window.Android&&Android.showPrivacyOptions)Android.showPrivacyOptions()}};
// native callbacks
window.onRewardedResult=function(granted){if(granted){st.rewarded.push(Date.now());st.lastAny=Date.now();save()}const cb=rewardCb;rewardCb=null;cb&&cb(!!granted)};
window.onInterstitialClosed=function(){const cb=interCb;interCb=null;cb&&cb()};
// browser stand-in so the flow can be tested without the SDK
function fakeAd(label,secs,cb){const el=document.getElementById('fakead');el.hidden=false;let n=secs;
  const draw=()=>{el.innerHTML=`<p style="opacity:.7">${label}</p><h2 style="font-size:28px">مساحة إعلانية</h2><p>${n>0?`يمكنك الإغلاق بعد ${n}`:''}</p>${n<=0?'<button id="fakeClose" style="background:#fff;color:#111;border-radius:12px;padding:10px 22px;font-weight:700">إغلاق ✕</button>':''}`;
    const b=document.getElementById('fakeClose');if(b)b.onclick=()=>{el.hidden=true;cb(true)}};
  draw();const t=setInterval(()=>{n--;draw();if(n<=0)clearInterval(t)},1000)}
})();
