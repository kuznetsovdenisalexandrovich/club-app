/* Authenticated player for reviewed lesson quizzes. */
let kqCatalog=null,kqAttempt=null,kqQuiz=null,kqSelected=[],kqBusy=false,kqScreen='list';
const KQ_LOCK='<svg width="18" height="20" viewBox="0 0 20 22" fill="none" aria-hidden="true"><rect x="3" y="9" width="14" height="11" rx="3" stroke="currentColor"/><path d="M6 9V6a4 4 0 0 1 8 0v3" stroke="currentColor"/></svg>';
function kqSetScreen(screen){kqScreen=screen;document.documentElement.dataset.kqScreen=screen}
function kqPanel(){return document.getElementById('kq-panel')}
function kqHome(){gameProgressSync();document.documentElement.removeAttribute('data-kq-playing');document.documentElement.removeAttribute('data-games-category');document.querySelector('.kq-categories').hidden=false;document.getElementById('gg-list').style.display='none';kqPanel().hidden=true;syncTgBackButton('games');ggToTop()}
function kqCategory(kind){if(kind==='god'){openQuiz();return}document.documentElement.setAttribute('data-games-category',kind);document.querySelector('.kq-categories').hidden=true;document.getElementById('gg-list').style.display=kind==='ai'?'':'none';kqPanel().hidden=kind!=='quizzes';syncTgBackButton('games');ggToTop();if(kind==='quizzes')kqOpen()}

async function kqAPI(path,body){return apiRequest(API_URL+'/knowledge-quizzes'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined,30000)}
function kqDots(){gameProgressSync();const category=document.getElementById('kq-category');let lock=category.querySelector('.kq-access-lock');if(kqCatalog&&!kqCatalog.access.allowed&&!lock){lock=document.createElement('span');lock.className='kq-access-lock';lock.innerHTML=KQ_LOCK;category.prepend(lock)}if(lock)lock.hidden=!!kqCatalog?.access.allowed;const has=kqCatalog?.quizzes.some(q=>q.new);document.getElementById('kq-category').classList.toggle('kq-new',!!has);document.querySelectorAll('#tab-games').forEach(el=>{if((el.getAttribute('onclick')||'').includes("'games'"))el.classList.toggle('kq-new',!!has)})}
async function kqLoad(){try{kqCatalog=await kqAPI('');kqDots();return kqCatalog}catch(e){return null}}
async function kqOpen(id){if(gameInvite?.kind==='quiz')gameInvite=null;document.documentElement.setAttribute('data-games-category','quizzes');document.querySelector('.kq-categories').hidden=true;document.getElementById('gg-list').style.display='none';syncTgBackButton('games');kqSetScreen('list');kqStreamKey=null;kqAttempt=null;kqPanel().hidden=false;kqPanel().innerHTML='<p>Загружаю квизы…</p>';try{kqCatalog=await kqAPI('');kqDots();if(id){const q=kqCatalog.quizzes.find(q=>q.id===id);if(q){kqIntro(q.id);return}}kqList()}catch(e){kqPanel().innerHTML=e.message==='Нужна действующая подписка клуба'?kqSubscriptionGate():'<div class="kq-load-error"><h2>Квизы пока не загрузились</h2><p>Попробуй ещё раз или вернись к другим играм.</p><button class="lec-link-btn" onclick="kqOpen()">Повторить загрузку</button><button class="lec-link-btn" onclick="kqHome()">Вернуться к играм</button></div>'}}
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
 document.documentElement.removeAttribute('data-kq-playing');ggToTop();document.querySelector('.kq-categories').hidden=true;kqSetScreen('list');kqStreamKey=null;
 const rows=kqCatalog.quizzes,groups=kqGroups();
 kqPanel().innerHTML='<h2 class="kq-section-title">Квизы</h2><p class="kq-summary">'+gameProgressSummary(rows)+'</p>'+kqAccessGate()+'<div class="kq-stream-list">'+groups.map(group=>'<button class="kq-stream" onclick="kqStream('+jsArg(group.key)+')"><span class="kq-stream-top"><span class="kq-stream-icon" aria-hidden="true">▤</span><span class="kq-stream-name">'+escapeHtml(group.title)+'</span><span class="kq-stream-arrow" aria-hidden="true">›</span></span><span class="kq-stream-stats">'+gameProgressSummary(group.rows)+'</span>'+gameProgressBar(gameProgressStats(group.rows).percent)+'</button>').join('')+'</div>'+(!rows.length?'<p class="kq-summary">Опубликованных квизов пока нет.</p>':kqProgressNote());
 gameProgressSync();
}
async function kqBuy(){if(kqBusy)return;kqBusy=true;try{const access=await kqAPI('/access/buy',{});points=access.points;renderLevelCard();await kqOpen();showToast('Квизы открыты до конца подписки')}catch(e){showToast(e.message||'Не удалось открыть доступ')}finally{kqBusy=false}}
function kqIntro(id){document.documentElement.removeAttribute('data-kq-playing');ggToTop();const q=kqCatalog.quizzes.find(q=>q.id===id);if(!q)return;if(!kqCatalog.access.allowed&&!gameInviteQuiz()){kqList();return}kqQuiz=q;kqStreamKey=q.stream_key||'';document.querySelector('.kq-categories').hidden=true;kqSetScreen('intro');kqPanel().innerHTML='<button class="lec-link-btn kq-local-back" onclick="kqReturnToStream()">← К занятиям</button><h2>'+escapeHtml(q.title)+'</h2><p class="kq-rules">'+escapeHtml(q.rules)+'</p><p class="kq-stats">'+q.question_count+' вопросов · Для прохождения '+q.pass_percent+'% · Награда '+q.reward_points+' баллов</p>'+(q.progress_percent>0?'<p class="kq-muted">Новая попытка начнётся с первого вопроса. Лучший результат сохранится.</p>':'')+'<button class="lec-link-btn access-btn" onclick="kqStart()">Начать</button>'+kqLectureButton();try{Telegram.WebApp.BackButton.show()}catch(e){}}
async function kqStart(){if(kqBusy)return;kqBusy=true;try{kqAttempt=gameInviteQuiz()?await gameShareAPI('/'+gameInvite.id+'/start',{guest_key:ggGuestKey()}):await kqAPI('/'+kqQuiz.id+'/start',{});kqQuiz.new=false;kqDots();kqRenderQuestion()}catch(e){showToast(e.message||'Квиз недоступен')}finally{kqBusy=false}}
function kqRenderQuestion(){if(kqAttempt.finished){kqFinish();return}kqSetScreen('question');document.documentElement.setAttribute('data-kq-playing','');kqSelected=[];const q=kqAttempt.question;kqPanel().innerHTML='<div class="kq-progress" role="progressbar" aria-valuenow="'+kqAttempt.index+'" aria-valuemin="0" aria-valuemax="'+kqAttempt.total+'"><span style="width:'+Math.round(kqAttempt.index/kqAttempt.total*100)+'%"></span></div><p class="kq-muted">Вопрос '+(kqAttempt.index+1)+' из '+kqAttempt.total+' · '+(q.multiple?'Выбери все правильные ответы':'Один правильный ответ')+'</p><h2>'+escapeHtml(q.text)+'</h2>'+(q.image_url?'<img class="kq-image" src="'+escapeHtml(q.image_url)+'" alt="Иллюстрация к вопросу">':'')+'<div class="kq-options">'+q.options.map((o,i)=>'<button type="button" aria-pressed="false" data-kq-option="'+i+'" onclick="kqSelect('+i+')">'+escapeHtml(o)+'</button>').join('')+'</div><button class="lec-link-btn access-btn" id="kq-answer" onclick="kqAnswer()" disabled>Ответить</button><div id="kq-feedback" aria-live="polite"></div>';kqPanel().scrollIntoView({block:'start',behavior:liteOn()?'instant':'smooth'})}
function kqSelect(i){if(kqBusy||kqScreen!=='question')return;if(kqAttempt.question.multiple){kqSelected=kqSelected.includes(i)?kqSelected.filter(x=>x!==i):[...kqSelected,i]}else kqSelected=[i];kqPanel().querySelectorAll('[data-kq-option]').forEach(b=>b.setAttribute('aria-pressed',kqSelected.includes(Number(b.dataset.kqOption))));document.getElementById('kq-answer').disabled=!kqSelected.length}
async function kqAnswer(){if(kqBusy||!kqSelected.length)return;kqBusy=true;const b=document.getElementById('kq-answer');b.disabled=true;try{const answer={index:kqAttempt.index,selected:kqSelected};const next=gameInviteQuiz()?await gameShareAPI('/attempt/'+kqAttempt.attempt_id+'/answer',{...answer,guest_key:ggGuestKey()}):await kqAPI('/attempt/'+kqAttempt.attempt_id+'/answer',answer);kqSetScreen('feedback');kqPanel().querySelectorAll('[data-kq-option]').forEach(b=>{b.disabled=true;if(next.feedback.correct_options.includes(Number(b.dataset.kqOption)))b.classList.add('kq-correct')});kqAttempt=next;kqRememberAttempt();b.remove();document.getElementById('kq-feedback').innerHTML='<h3>'+(next.feedback.correct?'Верно':'Разберём ответ')+'</h3><p>'+escapeHtml(next.feedback.explanation)+'</p><button class="lec-link-btn access-btn" onclick="kqRenderQuestion()">'+(next.finished?'Посмотреть результат':'Следующий вопрос')+'</button>'}catch(e){showToast(e.message||'Ответ не отправлен');b.disabled=false}finally{kqBusy=false}}
function kqFinish(){if(kqScreen==='result')return;kqSetScreen('result');document.documentElement.removeAttribute('data-kq-playing');ggToTop();const a=kqAttempt;kqRememberAttempt();if(a.passed)kqQuiz.completed=true;kqPanel().innerHTML='<h2>'+(a.passed?'Квиз пройден':'Попробуй ещё раз')+'</h2><p>Правильных ответов: '+a.correct_count+' из '+a.total+'</p><p>'+(gameInviteQuiz()?gsText('guest'):a.awarded?'Начислено '+a.awarded+' баллов.':a.passed?'Награда за этот квиз уже получена или не предусмотрена.':'Для прохождения нужно '+a.pass_percent+'% правильных ответов.')+'</p><div class="kq-options"><button onclick="openGameShare(\'quiz\')">'+escapeHtml(gsText('button'))+'</button><button onclick="kqStart()">Пройти ещё раз</button><button onclick="kqOpen()">К списку квизов</button>'+kqLectureButton()+'</div>';if(a.awarded&&!a.displayedReward){a.displayedReward=true;points+=a.awarded;renderLevelCard()}}
function kqBack(){if(!document.getElementById('view-games')?.classList.contains('active')||!document.documentElement.hasAttribute('data-games-category'))return false;if(kqBusy)return true;if(!kqPanel().hidden&&kqScreen==='stream')kqList();else if(!kqPanel().hidden&&kqScreen!=='list')kqReturnToStream();else kqHome();return true}

async function openKnowledgeQuiz(id){await waitProfile(8000);switchView('games');document.getElementById('gg-list').style.display='none';await kqOpen(id)}
let kqFeatures=null,kqFeaturesAt=0,kqFeatureRequest=null;
async function kqRefreshLocks(){if(!telegramId)return null;if(kqFeatures&&Date.now()-kqFeaturesAt<30000)return kqFeatures;if(kqFeatureRequest)return kqFeatureRequest;kqFeatureRequest=(async()=>{try{kqFeatures=await kqAPI('/features');kqFeaturesAt=Date.now();if(!kqCatalog)kqLoad();document.querySelectorAll('.personal-digest-entry').forEach(b=>{if(b.id==='digest-top-notice')return;let icon=b.querySelector('.kq-access-lock');if(!kqFeatures.personal_digest.allowed&&!icon){icon=document.createElement('span');icon.className='kq-access-lock';icon.innerHTML=KQ_LOCK;b.prepend(icon)}if(icon)icon.hidden=kqFeatures.personal_digest.allowed;b.title=kqFeatures.personal_digest.allowed?'':'Откроется с '+kqFeatures.personal_digest.required_level+'-го уровня'});return kqFeatures}catch(e){return null}finally{kqFeatureRequest=null}})();return kqFeatureRequest}
async function kqDigestAccess(){const features=await kqRefreshLocks();if(!features)return true;if(features.personal_digest.allowed)return true;document.getElementById('insights-lock-text').textContent='Персональная выжимка откроется с '+features.personal_digest.required_level+'-го уровня. Проходи занятия и задания, чтобы набирать баллы и повышать уровень.';document.getElementById('insights-lock-overlay').classList.add('open');return false}

async function openGameCategory(kind){await waitProfile(8000);switchView('games');document.querySelector('.kq-categories').hidden=false;kqCategory(kind==='gods'?'god':kind)}

const GAME_COVER_DEFAULTS={ai:'game-covers/ai.jpg',god:'game-covers/gods.jpg',quizzes:'game-covers/quizzes.jpg'};
function gameCoverFallback(img){if(img.dataset.fallbackDone){img.style.visibility='hidden';return}img.dataset.fallbackDone='1';img.src=GAME_COVER_DEFAULTS[img.dataset.gameCover]||GAME_COVER_DEFAULTS.ai}
function gameCoverMarkup(url,kind,cls){const src=/^https:\/\//.test(url||'')?url:GAME_COVER_DEFAULTS[kind];return '<img class="'+cls+'" src="'+escapeHtml(src)+'" data-game-cover="'+kind+'" onerror="gameCoverFallback(this)" alt="" loading="lazy" width="960" height="640">'}
async function gameCategoryCovers(){try{const images=await kqAPI('/gallery');document.querySelectorAll('.kq-categories [data-game-cover]').forEach(img=>{const url=images[img.dataset.gameCover];img.onerror=()=>gameCoverFallback(img);if(/^https:\/\//.test(url||''))img.src=url})}catch(e){}}
window.addEventListener('DOMContentLoaded',gameCategoryCovers);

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
function gameProgressSummary(rows){const s=gameProgressStats(rows);return 'Пройдено '+s.done+' из '+s.total+(s.accuracy===null?'':' · Верно '+s.accuracy+'%')}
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
function kqProgressNote(){return '<p class="kq-progress-note">Полоска — сколько пройдено. Правильность — по лучшим завершённым попыткам. Награда начисляется один раз за успешное прохождение.</p>'}
function kqStream(key){
 const group=kqGroups().find(g=>g.key===key);if(!group){kqList();return}
 kqStreamKey=key;kqSetScreen('stream');document.documentElement.removeAttribute('data-kq-playing');ggToTop();
 kqPanel().innerHTML='<button class="kq-breadcrumb" onclick="kqList()">← Все потоки</button><h2 class="kq-section-title">'+escapeHtml(group.title)+'</h2><p class="kq-summary">'+gameProgressSummary(group.rows)+'</p>'+kqAccessGate()+'<div class="kq-lessons">'+group.rows.map((q,i)=>{
  const p=gamePercent(q.progress_percent),finished=q.finished===true;
  return '<button class="kq-lesson '+(q.new?'kq-new':'')+'" onclick="kqIntro('+jsArg(q.id)+')"><span class="kq-lesson-number '+(finished?'is-complete':'')+'">'+(finished?'✓':String(i+1).padStart(2,'0'))+'</span><span class="kq-lesson-copy"><span class="kq-lesson-title">'+escapeHtml(q.title)+'</span><span class="kq-lesson-status">'+(finished?'Пройдено':p?'Начато · '+Math.round(p)+'%':'Не начато')+' · '+q.question_count+' вопросов</span></span>'+(finished&&q.accuracy_percent!==null?'<span class="kq-lesson-score">'+Math.round(q.accuracy_percent)+'%<small>правильно</small></span>':'<span class="kq-stream-arrow" aria-hidden="true">'+(!kqCatalog.access.allowed?KQ_LOCK:'›')+'</span>')+gameProgressBar(p)+'</button>';
 }).join('')+'</div>'+kqProgressNote();
 syncTgBackButton('games');
}
function kqReturnToStream(){if(kqStreamKey!==null)kqStream(kqStreamKey);else kqList()}
function kqRememberAttempt(){
 if(!kqQuiz||!kqAttempt||gameInviteQuiz())return;
 const a=kqAttempt;kqQuiz.progress_percent=Math.max(gamePercent(kqQuiz.progress_percent),a.finished?100:Math.min(99,a.index/a.total*100));
 if(a.finished){if(!kqQuiz.finished||a.correct_count>(kqQuiz.correct_count??-1)){kqQuiz.correct_count=a.correct_count;kqQuiz.result_total=a.total;kqQuiz.accuracy_percent=Math.round(a.correct_count/a.total*100)}kqQuiz.finished=true}
 gameProgressSync();
}

// Route through the normal library access gate; no direct media URL or access grant.
function kqLectureButton(){return kqQuiz?.lecture_slug?'<button class="lec-link-btn" onclick="kqWatchLecture()">Посмотреть занятие</button>':''}
function kqWatchLecture(){if(kqQuiz?.lecture_slug)return openLectureByKey(kqQuiz.lecture_slug)}
