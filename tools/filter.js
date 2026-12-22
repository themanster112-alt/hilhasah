/* Filters the frequency list down to plain dictionary-like words: drops "ال"/conjunction prefixes and attached pronouns. */
window.filterFreq=function(curated,limit){const norm=w=>w.replace(/[أإآ]/g,'ا');
  const cur=new Set(curated);const all=window.FREQ.slice(0,limit).map(norm);const rank=new Map();all.forEach((w,i)=>{if(!rank.has(w))rank.set(w,i)});
  const has=w=>rank.has(w)||cur.has(w);
  const out=[];const seen=new Set();
  for(const w of all){if(seen.has(w))continue;seen.add(w);
    if(cur.has(w)){out.push(w);continue}
    if(w.length<3||w.length>7||!/^[ء-ي]+$/.test(w))continue;
    if(/^(ال|وال|بال|فال|كال|لل)/.test(w))continue;
    if(/(.)\1\1/.test(w))continue;
    if('وفبلكس'.includes(w[0])&&w.length>3&&has(w.slice(1)))continue;
    if(/^(لي|سي|سن|ست)/.test(w)&&has(w.slice(2)))continue;
    let bad=false;for(const s of ['هما','ها','هم','هن','كم','كن','نا','ني','ه','ك','ي']){if(w.length-s.length>=3&&w.endsWith(s)){const st=w.slice(0,-s.length);if(has(st)||(st.endsWith('ت')&&has(st.slice(0,-1)+'ة'))){bad=true;break}}}
    if(bad)continue;
    if(/(ون|ين|ات)$/.test(w)&&w.length>4&&has(w.slice(0,-2)))continue;
    out.push(w)}
  return {words:out,rank}};
