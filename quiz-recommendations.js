/* Additive recommendations. The frozen route, quiz scoring and member receipts remain authoritative. */
window.QuizRecommendations=(function(){
  'use strict';
  let prepared=null;
  let generation=0,owned=null,bypass=false,player=null,audio=null,personal=[],personalOwner='',personalRequest=null;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const owner=()=>isMember&&telegramId?'member:'+telegramId:'';
  const api=(path,body)=>apiRequest(API_URL+'/learning'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{},15000);
  function qrDispose(retrying=false){
    const previous=owned;
    owned=null;
    const ticket=++generation;
    if(player){player.destroy();player=null;}
    if(audio){audio.destroy();audio=null;}
    if(!retrying&&previous?.context==='resume'){
      document.querySelector('#quiz-overlay .quiz-close')?.setAttribute('aria-label','Закрыть тест');
      // Opening the overlay hides the level panel. Wait for navigation to restore its height.
      const origin=previous.origin;
      if(origin?.view)requestAnimationFrame(()=>{
        if(ticket!==generation||!origin.view.classList.contains('active')||window.appBackLayer?.())return;
        if(origin.focus?.isConnected&&origin.focus!==document.body)origin.focus.focus({preventScroll:true});
        window.scrollTo({top:origin.y,behavior:'instant'});
      });
    }}
  function qrReset(){qrDispose();bypass=false;prepared=null;}
  async function qrLoadPersonal(){
    const who=owner();if(!who){personal=[];personalOwner='';return;}
    if(personalRequest?.who===who)return personalRequest.promise;
    const promise=(async()=>{try{const d=await api('/recommendations');if(owner()===who){personal=Array.isArray(d.items)?d.items:[];personalOwner=who;}}catch(e){if(personalOwner!==who)personal=[];}finally{if(personalRequest?.promise===promise)personalRequest=null;}})();
    personalRequest={who,promise};return promise;
  }
  function qrItems(){return personalOwner===owner()?personal:[];}
  function qrNote(text){const el=document.getElementById('learning-note');if(el)el.textContent=text;}
  function qrOffer(data){
    const el=document.getElementById('quiz-learning-offer');if(!el)return;
    el.innerHTML='<div class="quiz-offer-text">Это занятие поможет проработать твою теневую сторону.</div><h3>'+esc(data.lecture.title)+'</h3><p>'+esc(data.reason)+'</p><button class="learning-primary" data-learning="open-recommendation">Смотреть занятие</button>';
  }
  function qrPrepare(result,context){
    if(!result||!['member','post_film'].includes(context))return;
    const who=owner();
    if(prepared?.code===result.code&&prepared.context===context&&prepared.who===who){
      if(prepared.data)qrOffer(prepared.data);
      else if(prepared.failed)qrOfferRetry();
      return;
    }
    const ticket=generation,p={code:result.code,context,who};prepared=p;
    api('/quiz/'+encodeURIComponent(result.code)).then(async data=>{
      if(ticket!==generation||prepared!==p||owner()!==who)return;
      // The result can render before the shadow card mounts its offer.
      // Keep invalid responses out of the cache so that retry stays available.
      if(!data?.lecture?.slug||!data.lecture.title)throw new Error('incomplete_quiz_lecture');
      p.data=data;qrOffer(data);
      if(who){
        try{await(window.quizSavePending||Promise.resolve());if(ticket!==generation||owner()!==who)return;await api('/quiz',{code:result.code});if(owner()!==who)return;p.saved=true;await qrLoadPersonal();if(ticket===generation&&typeof renderPersonalPlanBody==='function')renderPersonalPlanBody();}
        catch(e){/* Result and lecture offer remain usable; explicit opening retries save. */}
      }
    }).catch(()=>{
      if(ticket!==generation||prepared!==p||owner()!==who)return;
      p.failed=true;
      qrOfferRetry();
    });
  }
  function qrOfferRetry(){
    const el=document.getElementById('quiz-learning-offer');if(el)el.innerHTML='<p>Твой результат остаётся здесь. Сейчас не удалось подобрать занятие.</p><button class="learning-primary" data-learning="prepare-retry">Повторить подбор</button>';
  }
  function qrShow(result,context){
    if(bypass||!result||!['member','post_film'].includes(context))return false;
    if(owned?.code===result.code&&owned.context===context)return true;
    qrDispose();owned={code:result.code,context};const ticket=generation,startedOwner=owner();
    document.getElementById('quiz-overlay').scrollTop=0;
    if(typeof quizPauseFilm==='function')quizPauseFilm();if(typeof quizHoloStop==='function')quizHoloStop();
    document.getElementById('quiz-inner').innerHTML='<div class="learning-result"><p class="learning-kicker">'+esc(QUIZ_RESULTS[result.code]?.god||'Твой результат')+'</p><div id="learning-slot" aria-busy="true">Подбираем занятие…</div><p id="learning-note" role="status"></p></div>';
    (prepared?.code===result.code&&prepared.who===startedOwner&&prepared.data?Promise.resolve(prepared.data):api('/quiz/'+encodeURIComponent(result.code))).then(async data=>{
      if(ticket!==generation||owner()!==startedOwner)return;
      owned.data=data;
      await qrRender(data,context,ticket);
      if(ticket!==generation)return;
      if(startedOwner&&owner()===startedOwner&&!(prepared?.saved&&prepared.code===result.code&&prepared.who===startedOwner)){
        const who=startedOwner;try{await (window.quizSavePending||Promise.resolve());if(ticket!==generation||owner()!==who)return;await api('/quiz',{code:result.code});if(owner()!==who)return;await qrLoadPersonal();if(ticket===generation&&typeof renderPersonalPlanBody==='function')renderPersonalPlanBody();}catch(e){if(ticket===generation)qrNote('Занятие открыто. Сохранить рекомендацию на карте пока не удалось.');}
      }
    }).catch(()=>{if(ticket!==generation)return;qrDispose();bypass=true;renderQuizResult();});
    return true;
  }
  async function qrRender(data,context,ticket){
    const l=data.lecture,member=!!isMember;
    window.ClubAppRescue?.target('l_'+safeContentKey(l.slug));
    const resume=context==='resume';
    const intro=resume?'':'<p class="learning-kicker">'+esc(QUIZ_RESULTS[data.code]?.god||'По твоему вопросу')+' · следующий шаг</p>';
    const reason=resume?'':'<p>'+esc(data.reason)+'</p>';
    const back=resume?'':'<button class="learning-quiet" data-learning="result">← К теневой стороне</button>';
    document.getElementById('quiz-inner').innerHTML='<div class="learning-result'+(resume?' learning-resume':'')+'">'+intro+'<h2>'+esc(l.title)+'</h2>'+reason+'<div id="learning-slot"></div><p id="learning-note" role="status">Загружаем занятие…</p>'+(member?'':'<button class="learning-primary" data-learning="join">'+(data.video_ready?'Смотреть полное видео':'Получить полный доступ')+'</button><button class="learning-quiet" data-learning="more">Хочу ещё контента</button>')+back+'</div>';
    if(!member&&window.GuestExperiment?.branch()==='A')GuestExperiment.signal('access_shown');
    if(data.video_ready){
      try{const [manifest]=await Promise.all([api('/media/'+encodeURIComponent(l.slug)),filmEngineReady()]);if(ticket!==generation)return;
        player=new ClubFilmPlayer(document.getElementById('learning-slot'),{position:window.ClubMaterialHistory?.get('learning',l.slug)?.position||0,sources:manifest.sources,expiresIn:manifest.expires_in,text:k=>k==='film.start'?'Смотреть фрагмент':t(k),refreshSources:()=>api('/media/'+encodeURIComponent(l.slug)),onEvent:e=>{if(ticket!==generation)return;if(window.GuestExperiment?.branch()==='A'){if(e.method==='play')GuestExperiment.signal('started');if(e.method==='stop')GuestExperiment.signal('completed');}window.ClubMaterialHistory?.media('learning',l.slug,l.title,e);if(e.method==='stop')qrEnded(data,context);},onFault:code=>{if(ticket===generation&&code==='film_unavailable')window.ClubAppRescue?.fail('content_error');},onDiagnostic:filmDiagnostics('bonus')});
        qrNote('Фрагмент занятия · около 10 минут');return;
      }catch(e){if(ticket!==generation)return;}
    }
    await qrPlayAudio(data,context,ticket,member);
  }
  async function qrPlayAudio(data,context,ticket,full){
    const l=data.lecture;
    try{
      const manifest=full?await apiRequest(API_URL+'/lectures/'+encodeURIComponent(l.slug)+'/audio',{},15000):await api('/media/'+encodeURIComponent(l.slug)+'?kind=audio');
      if(ticket!==generation)return;
      const slot=document.getElementById('learning-slot');slot.innerHTML='';
      audio=new ClubLessonAudio(slot,{url:full?manifest.url:manifest.sources[0].url,lecture:l,
        onPlaying:()=>{if(typeof rememberLastLecture==='function')rememberLastLecture(l,'audio');if(window.GuestExperiment?.branch()==='A')GuestExperiment.signal('started');},
        onEnded:()=>{if(ticket!==generation)return;if(window.GuestExperiment?.branch()==='A')GuestExperiment.signal('completed');qrEnded(data,context);},
        onError:()=>{if(ticket!==generation)return;window.ClubAppRescue?.fail('content_error');qrNote('Не удалось загрузить аудио. Нажми «Воспроизвести», чтобы повторить.');}});
      qrNote(full?'Полная аудиоверсия. Видео этого занятия пока открывается на внешней площадке.':'Короткая аудиоверсия · около 10 минут. Видео готовится.');
    }catch(e){if(ticket!==generation)return;document.getElementById('learning-slot').innerHTML='<button class="learning-primary" data-learning="retry">Повторить загрузку</button>';
      qrNote('Сейчас не удалось открыть занятие.');
      // A retry is still available in the resumed lesson. Keep it reachable.
      if(context!=='resume'||owned?.retried)window.ClubAppRescue?.fail('content_error');}
  }
  function qrEnded(data,context){
    const member=!!isMember;
    // Keep the guest's fragment and its existing payment action on the same screen.
    if(!member){
      if(player?.removeFullscreen?.close)player.removeFullscreen.close();
      qrNote('Фрагмент закончился. Полное занятие доступно в клубе.');
      return;
    }
    if(player){player.destroy();player=null;}if(audio){audio.destroy();audio=null;}
    const resume=context==='resume';
    document.getElementById('quiz-overlay').scrollTop=0;
    document.getElementById('quiz-inner').innerHTML='<div class="learning-result'+(resume?' learning-resume':'')+'"><h2>Продолжим по твоей задаче?</h2><p>Полное занятие и другие рекомендации доступны на твоей карте.</p><button class="learning-primary" data-learning="map">Открыть мою карту</button>'+(resume?'':'<button class="learning-quiet" data-learning="result">← К теневой стороне</button>')+'</div>';
  }
  async function qrResume(slug,current=()=>true){
    const ticket=generation,who=owner();
    const l=await apiRequest(API_URL+'/lectures/'+encodeURIComponent(slug),{},8000);
    if(ticket!==generation||!current()||owner()!==who||window.appBackLayer?.())return;
    if(!l?.title||l.slug!==slug)throw new Error('incomplete_resume_lecture');
    qrReset();
    const data={lecture:l,video_ready:true,code:''};
    const origin={view:document.querySelector('.view.active'),focus:document.activeElement,y:window.scrollY};
    owned={data,context:'resume',origin};
    const overlay=document.getElementById('quiz-overlay');
    qzSetLook(null);
    overlay.querySelector('.quiz-close')?.setAttribute('aria-label','Закрыть занятие');
    overlay.classList.add('open');
    overlay.scrollTop=0;
    await qrRender(data,'resume',generation);
  }
  function qrOriginal(){
    if(owned?.context==='resume'){closeQuiz();return;}
    qrDispose();bypass=true;openQuizShadow();
  }
  document.addEventListener('click',async e=>{
    const button=e.target.closest('[data-learning]');if(!button)return;
    const action=button.dataset.learning;
    if(action==='open-recommendation'){bypass=false;return qrShow(quizResult,quizEntryContext);}
    if(action==='prepare-retry'){
      if(prepared?.failed)prepared=null;
      return qrPrepare(quizResult,quizEntryContext);
    }
    if(action==='result')return qrOriginal();
    if(action==='retry'&&owned?.data){
      const previous=owned;
      qrDispose(true);
      owned={...previous,retried:true};
      return qrRender(owned.data,owned.context,generation);
    }
    if(action==='map'){
      closeQuiz();
      openPersonalPlan();
      const ticket=generation,who=owner();
      await qrLoadPersonal();
      if(ticket===generation&&owner()===who&&document.getElementById('view-library')?.classList.contains('active'))renderPersonalPlanBody();
      return;
    }
    if(action==='join')return openQuizFullAccess();
    if(action==='more'){if(window.GuestExperiment?.active())return GuestExperiment.next();closeQuiz();switchView('library');}
  });
  return {resume:qrResume,pauseMedia:()=>{player?.removeFullscreen?.close();player?.action('pause');audio?.pause();},back:qrOriginal,prepare:qrPrepare,isOpen:()=>!!owned,show:qrShow,reset:qrReset,dispose:qrDispose,loadPersonal:qrLoadPersonal,planItems:qrItems,hasItems:()=>qrItems().length>0};
})();
