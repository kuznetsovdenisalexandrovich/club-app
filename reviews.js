/* Original Telegram captures. No rewritten testimonials or eager media downloads. */
(function(root){
 'use strict';
 let items=null,flight=null,topic='',count=0,generation=0;
 let fromClub=false,returnCard=null;
 const batch=12;
 const el=id=>document.getElementById(id);
 function pause(){el('view-reviews')?.querySelectorAll('video').forEach(v=>v.pause());}
 function stop(){generation++;pause();returnCard=null;el('review-return').hidden=true;}
 function syncLesson(lesson,saved){
  if(!returnCard)return;
  // Watch later temporarily replaces the lesson. The catalogue ends the visit.
  if(!saved&&returnCard.slug!==lesson?.slug)returnCard=null;
  el('review-return').hidden=saved||!returnCard;
 }
 function back(){
  if(el('view-reviews').classList.contains('active')){
   if(fromClub){openClubInfoPage();document.querySelector('.club-reviews-link')?.scrollIntoView({block:'center'});}
   else switchView('portal');
   return true;
  }
  if(!returnCard||el('review-return').hidden||!el('view-library').classList.contains('active'))return false;
  const {button,top,owner}=returnCard;
  returnCard=null;el('review-return').hidden=true;
  if(!button.isConnected||owner!==telegramId)return false;
  root.ClubAppRescue?.target('reviews');switchView('reviews');
  button.focus({preventScroll:true});
  root.scrollBy({top:button.getBoundingClientRect().top-top,behavior:'instant'});
  return true;
 }
 async function go(item,button){
  if(button.disabled)return;
  if(!item.target&&typeof isMember!=='undefined'&&isMember){button.remove();return;}
  if(el('review-list').querySelector('button.access-btn:disabled'))return;
  pause();button.disabled=true;const label=button.textContent;button.textContent='Открываем…';
  try{
   if(item.target&&/^l[ai]?_[a-zA-Z0-9_-]+$/.test(item.target)){
    root.ClubAppRescue?.target(item.target);
    const prefix=item.target.startsWith('la_')?'la_':item.target.startsWith('li_')?'li_':'l_';
    const current=generation,owner=telegramId,top=button.getBoundingClientRect().top;
    const here=()=>current===generation&&owner===telegramId&&button.isConnected&&
     el('view-reviews').classList.contains('active')&&!root.appBackLayer?.();
    await openLectureByKey(contentKeyWithoutTail(item.target.slice(prefix.length)),prefix==='la_'?'audio':prefix==='li_'?'insights':'',undefined,
     here,lesson=>{
      // Only a successful handoff owns Back. Switching tabs can also open the library.
      returnCard={button,top,owner,slug:lesson.slug};
      const link=el('review-return');link.hidden=false;
      if(link.offsetWidth)link.scrollIntoView({block:'nearest',behavior:'instant'});
     });
   }else await openAccessPage(true);
  }catch(e){showToast('Не удалось открыть. Попробуй ещё раз.');}
  finally{button.disabled=false;button.textContent=label;}
 }
 function more(){
  const selected=items.filter(x=>!topic||x.topic===topic),part=selected.slice(count,count+batch);
  for(const item of part){
   const card=document.createElement('article');card.className='review-card';card.dataset.reviewId=item.id;
   const asset=document.createElement(item.kind==='video'?'video':'img');

   if(item.kind==='video'){
    asset.controls=true;asset.playsInline=true;asset.preload='none';if(item.poster)asset.poster=item.poster;
    asset.addEventListener('play',()=>el('review-list').querySelectorAll('video').forEach(v=>{if(v!==asset)v.pause();}));
   }else{asset.loading='lazy';asset.decoding='async';asset.tabIndex=0;asset.setAttribute('role','button');asset.addEventListener('click',()=>openCardZoom(item.src,asset));asset.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openCardZoom(item.src,asset);}});asset.alt=item.alt||'Отзыв из Telegram';if(item.width&&item.height){asset.width=item.width;asset.height=item.height;}}
   // Only catalogue entries reviewed for this crop use it; originals stay intact.
   let media=asset;
   if(item.kind!=='video'&&Number.isFinite(item.cropTop)&&item.cropTop>0&&item.cropTop<item.height&&item.width>0){
    media=document.createElement('div');media.className='review-image-crop';
    media.style.aspectRatio=item.width+'/'+(item.height-item.cropTop);
    asset.style.marginTop=(-100*item.cropTop/item.width)+'%';media.append(asset);
   }
   asset.addEventListener(item.kind==='video'?'loadeddata':'load',()=>{if(el('view-reviews').classList.contains('active'))root.ClubAppRescue?.mark('content');},{once:true});
   asset.addEventListener('error',()=>{
    if(card.querySelector('.review-media-error'))return;
    media.hidden=true;
    const retry=document.createElement('button');retry.type='button';retry.className='review-media-error';
    retry.textContent=item.kind==='video'?'Загрузить видео ещё раз':'Загрузить отзыв ещё раз';
    retry.onclick=()=>{
     retry.remove();media.hidden=false;asset.src=item.src;
     if(item.kind==='video')asset.play().catch(()=>{});
     asset.focus({preventScroll:true});
    };
    card.prepend(retry);
   });
   asset.src=item.src;
   card.append(media);
   if(item.source){const source=document.createElement('a');source.className='review-source';source.textContent='В Telegram';source.href=item.source;source.target='_blank';source.rel='noopener';
    source.addEventListener('click',e=>{
     if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
     const tg=root.Telegram?.WebApp;
     if(!root.isInsideTelegram?.()||!tg?.openTelegramLink)return;
     try{tg.openTelegramLink(item.source);e.preventDefault();}catch(_){/* Keep the original anchor. */}
    });
    card.append(source);}
   if(item.target||!(typeof isMember!=='undefined'&&isMember)){
   const button=document.createElement('button');button.className='lec-link-btn access-btn';button.textContent=item.target?'Открыть занятие':'Хочу так же';button.addEventListener('click',()=>go(item,button));card.append(button);
   }
   el('review-list').append(card);
  }
  count+=part.length;el('review-more').hidden=count>=selected.length;
  el('review-count').textContent=String(selected.length);
 }
 function render(){
  el('review-topics').hidden=false;
  pause();count=0;el('review-list').replaceChildren();el('review-filters').replaceChildren();
  for(const name of ['',...new Set(items.map(x=>x.topic).filter(Boolean))]){
   const b=document.createElement('button');b.className='review-filter';b.textContent=name||'Все';b.setAttribute('aria-pressed',String(name===topic));b.addEventListener('click',()=>{
    if(topic!==name){topic=name;render();}
    el('review-topics').open=false;
    const summary=el('review-topic');
    summary.textContent=topic||'Искать по темам';
    summary.focus({preventScroll:true});
    summary.scrollIntoView({block:'nearest'});
   });
   el('review-filters').append(b);
  }
  more();
 }
 async function catalogue(){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  try{
   const r=await fetch('reviews/catalogue.json',{cache:'no-cache',signal:controller.signal});
   if(!r.ok)throw Error('catalogue');
   return await r.json();
  }finally{clearTimeout(timer);}
 }
 async function open(retrying=false){
  if(!el('view-reviews').classList.contains('active'))fromClub=el('view-club-info').classList.contains('active');
  root.ClubAppRescue?.target('reviews');switchView('reviews');const current=++generation;
  el('review-status').textContent='';el('review-retry').hidden=true;
  if(items){render();return;}
  el('review-retry').hidden=true;el('review-status').textContent='Загружаем отзывы…';
  try{
   if(!flight)flight=catalogue().finally(()=>{flight=null;});
   const data=await flight;
   if(!Array.isArray(data)||!data.length)throw Error('empty');
   const valid=data.filter(x=>x&&/^[a-z0-9_-]+$/.test(x.id)&&/^reviews\/[a-zA-Z0-9_./-]+\.(png|jpg|jpeg|webp|mp4)$/.test(x.src)&&(!x.source||/^https:\/\/t\.me\//.test(x.source)));
   if(!valid.length)throw Error('empty');
   items=valid;
   if(current!==generation)return;
   el('review-status').textContent='';render();
  }catch(e){
   if(current!==generation)return;
   // The emergency panel covers the in-page retry on short screens.
   if(retrying)root.ClubAppRescue?.fail('content_error');
   el('review-status').textContent='Не удалось загрузить отзывы.';
   el('review-retry').hidden=!!el('club-app-rescue')?.offsetHeight;
  }
 }
 function fitTopics(){
  const panel=el('review-topics'),nav=el('tabbar');
  if(!panel.open||!panel.offsetHeight||!nav?.offsetHeight)return;
  const box=panel.getBoundingClientRect();
  const top=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top'))||0;
  const shift=Math.min(box.bottom+16-nav.getBoundingClientRect().top,box.top-top-16);
  if(shift>0)root.scrollBy({top:shift,behavior:'instant'});
 }
 function init(){
  el('review-topics').addEventListener('toggle',fitTopics);
  el('review-more').addEventListener('click',()=>{
   const first=count;
   more();
   const next=el('review-list').children[first];
   if(!next)return;
   next.scrollIntoView({block:'start',behavior:'instant'});
   next.querySelector('img,video,.review-media-error')?.focus({preventScroll:true});
  });
  el('review-retry').addEventListener('click',()=>{el('review-retry').hidden=true;open(true);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
 }
 root.ClubReviews={open,stop,back,syncLesson};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(window);
