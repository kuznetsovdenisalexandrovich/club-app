/* Optional introduction: separate from guest sales and the media players. */
function dockIntroductionProgress(){
  const bar=document.getElementById('ci-progress'),card=document.getElementById('level-card');
  const slot=card?.parentElement;
  if(bar&&slot?.matches('#app-level-slot,#games-level-slot')&&bar.parentElement!==slot)slot.append(bar);
  for(const id of ['app-level-slot','games-level-slot']){
    const host=document.getElementById(id);
    host?.classList.toggle('ci-level-joined',!!bar&&!bar.hidden&&bar.parentElement===host);
  }
}
// Home-only preference: no writes to onboarding facts or extra API requests.
function clubHomeVisit(storage,key,first,memo,commit){
  if(memo.has(key))return memo.get(key);
  try{
    const raw=storage.getItem(key);
    const previous=raw===null?(first===true?0:3):Number(raw);
    if(!Number.isInteger(previous)||previous<0||previous>3)return 3;
    const visit=Math.min(3,previous+1);
    if(commit){storage.setItem(key,String(visit));memo.set(key,visit);}
    return visit;
  }catch(e){return 3;}
}
window.ClubIntroduction = (function(){
  'use strict';
  let state=null, busy=false, previousFocus=null, loading=null, profileNext=false, viewRevision=0;
  const homeVisits=new Map();
  function homeVisit(commit=false){
    if(!isMember||!telegramId)return 3;
    try{return clubHomeVisit(localStorage,'club_home_visit_v1:'+String(telegramId),sessionFirstMemberOpen,homeVisits,commit);}catch(e){return 3;}
  }
  function homeFrame(waiting=false){
    const quiet=isMember&&homeVisit()<3&&(waiting||active())&&Number(state?.percent||0)<100;
    document.body.classList.toggle('ci-home-quiet',quiet);
    document.body.classList.toggle('ci-home-loading',quiet&&waiting);
    return quiet;
  }
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const active=()=>!!(state?.active && isMember);
  const videoReceipts=new Set();
  let shownStepSignature='', listReturn=null;
  const videoStep=s=>s.action==='custom'&&s.target==='onboarding_video';
  const displayPercent=()=>15+Math.round(.85*Math.min(100,Math.max(0,Number(state?.percent)||0)));
  let viewer=null, draft='', fromList=false, flow='home', seen=new Set(), observer, timer=0, deferred=new Map();
  let restoreAudio=null, supportReturn=null;
  function reset(){
    window.MemberProfiles?.contactPrompt?.(telegramId,null);
    guideRanges=[];guideOwner=null;
    if(viewer===null&&!state)return;
    viewer=null;state=null;draft='';fromList=false;listReturn=null;restoreAudio=null;supportReturn=null;videoClock=null;seen.clear();deferred.clear();
    if(timer)clearTimeout(timer);timer=0;observer?.disconnect();
    ciClose();
    const body=document.getElementById('ci-body');if(body)body.innerHTML='';
  }
  // One short flush after interactions, no wakeups while idle. No free text.
  function flush(){
    timer=0;
    const batches=[...deferred.values()];deferred.clear();
    if(!active()||viewer!==telegramId)return;
    for(const batch of batches)void apiRequest(API_URL+'/introduction/observations',
      {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(batch)},4500).catch(()=>{});
  }
  function mark(event,source=flow,qid=0){
    if(!active()||viewer!==telegramId||typeof setTimeout!=='function'||typeof document.visibilityState==='undefined')return;
    const key=source+':'+qid;
    if(seen.has(key+event))return;
    seen.add(key+event);
    if(!deferred.has(key))deferred.set(key,{source,question_id:qid,platform:typeof isInsideVk==='function'&&isInsideVk()?'vk':window.Telegram?.WebApp?.initData?'tg':'web',events:[]});
    deferred.get(key).events.push(event);
    if(!timer)timer=setTimeout(flush,1200);
  }
  function observe(){
    observer?.disconnect();
    if(typeof IntersectionObserver==='undefined'||document.hidden)return;
    const revision=viewRevision,origin=flow,id=state?.result?.question_id||0;
    observer=new IntersectionObserver(entries=>{
      for(const x of entries){
        if(!sameView(revision)||document.hidden||x.intersectionRatio<.5)continue;
        const event=x.target.dataset.fact;
        mark(event,origin,['result','digest','chapter','second'].includes(event)?id:0);
        observer.unobserve(x.target);
      }
    },{threshold:.5});
    for(const el of document.querySelectorAll('#ci-overlay [data-fact]'))observer.observe(el);
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&timer){clearTimeout(timer);flush();}
    else if(!document.getElementById('ci-overlay')?.hidden)observe();
  });
  document.addEventListener('input',e=>{
    if(e.target.id!=='ci-question')return;
    draft=e.target.value;
    if(draft.trim())mark('typing');
    const help=document.getElementById('ci-help');if(help)help.hidden=true;
    const send=document.querySelector('[data-ci=submit]');if(send)send.hidden=false;
    status('');
  });
  function listPosition(id){
    const list=document.querySelector('#ci-overlay:not([hidden]) .ci-steps');
    if(!list)return null;
    const focused=document.activeElement;
    return {top:list.scrollTop,id:id||(list.contains(focused)?focused.dataset.id:null),cap:list.style.maxHeight};
  }
  function back(){
    if(fromList&&document.querySelector('#ci-overlay:not([hidden]) .ci-flow'))return steps(listReturn);
    ciClose();
  }
  function listen(lec,sec){
    const sheet=document.querySelector('.ci-sheet'),id=state.result.question_id,origin=flow;
    mark('audio_click',origin,id);
    restoreAudio={owner:viewer,id,origin,slug:lec.slug,top:sheet.scrollTop};
    ciClose();
    if(Number.isFinite(sec))plPendingSeek={slug:lec.slug,sec};
    const marks=(state.result.fragments||[]).map(item=>({timecode:plFmt(item.seconds),insight:item.summary||item.chapter}));
    playOneLecture({...lec,key_insights:marks});plOpenFull();
    const selected=plTrack,owner=viewer;
    if(!selected||!plAudio)return;
    const ctl=new AbortController();
    selected.controller.signal.addEventListener('abort',()=>ctl.abort(),{once:true});
    let last=null,elapsed=0;
    plAudio.addEventListener('timeupdate',()=>{
      if(selected!==plTrack||owner!==viewer){ctl.abort();return;}
      if(plAudio.seeking||plAudio.paused){last=null;return;}
      const t=plAudio.currentTime;
      if(last!==null&&t>last&&t-last<2)elapsed+=t-last;
      last=t;
      if(elapsed>=1)mark('audio_play',origin,id);
      if(elapsed>=60){mark('audio_60',origin,id);ctl.abort();}
    },{signal:ctl.signal});
  }
  function supportBack(navigate=false){
    const prev=supportReturn;supportReturn=null;
    if(navigate)return;
    if(!prev||prev.owner!==viewer||!active()||viewer!==telegramId)return;
    if(prev.sent){draft='';if(fromList)steps(listReturn);return;}
    const field=document.getElementById('ci-question'), sheet=document.querySelector('.ci-sheet');
    if(!field||!sheet||field.value.trim()!==draft)return;
    document.getElementById('ci-overlay').hidden=false;
    sheet.scrollTop=prev.top;sheet.focus({preventScroll:true});observe();window.appSyncNavigation?.();
  }
  function supportSent(){
    if(supportReturn?.owner===viewer&&supportReturn.copied)supportReturn.sent=true;
  }
  function audioBack(){
    const prev=restoreAudio;restoreAudio=null;
    if(!prev||prev.owner!==viewer||!active()||prev.id!==state.result?.question_id||prev.slug!==plTrack?.lec?.slug)return;
    if(plTrack.failed)mark('play_failed',prev.origin,prev.id);
    result();document.querySelector('.ci-sheet').scrollTop=prev.top;
  }
  function bindVideo(origin){
    if(origin)flow=origin;
    if(!active())return;
    mark('video_open',flow);
    videoClock={last:null,total:0,owner:viewer};
  }
  let videoClock=null;
  function played(event){
    if(!videoClock||videoClock.owner!==viewer||!Number.isFinite(event?.time)||event.method!=='time'||document.hidden)return;
    const d=event.time-videoClock.last;
    if(videoClock.last!==null&&d>0&&d<=3)videoClock.total+=d;
    videoClock.last=event.time;
    if(videoClock.total>=1)mark('video_play');
    if(videoClock.total>=60){mark('video_60');videoClock=null;}
  }
  function orderedSteps(){
    const ordered=state.steps.filter(s=>!(['channel','chat'].includes(s.action)&&s.done));
    const rank=s=>videoStep(s)?0:s.action==='first'?1:s.action==='channel'?2:s.action==='chat'?3:4;
    ordered.sort((a,b)=>rank(a)-rank(b));
    const plan=ordered.findIndex(s=>s.action==='plan'),home=ordered.findIndex(s=>s.action==='home');
    if(plan>=0&&home>=0&&plan>home){const item=ordered.splice(plan,1)[0];ordered.splice(home,0,item);}
    return ordered.map(s=>s.action==='first'?{...s,title:s.done?'Мой вопрос Денису':s.title,description:s.description}:s);
  }
  // Retry only on an explicit return to the checklist. Never poll on timeupdate.
  const failedVideoReceipts=new Set();
  // Merge actual playback intervals, not the distance travelled by the playhead.
  // Keep the ranges when changing mirrors. Replays never count twice.
  let guideRanges=[],guideOwner=null;
  function watchedEnough(event){
    if(!['time','stop','seeked','pause'].includes(event?.method)||
       !Number.isFinite(event.duration)||event.duration<=0||
       !Number.isFinite(event.time)||event.time<0||event.time>event.duration+.5)return false;
    if(guideOwner!==viewer){guideOwner=viewer;guideRanges=[];}
    if(event.method!=='pause'&&event.time>=event.duration*.70)return true;
    const played=event.played;
    if(!played?.length)return false;
    const ranges=guideRanges.slice();
    for(let i=0;i<played.length;i++){
      const start=played.start(i),end=played.end(i);
      if(Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end>start&&end<=event.duration+.5)
        ranges.push([start,end]);
    }
    const merged=[];
    for(const [a,b] of ranges.sort((x,y)=>x[0]-y[0])){
      const last=merged[merged.length-1];
      if(last&&a<=last[1])last[1]=Math.max(last[1],b);
      else merged.push([a,b]);
    }
    guideRanges=merged;
    return merged.reduce((seconds,[a,b])=>seconds+b-a,0)>=event.duration*.40;
  }
  async function videoProgress(event,retry=false){
    if(!active()||!telegramId)return;
    played(event);

    const step=state.steps.find(s=>videoStep(s)&&!s.done);if(!step||(!retry&&!watchedEnough(event)))return;
    const owner=telegramId,receipt=String(owner)+':'+step.id;
    if(videoReceipts.has(receipt)||retry!==failedVideoReceipts.has(receipt))return;
    videoReceipts.add(receipt);
    try{
      const updated=await ciApi('/complete',{step_id:step.id,platform:nbPlatform()});
      failedVideoReceipts.delete(receipt);
      if(owner===telegramId&&active()){state=updated;ciRender();}
    }catch(e){failedVideoReceipts.add(receipt);}
    finally{videoReceipts.delete(receipt);}
  }

  async function ciApi(path,body){return apiRequest(API_URL+'/introduction'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{},25000);}
  function ciMount(){
    if(document.getElementById('ci-overlay'))return;
    const overlay=document.createElement('div');overlay.id='ci-overlay';overlay.hidden=true;overlay.className='ci-overlay';
    overlay.innerHTML='<section class="ci-sheet" role="dialog" aria-modal="true" aria-label="Знакомство с клубом"><button class="ci-close" data-ci="close" aria-label="Закрыть"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button><div id="ci-body"></div><p id="ci-status" role="status"></p></section>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click',e=>{if(e.target===overlay)back();});
  }
  function ciShow(html){++viewRevision;ciMount();if(document.getElementById('ci-overlay').hidden)previousFocus=document.activeElement;document.getElementById('ci-body').innerHTML=html;document.getElementById('ci-status').textContent='';document.getElementById('ci-overlay').hidden=false;document.querySelector('#ci-overlay .ci-sheet').scrollTop=0;const sheet=document.querySelector('#ci-overlay .ci-sheet');sheet.tabIndex=-1;sheet.focus({preventScroll:true});observe();window.appSyncNavigation?.();}
  function ciClose(){++viewRevision;const o=document.getElementById('ci-overlay');if(o)o.hidden=true;observer?.disconnect();previousFocus?.focus?.({preventScroll:true});window.appSyncNavigation?.();}
  function sameView(revision){return revision===viewRevision&&!document.getElementById('ci-overlay')?.hidden;}
  function status(text){const el=document.getElementById('ci-status');if(el)el.textContent=text;}
  async function ciLoad(){
    if(viewer!==null&&(viewer!==telegramId||!isMember))reset();
    if(!isMember||!telegramId){window.MemberProfiles?.contactPrompt?.(telegramId,null);window.ClubAnswers?.clear();state=null;ciRender();return false;}
    if(loading)return loading;
    homeFrame(true);
    const id=telegramId;
    loading=(async()=>{
      try{
        let next;
        try{
          next=await ciApi('/sync',{platform:typeof nbPlatform==='function'?nbPlatform():'tg'});
        }catch(error){
          // Never replay the write. A cold explicit entry can use the read-only snapshot.
          if(id!==telegramId||!isMember||state||typeof appStartParam!=='function'||
             !['welcome','introduction','introduction_steps'].includes(appStartParam())||
             (error?.status>=400&&error.status<500))throw error;
          next=await ciApi('/state');
        }
        if(id!==telegramId||!isMember||typeof next?.active!=='boolean')return false;
        window.MemberProfiles?.contactPrompt?.(id,next.contact_prompt);
        if('personal_answers' in next)window.ClubAnswers?.sync(id,next.personal_answers);
        if(typeof accessRecoveryMode!=='undefined'&&accessRecoveryMode==='intro')closeAccessRecovery();
        viewer=id;state=next;
        if(active())homeVisit(true);
        ciRender();
        return active();
      }catch(e){return active();}
      finally{loading=null;homeFrame();}
    })();
    return loading;
  }
  function ciRender(){
    if(viewer!==null&&(viewer!==telegramId||!isMember))reset();
    document.body.classList.toggle("introduction-active",active());
    const quiet=homeFrame();
    let bar=document.getElementById('ci-progress');
    if(!bar){bar=document.createElement('button');bar.id='ci-progress';bar.className='ci-progress';bar.dataset.ci='steps';document.getElementById('app-level-slot')?.append(bar);}
    bar.hidden=!active() || Number(state?.percent)>=100;
    dockIntroductionProgress();
    const host=document.getElementById('nb-start-host');
    if(!active()){if(host?.dataset.ciOwned){host.innerHTML='';delete host.dataset.ciOwned;}return;}
    if(Number.isFinite(state.points))points=state.points;
    renderLevelCard();
    bar.innerHTML='<span>Знакомство '+displayPercent()+'%</span><i style="width:'+displayPercent()+'%"></i>';
    if(document.querySelector('#ci-overlay:not([hidden]) .ci-steps')&&shownStepSignature!==orderedSteps().map(s=>s.id+':'+s.done).join('|'))steps(listPosition());
    if(!quiet){if(host){host.innerHTML='';host.dataset.ciOwned='1';}return;}
    if(host){host.dataset.ciOwned='1';host.innerHTML='<button class="ci-start" data-ci="start">'+(state.result?'Мой вопрос Денису':'Задать вопрос Денису')+' <svg aria-hidden="true" focusable="false" width="28" height="28" viewBox="0 0 24 24" fill="none" style="flex-shrink:0"><path d="M6 18 18 6M6 6h12v12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'; }
  }
  async function ciStart(origin='home'){
    if(!active()){if(!await ciLoad())return showToast('Не удалось открыть знакомство. Попробуй ещё раз.');}
    flow=origin;fromList=origin==='list';
    if(state.result)return result();
    ciShow('<div class="ci-flow"><div class="ci-eyebrow" data-fact="form">Твой вопрос Денису</div><h2>Что хочешь разобрать?</h2><p>Опиши ситуацию. Денис увидит вопрос, а мы поищем подходящие моменты в занятиях.</p><label class="ci-field">Твой вопрос<textarea id="ci-question" maxlength="500" rows="4" placeholder="Например, клиент спросил цену и пропал. Что ему написать?">'+esc(draft)+'</textarea></label><button class="ci-primary" data-ci="submit">Отправить вопрос</button><div id="ci-help" hidden></div></div>');
    if(busy){document.getElementById('ci-question').readOnly=true;status('Вопрос обрабатывается…');const b=document.querySelector('[data-ci=submit]');if(b)b.disabled=true;}
  }
  async function submit(sendOnly=false){
    const field=document.getElementById('ci-question'),question=field?.value.trim();
    if(!question){status('Напиши свой вопрос.');field?.focus();return;}
    const owner=viewer,revision=viewRevision;busy=true;draft=question;
    const button=document.querySelector('[data-ci="submit"]');button.disabled=true;field.readOnly=true;
    const help=document.getElementById('ci-help');if(help)help.hidden=true;
    mark('submit');status('Сохраняем вопрос…');
    try{
      const payload={question,request_id:window.crypto?.randomUUID?.()||'q_'+Date.now()};
      if(sendOnly)payload.send_only=true;
      const next=await ciApi('/question',payload);
      if(owner!==viewer||!active())return;
      if(next.guidance){
        if(!sameView(revision))return;
        const support=next.guidance==='support';
        mark(support?'support':'clarify');status('');
        help.innerHTML='<p>'+esc(next.hint)+'</p><button class="ci-inline" data-ci="'+(support?'support':'manual')+'">'+(support?'Открыть поддержку':'Отправить Денису без подбора')+'</button>';
        if(next.manual_allowed===false&&!support)help.innerHTML='<p>'+esc(next.hint)+'</p>';
        button.hidden=true;help.hidden=false;help.scrollIntoView({block:'nearest'});return;
      }
      state=next;draft='';ciRender();
      if(sameView(revision)||document.querySelector('#ci-overlay:not([hidden]) #ci-question')?.readOnly)result();
    }catch(e){if(sameView(revision)){if(sendOnly&&help)help.hidden=false;else button.hidden=false;status('Попробуй ещё раз. Сохранённый вопрос не продублируется.');}}
    finally{
      busy=false;field.readOnly=false;
      const current=document.querySelector('[data-ci="submit"]');
      if(current){current.disabled=false;const f=document.getElementById('ci-question');if(f)f.readOnly=false;}
    }
  }
  function calendarUrl(meeting){return API_URL+'/onb/ics?'+new URLSearchParams({key:meeting.key,date:meeting.date});}
  const playIcon='<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M6 4.7a1 1 0 0 1 1.5-.85l12 7.3a1 1 0 0 1 0 1.7l-12 7.3a1 1 0 0 1-1.5-.85Z"/></svg>';
  function result(){
    const r=state.result;if(!r)return ciStart(flow);
    const m=r.meeting,l=r.lecture,items=(r.fragments||[]).slice(0,2);
    const saved=l&&typeof savedSlugs!=='undefined'&&savedSlugs.has(l.slug);
    const listenButton=(sec,i)=>'<button type="button" class="ci-stamp" data-ci="audio" data-idx="'+i+'">'+playIcon+'<span>Послушать'+(Number.isFinite(sec)?' с '+plFmt(sec):' занятие')+'</span></button>';
    let card='';
    if(l){
      const snippets=items.map((item,i)=>'<section class="ci-fragment"><p data-fact="'+(i?'second':item.summary?'digest':'chapter')+'">'+esc(item.summary||'Тема фрагмента — '+item.chapter)+'</p>'+
        (item.phrase&&item.phrase!==item.summary?'<blockquote>«'+esc(item.phrase)+'»<button class="ci-inline" data-ci="copy" data-idx="'+i+'">Скопировать фразу</button></blockquote>':'')+
        (l.has_audio?listenButton(item.seconds,i):'')+'</section>');
      const media=(l.link||l.link_vk?'<button class="ci-audio" data-ci="watch">Смотреть видео целиком</button>':'')+
        '<button class="ci-save" data-ci="save" data-slug="'+esc(l.slug)+'" aria-pressed="'+!!saved+'" aria-label="'+(saved?'Убрать из отложенных':'Смотреть позже')+'">'+(typeof SAVE_ICON!=='undefined'?SAVE_ICON:'Сохранить')+'</button>';
      card='<h2>'+esc(l.title)+'</h2>'+
        (snippets[0]||'<p class="ci-response">По теме вопроса нашлось занятие.</p>')+
        (!snippets.length&&l.has_audio?listenButton(null,0):'')+
        '<div class="ci-media">'+media+'<span class="ci-save-note" role="status"></span></div>'+
        (snippets[1]||'')+
        (l.description&&!snippets.length?'<details class="ci-about"><summary>О занятии</summary><p>'+esc(l.description)+'</p></details>':'');
    }else if(r.search_status==='pending'){
      card='<h2>Подбираем занятие</h2><button class="ci-audio" data-ci="refresh">Обновить ответ</button>';
    }else{
      card='<h2>Вопрос у Дениса</h2><p>'+(r.search_status==='manual'?'Если Денис добавит ответ, ты увидишь его на главной.':'Точного фрагмента пока нет. Если Денис добавит ответ, ты увидишь его на главной.')+'</p>';
    }
    const invite=m?'<a class="ci-inline" data-ci="friday" href="'+esc(calendarUrl(m))+'" target="_blank" rel="noopener">Добавить встречу в пятницу, '+esc(m.time)+', в календарь</a>':'';
    ciShow('<div class="ci-result ci-flow"><div class="ci-eyebrow" data-fact="result">'+(l?'Из занятия клуба':'Вопрос сохранён')+'</div>'+card+
      (l?'<p class="ci-caption">Вопрос сохранён для Дениса. Личный ответ появится на главной, когда он его добавит.</p>':'')+invite+
      '<button class="ci-inline ci-continue" data-ci="steps">Вернуться к знакомству</button></div>');
  }
  async function steps(position=null){
    if(!active()&&!await ciLoad())return;
    if(failedVideoReceipts.size)void videoProgress(null,true);
    flow='list';fromList=false;listReturn=null;const ordered=orderedSteps();
    shownStepSignature=ordered.map(s=>s.id+':'+s.done).join('|');
    const next=ordered.find(s=>!s.done);
    const canOpen=s=>!s.done||videoStep(s)||['first','profile','game'].includes(s.action);
    ciShow('<div class="ci-steps-heading" data-fact="steps"><div class="ci-eyebrow">Необязательно · в любом порядке</div><h2>Знакомство с клубом</h2></div><div class="ci-steps">'+ordered.map(s=>'<button class="ci-step '+(s.done?'ci-step-done':'ci-step-todo')+(s===next?' ci-step-next':'')+(s===next&&['channel','chat'].includes(s.action)?' ci-step-join':'')+'" title="'+esc(s.title)+'" aria-label="'+esc(s.title+(s.done?' — выполнено':''))+'" data-ci="step" '+(canOpen(s)?'':'disabled ')+(videoStep(s)?'data-fact="video_visible"':s.action==='first'?'data-fact="ask_visible"':'')+' data-id="'+esc(s.id)+'"><span class="ci-step-icon" aria-hidden="true">'+(s.done?'<svg viewBox="0 0 24 24"><path d="m5 12 4 4 10-10"/></svg>':videoStep(s)?playIcon:'<svg viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg>')+'</span><span class="ci-step-copy"><strong>'+esc(s.title)+'</strong><small>'+esc(s.description)+'</small></span>'+(s.done||s.reward?'<b>'+(s.done?'Готово':'+'+s.reward)+'</b>':'')+'</button>').join('')+'</div>');
    const revision=viewRevision;
    requestAnimationFrame(()=>{
      if(!sameView(revision))return;
      const list=document.querySelector('#ci-overlay .ci-steps'),target=list?.querySelector('.ci-step-next');
      if(list&&position){
        if(position.cap)list.style.maxHeight=position.cap;
        list.scrollTop=position.top;
        const row=Array.from(list.children).find(el=>el.dataset.id===position.id);
        if(row&&!row.disabled){
          row.focus({preventScroll:true});
          const a=list.getBoundingClientRect(),b=row.getBoundingClientRect();
          if(b.bottom<a.top+24||b.top>a.bottom-24)row.scrollIntoView({block:'nearest'});
        }
        return;
      }
      if(target){const a=list.getBoundingClientRect(),b=target.getBoundingClientRect();list.scrollTop+=b.top-a.top+b.height/2-list.clientHeight/2;}
      if(list&&list.scrollHeight>list.clientHeight+2){
        const bounds=list.getBoundingClientRect();
        if(list.scrollTop<1){
          // Never slide the first action under the top fade to hint at scrolling.
          const edge=Array.from(list.children).reverse().find(c=>c.getBoundingClientRect().top<=bounds.bottom-40);
          if(edge&&edge!==list.firstElementChild){
            const r=edge.getBoundingClientRect();
            const cap=Math.ceil(r.top-bounds.top+Math.min(40,r.height*.65));
            if(cap>=225&&cap<bounds.height)list.style.maxHeight='min(52dvh,420px,'+cap+'px)';
          }
        }
      }
    });
  }
  async function doStep(id){
    const s=state.steps.find(x=>x.id===id);if(!s)return;
    if(videoStep(s)){ciClose();openVideoPopup('onboarding',true);return;}
    if(s.action==='first'){listReturn=listPosition(id);return ciStart('list');}
    if(s.action==='profile')return profile();
    if(s.action==='game'){ciClose();openQuiz(false,'member');return;}
    if(s.done)return;
    if(s.action==='custom'){
      listReturn=listPosition(id);fromList=true;
      ciShow('<div class="ci-flow ci-detail"><h2>'+esc(s.title)+'</h2><p>'+esc(s.description)+'</p>'+(s.target?'<button class="ci-primary" data-ci="custom-open" data-id="'+esc(s.id)+'">'+esc(s.button)+'</button>':'')+'<button class="ci-primary" data-ci="complete" data-id="'+esc(s.id)+'">Готово</button></div>');return;
    }
    if(s.action==='home'){
      const position=listPosition(id),owner=viewer;
      ciClose();
      const revision=viewRevision;
      openAddToHomeScreenPopup(()=>{
        if(revision===viewRevision&&owner===viewer&&owner===telegramId&&active())steps(position);
      });
      return;
    }
    ciClose();
    if(s.action==='goal'){window.ClubPremium?.open('goals');return;}
    if(s.action==='intro'){nbDoStep(s.action);state=await ciApi('/complete',{step_id:s.id});ciRender();return;}
    nbDoStep(s.action);
  }
  async function record(key){
    if(!active())return;
    const action=key.startsWith('game_')?'game':key;
    const step=state.steps.find(s=>s.action===action&&!s.done);
    if(!step)return;
    if(!['game','chat','intro'].includes(action)){await ciLoad();return;}
    try{state=await ciApi('/complete',{step_id:step.id,platform:nbPlatform()});ciRender();}catch(e){await ciLoad();}
  }
  function profile(){ciClose();profileNext=true;MemberProfiles.openEditor();}
  async function profileSaved(){if(!profileNext)return;profileNext=false;await ciLoad();if(!active())return;await gift();}
  async function gift(){
    try{state=await ciApi('/gift',{});ciRender();}catch(e){ciShow('<h2>Профиль сохранён</h2><p>Не удалось проверить подарок. Можно попробовать ещё раз.</p><button class="ci-primary" data-ci="gift">Проверить подарок</button>');return;}
    const g=state.gift;
    ciShow('<div class="ci-eyebrow">Для тебя</div><h2>'+(g?.amount?'Твои 1000 баллов':'Подарок уже на твоём счёте')+'</h2><p>'+(g?.amount?'А вот и мой подарок за твою решительность — 1000 баллов.':'Ты уже получал 1000 приветственных баллов за знакомство с клубом.')+'</p><div class="ci-sticky"><button class="ci-primary" data-ci="close">Отлично</button></div>');
  }
  async function premium(){
    ciClose();return window.ClubPremium.open('info');
  }
  async function ciAction(button){
    const name=button.dataset.ci;if(name==='close')return back();if(busy)return;
    if(name==='game'){ciClose();openQuiz(false,'member');return;}if(name==='start')return ciStart();if(name==='steps')return steps(fromList?listReturn:null);if(name==='submit')return submit();if(name==='profile')return profile();if(name==='gift')return gift();
    if(name==='step')return doStep(button.dataset.id);
    if(name==='custom-open'){const step=state.steps.find(s=>s.id===button.dataset.id);ciClose();if(step?.target)runAppRoute(step.target);return;}
    if(name==='perks'){const el=document.getElementById('ci-perks');el.hidden=!el.hidden;return;}
    if(name==='refresh'){const revision=viewRevision,owner=viewer;busy=true;button.disabled=true;try{const next=await ciApi('/question',{});if(viewer!==owner||!active())return;state=next;ciRender();if(sameView(revision))result();}finally{busy=false;if(button.isConnected)button.disabled=false;}return;}
    if(name==='manual')return submit(true);
    if(name==='support'){
      mark('support_open');
      supportReturn={owner:viewer,top:document.querySelector('.ci-sheet').scrollTop};
      ciClose();openSupportPopup();
      const f=document.getElementById('support-input');
      if(f&&!f.value)f.value=draft;
      supportReturn.copied=f?.value===draft;
      return;
    }
    const r=state?.result,l=r?.lecture,qid=r?.question_id;
    if(name==='friday'){mark('friday',flow,qid);return;}
    if(name==='save'){
      await toggleSaved(button.dataset.slug);
      if(savedSlugs.has(button.dataset.slug))mark('save',flow,qid);
      return;
    }
    if(name==='copy'){
      const phrase=r.fragments[Number(button.dataset.idx)]?.phrase;
      if(phrase)try{await navigator.clipboard.writeText(phrase);button.textContent='Скопировано';mark('copy',flow,qid);}
      catch{button.textContent='Выдели фразу и скопируй';}
      return;
    }
    if(name==='watch'&&l){
      if(typeof plAudio!=='undefined'&&plAudio&&!plAudio.paused)plAudio.pause();
      const platform=l.link_vk&&(!l.link||!hasRealTg())?'vk':'tg';
      if(!(platform==='vk'?(!vkAccessGranted||nbWallFake('vk')):hasRealTg()&&(!channelJoined||nbWallFake('tg'))))mark('video_link',flow,qid);
      oneCardItems=[l];openLectureLink(0,platform,'one');return;
    }
    if(name==='audio'&&l)return listen(l,r.fragments?.[Number(button.dataset.idx)]?.seconds);
    if(name==='complete'){
      const revision=viewRevision,owner=viewer;
      busy=true;button.disabled=true;
      try{
        const next=await ciApi('/complete',{step_id:button.dataset.id});
        if(owner!==viewer||owner!==telegramId||!active())return;
        state=next;ciRender();
        if(sameView(revision))steps(listReturn);
      }catch(e){if(sameView(revision))status('Не удалось отметить шаг. Попробуй ещё раз.');}
      finally{busy=false;if(button.isConnected)button.disabled=false;}
      return;
    }
    if(name==='premium'){const revision=viewRevision;busy=true;button.disabled=true;try{const r=await ciApi('/premium',{request_id:'welcome_month'});if(sameView(revision))ciShow('<h2><a href="#view-premium" class="vp-info-link" data-vp-info>Премиум</a> активен</h2><p>До '+esc(new Date(r.until).toLocaleDateString('ru-RU'))+'. Все возможности уже доступны.</p><button class="ci-primary" data-ci="close">Отлично</button>');MemberProfiles.load();}catch(e){if(sameView(revision))status(e.message||'Не удалось активировать. Попробуй ещё раз.');}finally{busy=false;if(button.isConnected)button.disabled=false;}}
  }
  document.addEventListener('click',e=>{const b=e.target.closest('[data-ci]');if(b)ciAction(b).catch(()=>status('Не удалось выполнить действие. Попробуй ещё раз.'));});
  document.addEventListener('keydown',e=>{const o=document.getElementById('ci-overlay');if(!o||o.hidden||e.defaultPrevented||(!o.contains(e.target)&&e.target!==document.body))return;if(e.key==='Escape'){e.preventDefault();return back();}if(e.key==='Tab'){const list=[...o.querySelectorAll('button:not(:disabled),textarea,a[href],summary')].filter(x=>x.offsetParent!==null);const first=list[0],last=list.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===o.querySelector('.ci-sheet'))){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}});
  window.addEventListener('focus',()=>{if(active())ciLoad();});
  return {active,loaded:()=>viewer===telegramId&&!!state,back,bindVideo,audioBack,supportBack,supportSent,reset,remaining:()=>active()&&Number(state?.percent)<100,load:ciLoad,render:ciRender,start:ciStart,steps,premium,profileSaved,record,videoProgress};
})();
