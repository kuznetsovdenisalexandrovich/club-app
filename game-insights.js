/* Deliberately separate from subscription, consent, scoring and nurture state. */
window.GameInsights=(()=>{
 const store='game-visit-v1',suffix=/__((?:ig|tg|vk|web|yt|tt|email)_[a-z0-9_-]{1,48})$/;
 let current=null,linked=null,queue=[],flight=false,timer,usedLink=false,restored=false,invitedGame='';
 const safe=fn=>(...args)=>{try{return fn(...args)}catch{}};
 const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
 const owner=()=>String(typeof telegramId==='undefined'?'':telegramId||'');
 const persist=safe(()=>sessionStorage.setItem(store,JSON.stringify({current,linked,queue:queue.slice(-120)})));
 const preview=()=>new URLSearchParams(location.search).has('view')||!!window.__adminPreview;
 const read=safe(()=>JSON.parse(sessionStorage.getItem(store)||'null'));
 const old=read();
 const refresh=performance.getEntriesByType?.('navigation')?.[0]?.type==='reload';
 const compatible=v=>v&&Date.now()-v.time<86400000&&(!v.owner||v.owner===owner());
 let sendingScore;
 async function scoreReady(){
  const visit=current;
  if(!visit||preview())return false;
  const last=visit.n;
  const pending=()=>queue.some(x=>x.sid===visit.sid&&x.event.n<=last);
  // Reuse a pending batch. Drain at most the bounded queue without replaying on failure.
  for(let i=0;i<5&&pending()&&current===visit;i++){
   const first=queue[0];
   await (sendingScore||insightsFlush());
   if(first===queue[0]&&pending())return false
  }
  return current===visit&&!pending()
 }
 function insightsFlush(urgent=false){
  clearTimeout(timer);
  if(!queue.length||flight&&!urgent||preview())return;
  const first=queue[0];
  if(first.owner&&owner()&&first.owner!==owner()){
   queue=queue.filter(x=>x.owner!==first.owner);persist();return insightsFlush()
  }
  const part=queue.filter(x=>x.sid===first.sid).slice(0,32);
  const {game,entry,source,sid,platform}=first;
  const body=JSON.stringify({game,entry,source,sid,platform,events:part.map(x=>x.event)});
  if(!urgent)flight=true;
  const retry=()=>{
   if(!urgent)flight=false;
   clearTimeout(timer);timer=setTimeout(safe(insightsFlush),12000)
  };
  const sent=fetch(API_URL+'/arcades/events',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json',...sessionHeaders()},body})
   .then(r=>{
    if(r.status>=500||r.status===429)return retry();
    queue=queue.filter(x=>!part.includes(x));persist();
    if(!urgent)flight=false;
    if(queue.length)timer=setTimeout(safe(insightsFlush),500)
   }).catch(retry);
  if(!urgent){
   sendingScore=sent;
   sent.finally(()=>{if(sendingScore===sent)sendingScore=null})
  }
  return sent
 }
 function insightsEmit(kind,data={}){
  if(!compatible(current)||preview())return;
  const v=current;
  if(!v.owner)v.owner=owner();
  const event={kind,n:++v.n,attempt:v.attempt};
  for(const name of ['hp','wave','score','level','sec'])if(Number.isFinite(data[name]))event[name]=Math.round(data[name]);
  if(data.ref)event.ref=String(data.ref).replace(/[^a-zA-Z0-9._:-]/g,'').slice(0,64);
  if(event.sec===undefined&&v.since)event.sec=Math.max(0,Math.round((Date.now()-v.since)/1000));
  queue.push({sid:v.sid,game:v.game,platform:v.platform,owner:v.owner,entry:v.entry,source:v.source,event});
  if(queue.length>120)queue.splice(1,queue.length-120);
  persist();
  if(['open','loss','leave','checkout','result','end','pass','revive','error'].includes(kind))insightsFlush();
  else if(!flight){clearTimeout(timer);timer=setTimeout(safe(insightsFlush),1600)}
 }
 function insightsLeave(game){
  if(!current||current.left||game&&current.game!==game)return;
  current.left=true;insightsEmit('leave')
 }
 function insightsOpen(game,resume=false){
  if(!/^[a-zA-Z0-9_-]{1,60}$/.test(game)||preview())return;
  if(current?.game===game&&!current.left&&compatible(current))return;
  if(resume&&compatible(current)&&current.game===game){
   current.left=false;current.lastView='';insightsEmit('back');return
  }
  if(current&&!current.left)insightsLeave();
  if(current&&current.game!==game&&!current.lastView) insightsView('game:'+game);
  const raw=appStartParamUnfiltered()||'';
  const target=String(appStartParam()||'');
  const destination=target.replace(/_(?:[0-9]+|u[0-9a-z]{8})$/,'');
  const table=game.startsWith('board_')&&!usedLink&&/^g_t[br][a-f0-9]{36}$/.test(target);
  const shared=(table&&target.startsWith('g_tr'))||(game==='invasion'||game==='plan'||game==='wolf'||game==='rodeo'||game==='tower'||game==='drive'||game==='friday')&&new RegExp('^gs?_'+game+'_l[0-9]+s[0-9]+$').test(destination)||invitedGame===game&&/^play_/.test(target);
  const link=!usedLink&&(table||shared||['g_'+game,'gs_'+game].includes(destination)||
    game.startsWith('quiz_')&&target==='kq_'+game.slice(5)||
    game==='gods'&&/^quiz(?:_|$)|^games_gods$/.test(target));
  let entry=link?(shared||/__(?:tg|vk|web)_friend$/.test(raw)?'friend':'link'):'catalog';
  const query=new URLSearchParams(location.search);
  const utm=String(query.get('utm_source')||'').toLowerCase();
  const prefix=({__proto__:null,instagram:'ig',telegram:'tg',youtube:'yt',tiktok:'tt',vk:'vk',ig:'ig',tg:'tg',web:'web',email:'email'})[utm];
  const mark=raw.match(suffix)?.[1]||(prefix?prefix+'_'+String(query.get('utm_campaign')||'game').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,46):'');
  const source=link?mark:'';
  if(link)usedLink=true;
  const platform=['tg','vk'].includes(currentPlatform())?currentPlatform():'web';
  const previous=link&&old?.linked?old.linked:old?.current;
  if(refresh&&!restored&&compatible(previous)&&previous.game===game&&previous.entry===entry&&previous.source===source&&previous.platform===platform){
   current=previous;if(link)linked=current;
   current.left=false;current.lastView='';restored=true;queue=old.queue||[];insightsEmit('back');return
  }
  restored=true;
  current={sid:id(),time:Date.now(),game,platform,entry,source,owner:owner(),n:0,attempt:0,left:false};
  if(link)linked=current;
  insightsEmit('open')
 }
 function insightsStart(game,data){
  insightsOpen(game);if(!current||current.game!==game)return;
  if(data?.ref==='resume'&&current.attempt)return insightsEmit('resume',data);
  current.attempt++;current.since=Date.now();insightsEmit('start',data)
 }
 function insightsView(name){
  if(!current||!name||name==='games')return;
  insightsLeave();if(current.lastView!==name){current.lastView=name;insightsEmit('view',{ref:name})}
 }
 function insightsTrack(name,ref){
  if(!current)return;
  if(/^(?:member_pay_click|game_wall_pay|pay_click|offer_pay|window_buy|funnel_window_buy|stop_buy)$/.test(name))insightsEmit('checkout',{ref:name});
  if(/^(?:magazine_open|digest_open|bonus_open|film_widget_open|assistant_open|feed_open)$/.test(name))insightsEmit('material',{ref:name+':'+String(ref||'').slice(0,40)});
  if(['game_share','game_result_share'].includes(name))insightsEmit('share')
 }
 function insightsBind(){
  if(!current&&!refresh&&compatible(old?.current)&&!restored&&old.current.left&&!appStartParam()){current=old.current;queue=old.queue||[];restored=true}
  if(current&&owner()&&!current.owner)insightsEmit('login')
 }
 addEventListener('online',safe(()=>insightsFlush()));
 addEventListener('pagehide',safe(()=>insightsFlush(true)));
 document.addEventListener('visibilitychange',safe(()=>{if(document.hidden)insightsFlush(true)}));
 return {scoreReady:safe(scoreReady),flushBoard:safe(()=>insightsFlush(true)),invitation:safe(data=>{invitedGame=data.kind==='gods'?'gods':data.kind==='ai'?data.game_key:'quiz_'+(data.game_key||data.quiz?.id)}),emit:safe(insightsEmit),open:safe(insightsOpen),start:safe(insightsStart),leave:safe(insightsLeave),view:safe(insightsView),track:safe(insightsTrack),bind:safe(insightsBind),
         clean:s=>/^(?:gs?_|kq_|quiz)/.test(s)?s.replace(suffix,''):s}
})();
