/* Public player for reviewed lesson quizzes; answers and ownership stay server-side. */
let kqCatalog=null,kqAttempt=null,kqQuiz=null,kqSelected=[],kqBusy=false,kqScreen='list';
let kqViewEpoch=0;
// In-memory only. A trip back to Games reloads the catalogue, even during an answer.
let kqOwner=null;
const kqInProgress=new WeakSet();
const kqDrafts=new WeakMap(),kqStarts=new WeakMap();
let kqAnchor=null,kqStreamAnchor=null;
function kqLessonRow(quiz){
 return Array.from(kqPanel().querySelectorAll('.kq-lesson')).find(el=>el.dataset.quizId===String(quiz.id));
}
function kqLessonPosition(quiz){return kqLessonRow(quiz)?.getBoundingClientRect().top}
function kqStreamTile(key){
 return Array.from(kqPanel().querySelectorAll('.kq-stream-tile')).find(el=>el.dataset.streamKey===key);
}
function kqRestoreRow(row,top){
 if(!row)return;
 const rect=row.getBoundingClientRect();
 const safe=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top'))||0;
 const nav=document.getElementById('tabbar');
 const games=document.getElementById('view-games');
 const box=games?.clientHeight&&games.scrollHeight>games.clientHeight?games.getBoundingClientRect():null;
 const bottom=box?.bottom??(nav?.offsetHeight?nav.getBoundingClientRect().top:innerHeight);
 // Keep the tapped row in place, moving only as far as needed after a resize.
 const target=Math.max(box?box.top+16:safe+12,Math.min(top??innerHeight*.32,bottom-rect.height-12));
 row.focus({preventScroll:true});
 if(box)games.scrollTop+=rect.top-target;else window.scrollBy(0,rect.top-target);
}
function kqRestoreLesson(quiz){
 kqRestoreRow(kqLessonRow(quiz),kqAnchor?.quiz===quiz?kqAnchor.top:null);
}
function kqStreamBack(){
 return '<button type="button" class="kq-breadcrumb kq-local-back" onclick="kqReturnToStream()">← К занятиям</button>';
}
function kqLeave(){window.ClubTables?.close();if(kqQuiz)globalThis.GameInsights?.leave('quiz_'+kqQuiz.id);window.ClubArcades?.leave();if(kqLectureDialog?.open)kqLectureDialog.close();kqViewEpoch++;kqBusy=false;document.documentElement.removeAttribute('data-kq-playing');}
function kqCurrent(epoch){return epoch===kqViewEpoch&&!kqPanel().hidden&&document.getElementById('view-games')?.classList.contains('active');}
const KQ_LOCK='<svg width="18" height="20" viewBox="0 0 20 22" fill="none" aria-hidden="true"><rect x="3" y="9" width="14" height="11" rx="3" stroke="currentColor"/><path d="M6 9V6a4 4 0 0 1 8 0v3" stroke="currentColor"/></svg>';
function kqSetScreen(screen){kqScreen=screen;document.documentElement.dataset.kqScreen=screen;kqHeaderSync()}
function kqPanel(){return document.getElementById('kq-panel')}
function kqHome(){kqLeave();gameCategoryCovers();if(typeof ggLeave==='function')ggLeave();gameProgressSync();document.documentElement.removeAttribute('data-kq-playing');document.documentElement.removeAttribute('data-games-category');document.querySelector('.kq-categories').hidden=false;document.getElementById('gg-list').style.display='none';kqPanel().hidden=true;syncTgBackButton('games');ggToTop()}
function kqCategory(kind){kqLeave();if(typeof ggLeave==='function')ggLeave();if(kind==='god'){openQuiz();return}document.documentElement.setAttribute('data-games-category',kind);document.querySelector('.kq-categories').hidden=true;document.getElementById('gg-list').style.display=kind==='ai'?'':'none';kqPanel().hidden=kind!=='quizzes';syncTgBackButton('games');ggToTop(kqViewEpoch);if(kind==='quizzes')kqOpen()}

async function kqAPI(path,body){
 const legacy=['/gallery','/features','/access/buy'].includes(path);
 if(!legacy)await kqSession();
 return apiRequest(API_URL+(legacy?'/knowledge-quizzes':'/quiz-public')+path,{...(body?{method:'POST',body:JSON.stringify(body)}:{}),headers:{'Content-Type':'application/json',...(!legacy&&kqGuestToken?{'X-Quiz-Guest':kqGuestToken}:{})}},30000);
}
function kqDots(){gameProgressSync();const category=document.getElementById('kq-category');let lock=category.querySelector('.kq-access-lock');if(kqCatalog&&!kqCatalog.access.allowed&&!lock){lock=document.createElement('span');lock.className='kq-access-lock';lock.innerHTML=KQ_LOCK;category.prepend(lock)}if(lock)lock.hidden=!!kqCatalog?.access.allowed;const has=kqCatalog?.quizzes.some(q=>q.new);document.getElementById('kq-category').classList.toggle('kq-new',!!has);document.querySelectorAll('#tab-games').forEach(el=>{if((el.getAttribute('onclick')||'').includes("'games'"))el.classList.toggle('kq-new',!!has)})}
function kqUseCatalog(catalog){
 const owner=JSON.stringify([telegramId||null,kqGuestToken]);
 if(kqOwner!==owner){
  kqOwner=owner;kqLastResults={};
 }else if(catalog.access?.allowed&&kqCatalog?.access?.allowed){
  // Keep the object a pending request is attached to. Always take new metadata,
  // and let /start validate unsent choices against the current question.
  const active=new Map(kqCatalog.quizzes.filter(q=>kqDrafts.has(q)||kqStarts.has(q)||kqInProgress.has(q)).map(q=>[q.id,q]));
  catalog.quizzes=catalog.quizzes.map(row=>{
   const quiz=active.get(row.id);
   if(!quiz||quiz.lecture_slug!==row.lecture_slug||quiz.question_count!==row.question_count||
      quiz.published_version!==row.published_version)return row;
   Object.assign(quiz,row);
   const next=kqDrafts.get(quiz)?.next;
   if(next)kqUpdateProgress(quiz,next);
   return quiz;
  });
 }
 kqCatalog=catalog;
}
async function kqLoad(){
 // Direct entries already load the catalogue in kqOpen. Ignore stale home responses.
 if(kqPanel()?.hidden===false)return kqCatalog;
 const epoch=kqViewEpoch,owner=telegramId;
 try{
  const catalog=await kqAPI('');
  if(epoch!==kqViewEpoch||owner!==telegramId)return kqCatalog;
  kqUseCatalog(catalog);kqDots();return catalog;
 }catch(e){return null}
}
async function kqOpen(id){kqLeave();kqStreamAnchor=null;kqAnchor=null;const epoch=kqViewEpoch,owner=telegramId;if(gameInvite?.kind==='quiz')gameInvite=null;document.documentElement.setAttribute('data-games-category','quizzes');document.querySelector('.kq-categories').hidden=true;document.getElementById('gg-list').style.display='none';syncTgBackButton('games');kqSetScreen('list');kqStreamKey=null;kqAttempt=null;kqPanel().hidden=false;kqPanel().innerHTML='<p>Загружаю квизы…</p>';try{const catalog=await kqAPI('');if(!kqCurrent(epoch))return;if(owner!==telegramId)throw Error('Quiz viewer changed');kqUseCatalog(catalog);kqDots();if(id){const q=kqCatalog.quizzes.find(q=>q.id===id);if(q){kqIntro(q.id);return}}kqList();
 if(id){
  const note=document.createElement('p');
  note.className='kq-summary';
  note.setAttribute('role','status');
  note.textContent=catalog.quizzes.length?'Квиз по ссылке недоступен. Выбери другой в списке.':'Квиз по ссылке недоступен.';
  kqPanel().prepend(note);
 }
 }catch(e){if(!kqCurrent(epoch))return;kqPanel().innerHTML=e.message==='Нужна действующая подписка клуба'?kqSubscriptionGate():'<div class="kq-load-error"><h2>Квизы пока не загрузились</h2><p>Попробуй ещё раз или вернись к другим играм.</p><button class="lec-link-btn" onclick="kqOpen('+(id?jsArg(id):'')+')">Повторить загрузку</button><button class="lec-link-btn" onclick="kqHome()">Вернуться к играм</button></div>'}}
function kqSubscriptionGate(){return `<div class="kq-welcome">
  <section class="kq-preview">
    <div class="kq-preview-lead"><div><span class="kq-eyebrow">Квизы по занятиям</span><h2>Закрепи<br>знания</h2></div>${gameCoverMarkup('','quizzes','kq-preview-art')}</div>
    <p class="kq-preview-copy">Проверь, что запомнилось, и разбери ответы. Если что-то упустил — можно попробовать снова.</p>
    <div class="kq-access-note">${KQ_LOCK}<span>Для участников клуба. Доступ к квизам зависит от уровня.</span></div>
    <button type="button" class="kq-join" onclick="openAccessPage()">Получить полный доступ <span aria-hidden="true">→</span></button>
  </section>
  <section class="kq-free"><span class="kq-eyebrow">Можно попробовать бесплатно</span><h3>Кто ты из богов продаж?</h3><p>Узнай свой стиль продаж, сильные стороны и то, что стоит развить.</p><button type="button" class="kq-try" onclick="openQuiz()">Пройти тест <span aria-hidden="true">→</span></button></section>
  <button type="button" class="kq-return" onclick="kqHome()">← Вернуться к играм</button>
</div>`}

function kqList(){
 const key=kqScreen==='stream'?kqStreamKey:null;
 kqLeave();
 document.documentElement.removeAttribute('data-kq-playing');document.querySelector('.kq-categories').hidden=true;kqSetScreen('list');kqStreamKey=null;
 const rows=kqCatalog.quizzes,groups=kqGroups();
 kqPanel().innerHTML=!rows.length?'<p class="kq-summary">Опубликованных квизов пока нет.</p>':
  '<p class="kq-summary">'+gameProgressSummary(rows)+'</p><div class="kq-stream-list">'+groups.map(group=>'<button class="kq-stream kq-stream-tile" data-stream-key="'+escapeHtml(group.key)+'" onclick="kqStream('+jsArg(group.key)+')"><img src="'+escapeHtml(group.rows[0].stream_cover||GAME_COVER_DEFAULTS.quizzes)+'" alt="" class="game-category-cover" data-game-cover="quizzes" onerror="gameCoverFallback(this)"><span class="kq-stream-name">'+escapeHtml(group.title)+'</span><span class="kq-stream-stats">'+gameProgressSummary(group.rows,'\n')+'</span>'+gameProgressBar(gameProgressStats(group.rows).percent)+'</button>').join('')+'</div>'+kqProgressNote();
 gameProgressSync();
 const tile=key!==null&&kqStreamTile(key);
 if(tile)kqRestoreRow(tile,kqStreamAnchor?.key===key?kqStreamAnchor.top:null);
 else ggToTop(kqViewEpoch);
}
async function kqBuy(){if(kqBusy)return;kqBusy=true;try{const access=await kqAPI('/access/buy',{});points=access.points;renderLevelCard();await kqOpen();showToast('Квизы открыты до конца подписки')}catch(e){showToast(e.message||'Не удалось открыть доступ')}finally{kqBusy=false}}
function kqCountLabel(n){
 const last=n%10;
 return n+' '+(n%100>=11&&n%100<=14?'вопросов':last===1?'вопрос':last>=2&&last<=4?'вопроса':'вопросов');
}
function kqStartLabel(q){
 if(kqDrafts.get(q)?.next)return 'Посмотреть разбор';
 if(kqDrafts.has(q)||kqInProgress.has(q))return 'Продолжить';
 return q.finished?'Пройти ещё раз':q.progress_percent>0?'Продолжить':'Начать';
}
function kqIntro(id){
 const q=kqCatalog.quizzes.find(q=>q.id===id);if(!q)return;
 if(kqScreen==='stream'){
   const top=kqLessonPosition(q);
   kqAnchor=top==null?null:{quiz:q,top};
 }
 kqLeave();document.documentElement.removeAttribute('data-kq-playing');ggToTop(kqViewEpoch);
 if(!kqCatalog.access.allowed&&!gameInviteQuiz()){kqList();return}kqQuiz=q;globalThis.GameInsights?.open('quiz_'+q.id);kqStreamKey=q.stream_key||'';document.querySelector('.kq-categories').hidden=true;kqSetScreen('intro');kqPanel().innerHTML='<button class="lec-link-btn kq-local-back" onclick="kqReturnToStream()">← К занятиям</button><h2>'+escapeHtml(q.title)+'</h2><p class="kq-rules">'+escapeHtml(q.rules)+'</p><p class="kq-stats">'+kqCountLabel(q.question_count)+' · Для прохождения — '+q.pass_percent+'%</p>'+(q.finished?'<p class="kq-muted">Лучший результат сохранится.</p>':'')+'<div class="kq-intro-actions"><button class="lec-link-btn access-btn" onclick="kqStart()">'+kqStartLabel(q)+'</button>'+kqLectureButton()+'</div>'+kqResultLink();try{Telegram.WebApp.BackButton.show()}catch(e){}}
async function kqStart(){
 if(kqBusy)return;
 const epoch=kqViewEpoch,quiz=kqQuiz;
 const button=kqPanel().querySelector?.('button[onclick="kqStart()"]');
 const label=button?.textContent;
 if(button){button.disabled=true;button.textContent='Открываю…'}
 kqBusy=true;
 try{
  const draft=kqDrafts.get(quiz);
  // A submit may already have reached the server, including the last answer.
  // Resume that attempt before /start can create a new one.
  let attempt=draft?.sent?draft.attempt:null;
  if(!attempt){
   if(!kqStarts.has(quiz)){
    const loading=kqAPI('/'+quiz.id+'/start',{}).finally(()=>kqStarts.delete(quiz));
    kqStarts.set(quiz,loading);
   }
   attempt=await kqStarts.get(quiz);
  }
  if(!kqCurrent(epoch))return;
  if(!attempt.finished&&!draft?.next?.finished)kqInProgress.add(quiz);
  kqAttempt=attempt;globalThis.GameInsights?.start('quiz_'+quiz.id,{level:1});quiz.new=false;kqDots();kqRenderQuestion();
 }catch(e){if(kqCurrent(epoch))showToast('Не удалось открыть квиз. Попробуй ещё раз.')}
 finally{
  if(button?.isConnected){button.disabled=false;button.textContent=label}
  if(epoch===kqViewEpoch)kqBusy=false;
 }
}
function kqRenderQuestion(){if(kqAttempt.finished){kqFinish();return}kqSetScreen('question');document.documentElement.setAttribute('data-kq-playing','');kqSelected=[];const q=kqAttempt.question;kqPanel().innerHTML=kqStreamBack()+'<div class="kq-progress" role="progressbar" aria-valuenow="'+kqAttempt.index+'" aria-valuemin="0" aria-valuemax="'+kqAttempt.total+'"><span style="width:'+Math.round(kqAttempt.index/kqAttempt.total*100)+'%"></span></div><p class="kq-muted">Вопрос '+(kqAttempt.index+1)+' из '+kqAttempt.total+' · '+(q.multiple?'Выбери все правильные ответы':'Один правильный ответ')+'</p><h2>'+escapeHtml(q.text)+'</h2>'+(q.image_url?'<img class="kq-image" src="'+escapeHtml(q.image_url)+'" alt="Иллюстрация к вопросу">':'')+'<div class="kq-options">'+q.options.map((o,i)=>'<button type="button" aria-pressed="false" data-kq-option="'+i+'" onclick="kqSelect('+i+')">'+escapeHtml(o)+'</button>').join('')+'</div><button class="lec-link-btn access-btn" id="kq-answer" onclick="kqAnswer()" disabled>Ответить</button><div id="kq-feedback" aria-live="polite"></div>'+kqResultLink();
 const draft=kqDrafts.get(kqQuiz);
 if(!draft?.sent)ggToTop(kqViewEpoch);
 if(!draft)return;
 if(draft.attempt.attempt_id!==kqAttempt.attempt_id||draft.attempt.index!==kqAttempt.index||
    !!draft.attempt.question.multiple!==!!q.multiple||
    draft.attempt.question.text!==q.text||JSON.stringify(draft.attempt.question.options)!==JSON.stringify(q.options)){
  kqDrafts.delete(kqQuiz);return;
 }
 kqSelected=draft.selected.slice();
 kqPaintChoice(!!draft.sent);
 if(draft.next)kqFeedback(draft.next);
 else if(draft.sent)kqRetryButton(draft);
}
function kqPaintChoice(locked){
 kqPanel().querySelectorAll('[data-kq-option]').forEach(b=>{
  b.disabled=locked;
  b.setAttribute('aria-pressed',String(kqSelected.includes(Number(b.dataset.kqOption))));
 });
 document.getElementById('kq-answer').disabled=locked||!kqSelected.length;
}
function kqSelect(i){
 if(kqBusy||kqScreen!=='question'||kqDrafts.get(kqQuiz)?.sent)return;
 if(kqAttempt.question.multiple)kqSelected=kqSelected.includes(i)?kqSelected.filter(x=>x!==i):[...kqSelected,i];
 else kqSelected=[i];
 if(kqSelected.length)kqDrafts.set(kqQuiz,{attempt:kqAttempt,selected:kqSelected.slice()});
 else kqDrafts.delete(kqQuiz);
 kqPaintChoice(false);
}
function kqRetryButton(draft){
 const b=document.getElementById('kq-answer');
 b.disabled=!!draft.request;
 b.textContent=b.disabled?'Проверяю…':'Отправить ответ ещё раз';
 b.scrollIntoView?.({block:'nearest'});
}
async function kqAnswer(){
 const quiz=kqQuiz;
 if(kqBusy||!kqSelected.length||kqDrafts.get(quiz)?.request)return;
 const draft={attempt:kqAttempt,selected:kqSelected.slice(),sent:true};
 kqDrafts.set(quiz,draft);kqBusy=true;
 const epoch=kqViewEpoch;
 // A return to the same question can reattach to this request. A different
 // question, catalogue or tab must never receive its feedback.
 const visible=()=>kqCurrent(epoch)||(kqQuiz===quiz&&kqScreen==='question'&&kqCurrent(kqViewEpoch)&&kqAttempt===draft.attempt&&kqDrafts.get(quiz)===draft);
 try{
  const b=document.getElementById('kq-answer');b.disabled=true;b.textContent='Проверяю…';
  kqPanel().querySelectorAll('[data-kq-option]').forEach(option=>option.disabled=true);
  draft.request=kqAPI('/attempt/'+kqAttempt.attempt_id+'/answer',{index:kqAttempt.index,selected:draft.selected.slice()});
  const next=await draft.request;
  if(!next?.feedback||!Array.isArray(next.feedback.correct_options))throw Error('Missing feedback');
  globalThis.GameInsights?.emit('answer',{level:(draft.attempt.index||0)+1,ref:next.feedback.correct?'correct':'wrong'});draft.next=next;
  if(visible())kqFeedback(next);
  else if(kqCatalog?.quizzes.includes(quiz)){
   // Back has already returned to the list. Update only its progress.
   kqRememberAttempt(quiz,next);
   if(kqCurrent(kqViewEpoch)){
    if(kqScreen==='stream')kqRefreshLesson(quiz);
    if(kqScreen==='list')kqRefreshStream(quiz);
   }
  }
 }catch(e){
  draft.request=null;
  if(!visible())return;
  if(e.status===409||e.status===404){
   kqDrafts.delete(quiz);
   void kqOpen(quiz.id);
   return;
  }
  // An identical index and selection is an idempotent read of an accepted
  // answer. Never silently replace it with a different choice on retry.
  kqRetryButton(draft);
 }finally{if(epoch===kqViewEpoch)kqBusy=false}
}
function kqExplanation(raw){
 const text=String(raw||'');
 const match=/\s*Фрагмент(?:ы)? занятия:\s*([\d:–—;\s-]+)\.?\s*$/i.exec(text);
 if(!match)return escapeHtml(text);
 const fragments=[];
 for(const item of match[1].split(';')){
  const range=/^(\d{1,3}(?::\d\d){1,2})\s*[-–—]\s*(\d{1,3}(?::\d\d){1,2})$/.exec(item.trim());
  if(!range)return escapeHtml(text);
  const from=ggTimecodeSeconds(range[1]),to=ggTimecodeSeconds(range[2]);
  if(from===null||to===null||from>=to)return escapeHtml(text);
  const label=range[1]+'–'+range[2];
  const playable=kqQuiz?.lecture_slug&&typeof isMember!=='undefined'&&isMember&&!tourActive;
  fragments.push(playable?'<button type="button" class="kq-time" aria-label="Слушать фрагмент '+label+'" onclick="kqPlayMoment(this,'+from+')"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M2 1L11 6L2 11Z"/></svg>'+label+'</button>':'<span>'+label+'</span>');
 }
 return escapeHtml(text.slice(0,match.index))+'<span class="kq-times" role="group" aria-label="Фрагменты занятия">'+fragments.join('')+'</span>';
}

let kqMomentRequest=0;
async function kqPlayMoment(button,sec){
 const epoch=kqViewEpoch, key=kqQuiz?.lecture_slug, id=++kqMomentRequest;
 const active=()=>id===kqMomentRequest&&button.isConnected&&kqScreen==='feedback'&&kqCurrent(epoch)&&isMember&&!tourActive;
 if(!key||!active()||!ensureBotAccess(()=>{if(active())kqPlayMoment(button,sec)}))return;
 button.setAttribute('aria-busy','true');
 try{
  if(plTrack?.lec.slug===key&&!plPreview[key]){
   plJumpToMark(sec);
  }else{
   let l=allLectures.find(item=>item.slug===key);
   if(!plHasAudio(l)||l.recording_access===false)l=await apiRequest(API_URL+'/lectures/'+encodeURIComponent(key),{},10000);
   if(!active())return;
   if(l?.slug!==key||!plHasAudio(l)||l.recording_access===false)return kqWatchLecture(key);
   kqLectureItems=[l];
   plPendingSeek={slug:key,sec};
   const mounted=document.body?.classList.contains('player-open');
   playLecture(0,'quiz-lesson');
   if(!mounted&&document.body?.classList.contains('player-open')){
    const feedback=document.getElementById('kq-feedback');
    if(feedback)kqRevealFeedback(feedback);
   }
  }
  plOpenFull();
 }catch(e){
  if(active())showToast('Не удалось открыть фрагмент. Нажми на время ещё раз.');
 }finally{button.removeAttribute('aria-busy')}
}

function kqFeedback(next){
 const b=document.getElementById('kq-answer');
 if(!next.finished)kqDrafts.delete(kqQuiz);
 kqSetScreen('feedback');
 kqPanel().querySelectorAll('[data-kq-option]').forEach(option=>{
  option.disabled=true;
  if(next.feedback.correct_options.includes(Number(option.dataset.kqOption)))option.classList.add('kq-correct');
 });
 kqAttempt=next;kqRememberAttempt();
 const bar=kqPanel().querySelector('.kq-progress');
 bar.setAttribute('aria-valuenow',next.index);
 bar.firstElementChild.style.width=Math.round(next.index/next.total*100)+'%';
 b.remove();document.getElementById('kq-feedback').innerHTML='<h3>'+(next.feedback.correct?'Верно':'Разберём ответ')+'</h3><p>'+kqExplanation(next.feedback.explanation)+'</p><button class="lec-link-btn access-btn" onclick="kqRenderQuestion()">'+(next.finished?'Посмотреть результат':'Следующий вопрос')+'</button>';
 const feedback=document.getElementById('kq-feedback');
 kqRevealFeedback(feedback);
}
function kqRevealFeedback(feedback){
 const rect=feedback.getBoundingClientRect(),games=document.getElementById('view-games');
 if(games?.clientHeight&&games.scrollHeight>games.clientHeight){
  // Keep the Telegram safe area in place. scrollIntoView can move both scrollers.
  const box=games.getBoundingClientRect();
  const top=rect.top-box.top-20,bottom=rect.bottom-box.bottom+20;
  games.scrollTop+=rect.height>box.height-40||top<0?top:Math.max(0,bottom);
 }else feedback.scrollIntoView({block:rect.height>window.innerHeight-48?'start':'nearest'});
}
async function kqNextQuiz(button){
 const epoch=kqViewEpoch,id=kqAttempt?.next_quiz_id;
 if(kqScreen!=='result'||!id||kqBusy||button.disabled||!kqCurrent(epoch))return;
 // Reuse the same catalogue objects: drafts and pending requests are keyed by quiz.
 if(kqCatalog.access.allowed&&kqCatalog.quizzes.some(q=>q.id===id)){
  kqIntro(id);return;
 }
 // A quiz could have been published while the previous one was being played.
 // Keep the result and navigation usable until the new lesson is available.
 const label=button.textContent;
 const notice=button.parentElement.querySelector('[role="status"]');
 notice.hidden=true;notice.textContent='';
 function explain(text){notice.textContent=text;notice.hidden=false}
 button.disabled=true;button.textContent='Открываю квиз…';
 const active=()=>button.isConnected&&kqCurrent(epoch)&&kqScreen==='result'&&!kqBusy&&!kqLectureDialog?.open;
 try{
  const catalog=await kqAPI('');
  if(!active())return;
  const next=catalog.quizzes.find(q=>q.id===id);
  if(!next||!catalog.access.allowed){explain('Следующий квиз пока недоступен.');return}
  if(!kqCatalog.access.allowed)kqUseCatalog(catalog);
  else kqCatalog.quizzes.push(next);
  kqIntro(id);
 }catch(e){
  if(active())explain('Не удалось открыть квиз. Попробуй ещё раз.');
 }finally{button.disabled=false;button.textContent=label}
}
function kqFinish(){
 if(kqScreen==='result')return;kqDrafts.delete(kqQuiz);kqSetScreen('result');document.documentElement.removeAttribute('data-kq-playing');ggToTop(kqViewEpoch);
 const a=kqAttempt;globalThis.GameInsights?.emit('result',{score:a.score100||0,level:a.total||1,ref:a.passed?'passed':'failed'});kqRememberAttempt();kqLastResults[kqQuiz.id]=a.attempt_id;if(a.passed)kqQuiz.completed=true;
 const next=a.next_quiz_id&&a.next_lesson;
 const message=!a.passed?'Для прохождения нужно '+(a.pass_percent??kqQuiz.pass_percent)+'% правильных ответов.':'Квиз пройден!';
 const back='<button class="lec-link-btn access-btn" onclick="kqReturnToStream()">К занятиям потока</button>';
 const actions=!a.passed?(a.lecture_slug?'<button class="lec-link-btn access-btn" onclick="kqWatchLecture()">Посмотреть занятие</button>':''):next?'<button class="lec-link-btn access-btn" onclick="kqNextQuiz(this)">Следующий квиз</button><span role="status" hidden></span><button class="lec-link-btn" onclick="kqWatchLecture('+jsArg(a.next_lesson.slug)+')">Сначала посмотреть занятие</button>':back;
 kqPanel().innerHTML='<div class="kq-result-score">'+(a.score100??Math.round(a.correct_count/a.total*100))+'<span>из 100</span></div><p class="kq-result-message">'+escapeHtml(message)+'</p><p class="kq-muted">Правильных ответов: '+a.correct_count+' из '+a.total+'</p><div class="kq-result-actions">'+actions+'</div>'+kqResultLink()+'<div class="kq-result-secondary"><button class="kq-breadcrumb" onclick="kqStart()">Пройти ещё раз</button>'+(actions===back?'':'<button class="kq-breadcrumb" onclick="kqReturnToStream()">К занятиям потока</button>')+'</div>';
 if(a.awarded&&!a.displayedReward){a.displayedReward=true;points+=a.awarded;renderLevelCard()}
}
function kqBack(){if(window.ClubTables?.back())return true;if(window.ClubArcades?.back())return true;if(!document.getElementById('view-games')?.classList.contains('active')||!document.documentElement.hasAttribute('data-games-category'))return false;if(kqBusy&&kqScreen==='stream')return true;if(!kqPanel().hidden&&kqScreen==='stream')kqList();else if(!kqPanel().hidden&&kqScreen!=='list')kqReturnToStream();else kqHome();return true}

async function openKnowledgeQuiz(id){await waitProfile(8000);switchView('games');document.getElementById('gg-list').style.display='none';await kqOpen(id)}
let kqFeatures=null,kqFeaturesAt=0,kqFeatureRequest=null;
async function kqRefreshLocks(){if(!telegramId)return null;if(kqFeatures&&Date.now()-kqFeaturesAt<30000)return kqFeatures;if(kqFeatureRequest)return kqFeatureRequest;kqFeatureRequest=(async()=>{try{kqFeatures=await kqAPI('/features');kqFeaturesAt=Date.now();if(!kqCatalog)kqLoad();document.querySelectorAll('.personal-digest-entry').forEach(b=>{if(b.id==='digest-top-notice')return;let icon=b.querySelector('.kq-access-lock');if(!kqFeatures.personal_digest.allowed&&!icon){icon=document.createElement('span');icon.className='kq-access-lock';icon.innerHTML=KQ_LOCK;b.prepend(icon)}if(icon)icon.hidden=kqFeatures.personal_digest.allowed;b.title=kqFeatures.personal_digest.allowed?'':'Откроется с '+kqFeatures.personal_digest.required_level+'-го уровня'});return kqFeatures}catch(e){return null}finally{kqFeatureRequest=null}})();return kqFeatureRequest}
async function kqDigestAccess(current=()=>true){const features=await kqRefreshLocks();if(!current())return false;if(!features)return true;if(features.personal_digest.allowed)return true;document.getElementById('insights-lock-text').textContent='Персональная выжимка откроется с '+features.personal_digest.required_level+'-го уровня. Проходи занятия и задания, чтобы набирать баллы и повышать уровень.';document.getElementById('insights-lock-overlay').classList.add('open');return false}

async function openGameCategory(kind){await waitProfile(8000);switchView('games');document.querySelector('.kq-categories').hidden=false;kqCategory(kind==='gods'?'god':kind)}

const GAME_COVER_DEFAULTS={arcades:'arcades/v1/cover.png',ai:'game-covers/ai.jpg',god:window.clubGodCover||'game-covers/gods.jpg',quizzes:'game-covers/quizzes.jpg'};
function gameCoverFallback(img){if(img.dataset.fallbackDone){img.style.visibility='hidden';return}img.dataset.fallbackDone='1';img.src=GAME_COVER_DEFAULTS[img.dataset.gameCover]||GAME_COVER_DEFAULTS.ai}
function gameCoverMarkup(url,kind,cls){const src=/^https:\/\//.test(url||'')?url:GAME_COVER_DEFAULTS[kind];return '<img class="'+cls+'" src="'+escapeHtml(src)+'" data-game-cover="'+kind+'" onerror="gameCoverFallback(this)" alt="" loading="lazy" width="960" height="640">'}
// Category images belong to the games screen. A slow gallery must not
// block local covers, or start a request on every unrelated app launch.
let categoryGalleryStarted=false;
async function gameCategoryCovers(){
 if(categoryGalleryStarted)return;
 const cards=Array.from(document.querySelectorAll('.kq-categories [data-game-cover]'));
 if(!cards.length)return;
 categoryGalleryStarted=true;
 for(const img of cards){
  const local=GAME_COVER_DEFAULTS[img.dataset.gameCover];
  if(!local||img.hasAttribute('src'))continue;
  // Keep the label and tap area usable even after a terminal image error.
  const mark=document.createElement('span');
  mark.className='game-category-cover game-cover-missing';
  mark.setAttribute('aria-hidden','true');
  mark.innerHTML='<i class="tab-sign" data-i="2"></i>';
  img.addEventListener('error',()=>{
   if(img.naturalWidth||!img.complete)return;
   img.style.display='none';
   img.after(mark);
  });
  img.addEventListener('load',()=>{mark.remove();img.style.removeProperty('display')});
  // Stage a local image off-DOM. Install the original on success or try
  // once outside a bad cache entry. A final error reaches normal reporting.
  const probe=new Image();
  probe.onload=probe.onerror=()=>{
   probe.onload=probe.onerror=null;
   if(img.hasAttribute('src'))return;
   img.src=probe.naturalWidth?local:local+'?retry=1';
  };
  probe.src=local;
 }
 try{
  const images=await kqAPI('/gallery');
  for(const img of cards){
   const url=images?.[img.dataset.gameCover];
   if(!/^https:\/\//.test(url||'')||img.src===url)continue;
   const preview=new Image();
   preview.onload=()=>{
    if(!preview.naturalWidth)return;
    const fallback=img.getAttribute('src')||GAME_COVER_DEFAULTS[img.dataset.gameCover];
    img.onerror=()=>{img.onerror=null;img.src=fallback};
    img.src=url;
   };
   preview.src=url;
  }
 }catch(ignore){}
}

/* Completion and correctness are separate. No synthetic results or demo games. */
let kqStreamKey=null;
function gamePercent(value){return Math.max(0,Math.min(100,Number(value)||0))}
function gameProgressBar(value,label='Пройдено'){
 const p=gamePercent(value),h=48+p*.84;
 return '<span class="game-edge-progress" role="progressbar" aria-label="'+escapeHtml(label)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(p)+'" style="--progress-hue:'+h+'"><span style="width:'+p+'%"></span></span>';
}
function gameProgressStats(rows){
 const total=rows.length,done=rows.filter(q=>q.finished===true||gamePercent(q.progress_percent)===100).length;
 const finished=rows.filter(q=>q.finished&&Number.isFinite(q.correct_count)&&q.result_total>0);
 const questions=finished.reduce((n,q)=>n+q.result_total,0),correct=finished.reduce((n,q)=>n+q.correct_count,0);
 return {total,done,percent:total?rows.reduce((n,q)=>n+gamePercent(q.progress_percent),0)/total:0,accuracy:questions?Math.round(correct/questions*100):null};
}
function gameProgressSummary(rows,separator=' · '){const s=gameProgressStats(rows);return 'Пройдено '+s.done+' из '+s.total+(s.accuracy===null?'':separator+'Верно '+s.accuracy+'%')}
function godProgress(){
 const done=window.clubGodCompleted===true||(!telegramId&&!!savedQuizResult()?.code);
 return done?100:Math.min(99,quizAnswers.filter(x=>x===0||x===1).length/QUIZ_QUESTIONS.length*100);
}
function gameProgressSync(){
 const groups={ai:ggList?.games||null,quizzes:kqCatalog?.quizzes||null,god:[{progress_percent:godProgress()}]};
 document.querySelectorAll('.kq-categories>button').forEach(button=>{
  const kind=button.querySelector('[data-game-cover]')?.dataset.gameCover,rows=groups[kind];
  button.querySelector('.game-edge-progress')?.remove();
  let meta=button.querySelector('.game-category-meta');if(!meta){meta=document.createElement('span');meta.className='game-category-meta';button.append(meta)}
  if(kind==='tables')return;
  if(kind==='arcades'){meta.textContent='Вторжение возражений';return}
  if(!rows){meta.textContent=kind==='quizzes'?'Квизы по занятиям':'Практика продаж';return}
  meta.innerHTML=rows.length?gameProgressSummary(rows).split(' · ').map(text=>'<span>'+escapeHtml(text)+'</span>').join(''):'Скоро появятся';
  if(rows.length)button.insertAdjacentHTML('beforeend',gameProgressBar(gameProgressStats(rows).percent));
 });
 const icon=document.querySelector('#tab-games .tab-icon');if(!icon)return;
 icon.querySelector('.game-edge-progress')?.remove();
 // Until both catalogues arrive, an aggregate would misrepresent missing games as zero.
 if(groups.ai&&groups.quizzes){const rows=[...groups.ai,...groups.quizzes,...groups.god];icon.insertAdjacentHTML('beforeend',gameProgressBar(gameProgressStats(rows).percent,'Прогресс всех игр'))}
}
function kqGroups(){
 const groups=[];
 for(const q of kqCatalog?.quizzes||[]){const key=q.stream_key||'';let group=groups.find(g=>g.key===key);if(!group){group={key,title:q.stream_title||'Отдельные квизы',rows:[]};groups.push(group)}group.rows.push(q)}
 for(const group of groups)group.rows.sort((a,b)=>(a.lecture_slug===group.key?1:0)-(b.lecture_slug===group.key?1:0)||(a.lecture_slug||'').localeCompare(b.lecture_slug||'','ru',{numeric:true})||a.title.localeCompare(b.title,'ru'));
 return groups;
}
function kqAccessGate(){const a=kqCatalog.access;return a.allowed?'':'<div class="card kq-gate">'+KQ_LOCK+'<h3>Откроется с '+a.required_level+'-го уровня</h3><p>'+(a.price>0?'Или открой всю категорию за '+a.price+' баллов до конца подписки.':'Набирай баллы за занятия и задания, чтобы повысить уровень.')+'</p>'+(a.price>0?'<button class="lec-link-btn" onclick="kqBuy()">Открыть за '+a.price+' баллов</button>':'')+'</div>'}
function kqProgressNote(){return '<p class="kq-progress-note">Полоска показывает прогресс. Процент верных ответов считаем по лучшей попытке в каждом квизе.</p>'}
function kqLessonStatus(q,p){
 const draft=kqDrafts.get(q);
 if(draft?.next)return 'Посмотреть разбор';
 if(draft||kqInProgress.has(q))return p&&!q.finished?'Продолжить · '+Math.round(p)+'%':'Продолжить';
 if(q.finished)return 'Завершено';
 return p?'Начато · '+Math.round(p)+'%':'Не начато';
}
function kqLessonMarkup(q,i){
  const p=gamePercent(q.progress_percent),finished=q.finished===true;
  return '<button data-quiz-id="'+escapeHtml(String(q.id))+'" class="kq-lesson '+(q.new?'kq-new':'')+'" onclick="kqIntro('+jsArg(q.id)+')"><span class="kq-lesson-number '+(finished?'is-complete':'')+'">'+(finished?'✓':String(i+1).padStart(2,'0'))+'</span><span class="kq-lesson-copy"><span class="kq-lesson-title">'+escapeHtml(q.title)+'</span><span class="kq-lesson-status">'+kqLessonStatus(q,p)+' · '+kqCountLabel(q.question_count)+'</span></span>'+(finished&&Number.isFinite(q.accuracy_percent)?'<span class="kq-lesson-score">'+Math.round(q.accuracy_percent)+'%<small>верно</small></span>':'<span class="kq-stream-arrow" aria-hidden="true">'+(!kqCatalog.access.allowed?KQ_LOCK:'›')+'</span>')+gameProgressBar(p)+'</button>';
}
function kqRefreshStream(quiz){
 const key=quiz.stream_key||'',tile=kqStreamTile(key);
 if(!tile)return;
 const rows=kqCatalog.quizzes.filter(q=>(q.stream_key||'')===key);
 tile.querySelector('.kq-stream-stats').textContent=gameProgressSummary(rows,'\n');
 tile.querySelector('.game-edge-progress').outerHTML=gameProgressBar(gameProgressStats(rows).percent);
 kqPanel().querySelector('.kq-summary').textContent=gameProgressSummary(kqCatalog.quizzes);
}
function kqRefreshLesson(quiz){
 const group=kqGroups().find(g=>g.key===kqStreamKey);
 const i=group?.rows.indexOf(quiz)??-1;
 if(i<0)return;
 const panel=kqPanel(),button=panel.querySelectorAll('.kq-lesson')[i];
 if(button?.dataset.quizId!==String(quiz.id))return;
 const template=document.createElement('template');
 template.innerHTML=kqLessonMarkup(quiz,i);
 button.replaceChildren(...template.content.firstElementChild.childNodes);
 panel.querySelector('.kq-summary').textContent=gameProgressSummary(group.rows);
}
function kqStream(key,returnTo){
 if(kqScreen==='list'){
  const tile=kqStreamTile(key);
  kqStreamAnchor=tile?{key,top:tile.getBoundingClientRect().top}:null;
 }
 kqLeave();
 const group=kqGroups().find(g=>g.key===key);if(!group){kqList();return}
 kqStreamKey=key;kqSetScreen('stream');document.documentElement.removeAttribute('data-kq-playing');if(!returnTo)ggToTop(kqViewEpoch);
 kqPanel().innerHTML='<button class="kq-breadcrumb kq-local-back" onclick="kqList()">← Все потоки</button><h2 class="kq-section-title">'+escapeHtml(group.title)+'</h2><p class="kq-summary">'+gameProgressSummary(group.rows)+'</p>'+kqAccessGate()+'<div class="kq-lessons">'+group.rows.map(kqLessonMarkup).join('')+'</div>'+kqProgressNote();
 syncTgBackButton('games');
 if(returnTo)kqRestoreLesson(returnTo);
}
function kqReturnToStream(){if(kqStreamKey!==null)kqStream(kqStreamKey,kqQuiz);else kqList()}
function kqRememberAttempt(quiz=kqQuiz,a=kqAttempt){
 if(!quiz||!a)return;
 kqUpdateProgress(quiz,a);
 gameProgressSync();
}
function kqUpdateProgress(quiz,a){
 if(a.finished)kqInProgress.delete(quiz);
 quiz.progress_percent=Math.max(gamePercent(quiz.progress_percent),a.finished?100:Math.min(99,a.index/a.total*100));
 if(a.finished){if(!quiz.finished||a.correct_count>(quiz.correct_count??-1)){quiz.correct_count=a.correct_count;quiz.result_total=a.total;quiz.accuracy_percent=Math.round(a.correct_count/a.total*100)}quiz.finished=true}
}

// Route through the normal library access gate; no direct media URL or access grant.
function kqLectureButton(){return kqQuiz?.lecture_slug?'<button class="lec-link-btn" onclick="kqWatchLecture()">Посмотреть занятие</button>':''}
let kqLectureDialog=null,kqLectureItems=[];
async function kqWatchLecture(slug,game=null){
 const key=slug||(kqScreen==='result'&&kqAttempt?.lecture_slug)||kqQuiz?.lecture_slug;
 if(!key||(game?!game.current():kqBusy))return;
 // Keep the existing guest preview, consent and tour routes.
 if(typeof isMember==='undefined'||!isMember||tourActive||!window.HTMLDialogElement)return openLectureByKey(key);
 const epoch=kqViewEpoch;
 const current=game?game.current:()=>kqCurrent(epoch);
 if(!ensureBotAccess(()=>{if(current())kqWatchLecture(key,game)}))return;
 if(kqLectureDialog?.open)return;
 const dialog=document.createElement('dialog');
 kqLectureDialog=dialog;
 dialog.id='kq-lecture';
 dialog.className='center-modal';
 dialog.setAttribute('aria-labelledby','kq-lecture-title');
 dialog.innerHTML='<div class="ui-dialog-heading"><h2 id="kq-lecture-title">Занятие</h2><button class="ui-close-control" aria-label="Закрыть" autofocus><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button></div><div role="status">Загружаем занятие…</div>';
 const body=dialog.lastElementChild,controller=new AbortController();
 dialog.querySelector('button').onclick=()=>dialog.close();
 if(typeof gameInviteButton==='function'&&(game?ggS?.game_key:kqQuiz)){
  const key=game?ggS.game_key:'';
  const btn=gameInviteButton(document,b=>{if(current())key?inviteTraining(b,key):kqShare(false)});
  dialog.querySelector('.ui-close-control').before(btn)
 }
 dialog.onclick=e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 };
 dialog.onclose=()=>{controller.abort();dialog.remove();if(kqLectureDialog===dialog)kqLectureDialog=null};
 document.body.append(dialog);
 dialog.showModal();
 const active=()=>dialog.open&&dialog===kqLectureDialog&&current();
 try{
  let l=allLectures.find(item=>item.slug===key);
  if(!l||l.recording_access===false||(!l.link&&!l.link_vk&&!(game&&plHasAudio(l)))){
   l=await apiRequest(API_URL+'/lectures/'+encodeURIComponent(key),{signal:controller.signal},10000);
  }
  if(!active())return;
  if(!l||l.slug!==key||!l.title)throw Error('missing');
  if(!isMember||l.recording_access===false){dialog.close();return game?openLectureByKey(key,'video',null,current):openLectureByKey(key)}
  if(game && game.seconds!==null && plHasAudio(l)){
   dialog.close();
   game.play(l);
   return;
  }
  kqLectureItems=[l];
  dialog.querySelector('h2').textContent=l.title;
  body.replaceChildren();
  const links=document.createElement('div');
  links.className='lec-links';
  function lessonAction(label,run){
   const button=document.createElement('button');
   button.className='lec-link-btn';button.textContent=label;
   button.onclick=()=>{if(active()){dialog.close();run()}};
   links.append(button);
  }
  if(l.link)lessonAction('Смотреть в ТГ',()=>openLectureLink(0,'tg','quiz-lesson'));
  if(l.link_vk)lessonAction('Смотреть в VK',()=>openLectureLink(0,'vk','quiz-lesson'));
  if(l.has_audio||l.audio_url)lessonAction('Слушать',()=>game?game.play(l):playLecture(0,'quiz-lesson'));
  if(l.key_insights?.length)lessonAction('Главные идеи',()=>openInsightsModal(0,'quiz-lesson'));
  if(!links.childElementCount)throw Error('empty');
  if(game && game.seconds!==null){
   const moment=document.createElement('p');
   moment.textContent='В записи перейди к '+plFmt(game.seconds)+'.';
   body.append(moment);
  }
  body.append(links);
  if(l.description){
   const desc=document.createElement('p');desc.textContent=l.description;body.append(desc);
  }
 }catch(e){
  if(!active())return;
  body.innerHTML='<p>Не удалось открыть занятие.</p><div class="lec-links"><button class="lec-link-btn">Попробовать ещё раз</button></div>';
  body.querySelector('button').onclick=()=>{dialog.close();kqWatchLecture(key,game)};
 }
}

let kqGuestToken='',kqSessionFlight=null,kqSessionIdentity=null,kqLastResults={};
try{kqGuestToken=localStorage.getItem('club_quiz_guest_v1')||''}catch(e){}
// Record a visit in the background. Never clear a newer invitation on a late response.
const kqVisits=new Set(),kqReferralFlights=new Map();
let kqRetryVisit='',kqRetryAfter=0;
async function kqVisitPending(authenticated){
 let pending='';try{pending=localStorage.getItem('club_quiz_invite_pending')||''}catch(e){}
 if(!pending||!authenticated)return;
 const key=JSON.stringify([telegramId,pending]);
 if(kqVisits.has(key)||(key===kqRetryVisit&&Date.now()<kqRetryAfter))return;
 kqVisits.add(key);
 try{
  if(kqReferralFlights.has(pending))await kqReferralFlights.get(pending);
  if(key!==JSON.stringify([telegramId,localStorage.getItem('club_quiz_invite_pending')]))return;
  const v=await apiRequest(API_URL+'/quiz-public/visit/'+encodeURIComponent(pending),{method:'POST'});
  if(v.ok){
   if(localStorage.getItem('club_quiz_invite_pending')===pending)localStorage.removeItem('club_quiz_invite_pending');
   return;
  }
 }catch(e){/* Retry on a later interaction. */}
 finally{kqVisits.delete(key)}
 kqRetryVisit=key;kqRetryAfter=Date.now()+30000;
}
let kqSessionAuthenticated=false;
async function kqSession(){
 const currentIdentity=String(telegramId||'guest');
 if(kqSessionFlight)return kqSessionFlight;
 if(kqSessionIdentity===currentIdentity&&kqGuestToken){void kqVisitPending(kqSessionAuthenticated);return}
 kqSessionFlight=(async()=>{
  const create=()=>apiRequest(API_URL+'/quiz-public/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:kqGuestToken})},30000);
  let d;
  try{d=await create()}catch(e){if(![401,409].includes(e.status))throw e;kqGuestToken='';d=await create()}
  kqGuestToken=d.token;kqSessionIdentity=currentIdentity;kqSessionAuthenticated=!!d.authenticated;try{localStorage.setItem('club_quiz_guest_v1',d.token)}catch(e){}
  void kqVisitPending(d.authenticated);
 })().finally(()=>{kqSessionFlight=null});return kqSessionFlight;
}
const KQ_SHARE_ICON='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 10H5v11h14V10h-2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function kqHeaderSync(){
 const head=document.querySelector('#gg-list-wrap .gg-head');if(!head)return;
 let title=head.querySelector('.kq-page-heading');if(!title){title=document.createElement('div');title.className='kq-page-heading gg-head-title';title.textContent='Квизы';head.firstElementChild.append(title)}
 let share=head.querySelector('.kq-share-round');if(!share){share=document.createElement('button');share.type='button';share.className='gg-round kq-share-round';share.setAttribute('aria-label','Поделиться квизом');share.innerHTML=KQ_SHARE_ICON;share.onclick=()=>kqShare(false);head.querySelector('.gg-head-acts').append(share)}
 share.hidden=!['intro','question','feedback','result'].includes(kqScreen);
}
function kqResultLink(){
 const id=kqQuiz&&(kqLastResults[kqQuiz.id]||kqQuiz.result_attempt_id);
 return '<button class="kq-share-text" onclick="kqShare('+!!id+')">'+(id?'Поделиться результатом':'Поделиться квизом')+'</button>';
}
async function kqShare(result=false){
 if(!kqQuiz||gameShareBusy)return;
 const quiz=kqQuiz,epoch=kqViewEpoch;
 const current=()=>kqCurrent(epoch)&&kqQuiz===quiz;
 const id=result?(kqLastResults[quiz.id]||quiz.result_attempt_id):'';
 const platform=isInsideVk()?'vk':telegramId?'tg':'web';
 const webPreview=!telegramId;
 gameShareBusy=true;
 try{
  await kqSession();if(!current())return;
  const data=await kqAPI('/share',{quiz_id:quiz.id,attempt_id:id||'',platform});
  if(!current())return;
  if(!id){
   if(platform==='web'){
    if(navigator.share){try{await navigator.share({title:quiz.title,text:'Пройди квиз — бесплатно',url:data.url});return}catch(e){if(e.name==='AbortError')return}}
    if(!current())return;
    try{
     await navigator.clipboard.writeText(data.url);
     if(current())showToast('Ссылка на квиз скопирована');
    }catch(error){
     if(!current())return;
     gameShareData={...data,caption:data.url};
     gameShareFile=null;
     kqWebResultShare(true);
    }
    return;
   }
   shareWithChoice('Пройди квиз «'+quiz.title+'» — бесплатно',data.payload);return;
  }
  if(webPreview){
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),15000);
   let file;
   try{
    const response=await fetch(API_URL+'/quiz-public/card/'+encodeURIComponent(data.id),{signal:controller.signal});
    if(!response.ok)throw Error('Не удалось подготовить картинку');
    file=new File([await response.blob()],'quiz-result.jpg',{type:'image/jpeg'});
   }catch(error){
    if(!current())return;
    if(!data.caption||!data.url)throw error;
    file=null;
   }finally{clearTimeout(timer)}
   if(!current())return;
   gameShareData=data;gameShareFile=file;kqWebResultShare();return;
  }
  if(platform==='vk')await vkAskMessages(true);
  if(!current())return;
  showToast('Готовлю карточку результата…');
  await kqAPI('/send/'+data.id,{platform});if(current())showToast('Карточка результата отправлена тебе в бота');
 }catch(e){if(current())showToast(e.name==='AbortError'?'Карточка пока не загрузилась. Попробуй ещё раз.':e.message||'Не удалось поделиться. Попробуй ещё раз')}finally{gameShareBusy=false}
}

let kqSharePreviewUrl='';
function kqWebResultShare(linkOnly=false){
 let overlay=document.getElementById('game-share-overlay');
 if(!overlay){overlay=document.createElement('div');overlay.id='game-share-overlay';overlay.className='overlay';document.body.append(overlay)}
 if(kqSharePreviewUrl)URL.revokeObjectURL(kqSharePreviewUrl);kqSharePreviewUrl=gameShareFile?URL.createObjectURL(gameShareFile):'';
 overlay.innerHTML='<section class="game-share-dialog" role="dialog" aria-modal="true" aria-labelledby="kq-share-title"><div class="kq-share-header"><h2 id="kq-share-title">'+(linkOnly?'Скопируй ссылку':'Твой результат')+'</h2><button type="button" class="kq-share-close" aria-label="Закрыть" onclick="closeGameShare()"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'+(gameShareFile?'<img class="game-share-preview" src="'+kqSharePreviewUrl+'" alt="Карточка результата"><p>Отправь карточку друзьям вместе с личной ссылкой на квиз.</p>':'')+'<div class="kq-options">'+(gameShareFile?'<button onclick="gameShareImage()">Поделиться или сохранить картинку</button>':'')+(linkOnly?'':'<button onclick="kqCopyResult()">Скопировать текст и ссылку</button>')+'</div><textarea class="kq-share-copy" readonly aria-label="'+(linkOnly?'Ссылка на квиз':'Текст и ссылка')+'" style="width:100%;box-sizing:border-box;margin-top:12px;min-height:110px">'+escapeHtml(gameShareData.caption)+'</textarea></section>';
 overlay.classList.add('open','kq-result-share');appSyncNavigation();
 const input=overlay.querySelector('.kq-share-copy');
 input.style.height='auto';
 input.style.height=(input.scrollHeight+2)+'px';
 if(linkOnly){
  overlay.querySelector('.kq-options').remove();
  input.focus();input.select();
  input.onclick=()=>input.select();
 }else overlay.querySelector('button').focus();
}
async function kqCopyResult(){
 const input=document.querySelector('#game-share-overlay.open .kq-share-copy');
 if(!input)return;
 const active=()=>input===document.querySelector('#game-share-overlay.open .kq-share-copy');
 try{
  await navigator.clipboard.writeText(input.value);
  if(active())showToast('Текст и личная ссылка скопированы');
 }catch(e){
  if(!active())return;
  input.focus();input.select();showToast('Выделил текст — скопируй его');
 }
}
