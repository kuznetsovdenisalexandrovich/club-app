/* Resume metadata only. Existing content routes remain the access authority. */
(function(root){
 'use strict';
 const kinds=new Set(['audio','lecture','insights','magazine','digest','personal_digest','bonus','meeting','game','learning']);
 let items=[],owner='',dirty=new Map(),timer=null,flight=null,loaded='',lastRead=0,listSignature='';
 const readers=new Set();
 const key=x=>[x.kind,x.id,x.platform||''].join('|');
 function identity(){return typeof telegramId!=='undefined'&&telegramId?String(telegramId):'guest';}
 function storageKey(){return 'club_material_history_v1:'+owner;}
 function valid(x){return x&&kinds.has(x.kind)&&typeof x.id==='string'&&/^[A-Za-z0-9_.:-]{1,180}$/.test(x.id)&&Number.isFinite(x.at)&&x.at>0;}
 function merge(a,b){const map=new Map();for(const x of [...a,...b])if(valid(x)&&(!map.has(key(x))||map.get(key(x)).at<x.at))map.set(key(x),x);return [...map.values()].sort((a,b)=>b.at-a.at).slice(0,30);}
 function save(){try{localStorage.setItem(storageKey(),JSON.stringify(items));}catch(e){}}
 function useOwner(){const next=identity();if(next===owner)return;owner=next;dirty=new Map();clearTimeout(timer);timer=null;loaded='';listSignature='';items=[];try{items=merge([],JSON.parse(localStorage.getItem(storageKey())||'[]'));for(const x of items)dirty.set(key(x),x);}catch(e){} }
 function get(kind,id,platform=''){useOwner();return items.find(x=>key(x)===key({kind,id:String(id),platform}));}
 function remember(kind,id,title,extra={}){
  useOwner();id=String(id||'');if(!kinds.has(kind)||!id)return;
  const platform=extra.platform||'',old=get(kind,id,platform);
  const item={kind,id,title:String(title||old?.title||'Материал').slice(0,300),platform,position:old?.position||0,duration:old?.duration||0,completed:false,...extra,at:Math.max(Date.now(),(old?.at||0)+1)};
  for(const field of ['position','duration'])item[field]=Number.isFinite(Number(item[field]))?Math.max(0,Math.min(10000000,Number(item[field]))):0;
  if(!valid(item))return;
  items=merge(items,[item]);dirty.set(key(item),item);save();render();schedule();
 }
 function media(kind,id,title,event){
  if(event.method==='loaded'||!Number.isFinite(event.time))return;
  const old=get(kind,id);
  if(event.method==='time'&&old&&Date.now()-old.at<10000)return;
  if(event.method!=='play'&&event.time<=0)return;
  const completed=event.method==='stop'||!!(old?.completed&&event.duration>0&&event.time>=event.duration-1);
  remember(kind,id,title,{position:event.time,duration:event.duration,completed});
 }
 function schedule(){if(owner==='guest'||timer)return;timer=setTimeout(()=>{timer=null;flush();},6000);}
 async function flush(){
  useOwner();if(owner==='guest'||!dirty.size||flight)return;
  const currentOwner=owner,batch=[...dirty.values()].sort((a,b)=>b.at-a.at).slice(0,30);
  flight=(async()=>{try{
   const d=await apiRequest(API_URL+'/material-history',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:batch}),keepalive:true},6000);
   if(identity()!==currentOwner)return;
   for(const x of batch)if(dirty.get(key(x))?.at===x.at)dirty.delete(key(x));
   items=merge(items,d.items||[]);save();render();
  }catch(e){/* Keep local progress; retry only on a later action or online. */}finally{flight=null;}})();
  return flight;
 }
 async function sync(){
  useOwner();const currentOwner=owner;
  if(owner==='guest'||(loaded===owner&&Date.now()-lastRead<60000)){render();return;}
  loaded=owner;lastRead=Date.now();
  try{const d=await apiRequest(API_URL+'/material-history',{},5000);if(identity()!==currentOwner)return;items=merge(items,d.items||[]);save();render();if(dirty.size)flush();}
  catch(e){loaded='';}
 }
 function available(){
  useOwner();
  // Храним позиции разных вёрсток отдельно, показываем последний формат выпуска.
  const magazines=new Set();
  return items.filter(x=>{
   if(x.kind==='magazine'){
    if(magazines.has(x.id))return false;
    magazines.add(x.id);
   }
   return !x.completed&&(x.kind!=='game'||Date.now()-x.at<86400000);
  });
 }
 const labels={audio:'Продолжить слушать',lecture:'Открывал в',insights:'Продолжить выжимку',magazine:'Продолжить журнал',digest:'Продолжить дайджест',personal_digest:'Продолжить дайджест',bonus:'Продолжить видео',meeting:'Продолжить запись',game:'Продолжить игру',learning:'Продолжить видео'};
 function label(x){let s=labels[x.kind];if(x.kind==='lecture')return s+' '+(x.platform==='vk'?'VK':'Telegram');if(x.position>0&&['audio','bonus','meeting','learning'].includes(x.kind)){const sec=Math.floor(x.position);s+=' · '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}return s;}
 function render(){
  useOwner();
  if(typeof refreshStreamTiles==='function')refreshStreamTiles(items);
  const recent=available(),x=recent[0],title=document.getElementById('continue-title'),kicker=document.getElementById('continue-kicker');if(!title||!kicker)return false;
  if(!x){if(!items.length)return false;title.textContent='Выбрать следующий материал';kicker.textContent='Библиотека';document.getElementById('continue-recent')?.replaceChildren();if(document.getElementById('continue-recent'))document.getElementById('continue-recent').hidden=true;listSignature='';const bar=document.getElementById('continue-progress-wrap');if(bar)bar.style.display='none';return true;}
  title.textContent=x.title;kicker.textContent=label(x);
  const block=title.closest('[data-block="continue"]');if(block){block.hidden=false;block.style.setProperty('display','block','important');}
  const wrap=document.getElementById('continue-progress-wrap'),bar=document.getElementById('continue-progress-bar');
  const measurable=x.duration>0&&x.kind!=='lecture';if(wrap)wrap.style.display=measurable?'':'none';if(bar)bar.style.width=(measurable?Math.min(100,100*x.position/x.duration):0)+'%';
  let list=document.getElementById('continue-recent');
  if(!list&&block){list=document.createElement('details');list.id='continue-recent';list.onclick=e=>{e.stopPropagation();root.hideOnbHelp?.();};
   list.ontoggle=()=>{
    if(!list.open){if(opening?.row)cancelPending();return;}
    const nav=document.getElementById('tabbar');
    if(!nav?.offsetHeight||!list.offsetHeight)return;
    const bounds=list.getBoundingClientRect();
    const delta=bounds.bottom+18-nav.getBoundingClientRect().top;
    const top=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top'))||0;
    const shift=Math.min(delta,bounds.top-top-16);
    if(shift>0)root.scrollBy({top:shift,behavior:root.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   };
   block.querySelector('.continue-panel').append(list);}
  const signature=JSON.stringify(recent.slice(1,3));
  if(list&&signature!==listSignature){
   // The selected row moves to the main card when the reader opens.
   const restoreFocus=list.open&&list.contains(document.activeElement);
   listSignature=signature;list.replaceChildren();list.hidden=recent.length<2;
   const summary=document.createElement('summary');summary.textContent='И остальное…';list.append(summary);
   for(const item of recent.slice(1,3)){
    const b=document.createElement('button');b.type='button';b.className='material-history-recent';
    b.textContent=label(item)+' · '+item.title;b.onclick=()=>open(item,b);list.append(b);
   }
   if(restoreFocus&&!list.hidden)summary.focus({preventScroll:true});
   if(list.open&&opening?.kind==='magazine')requestAnimationFrame(()=>{if(list.open&&list.offsetWidth)list.ontoggle();});
  }
  return true;
 }
 let opening=null,serial=0;
 function cancelPending(){
  serial++;
  finishPending();
 }
 function finishPending(){
  if(!opening)return;
  const pending=opening;
  opening=null;
  clearTimeout(pending.timer);
  if(pending.row&&pending.caption)pending.row.textContent=pending.caption;
  if(pending.message&&document.getElementById('continue-kicker')?.textContent===pending.message)render();
 }
 async function open(item,row){
  item=item||available()[0];if(!item)return false;
  const request={key:key(item),kind:item.kind,owner:identity()};
  if(opening?.key===request.key&&opening.owner===request.owner)return;
  cancelPending();
  opening=request;
  const id=serial;
  const lesson=['audio','lecture','insights'].includes(item.kind);
  const current=()=>serial===id&&identity()===request.owner&&
   (!lesson||((!row||document.getElementById('continue-recent')?.open)&&
    (typeof appBackLayer!=='function'||!appBackLayer())));
  root.hideOnbHelp?.();
  if(lesson||item.kind==='magazine'||item.kind==='learning'||(item.kind==='game'&&!row)){
   request.row=row;
   request.timer=setTimeout(()=>{
    if(!current()||opening!==request)return;
    const message={game:'Открываю игру…',learning:'Открываю видео…',magazine:'Открываю выпуск…',
     lecture:'Открываю запись…',audio:'Открываю аудио…',insights:'Открываю выжимку…'}[item.kind];
    if(row){
     request.caption=row.textContent;
     row.textContent=(lesson?'Открываю… ':message+' · ')+item.title;
    }else{
     const kicker=document.getElementById('continue-kicker');
     if(kicker&&request.key===key(available()[0]||{})){
      request.message=message;
      kicker.textContent=message;
     }
    }
   },500);
  }
  try{
   const x={...item};
   if(x.kind==='insights'){
    await openLectureByKey(x.id,'resume-insights',undefined,current);
   }else if(['audio','lecture'].includes(x.kind)){
    const l=await apiRequest(API_URL+'/lectures/'+encodeURIComponent(x.id),{},8000);
    if(!current())return false;
    if(!l?.slug||l.slug!==x.id)throw Error('Missing lecture');
    if(x.kind==='lecture'){
     if(!lectureRecordingAccess(l)){openLectureAsGuest(l);return true;}
     remember('lecture',x.id,l.title,{platform:x.platform});
     if(x.platform==='vk'&&l.link_vk)openUrl(l.link_vk);else openLectureByPlatform(l);
    }else if(x.kind==='audio'){
     plPendingSeek={slug:l.slug,sec:x.completed?0:x.position};playOneLecture(l);
    }
   }else if(x.kind==='magazine'){await resumeMagazineIssue(x,current);}
   else if(x.kind==='digest')await openDigest(x.id);
   else if(x.kind==='personal_digest'){const [start,end]=x.id.split(':');await openPersonalDigest(start,end);}
   else if(x.kind==='meeting')await openMeetingRecording(Number(x.id));
   else if(x.kind==='bonus')await resumeBonusVideo(x.id);
   else if(x.kind==='game'){
    if(x.platform)return false;
    await ggContinueHistory(x,current);
   }else if(x.kind==='learning'){await QuizRecommendations.resume(x.id,current);}
   return true;
  }catch(e){
   if(current())showToast(item.kind==='game'?'Не удалось открыть партию. Попробуй ещё раз.':'Не удалось открыть материал. Попробуй ещё раз.','above-tabs');
   return true;
  }
  finally{
   if(opening===request){
    if(lesson)finishPending();
    else if(item.kind==='game'||item.kind==='magazine'||item.kind==='learning')cancelPending();
    else opening=null;
   }
  }
 }
 function watchScroll(kind,id,title,element){
  if(!element)return;
  stopScroll(element);
  // Finish any pending scroll before a nested reader becomes the latest material.
  for(const savePosition of readers)savePosition();
  const account=identity(),position=get(kind,id)?.position||0;
  let delay=null,active=true,restored=false,last=position;
  const current=()=>active&&identity()===account;
  remember(kind,id,title,{position});
  requestAnimationFrame(()=>{
   if(!current())return;
   element.scrollTop=position;
   last=element.scrollTop;
   restored=true;
  });
  const capture=()=>{
   clearTimeout(delay);delay=null;
   // Back and pagehide are not reading activity. Don't reorder an unchanged parent.
   if(!current()||!restored||element.scrollTop===last)return;
   last=element.scrollTop;
   remember(kind,id,title,{position:last,duration:Math.max(0,element.scrollHeight-element.clientHeight)});
  };
  const onScroll=()=>{clearTimeout(delay);delay=setTimeout(capture,500);};
  const target=element.ownerDocument?.scrollingElement===element?element.ownerDocument:element;
  target.addEventListener('scroll',onScroll,{passive:true});readers.add(capture);
  element._resumeCleanup=()=>{capture();active=false;readers.delete(capture);target.removeEventListener('scroll',onScroll);delete element._resumeCleanup;};
 }
 function stopScroll(element){element?._resumeCleanup?.();}
 function attachAudio(node,lecture){
  if(!lecture.slug)return ()=>{};
  const saved=get('audio',lecture.slug),controller=new AbortController();
  const capture=method=>{if(node.currentTime>0||method==='play')media('audio',lecture.slug,lecture.title,{method,time:node.currentTime,duration:node.duration});};
  node.addEventListener('loadedmetadata',()=>{if(saved?.position&&!saved.completed&&Number.isFinite(node.duration))node.currentTime=Math.min(saved.position,Math.max(0,node.duration-1));},{once:true,signal:controller.signal});
  for(const event of ['playing','pause','timeupdate'])node.addEventListener(event,()=>{if(event!=='timeupdate'||(!node.paused&&!node.seeking))capture(event==='playing'?'play':event==='timeupdate'?'time':'pause');},{signal:controller.signal});
  root.addEventListener('pagehide',()=>capture('pause'),{signal:controller.signal});
  return ()=>{capture('pause');controller.abort();};
 }
 root.addEventListener('online',()=>{sync();flush();});
 root.addEventListener('pagehide',()=>{for(const capture of readers)capture();queueMicrotask(flush);});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const capture of readers)capture();flush();}});
  root.ClubMaterialHistory={remember,media,get,render,sync,flush,open,cancelPending,available,hasHistory:()=>{useOwner();return items.length>0;},watchScroll,stopScroll,attachAudio,merge};
})(window);
