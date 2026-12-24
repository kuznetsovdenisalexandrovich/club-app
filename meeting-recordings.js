/* Private Telemost replay. The permanent target is meeting_<calendar event ID>. */
let meetingPlayer=null, meetingGeneration=0, meetingPreviousFocus=null, meetingPreviousOverflow=null;
function pauseMeetingPlayback(){
 if(meetingPlayer?.wantsPlay)meetingPlayer.action('pause');
}
function meetingBack(){
 const surface=meetingPlayer?.wrapper;
 if(surface&&(surface.classList.contains('club-video-expanded')||document.fullscreenElement===surface||surface.contains(document.fullscreenElement))){
  meetingPlayer.removeFullscreen.close();return;
 }
 if(meetingPlayer?.panel&&!meetingPlayer.panel.hidden){
  meetingPlayer.panel.hidden=true;meetingPlayer.retry.focus();return;
 }
 closeMeetingRecording();
}
function meetingLessons(body,items,gen){
 const lessons=Array.isArray(items)?items.filter(item=>item?.slug&&item.title):[];
 if(!lessons.length)throw Error('Missing meeting lessons');
 const note=document.createElement('p');note.setAttribute('role','status');note.hidden=true;
 let pending=false;
 for(const item of lessons){
  const button=document.createElement('button');button.type='button';button.className='lec-link-btn';button.textContent=item.title;
  button.onclick=async()=>{
   if(pending||gen!==meetingGeneration)return;
   if(!isMember){closeMeetingRecording();openPaywall();return;}
   pending=true;
   const label=button.textContent;
   button.textContent='Открываю…';note.hidden=true;
   try{
    // A published lesson can be newer than the cached library or outside its first page.
    let lesson=allLectures.find(l=>l.slug===item.slug);
    if(!lesson||!lesson.title||lesson.recording_access===false||(!lesson.link&&!lesson.link_vk&&!lesson.has_audio)){
     lesson=await apiRequest(API_URL+'/lectures/'+encodeURIComponent(item.slug),{},10000);
    }
    if(gen!==meetingGeneration)return;
    if(!isMember){closeMeetingRecording();openPaywall();return;}
    if(!lesson?.title||lesson.slug!==item.slug||lesson.recording_access===false)throw Error('Missing meeting lesson');
    closeMeetingRecording();openArchiveLecture(item.slug,lesson);
   }catch(e){
    if(gen!==meetingGeneration)return;
    note.textContent='Занятие пока не открылось. Нажми на него ещё раз.';
    button.after(note);note.hidden=false;note.scrollIntoView({block:'nearest'});
   }finally{
    pending=false;button.textContent=label;
   }
  };
  body.append(button);
 }
}
function meetingKeydown(event){
 if(event.key==='Escape'&&!document.fullscreenElement){event.preventDefault();meetingBack();return;}
 if(event.key==='Tab'){
  const panel=document.getElementById('meeting-recording');if(!panel)return;
  const items=Array.from(panel.querySelectorAll('button:not([disabled]),a[href],video[controls],[tabindex="0"]')).filter(x=>x.getClientRects().length);
  const first=items[0],last=items[items.length-1];if(!first)return;
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 }
}
function closeMeetingRecording(){
 meetingGeneration++;if(meetingPlayer){meetingPlayer.destroy();meetingPlayer=null;}
 document.removeEventListener('keydown',meetingKeydown);
 const d=document.getElementById('meeting-recording');if(d)d.remove();
 if(meetingPreviousOverflow!==null){document.body.style.overflow=meetingPreviousOverflow;meetingPreviousOverflow=null;}
 if(meetingPreviousFocus?.isConnected)meetingPreviousFocus.focus({preventScroll:true});meetingPreviousFocus=null;
 if(d)window.appSyncNavigation?.();
}
async function openMeetingRecording(id){
 if(typeof cancelScheduleLive==='function')cancelScheduleLive();
 if(typeof isMember!=='undefined'&&!isMember&&!(typeof isPaused!=='undefined'&&isPaused)){openPaywall();return;}
 closeMeetingRecording();const gen=meetingGeneration;
 id=Number(id);if(!Number.isSafeInteger(id)||id<=0)return;
 if(window.ClubAppRescue)ClubAppRescue.target('meeting_'+id);
 meetingPreviousFocus=document.activeElement;meetingPreviousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 const overlay=document.createElement('div');overlay.id='meeting-recording';overlay.className='meeting-replay-overlay';
 overlay.addEventListener('click',event=>{if(event.target===overlay)closeMeetingRecording();});
 const panel=document.createElement('section');panel.className='meeting-replay-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','meeting-recording-title');
 const header=document.createElement('header');header.className='meeting-replay-header';
 const close=document.createElement('button');close.type='button';close.textContent='×';close.className='meeting-replay-close';close.setAttribute('aria-label','Закрыть запись');close.onclick=closeMeetingRecording;
 const title=document.createElement('h2');title.id='meeting-recording-title';title.textContent='Запись встречи';
 const body=document.createElement('div');body.className='meeting-replay-body';const loading=document.createElement('p');loading.setAttribute('role','status');loading.textContent='Загружаем запись…';body.append(loading);
 header.append(title,close);panel.append(header,body);overlay.append(panel);document.body.append(overlay);
 document.addEventListener('keydown',meetingKeydown);close.focus?.({preventScroll:true});window.appSyncNavigation?.();
 try{
  const data=await apiRequest(API_URL+'/meetings/'+id);
  if(gen!==meetingGeneration)return;
  if(!['library','recording','live','waiting','expired'].includes(data?.state))throw Error('Missing meeting');
  title.textContent=data.title||'Запись встречи';
  if(data.state!=='recording')body.replaceChildren();
  if(data.state==='library'){
   meetingLessons(body,data.lectures,gen);
   if(window.ClubAppRescue)ClubAppRescue.mark('content');return;
  }
  if(data.state==='live'){
   const b=document.createElement('button');b.className='lec-link-btn';b.textContent='Попасть на занятие';b.onclick=()=>openUrl(data.link);body.append(b);return;
  }
  if(data.state!=='recording'){body.textContent=data.state==='expired'?'Срок хранения временной записи истёк. Здесь появятся готовые занятия после публикации.':'Запись появится здесь после встречи и обработки видео.';return;}
  await filmEngineReady();
  if(gen!==meetingGeneration)return;
  // Telegram Desktop can advertise native HLS and then stall or reject the
  // stream mid-playback. Prepare the alternate engine alongside the manifest.
  const windows=/Windows/i.test(window.navigator?.userAgent||'');
  const windowsRecovery=windows && !!window.MediaSource;
  let decoderState='decoder_loading',retried=false;
  function warmDecoder(){
   filmEngineReady(true).then(()=>{
    decoderState=window.Hls?'decoder_ready':'decoder_missing';
   },err=>{
    decoderState=err?.message==='Video engine timeout'?'decoder_timeout':'decoder_load_failed';
   });
  }
  if(windowsRecovery && !window.Hls)warmDecoder();
  // Never wait on the library or restart media from an async callback. A
  // failed warmup gets one more chance alongside an existing mirror attempt.
  function meetingDecoderStatus(){
   if(!windowsRecovery)return 'decoder_no_mse';
   if(window.Hls)return window.Hls.isSupported()?'decoder_ready':'decoder_unsupported';
   const state=decoderState;
   if(!retried && state!=='decoder_loading' && gen===meetingGeneration){
    retried=true;decoderState='decoder_loading';warmDecoder();
   }
   return state;
  }
  const path=API_URL+'/media/meeting/'+id+'/replay?direct_capable=1';
  const media=await apiRequest(path);
  if(gen!==meetingGeneration)return;
  body.replaceChildren();
  const nativeStartupRecovery=windowsRecovery||/Android/i.test(window.navigator?.userAgent||'');
  meetingPlayer=new ClubFilmPlayer(body,{nativeStartupRecovery,meetingDecoderStatus:windows?meetingDecoderStatus:null,desktopDecoderRecovery:windowsRecovery||window.filmDesktopDecoder?.(),position:window.ClubMaterialHistory?.get('meeting',String(id))?.position||0,sources:media.sources,text:key=>key==='film.start'?'Смотреть запись':key==='funnel.title'?'Запись занятия':t(key),expiresIn:media.expires_in,refreshSources:()=>refreshFilmSources(path),onEvent:e=>{
    if(e.method==='play'){
      if(typeof plPause==='function')plPause();
      if(typeof filmPipPause==='function')filmPipPause();
    }
    window.ClubMaterialHistory?.media('meeting',String(id),data.title,e);},onDiagnostic:filmDiagnostics('meeting')});
 }catch(e){if(gen!==meetingGeneration)return;body.replaceChildren();const message=document.createElement('p');message.textContent='Запись пока не загрузилась. Попробуй ещё раз.';body.append(message);const b=document.createElement('button');b.className='lec-link-btn';b.textContent='Повторить';b.onclick=()=>openMeetingRecording(id);body.append(b);}
}
let meetingNoticeTimer;
function renderMeetingNotice(notice){
 let box=document.getElementById('meeting-recording-notice');
 if(!box){const calendar=document.getElementById('cal-widget-grid');if(!calendar)return;box=document.createElement('div');box.id='meeting-recording-notice';calendar.parentNode.insertBefore(box,calendar);}
 clearTimeout(meetingNoticeTimer);box.replaceChildren();
 if(!notice)return;const remaining=Date.parse(notice.until)-Date.now();if(!(remaining>0))return;
 const button=document.createElement('button');button.className='lec-link-btn';button.style.cssText='width:100%;margin:12px 0';button.textContent=notice.title;button.onclick=()=>openMeetingRecording(notice.event_id);box.append(button);
 meetingNoticeTimer=setTimeout(()=>box.replaceChildren(),Math.min(remaining,2147483647));
}
