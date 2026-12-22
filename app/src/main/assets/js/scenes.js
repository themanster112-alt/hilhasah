/* Painted backgrounds: one scene per chapter of 10 levels, drawn as layered SVG silhouettes. */
(function(){
'use strict';
const S=[
 {name:'كثبان الصحراء',sky:['#ff9e5e','#ffd08a','#ffe9c2'],sun:'#fff3c4',kind:'dunes',c:['#e8a25a','#d1843f','#b8692e']},
 {name:'شاطئ البحر',sky:['#4fb3e8','#8fd3f2','#d6f1fb'],sun:'#fffbe0',kind:'sea',c:['#2d8fc4','#1f6fa3','#f2d9a6']},
 {name:'قمم الجبال',sky:['#6a7fd1','#a6b6ef','#e6ebff'],sun:'#ffffff',kind:'peaks',c:['#8b94c9','#5f679e','#3f4677']},
 {name:'بستان الزيتون',sky:['#7cc6e8','#bde6f4','#f1fbe8'],sun:'#fffbd6',kind:'hills',c:['#9cc26b','#6f9a48','#4d7433']},
 {name:'المدينة ليلاً',sky:['#1b1640','#3b2f7a','#7a5aa8'],sun:'#fff7d6',moon:true,kind:'city',c:['#2a2358','#1b1640','#120e2c']},
 {name:'وادي الثلج',sky:['#8fb3e0','#c5daf2','#f4f8ff'],sun:'#ffffff',kind:'peaks',c:['#e9f1fb','#c9d8ee','#a3b8d8']},
 {name:'الغابة الخضراء',sky:['#5fbf9a','#a3dcc0','#e6f7ec'],sun:'#fffbe0',kind:'forest',c:['#3f8f62','#2c7049','#1d5234']},
 {name:'واحة النخيل',sky:['#ff8a5b','#ffc27a','#ffe7b8'],sun:'#fff0c0',kind:'oasis',c:['#e0a060','#b97a3f','#2f6d4a']},
 {name:'شفق الشمال',sky:['#0e1a3a','#1d3a6a','#2f6d8a'],sun:'#ffffff',moon:true,kind:'aurora',c:['#1a2a4a','#122038','#0a1426']},
 {name:'ليلة مقمرة',sky:['#14123a','#2c2870','#5b4fa8'],sun:'#fff5d0',moon:true,kind:'dunes',c:['#3a3478','#2c2862','#1f1c4a']},
 {name:'حقول القمح',sky:['#ffb15e','#ffd99a','#fff2d0'],sun:'#fff6d0',kind:'hills',c:['#f0c25a','#d9a23d','#b9822b']},
 {name:'جزيرة الشعاب',sky:['#36c2d8','#89e0ea','#d8fbff'],sun:'#fffbe0',kind:'sea',c:['#18a3b8','#0f7f94','#ffe6b0']},
 {name:'غروب الوادي',sky:['#ff6b6b','#ffa36b','#ffd59e'],sun:'#fff0c0',kind:'peaks',c:['#b85a5a','#8a3f52','#5a2a45']},
 {name:'حديقة الربيع',sky:['#f6a6c8','#fcd3e3','#fff1f6'],sun:'#ffffff',kind:'forest',c:['#7cc48a','#58a66b','#3d8550']},
 {name:'السوق القديم',sky:['#f0a040','#f6c870','#fbe6b8'],sun:'#fff1c8',kind:'city',c:['#c78a4a','#a36a35','#7a4e27']},
 {name:'البحيرة الهادئة',sky:['#8ec5ff','#c4e2ff','#eef7ff'],sun:'#ffffff',kind:'sea',c:['#5a9fd6','#3f80b8','#6fae6a']},
 {name:'جبل النجوم',sky:['#0b1030','#1d2560','#3a3f8f'],sun:'#fff6d6',moon:true,kind:'peaks',c:['#2a2f6a','#1c2050','#11143a']},
 {name:'مزرعة التفاح',sky:['#9fdcf5','#cdeefa','#f7fdff'],sun:'#fffbe0',kind:'hills',c:['#8cc76a','#62a04a','#3e7a33']},
 {name:'الواحة ليلاً',sky:['#2a1a4a','#5a2f6a','#a0507a'],sun:'#fff1d0',moon:true,kind:'oasis',c:['#5a3a6a','#3a2550','#1a2f3a']},
 {name:'قمة الحلم',sky:['#ffc3a0','#ffafbd','#f8e1ff'],sun:'#ffffff',kind:'aurora',c:['#b98ad6','#8f63b8','#6a4594']}];
const wave=(y,amp,n,seed,W=400,H=800)=>{let d=`M0 ${H} L0 ${y}`;for(let i=0;i<=n;i++){const x=i/n*W,yy=y+Math.sin(i*1.7+seed)*amp+Math.sin(i*.6+seed*2)*amp*.6;d+=` L${x.toFixed(1)} ${yy.toFixed(1)}`}return d+` L${W} ${H}Z`};
const peaks=(y,h,n,seed,W=400,H=800)=>{let d=`M0 ${H} L0 ${y}`;for(let i=0;i<n;i++){const x0=i/n*W,x1=(i+.5)/n*W,x2=(i+1)/n*W,ph=h*(.6+.4*Math.abs(Math.sin(i*2.1+seed)));d+=` L${x1.toFixed(1)} ${(y-ph).toFixed(1)} L${x2.toFixed(1)} ${y}`}return d+` L${W} ${H}Z`};
function palm(x,y,s,c){return `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M-3 0 Q2 -60 -2 -120 L4 -120 Q8 -60 3 0Z"/>${[0,1,2,3,4,5].map(i=>`<path d="M0 -120 Q${-40+i*16} ${-150+Math.abs(i-2.5)*6} ${-60+i*24} ${-100+Math.abs(i-2.5)*8} Q${-30+i*12} ${-128} 0 -118Z"/>`).join('')}</g>`}
function tree(x,y,s,c){return `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><rect x="-4" y="-30" width="8" height="30"/><path d="M0 -130 L-34 -60 L-18 -62 L-40 -20 L40 -20 L18 -62 L34 -60Z"/></g>`}
function city(y,c,seed,lit){let s='';let x=0,i=0;while(x<400){const w=26+((i*37+seed)%30),h=60+((i*53+seed*7)%140);s+=`<rect x="${x}" y="${y-h}" width="${w}" height="${h+400}" fill="${c}"/>`;
  if(lit)for(let wy=y-h+10;wy<y-6;wy+=16)for(let wx=x+5;wx<x+w-6;wx+=10)if(((wx*13+wy*7+seed)%5)===0)s+=`<rect x="${wx}" y="${wy}" width="4" height="6" fill="#ffd982" opacity=".85"/>`;x+=w+2;i++}return s}
window.Scenes={count:S.length,name:i=>S[i%S.length].name,
 svg:function(i){const t=S[i%S.length];const id='g'+i;let L='';
  const sky=`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.sky[0]}"/><stop offset=".55" stop-color="${t.sky[1]}"/><stop offset="1" stop-color="${t.sky[2]}"/></linearGradient>
   <radialGradient id="${id}s"><stop offset="0" stop-color="${t.sun}"/><stop offset=".35" stop-color="${t.sun}" stop-opacity=".9"/><stop offset="1" stop-color="${t.sun}" stop-opacity="0"/></radialGradient></defs>
   <rect width="400" height="800" fill="url(#${id})"/>`;
  let stars='';if(t.moon)for(let k=0;k<70;k++){const x=(k*97)%400,y=(k*53)%420;stars+=`<circle cx="${x}" cy="${y}" r="${(k%3)*.5+.6}" fill="#fff" opacity="${.4+(k%4)*.15}"/>`}
  const sun=t.moon?`<circle cx="300" cy="130" r="80" fill="url(#${id}s)" opacity=".5"/><circle cx="300" cy="130" r="30" fill="${t.sun}"/><circle cx="314" cy="122" r="27" fill="${t.sky[0]}"/>`:`<circle cx="290" cy="170" r="140" fill="url(#${id}s)" opacity=".7"/><circle cx="290" cy="170" r="44" fill="${t.sun}"/>`;
  if(t.kind==='dunes')L=`<path d="${wave(560,22,8,i)}" fill="${t.c[0]}"/><path d="${wave(640,28,6,i+2)}" fill="${t.c[1]}"/><path d="${wave(720,20,5,i+4)}" fill="${t.c[2]}"/>`;
  if(t.kind==='sea')L=`<path d="${wave(540,6,20,i)}" fill="${t.c[0]}"/><path d="${wave(600,8,16,i+1)}" fill="${t.c[1]}" opacity=".9"/><path d="${wave(700,26,5,i+3)}" fill="${t.c[2]}"/>`;
  if(t.kind==='peaks')L=`<path d="${peaks(560,200,4,i)}" fill="${t.c[0]}"/><path d="${peaks(640,150,5,i+1)}" fill="${t.c[1]}"/><path d="${wave(730,14,6,i+2)}" fill="${t.c[2]}"/>`;
  if(t.kind==='hills')L=`<path d="${wave(560,30,4,i)}" fill="${t.c[0]}"/><path d="${wave(640,34,4,i+2)}" fill="${t.c[1]}"/>${[40,110,320,370].map((x,k)=>`<g fill="${t.c[2]}"><rect x="${x-3}" y="${650-k*6}" width="6" height="40"/><circle cx="${x}" cy="${640-k*6}" r="${22+k*2}"/></g>`).join('')}<path d="${wave(730,16,5,i+5)}" fill="${t.c[2]}"/>`;
  if(t.kind==='city')L=`${city(600,t.c[0],i*3,t.moon)}${city(680,t.c[1],i*5+11,t.moon)}<rect y="740" width="400" height="60" fill="${t.c[2]}"/>`;
  if(t.kind==='forest')L=`<path d="${wave(600,20,5,i)}" fill="${t.c[0]}"/>${[20,70,120,250,300,360].map((x,k)=>tree(x,640+(k%2)*20,.9+(k%3)*.2,t.c[1])).join('')}<path d="${wave(730,14,6,i+3)}" fill="${t.c[2]}"/>`;
  if(t.kind==='oasis')L=`<path d="${wave(600,18,6,i)}" fill="${t.c[0]}"/>${palm(60,690,1.1,t.c[2])}${palm(340,700,1.25,t.c[2])}${palm(290,720,.8,t.c[2])}<path d="${wave(730,16,6,i+2)}" fill="${t.c[1]}"/>`;
  if(t.kind==='aurora')L=`<path d="M0 260 C100 160 200 320 400 200 L400 260 C220 380 120 220 0 330Z" fill="#6bffc9" opacity=".22"/><path d="M0 330 C140 230 260 380 400 290 L400 330 C260 420 120 300 0 390Z" fill="#8f7bff" opacity=".2"/><path d="${peaks(620,170,4,i)}" fill="${t.c[0]}"/><path d="${wave(720,18,6,i+2)}" fill="${t.c[1]}"/>`;
  return `<svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${sky}${stars}${sun}${L}<rect width="400" height="800" fill="#000" opacity=".08"/></svg>`}};
})();
