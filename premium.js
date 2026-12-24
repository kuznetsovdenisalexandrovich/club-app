/* Separate VIP purchase; native application shell and existing card reveal. */
window.ClubPremium=(()=>{
'use strict';
let goalPending=null,goalLoadedAt=0,goalRevision=0;
let state=null,screen='offer',plan='year',currency='rubles',busy=false,order=null,requestId=null,goalState=null;
let interestPending=null,interestRecorded=false;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString('ru-RU');
const api=(path,method='GET',data)=>apiRequest(API_URL+'/premium'+path,{method,headers:{'Content-Type':'application/json',...(typeof sessionHeaders==='function'?sessionHeaders():{})},...(data===undefined?{}:{body:JSON.stringify(data)})},25000);
const btn=(text,to,secondary=false)=>'<button class="'+(secondary?'vp-secondary':'vp-primary')+'" data-vp="'+to+'">'+text+'</button>';
// Keep live playback, checkout selections and consent in place while reading.
const infoLink=text=>'<a class="vp-info-link" href="#view-premium" data-vp-info>'+esc(text)+'</a>';
const closeIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
function syncPremiumNavigation(){if(typeof appSyncNavigation==='function')appSyncNavigation();}
function explainPremium(source){
 const target=source.closest('#view-premium')?.querySelector('#vp-benefits');
 if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'start'});return;}
 if(document.getElementById('vp-details'))return;
 const dialog=document.createElement('dialog');
 dialog.id='vp-details';dialog.className='mp-sheet';dialog.setAttribute('aria-labelledby','vp-details-title');
 dialog.innerHTML='<div class="vp-details-head"><h2 id="vp-details-title">VIP · Премиум</h2><button type="button" aria-label="Закрыть" class="ui-close-control" autofocus>'+closeIcon+'</button></div>'+benefits(state?.config)+plainNote;
 dialog.querySelector('button').onclick=()=>dialog.close();
 const outside=e=>{
  const r=dialog.getBoundingClientRect();
  return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);
 };
 let backdrop=false;
 dialog.onpointerdown=e=>{backdrop=outside(e);};
 dialog.onclick=e=>{if(backdrop&&outside(e))dialog.close();backdrop=false;};
 dialog.onclose=()=>{dialog.remove();syncPremiumNavigation();if(source.isConnected)source.focus({preventScroll:true});};
 document.body.append(dialog);dialog.showModal();syncPremiumNavigation();
}
const badge='<span class="vp-badge">'+infoLink('VIP · ПРЕМИУМ')+'</span>';
const feature=(title,text)=>'<div class="vp-feature"><strong>'+title+'</strong><p>'+text+'</p></div>';
const plainNote='<p class="vp-note">Основная подписка клуба оплачивается отдельно. Если она закончится, премиум встанет на паузу. Баллы, достижения и остаток срока сохранятся.</p>';
const note=plainNote.replace('премиум',infoLink('премиум'));
function vpMount(){if(document.getElementById('view-premium'))return;const el=document.createElement('section');el.id='view-premium';el.className='view';document.getElementById('view-profile').parentNode.append(el);}
function showError(text){const el=document.getElementById('vp-status');if(!el)return;
 el.textContent=text;
 if(text&&['special','checkout','pending'].includes(screen)){
  const menu=document.getElementById('tabbar')?.getBoundingClientRect();
  const bottom=Math.min(innerHeight,menu?.top||innerHeight);
  const overlap=el.getBoundingClientRect().bottom+16-bottom;
  if(overlap>0)window.scrollBy(0,Math.ceil(overlap));
 }
}
function recordInterest(){
 if(interestRecorded||interestPending||!['offer','info','checkout','special'].includes(screen)||state?.profile?.entitled||state?.profile?.active||!document.getElementById('view-premium')?.classList.contains('active'))return;
 interestPending=api('/interest','POST',{}).then(()=>{interestRecorded=true;}).catch(()=>{}).finally(()=>{interestPending=null;});
}
function premiumReturn(){
 if(['special','checkout','pending'].includes(screen))return backButton;
 if(['offer','info'].includes(screen)&&!window.MemberProfiles?.hasPremiumOrigin?.())return backButton;
 return window.MemberProfiles?.hasPremiumOrigin?.()?'<button type="button" class="mp-premium-back" data-vp="return-profile">Вернуться в профиль</button>':'';
}
const premiumOwner=()=>typeof telegramId==='undefined'?null:telegramId;
const premiumVisible=()=>document.getElementById('view-premium')?.classList.contains('active');
const backButton='<button type="button" class="inline-back" aria-label="Назад" data-vp="back"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
let profileReturn=null,consultReturn=null,consultation=null;
let checkoutOrigin=null;
function changeTerms(selector){
 // Keep the action under the user's finger. A different price needs fresh consent.
 const top=document.querySelector(selector)?.getBoundingClientRect().top;
 requestId=null;
 vpRender();
 const next=document.querySelector(selector);
 if(!next||top==null)return;
 window.scrollBy(0,next.getBoundingClientRect().top-top);
 next.focus({preventScroll:true});
}
function vpScreenBack(){
 if(!premiumVisible())return false;
 if(screen==='goals')return leaveGoals();
 if(checkoutOrigin?.owner===premiumOwner()&&(screen==='checkout'||screen==='pending')){
  ++premiumRequest;
  const pending=screen==='pending';
  screen=pending?'checkout':checkoutOrigin.screen;
  vpRender();
  window.scrollTo(0,pending?checkoutOrigin.paymentTop:checkoutOrigin.top);
  document.querySelector(pending?'#vp-consent':'#view-premium [data-vp="checkout"]')?.focus({preventScroll:true});
  if(!pending)checkoutOrigin=null;
  return true;
 }
 if(screen==='consult'&&consultReturn?.owner===premiumOwner()){
  screen=consultReturn.screen;
  vpRender();
  window.scrollTo(0,consultReturn.top);
  document.querySelector('#view-premium [data-vp="consult"]')?.focus({preventScroll:true});
  consultReturn=null;
  return true;
 }
 if(!['special','checkout','pending','active','success','offer','info','consult','notifications'].includes(screen)||window.MemberProfiles?.hasPremiumOrigin?.())return false;
 ++premiumRequest;
 if(profileReturn?.owner===premiumOwner()){
  switchView('profile');
  window.scrollTo(0,profileReturn.top);
  document.querySelector('#view-profile [data-mp="premium"]')?.focus({preventScroll:true});
 }else switchView('portal');
 return true;
}
// Only keep private answers in memory for the current member.
function renderConsult(){
 const owner=premiumOwner();
 if(consultation?.owner!==owner)consultation={owner,fields:{},pending:false,sent:false,error:''};
 const {fields,pending,sent,error}=consultation;
 const head='<div class="vp-consult-head">'+backButton+'<h1>'+(sent?'Заявка отправлена':'Встреча с Денисом')+'</h1></div>';
 if(sent)return head+'<div class="card vp-consult-result"><p role="status">Время встречи согласуем с тобой отдельно.</p>'+btn('Изменить заявку','consult-edit',true)+'</div>';
 const lock=pending?' readonly':'';
 return head+'<form class="card vp-form" id="vp-consult" novalidate>'+
  '<label>Что у тебя за бизнес?<input name="business" maxlength="1500" required value="'+esc(fields.business)+'"'+lock+'></label>'+
  '<label>С чем хочешь разобраться?<textarea name="question" maxlength="3000" required'+lock+'>\n'+esc(fields.question)+'</textarea></label>'+
  '<label>Когда тебе удобно?<input name="availability" maxlength="500" placeholder="Дни, время и часовой пояс" required value="'+esc(fields.availability)+'"'+lock+'></label>'+
  '<p role="status">'+esc(error)+'</p><button class="vp-primary"'+(pending?' disabled>Отправляем…':'>Отправить заявку')+'</button></form>';
}
function currentConsult(){
 return screen==='consult'&&premiumVisible()&&consultation?.owner===premiumOwner()&&!consultation.sent;
}
document.addEventListener('input',e=>{
 if(e.target.form?.id!=='vp-consult'||!currentConsult()||consultation.pending)return;
 consultation.fields[e.target.name]=e.target.value;
 e.target.removeAttribute('aria-invalid');
 if(consultation.error){
  consultation.error='';
  e.target.form.querySelector('[role=status]').textContent='';
 }
});
document.addEventListener('submit',async e=>{
 const form=e.target;
 if(form.id!=='vp-consult')return;
 e.preventDefault();
 if(!currentConsult()||consultation.pending)return;
 const draft=consultation;
 draft.fields=Object.fromEntries(new FormData(form));
 for(const field of form.querySelectorAll('input,textarea')){
  if(Array.from(field.value.trim()).length<2){
   field.setAttribute('aria-invalid','true');
   field.focus();
   field.scrollIntoView({block:'center'});
   field.setCustomValidity('Введи хотя бы два символа.');
   field.reportValidity();
   field.setCustomValidity('');
   return;
  }
 }
 draft.pending=true;
 draft.error='';
 function update(target){
  for(const field of target.querySelectorAll('input,textarea'))field.readOnly=draft.pending;
  const button=target.querySelector('button');
  button.disabled=draft.pending;
  button.textContent=draft.pending?'Отправляем…':'Отправить заявку';
  target.querySelector('[role=status]').textContent=draft.error;
 }
 update(form);
 try{
  const result=await api('/consultation','POST',draft.fields);
  if(result?.ok!==true)throw Error();
  draft.sent=true;
 }catch(err){
  draft.error=err?.status===403?'Для встречи нужны активный премиум и подписка клуба.':
   err?.status===409?'Нет доступной консультации. Уточни в поддержке.':
   err?.status===422?'Проверь ответы и отправь заявку ещё раз.':
   'Не удалось подтвердить отправку. Ответы сохранены в форме. Попробуй ещё раз.';
 }finally{
  draft.pending=false;
 }
 if(consultation!==draft||screen!=='consult'||!premiumVisible()||draft.owner!==premiumOwner())return;
 if(draft.sent){vpRender();return;}
 const current=document.getElementById('vp-consult');
 if(!current)return;
 update(current);
 if(form===current)current.querySelector('button').scrollIntoView({block:'nearest'});
});
// The introduction API confirms writes only. Until then, offer both choices.
let hintChoice=null;
function renderHintSettings(){
 const owner=premiumOwner();
 if(hintChoice?.owner!==owner)hintChoice={owner};
 const {pending,enabled,failed}=hintChoice;
 const text=pending?'Сохраняем выбор…':failed?'Не удалось подтвердить выбор. Попробуй ещё раз.':
  enabled===false?'Подсказки отключены. Список шагов остался в приложении.':
  enabled===true?'Подсказки о знакомстве с клубом включены.':
  'Здесь можно отключить сообщения о знакомстве с клубом. Список шагов останется в приложении.';
 const choices=(enabled!==false?btn('Отключить подсказки','unsubscribe'):'')+
  (enabled!==true?btn('Включить подсказки','subscribe',true):'');
 const view=document.getElementById('view-premium');
 view.innerHTML='<div class="vp-content"><div class="card vp-hints">'+
  '<div class="vp-consult-head">'+backButton+'<h1>Подсказки бота</h1></div>'+
  '<p role="status" tabindex="-1">'+text+'</p>'+choices+'</div></div>';
 // A quick second tap must not undo the first choice at the same position.
 const remaining=(hintChoice.unlockAt||0)-Date.now();
 if(pending||remaining>0){
  const buttons=view.querySelectorAll('.vp-hints button:not(.inline-back)');
  for(const button of buttons)button.disabled=true;
  if(!pending)setTimeout(()=>{for(const button of buttons)button.disabled=false;},remaining);
 }
}
async function setHintChoice(enabled){
 const choice=hintChoice;
 const current=()=>choice&&choice===hintChoice&&choice.owner===premiumOwner()&&screen==='notifications'&&premiumVisible();
 if(!current()||choice.pending||choice.enabled===enabled)return;
 choice.pending=true;
 choice.unlockAt=Date.now()+400;
 choice.failed=false;
 renderHintSettings();
 try{
  const result=await apiRequest(API_URL+'/introduction/notifications',{
   method:'POST',headers:{'Content-Type':'application/json',...sessionHeaders()},
   body:JSON.stringify({enabled})
  },20000);
  if(result?.ok!==true||result.enabled!==enabled)throw Error();
  choice.enabled=enabled;
 }catch{
  choice.failed=true;
  choice.unlockAt=0;
  choice.enabled=undefined;
 }finally{
  choice.pending=false;
 }
 if(!current())return;
 renderHintSettings();
 document.querySelector('#view-premium .vp-hints [role=status]')?.focus({preventScroll:true});
}
let premiumRequest=0, specialCode='';
const withoutConsult=()=>state?.special?.consultation===false||state?.profile?.consultation===false;
function annualOffer(){
 const a=state.special;
 return '<div class="vp-ny"><section class="card"><h1>Премиум на год</h1>'+
  '<p>Скидка 50% до конца 31 декабря по МСК.</p>'+
  '<div class="vp-ny-price"><strong>'+fmt(a.price)+' ₽</strong><s>'+fmt(a.original_price)+' ₽</s></div>'+
  '<p>Мастер-майнды, архив, журнал и '+fmt(a.gift)+' баллов в подарок.</p>'+
  '<p>Без личной консультации с Денисом.</p>'+infoLink('Что входит в премиум')+'</section>'+
  '<label class="vp-check"><input id="vp-consent" type="checkbox"><span>Покупаю без автопродления. Подписку клуба оплачиваю отдельно.</span></label>'+
  btn('Перейти к оплате · '+fmt(a.price)+' ₽','buy')+'</div>';
}
function unavailable(expired){
 return '<div class="vp-ny"><div class="card"><h1>'+(expired?'Акция завершилась':'Не удалось открыть акцию')+'</h1>'+
  (expired?btn('Посмотреть обычный премиум','regular'):btn('Повторить','reload'))+'</div></div>';
}
function memberGroup(){
 if(state.mastermind?.required&&!state.mastermind.joined)return btn('Вступить в чат мастер-майнда','mastermind');
 return btn('Группа мастер-майндов','group');
}
async function vpOpen(next='offer',trigger,code=''){
 checkoutOrigin=null;
 if(next==='special'){
  specialCode=code;plan='year';currency='rubles';requestId=null;order=null;
 }else specialCode='';
 if(next==='goals'&&(!premiumVisible()||screen!=='goals'))rememberGoalOrigin(trigger);
 const request=++premiumRequest,owner=premiumOwner();
 if(!premiumVisible()){
  profileReturn=document.getElementById('view-profile')?.classList.contains('active')?{owner,top:window.scrollY}:null;
  consultReturn=null;
 }
 if(consultation?.owner!==owner)consultation=null;
 const current=()=>request===premiumRequest&&premiumVisible()&&owner===premiumOwner();
 vpMount();screen=next;switchView('premium');
 if(next==='goals')return loadGoals(current);
 if(next==='notifications'){renderHintSettings();window.scrollTo(0,0);return;}
 document.getElementById('view-premium').innerHTML=premiumReturn()+'<div class="card">Загружаю…</div>';
 try{
  const fresh=next==='special'?await api('/special','POST',{code}):await api('/state');
  if(!current())return;
  state=fresh;
  if(['offer','special'].includes(next)&&(state.profile.entitled||state.profile.active))screen='active';
  if(screen==='special'&&(!state.special||state.special.price!==5000||state.special.consultation!==false))throw Error();
  vpRender();
 }catch(e){
  if(!current())return;
  document.getElementById('view-premium').innerHTML=premiumReturn()+(screen==='special'?unavailable(e?.status===410||/завершилась/.test(e?.message||'')):'<div class="card"><p>'+(screen==='info'?'Не удалось загрузить описание.':esc(e.message))+'</p>'+btn('Повторить','reload')+'</div>');
 }
}
function plans(){return '<div class="vp-plans">'+['year','forever'].map(p=>'<button class="'+(p===plan?'selected':'')+'" data-vp-plan="'+p+'" aria-pressed="'+(p===plan)+'"><small>'+(p==='year'?'На год':'Навсегда')+'</small><strong>'+fmt(state.config[p+'_'+currency])+(currency==='rubles'?' ₽':' баллов')+'</strong><small>Один платёж</small></button>').join('')+'</div>';}
function libraryBenefit(active){
 if(!active)return feature('Журнал и архив','Все выпуски журнала и архивные лекции доступны сразу, с любого уровня.');
 return '<div class="vp-feature vp-library"><button type="button" class="vp-info-link" data-vp="journal">Все выпуски журнала</button><button type="button" class="vp-info-link" data-vp="archive">Архивные лекции</button></div>';
}
function benefits(c,active=false){return (withoutConsult()?'':feature('Личная консультация с Денисом','Разберём твой бизнес и найдём, как использовать клуб для твоих задач.'))+feature('Закрытые мастер-майнды','Ежемесячные разборы в отдельной группе.')+libraryBenefit(active)+feature('Твои вопросы — первыми','Особый бейдж и приоритет вопросов на эфирах.')+feature('Оформление и ссылки','Премиальное оформление профиля, ссылки на твои проекты и возможность делиться ими в чате.')+(c?feature(c.cards+' карты за продление','Вместо одной. Повышенный шанс получить легендарную карту.')+feature('Больше баллов','×'+c.activity_multiplier+' за занятия, сбор маршрута и продление клуба.'):feature('Карты и баллы','Больше карт за продление и баллов за активность.'))+feature('PDF-выжимки','Скачивай выжимки занятий и возвращайся к ним без приложения.');}
function pointsWord(n){
 return ({one:'балл',few:'балла',many:'баллов'})[new Intl.PluralRules('ru').select(n)]||'баллов';
}
let goalOrigin=null,goalSaving=null;
function rememberGoalOrigin(trigger){
 const active=document.querySelector('.view.active');
 const rewards=document.getElementById('rewards-overlay')?.classList.contains('open');
 goalOrigin={owner:premiumOwner(),view:active?.id.slice(5)||'portal',trigger,top:window.scrollY,
  rewards,listTop:rewards?document.getElementById('rewards-body').scrollTop:0};
 if(rewards)closeRewards();
}
function leaveGoals(){
 ++premiumRequest;
 const dest=goalOrigin;
 goalOrigin=null;
 if(!dest||dest.owner!==premiumOwner()||dest.view==='premium'){switchView('portal');return true;}
 switchView(dest.view);
 window.scrollTo(0,dest.top);
 if(dest.rewards)openRewards(dest.listTop,null,true);
 else dest.trigger?.focus({preventScroll:true});
 return true;
}
async function readGoals(){
 const data=await api('/goals');
 if(!Array.isArray(data?.items)||!Number.isFinite(data.points))throw Error('goals');
 return data;
}
function acceptGoals(data){
 goalState=data;
 ++goalRevision;
 goalLoadedAt=Date.now();
 drawGoal();
}
function renderGoals(message){
 const host=document.getElementById('view-premium');
 const focused=document.activeElement;
 const key=focused?.dataset?.vpGoal||focused?.dataset?.vpEarn;
 const items=message?[]:goalState.items.filter(r=>!r.included_in_premium);
 const content=message||(items.length?
  '<p>Выбери цель. Баллы останутся доступны.</p>'+
  (goalState.unavailable?'<p>Прошлая цель сейчас недоступна. Можно выбрать другую.</p>':'')+items.map(goalCard).join(''):
  '<p>Сейчас нет доступных целей.</p>');
 host.innerHTML='<div class="vp-content vp-goals"><div class="vp-goals-head">'+backButton+'<h1>На что копим?</h1></div>'+content+'</div>';
 if(key){
  const field=focused.dataset.vpGoal?'vpGoal':'vpEarn';
  Array.from(host.querySelectorAll('[data-vp-goal],[data-vp-earn]')).find(el=>el.dataset[field]===key)?.focus({preventScroll:true});
 }else if(focused?.matches?.('[data-vp="back"]')){
  host.querySelector('[data-vp="back"]')?.focus({preventScroll:true});
 }
}
async function loadGoals(current){
 renderGoals('<p role="status">Загружаю цели…</p>');
 window.scrollTo(0,0);
 try{
  if(goalSaving)await goalSaving;
  if(!current())return;
  const data=await readGoals();
  if(!current())return;
  acceptGoals(data);
  renderGoals();
 }catch(e){
  if(current())renderGoals('<p role="status">Не удалось загрузить цели.</p>'+btn('Повторить','reload'));
 }
}
async function saveGoal(button){
 const key=button.dataset.vpGoal,owner=premiumOwner(),request=premiumRequest;
 if(goalSaving||busy||!goalState||goalState.goal?.key===key||goalOrigin?.owner!==owner)return;
 const current=()=>request===premiumRequest&&screen==='goals'&&premiumVisible()&&owner===premiumOwner();
 const host=document.getElementById('view-premium');
 const retry=host.querySelector('.vp-goal-error');
 if(retry){
  retry.nextElementSibling.textContent='Копить на это';
  retry.remove();
 }
 button.setAttribute('aria-busy','true');
 button.textContent='Сохраняю…';
 ++goalRevision;
 goalSaving=(async()=>{
  try{
   const result=await api('/goal','PUT',{key});
   if(!result?.ok||owner!==premiumOwner())throw Error('goal');
   const fresh=await readGoals();
   if(owner!==premiumOwner())return;
   if(fresh.goal?.key!==key)throw Error('goal');
   acceptGoals(fresh);
   if(current()){renderGoals();window.ClubIntroduction?.load();}
  }catch(e){
   if(!current())return;
   const target=Array.from(host.querySelectorAll('[data-vp-goal]')).find(el=>el.dataset.vpGoal===key);
   if(!target)return;
   target.removeAttribute('aria-busy');
   target.textContent='Повторить';
   target.insertAdjacentHTML('beforebegin','<p class="vp-goal-error" role="status">Не удалось подтвердить выбор.</p>');
   const bottom=document.getElementById('tabbar')?.getBoundingClientRect().top||window.innerHeight;
   const box=target.getBoundingClientRect();
   if(box.top<bottom&&box.bottom>bottom-14)window.scrollBy(0,box.bottom-bottom+14);
  }
 })();
 try{await goalSaving;}finally{goalSaving=null;}
}
function goalCard(r){
 const left=r.cost-goalState.points;

 const selected=goalState.goal?.key===r.key,ready=goalState.points>=r.cost,percent=Math.min(100,Math.max(0,100*goalState.points/r.cost));
 return '<div class="card vp-goal-card'+(selected?' vp-goal-selected':'')+(selected&&ready?' vp-goal-ready':'')+'"><h2>'+esc(r.title)+'</h2><p class="vp-cost"><span>'+fmt(r.cost)+' '+pointsWord(r.cost)+'</span>'+(ready?'Уже хватает':'<a href="#donate-section" data-vp-earn="'+esc(r.key)+'">осталось '+fmt(left)+' '+pointsWord(left)+'</a>')+'</p><button class="vp-secondary" aria-pressed="'+selected+'" data-vp-goal="'+esc(r.key)+'">'+(selected?'Твоя цель':'Копить на это')+'</button>'+(selected?'<div class="vp-goal-progress" role="progressbar" aria-label="Прогресс накопления на '+esc(r.title)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(percent)+'"><i style="width:'+percent+'%"></i></div>':'')+'</div>';
}
function vpRender(){
 if(screen==='notifications')return renderHintSettings();
 const c=state.config,p=state.profile;let h='';
 if(screen==='special')h=annualOffer();
 if(screen==='offer'||screen==='info')h='<section class="card vp-hero">'+badge+'<h1>Ближе к Денису.<br>Больше от клуба.</h1><p>'+(withoutConsult()?'Закрытые разборы и возможности для твоего бизнеса.':'Личная консультация, закрытые разборы и возможности для твоего бизнеса.')+'</p></section><div class="card" id="vp-benefits" tabindex="-1">'+benefits(c)+'</div><div class="card"><h2>Подарок за покупку</h2><p>+'+fmt(c.gift_points)+' баллов при оплате рублями.</p></div>'+note+(p.active||p.entitled?'':btn('Выбрать премиум','checkout'));
 if(screen==='checkout')h='<h1>Твой '+infoLink('премиум')+'</h1>'+plans()+'<div class="card"><small>Разовая покупка · без автопродления</small><div class="vp-price">'+fmt(c[plan+'_'+currency])+(currency==='rubles'?' ₽':' баллов')+'</div><p>Личная консультация включена.</p><p>'+(currency==='rubles'?'Подарок: '+fmt(c.gift_points)+' баллов.':'Подарочные баллы за эту покупку не начисляются.')+'</p></div>'+note+'<label class="vp-check"><input id="vp-consent" type="checkbox"><span>Понимаю: '+infoLink('премиум')+' — отдельный апгрейд, подписка клуба оплачивается отдельно</span></label>'+btn(currency==='rubles'?'Перейти к оплате · '+fmt(c[plan+'_rubles'])+' ₽':'Купить за '+fmt(c[plan+'_points'])+' баллов','buy')+btn(currency==='rubles'?'Показать цену в баллах':'Показать цену в рублях','currency',true);
 if(screen==='pending')h='<div class="card"><h1>Проверяем оплату</h1><p>'+infoLink('Премиум')+' появится после подтверждения платежа.</p><p>Если деньги уже списались, повторно платить не нужно.</p>'+btn('Проверить статус','check')+'</div>';
 if(screen==='success')h='<div class="card vp-hero"><div class="vp-member-head">'+backButton+badge+'</div><h1>Добро пожаловать<br>в '+infoLink('премиум')+'</h1><p>Начнём с твоего бизнеса.</p></div>'+btn('Записаться на консультацию','consult')+btn('Мой премиум','active',true);
 if(screen==='success'&&withoutConsult())h='<div class="card vp-hero"><div class="vp-member-head">'+backButton+badge+'</div><h1>Премиум на год активирован</h1></div>'+memberGroup()+btn('Мой премиум','active',true);
 if(screen==='active')h='<div class="card vp-hero"><div class="vp-member-head">'+backButton+badge+'</div><h1>'+(p.paused?'Твой '+infoLink('VIP')+' дождётся тебя':'Твой '+infoLink('премиум'))+'</h1><p>'+(p.paused?'На паузе. Вернись в клуб — срок продолжится с того же места.':p.forever?'Навсегда':p.until?'До '+new Date(p.until+'Z').toLocaleDateString('ru-RU'):'Активен')+'</p></div>'+ (p.paused?btn('Вернуться в клуб','base'):(withoutConsult()?memberGroup():btn('Личная консультация','consult')+btn('Группа мастер-майндов','group',true))+btn('Оформление профиля','appearance',true))+btn('Мои карты','cards',true)+'<div class="card" id="vp-benefits" tabindex="-1">'+benefits(c,p.active&&!p.paused)+'</div>'+note;
 if(screen==='consult')h=renderConsult();
 document.getElementById('view-premium').innerHTML=premiumReturn()+'<div class="vp-content'+(withoutConsult()?' vp-ny-owned':(['checkout','pending'].includes(screen)?' vp-standard':''))+'">'+h+'<p id="vp-status" role="status"></p></div>';if(document.getElementById('view-premium').classList.contains('active'))window.scrollTo(0,0);
 if(screen==='special'||screen==='checkout'){
  const consent=document.getElementById('vp-consent');
  if(consent)consent.onchange=()=>{if(consent.checked)showError('');};
 }
 recordInterest();
}
async function act(name){
 if(name==='back')return vpScreenBack();
 if(name==='unsubscribe'||name==='subscribe')return setHintChoice(name==='subscribe');
 if(name==='consult-edit'&&consultation?.sent&&consultation.owner===premiumOwner()){consultation.sent=false;vpRender();return;}
 if(name==='consult'&&!busy)consultReturn={owner:premiumOwner(),screen,top:window.scrollY};
 if(name==='return-profile')return MemberProfiles.premiumBack();if(busy)return;
 if(name==='mastermind'){mastermind=state.mastermind;mmShow(document.querySelector('#view-premium [data-vp=mastermind]'));return;}
 if(name==='regular')return vpOpen('offer');
 if(name==='reload')return vpOpen(screen,null,specialCode);
 if(name==='checkout')checkoutOrigin={owner:premiumOwner(),screen,top:window.scrollY,paymentTop:0};
 if(['checkout','active','consult'].includes(name)){screen=name;vpRender();return;}
 if(name==='currency'){currency=currency==='rubles'?'points':'rubles';changeTerms('#view-premium [data-vp="currency"]');return;}
 if(name==='appearance'){MemberProfiles.openEditor();return;}if(name==='cards'){switchView('cards');await loadCards();return;}if(name==='base'){switchView('access');return;}
 if(name==='journal')return openMagazine();
 if(name==='archive')return openPlacePopup('archive');
 if(name==='group'){if(!state.config.group_url){showError('Группа готовится. Ссылка появится здесь.');return;}if(!state.profile.active){showError('Для входа в группу нужны активная подписка клуба и отдельный доступ к мастер-майнду.');return;}try{openUrl(state.config.group_url);}catch(e){showError('Не удалось открыть чат. Попробуй ещё раз.');}return;}
 const actionRequest=premiumRequest;
 busy=true;try{
 if(name==='buy'){
  if(!document.getElementById('vp-consent')?.checked){showError('Подтверди условия отдельной покупки.');return;}
  if(screen==='checkout'){
   if(checkoutOrigin)checkoutOrigin.paymentTop=window.scrollY;
   document.querySelectorAll('#view-premium .vp-standard button').forEach(el=>el.setAttribute('aria-disabled','true'));
   document.getElementById('vp-consent').disabled=true;
  }
  const special=screen==='special', token=specialCode, owner=premiumOwner(), req=premiumRequest;
  if(special&&(!token||!state.special))return;
  const storage=special?'club_vip_ny_request':'club_vip_request';
  if(!requestId){try{const saved=JSON.parse(sessionStorage.getItem(storage)||'null');if(saved?.plan===plan&&saved?.currency===currency)requestId=saved.id;}catch(e){}}
  requestId=requestId||crypto.randomUUID();
  try{sessionStorage.setItem(storage,JSON.stringify({id:requestId,plan,currency}));}catch(e){}
  const terms=special?{special_code:token,special_price:state.special.price,special_gift:state.special.gift}:{};
  const r=await api('/buy','POST',{request_id:requestId,plan,currency,revision:state.config.revision,...terms});
  if(req!==premiumRequest||owner!==premiumOwner()||!premiumVisible())return;
  order=r.order_id;try{sessionStorage.setItem('club_vip_order',order);}catch(e){}
  if(r.status==='paid'){const activeRequest=premiumRequest;const updated=await api('/state');if(activeRequest!==premiumRequest||!premiumVisible())return;state=updated;screen='success';vpRender();MemberProfiles.load();return;}
  screen='pending';vpRender();if(r.payment_url){if(window.Telegram?.WebApp?.openLink)Telegram.WebApp.openLink(r.payment_url);else window.open(r.payment_url,'_blank','noopener');}
 }
 if(name==='check'){const seq=premiumRequest;order=order||sessionStorage.getItem('club_vip_order');if(!order)throw Error('Заказ не найден');const r=await api('/orders/'+encodeURIComponent(order));if(seq!==premiumRequest||!premiumVisible())return;if(r.status==='paid'){const activeRequest=premiumRequest;const updated=await api('/state');if(activeRequest!==premiumRequest||!premiumVisible())return;state=updated;screen='success';vpRender();MemberProfiles.load();}else showError('Подтверждение пока не пришло. Можно проверить позже.');}
 }catch(e){
  if(actionRequest!==premiumRequest||!premiumVisible())return;
  if(screen==='special'&&(e.status===410||/завершилась/.test(e.message||''))){
   document.getElementById('view-premium').innerHTML=premiumReturn()+unavailable(true);
  }else showError(e.message||'Не получилось. Попробуй ещё раз.');
 }finally{
  busy=false;
  if(name==='buy'&&actionRequest===premiumRequest&&screen==='checkout'){
   document.querySelectorAll('#view-premium .vp-standard [aria-disabled]').forEach(el=>el.removeAttribute('aria-disabled'));
   const consent=document.getElementById('vp-consent');
   if(consent)consent.disabled=false;
  }
 }
}
async function refreshGoal(){if(!isMember){document.getElementById('vp-goal-bar')?.remove();return;}if(goalPending)return goalPending;if(Date.now()-goalLoadedAt<30000){drawGoal();return;}const revision=goalRevision;goalPending=(async()=>{try{const fresh=await readGoals();if(revision!==goalRevision||goalSaving)return;goalState=fresh;goalLoadedAt=Date.now();drawGoal();}catch(e){}finally{goalPending=null;}})();return goalPending;}
function drawGoal(){const host=document.getElementById('level-card');if(!host)return;let el=document.getElementById('vp-goal-bar');if(!el){el=document.createElement('button');el.id='vp-goal-bar';el.onclick=e=>{e.stopPropagation();vpOpen('goals',el);};host.append(el);}const g=goalState?.goal;el.hidden=!g||!!g.included_in_premium;if(el.hidden)return;const balance=typeof points==='number'?points:goalState.points;const left=Math.max(0,g.cost-balance);el.classList.toggle('vp-goal-reached',left===0);el.innerHTML='<span>'+esc(g.title)+' · '+(left?'осталось '+fmt(left)+' '+pointsWord(left):'Можно забрать')+'</span><i><b style="width:'+Math.min(100,100*balance/g.cost)+'%"></b></i>';}
document.addEventListener('click',async e=>{
 const info=e.target.closest('[data-vp-info]');
 if(info){e.preventDefault();explainPremium(info);return;}
 const link=e.target.closest('[data-vp-earn]');
 if(link){
  e.preventDefault();
  const item=goalState?.items.find(r=>r.key===link.dataset.vpEarn);
  if(item&&!busy&&!goalSaving)openPointsForGoal(item,goalState.points);
  return;
 }
 const b=e.target.closest('[data-vp],[data-vp-plan],[data-vp-goal]');if(!b)return;if(b.dataset.vpPlan){
  if(busy||screen!=='checkout'||plan===b.dataset.vpPlan)return;
  plan=b.dataset.vpPlan;
  changeTerms('#view-premium [data-vp-plan="'+plan+'"]');
  return;
 }if(b.dataset.vpGoal)return saveGoal(b);act(b.dataset.vp);});


let mastermind=null,mmPending=null,mmLoaded=0,mmFocus=null;
const mmOverlay=()=>document.getElementById('vp-mastermind-overlay');
const mmStatus=text=>{const el=document.getElementById('vp-mastermind-status');if(el)el.textContent=text;};
function mmClose(){
 const o=mmOverlay();if(!o)return;
 o.remove();
 const target=mmFocus;mmFocus=null;
 if(target?.isConnected&&!document.getElementById('vp-details'))target.focus({preventScroll:true});
 syncPremiumNavigation();
}
function mmUpdate(){
 const o=mmOverlay();if(!o)return;
 const join=o.querySelector('[data-mm=join]');
 const linked=!!mastermind?.link;
 if(join.hidden&&linked)mmStatus('');
 join.hidden=!linked;
 const button=o.querySelector('[data-mm=check]');
 button.textContent=linked?'Проверить вступление':'Обновить ссылку';
 if(!linked)mmStatus('Ссылка на чат пока недоступна. Попробуй обновить её чуть позже.');
}
function mmShow(source){
 if(!isMember||!mastermind?.required||mastermind.joined||mmOverlay())return;
 mmFocus=source;
 const o=document.createElement('div');o.id='vp-mastermind-overlay';o.className='mp-overlay open';
 o.innerHTML='<section class="mp-sheet" role="dialog" aria-modal="true" aria-labelledby="vp-mm-title"><div class="vp-mm-head"><p class="vp-badge"><span>Обязательный шаг '+infoLink('премиума')+'</span></p><button type="button" class="ui-close-control" aria-label="Закрыть" data-mm="close">'+closeIcon+'</button></div><h2 id="vp-mm-title">Вступи в мастер-майнд</h2><p>Здесь будут приглашения на закрытые разборы и встречи с Денисом.</p><div class="mp-actions"><button type="button" data-mm="join">Вступить в чат</button><button type="button" data-mm="check">Проверить вступление</button></div><p id="vp-mastermind-status" role="status" class="mp-status"></p></section>';
 document.body.append(o);mmUpdate();
 o.querySelector('.mp-actions button:not([hidden])').focus({preventScroll:true});
 syncPremiumNavigation();
 o.onclick=e=>{if(e.target===o)mmClose();};
 o.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();mmClose();}
  if(e.key==='Tab'){
   const b=[...o.querySelectorAll('button:not(:disabled):not([hidden]),a[href]')];
   if(e.shiftKey&&document.activeElement===b[0]){e.preventDefault();b.at(-1).focus();}
   else if(!e.shiftKey&&document.activeElement===b.at(-1)){e.preventDefault();b[0].focus();}
  }
 });
}
function mmDraw(){
 let b=document.getElementById('vp-mastermind-banner');
 if(!mastermind?.required||mastermind.joined){b?.remove();mmClose();return;}
 // Keep the reminder with the home content. Open it only on a deliberate tap.
 if(!b){
  b=document.createElement('button');b.type='button';b.id='vp-mastermind-banner';b.className='vp-secondary';b.dataset.mm='open';
  b.textContent='Вступи в чат мастер-майнда';
  document.getElementById('view-portal')?.prepend(b);
 }
 mmUpdate();
}
async function refreshMastermind(force=false){
 if(!isMember){mastermind=null;mmLoaded=0;mmPending=null;mmDraw();return;}
 if(mmPending){
  // A background state read does not check Telegram membership.
  if(!force||mmPending.check)return mmPending.promise;
  await mmPending.promise;
  if(!isMember||mastermind?.joined)return mastermind;
  return refreshMastermind(true);
 }
 if(!force&&Date.now()-mmLoaded<30000){mmDraw();return mastermind;}
 const job={check:force,origin:mmOverlay()};mmPending=job;
 job.promise=(async()=>{
  try{
   const fresh=force?await api('/mastermind/check','POST',{}):(await api('/state')).mastermind;
   if(mmPending!==job||!isMember)return;
   if(typeof fresh?.required!=='boolean'||typeof fresh.joined!=='boolean')throw Error('Missing membership state');
   const confirmed=fresh.joined&&mmOverlay();
   mastermind=fresh;mmLoaded=Date.now();mmDraw();
   if(confirmed&&typeof showToast==='function')showToast('Вступление в чат подтверждено');
   return fresh;
  }catch(e){if(mmPending===job&&force&&job.origin===mmOverlay())mmStatus('Не удалось проверить вступление. Попробуй ещё раз.');}
  finally{if(mmPending===job)mmPending=null;}
 })();
 return job.promise;
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-mm]');if(!b)return;
 const a=b.dataset.mm;if(a==='close')return mmClose();if(a==='open')return mmShow(b);
 if(a==='join'){
  if(!mastermind?.link)return mmUpdate();
  mmStatus('');
  try{openUrl(mastermind.link);}catch(e){mmStatus('Не удалось открыть чат. Попробуй ещё раз.');}
 }
 if(a==='check'){
  const o=mmOverlay(),refreshing=!mastermind?.link;
  b.disabled=true;mmStatus('Проверяем…');
  const r=await refreshMastermind(true);b.disabled=false;
  if(!o||mmOverlay()!==o)return;
  if(!r){mmStatus('Не удалось проверить вступление. Попробуй ещё раз.');return;}
  if(!r.link)return;
  if(refreshing){mmStatus('');o.querySelector('[data-mm=join]').focus({preventScroll:true});return;}
  mmStatus(r.status==='unknown'?'Telegram пока не подтвердил вступление. Повтори проверку позже.':'Вступление пока не подтверждено. Если уже подал заявку, дождись одобрения.');
 }
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&mastermind?.required&&!mastermind.joined)refreshMastermind(true);});
function updateBalance(balance){
 if(!goalState)return;
 goalRevision++;goalState.points=balance;drawGoal();
 if(screen==='goals'&&!goalSaving&&document.querySelector('#view-premium [data-vp-goal]'))renderGoals();
}
return {open:vpOpen,back:vpScreenBack,refreshGoal,drawGoal,refreshMastermind,updateBalance};
})();
