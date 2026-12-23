/* Separate voluntary choices; closing is never consent. */
(function(){
const texts={title:'Данные и рассылки',filmTitle:'Перед просмотром',filmBody:'Для работы бота нужно твоё разрешение на обработку имени, юзернейма и ID аккаунта — это персональные данные.',notice:'ИП Кузнецов Денис Александрович · ИНН 616616492674. Данные аккаунта нужны для работы клуба. Отказ от рассылки не влияет на оплаченный доступ.',loginAccess:'Данные аккаунта нужны для входа в клуб.',data:'Персональные данные и рассылка',ads:'Маркетинговые материалы',dataBody:'Имя, идентификатор аккаунта, настройки рассылки и история согласий — для доставки предложений клуба на этой площадке.',adsBody:'В том числе реклама: акции, тарифы, материалы и мероприятия клуба в ботах этой площадки. Другие каналы не подключаются.',dataCheck:'Согласен на обработку персональных данных',adsCheck:'Маркетинговые материалы, в том числе реклама — разрешаю',yes:'Даю согласие',no:'Отозвать согласие',read:'Условия',policy:'Политика обработки данных',all:'Все документы',close:'Закрыть',on:'Разрешено',off:'Не разрешено',loading:'Проверяю настройки…',saved:'Выбор сохранён',error:'Не удалось проверить выбор. Попробуй ещё раз.',watch:'Разрешить и смотреть',decline:'Не сейчас',retry:'Повторить проверку',manage:'Настроить',stats:'Статистика отказов'};
for(const [k,v] of Object.entries(texts))APP_TEXTS['legalcenter.'+k]={c:'Данные и рассылки',l:v,w:'Раздел данных',i:true,t:v};
const label=k=>t('legalcenter.'+k),base='https://kuznetsovdenisalexandrovich.github.io/club-app/legal',endpoint='https://bot.youselllikeagod-magazine.ru/content/legal-choices';
let legalChecking=false;
let filmBackdrop=null,modal=null,state=null,busy=false,run=0,mode='settings',continueFilm=null,identity=null,sessionPromise=null,visit='',declined=false,choice={data:false,ads:false};
function legalInitialAuth(){if(isInsideVk())return {platform:'vk',launch:vkLaunchQuery()};const launch=window.Telegram?.WebApp?.initData||new URLSearchParams(tgLaunchData()).get('tgWebAppData')||'';return launch?{platform:'tg',launch}:null;}
async function legalAuth(){const known=legalInitialAuth();if(known){identity=known;return known;}if(identity?.platform==='web')return identity;if(!sessionPromise)sessionPromise=(async()=>{let token='';try{token=localStorage.getItem('club_legal_web')||'';}catch(e){}const d=await apiRequest('https://bot.youselllikeagod-magazine.ru/content/legal-session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})},15000);try{localStorage.setItem('club_legal_web',d.token);}catch(e){}identity={platform:'web',launch:d.token};return identity;})().finally(()=>sessionPromise=null);return sessionPromise;}
async function legalRequest(body={},timeout=15000){
 const controller=new AbortController();let timer;
 // Bound the complete operation, including session/transport preparation.
 // Aborting fetch alone cannot release a wrapper stuck before its fetch call.
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new DOMException('Legal request timed out','AbortError'));},timeout);});
 const request=(async()=>{const auth=await legalAuth();if(controller.signal.aborted)throw new DOMException('Aborted','AbortError');return apiRequest(endpoint,{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({...auth,...body})},timeout);})();
 try{return await Promise.race([request,deadline]);}finally{clearTimeout(timer);}
}
// Public film confirmation is local. It never grants membership or bot mailing.
const filmConsentVersion='2026-11-15-v1',filmLocalMemory=new Map();
let filmSyncing=false,filmSyncAttempts=0,filmSyncFlight=null;
function filmConsentKey(){
 const auth=legalInitialAuth();
 if(!auth)return 'club_film_data:'+filmConsentVersion+':web';
 try{
  const params=new URLSearchParams(auth.launch);
  const id=auth.platform==='tg'?JSON.parse(params.get('user')||'{}').id:params.get('vk_user_id');
  if(!/^[1-9][0-9]*$/.test(String(id)))return null;
  return 'club_film_data:'+filmConsentVersion+':'+auth.platform+':'+id;
 }catch(e){return null;}
}
function filmLocalChoice(){
 const key=filmConsentKey();if(!key)return filmLocalMemory.get('session')||null;
 let value=filmLocalMemory.get(key);
 if(!value)try{value=JSON.parse(localStorage.getItem(key)||'null');}catch(e){}
 return value?.version===filmConsentVersion&&value.accepted===true?value:null;
}
function filmStoreChoice(value,key=filmConsentKey()){
 filmLookup=null;
 filmLocalMemory.set(key||'session',value);
 if(key)try{if(value)localStorage.setItem(key,JSON.stringify(value));else localStorage.removeItem(key);}catch(e){}
}
// Only a signed account can recover an existing choice without local storage.
// Keep the result in this page, never enqueue it as a new acceptance.
let filmLookup=null;
function filmClearChoice(){filmStoreChoice(null);}
function filmStatusForAccount(){
 const key=filmConsentKey();
 if(!key||key.endsWith(':web')||filmLocalChoice()||navigator.onLine===false||pendingSettingsSave)return null;
 if(filmLookup?.key===key&&filmLookup.until>Date.now())return filmLookup;
 const check={key,until:Date.now()+10000};
 check.result=legalRequest({},1800).then(d=>d?.version===filmConsentVersion&&d.data===true&&d.data_declined===false,()=>false);
 filmLookup=check;
 return check;
}
async function filmSyncChoice(){
 const key=filmConsentKey(),receipt=filmLocalChoice();
 if(!key||!receipt?.pending||filmSyncing||filmSyncAttempts>=3||navigator.onLine===false)return;
 filmSyncing=true;filmSyncAttempts++;
 try{
  // Exactly the displayed data purpose; no inferred advertising/mailing opt-in.
  filmSyncFlight=legalRequest({purpose:'data',enabled:true,version:receipt.version,data_only:true});
  const d=await filmSyncFlight;
  if(key!==filmConsentKey()||filmLocalChoice()?.at!==receipt.at)return;
  if(d?.data===true)filmStoreChoice({...receipt,pending:false},key);
 }catch(e){
  // Keep the explicit local choice. Retry only on the next entry/online event.
 }finally{filmSyncing=false;filmSyncFlight=null;}
}
window.addEventListener('online',()=>{void filmSyncChoice()});
window.addEventListener('pageshow',()=>{void filmSyncChoice()});
function legalEvent(name,attempt=visit){if(!attempt)return Promise.resolve();return legalRequest({event:name,attempt}).catch(()=>{});}
function legalEl(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e;}
function legalButton(text,action,primary=false){const b=legalEl('button',text);if(text==='×')b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';b.type='button';b.className='legal-action'+(primary?' legal-primary':'');b.onclick=action;return b;}
function legalLink(text,url){const a=legalEl('a',text);a.href=url;a.target='_blank';a.rel='noopener';a.onclick=e=>{e.preventDefault();openUrl(url)};return a;}
function legalClose(record=true){legalChecking=false;if((record||declined)&&mode==='film'&&typeof stopClubFilmPreload==='function')stopClubFilmPreload();if(record&&mode==='film'&&!declined)legalEvent('dismissed');run++;continueFilm=null;if(filmBackdrop){filmBackdrop.remove();filmBackdrop=null;}if(modal){modal.close();modal.remove();modal=null;}}
function legalDocumentUrl(p){if(mode==='film')return base+'/archive/'+filmConsentVersion+'/consent.html';return state?.marketing_materials?base+'/archive/2026-11-15-v1/'+(p==='ads'?'marketing':'consent')+'.html':base+'/archive/2026-11-15-mailing-v1/mailing.html';}
function legalPurposes(){if(mode==='film')return ['data'];return state?.marketing_materials?['data','ads']:['data'];}
function legalGranted(p){return state?.marketing_materials?!!state[p]:!!state?.can_receive;}
function legalRender({message='',retry=false,changed=''}={}){
 if(!modal)return;
 const focus=modal.contains(document.activeElement);
 const top=modal.scrollTop;
 modal.textContent='';
 const content=legalEl('div'),head=legalEl('header');
 content.className='legal-center-content';
 head.append(mode==='film'?legalEl('p',label('filmBody')):legalEl('h2',label('title')),legalButton('×',()=>legalClose()));
 head.lastChild.setAttribute('aria-label',label('close'));
 content.append(head);
 if(mode!=='film')content.append(legalEl('p',label('notice')));
if(mode==='film'){
for(const p of legalPurposes()){const terms=legalEl('p',label(p+'Check')+' ');terms.className='legal-consent-terms';terms.append(legalLink(label('read'),legalDocumentUrl(p)));content.append(terms);}
const watch=legalButton(label('watch'),legalAcceptFilm,true);watch.dataset.legalWatch='1';watch.disabled=busy;content.append(watch);
}else{
 if(state)for(const p of legalPurposes()){
  const section=legalEl('section'),row=legalEl('div');
  row.className='legal-setting-title';
  row.append(legalEl('h3',label(p)),legalEl('span',label(legalGranted(p)?'on':'off')));
  section.append(row,legalEl('p',label(p+'Body')),legalLink(label('read'),legalDocumentUrl(p)));
  const on=!legalGranted(p);
  const b=legalButton(label(on?'yes':'no'),()=>legalSaveChoice(p,on),on);
  b.disabled=busy;
  b.setAttribute('aria-label',label(on?'yes':'no')+' · '+label(p));
  section.append(b);
  if(p===changed)section.append(legalFeedback(message));
  content.append(section);
 }
}
if(!changed)content.append(legalFeedback(message||(!state&&mode!=='film'?label('loading'):'')));
if(retry)content.append(legalButton(label('retry'),()=>legalOpen(),true));
const foot=legalEl('footer');
foot.append(legalLink(label('policy'),base+'/privacy.html'),legalLink(label('all'),base+'/index.html'));
content.append(foot);modal.append(content);
modal.scrollTop=top;
if(changed||retry){
 const status=modal.querySelector('#legal-center-status');
 status.focus({preventScroll:true});
 status.scrollIntoView({block:'nearest',behavior:'instant'});
}else if(focus)modal.querySelector('header button').focus({preventScroll:true});
}
function legalFeedback(text){
 const status=legalEl('p',text);
 status.id='legal-center-status';
 status.setAttribute('role','status');
 status.tabIndex=-1;
 return status;
}
function legalSaved(d){state=d;window.clubFilmLegalToken=d.film_token||'';}
let pendingSettingsSave=null;
// Overlap the bounded lookup with normal deep-link startup, never unrelated launches.
if(typeof filmBrowseDeferred==='function'&&filmBrowseDeferred()&&!new URLSearchParams(location.search).has('view')){
 filmStatusForAccount();
}
async function legalSaveChoice(p,on){
 if(busy||!state||pendingSettingsSave)return;
 const n=run;
 // Capture the exact setting shown when tapped. A later modal has its own state.
 const body=state.marketing_materials?{purpose:p,enabled:on,version:state.version}
    :{purpose:'mailing_bundle',enabled:on,version:state.mailing_version};
 busy=true;
 legalRender({message:'Сохраняю выбор…',changed:p});
 const save=(async()=>{
  if(!on){filmClearChoice();if(filmSyncFlight)await filmSyncFlight.catch(()=>{});}
  return legalRequest(body);
 })();
 pendingSettingsSave=save;
 try{
  const d=await save;
  if(n!==run)return;
  applySettings(d);
  if(!on)filmClearChoice();
  if(!on&&typeof filmHardStop==='function')filmHardStop();
  busy=false;
  legalRender({message:label('saved'),changed:legalPurposes().includes(p)?p:'data'});
 }catch(e){
  if(n===run){
   state=null;busy=false;
   legalRender({message:'Не удалось подтвердить сохранение. Проверь настройки ещё раз.',retry:true});
  }
 }finally{
  if(pendingSettingsSave===save)pendingSettingsSave=null;
 }
}
function legalAcceptFilm(){
 if(busy)return;
 busy=true;
 filmStoreChoice({version:filmConsentVersion,accepted:true,at:Date.now(),pending:true});
 const next=continueFilm;
 window.clubFilmAutoStart=true;
 try{sessionStorage.removeItem('club_legal_pending');}catch(e){}
 legalClose(false);busy=false;
 // Keep the click gesture and show the public player even if all APIs are offline.
 if(next)next();
 void filmSyncChoice();
}
async function legalRejectFilm(){if(busy||!state)return;busy=true;legalRender();const n=run;try{legalSaved(await legalRequest({purpose:'mailing_bundle',enabled:false,version:state.mailing_version}));if(n!==run)return;declined=true;await legalEvent('declined');try{sessionStorage.setItem('club_legal_pending',visit);}catch(e){}legalClose(false);}catch(e){if(n===run){busy=false;legalRender();document.getElementById('legal-center-status').textContent=e.message||label('error');}}finally{busy=false;}}
function legalShowModal(){
 if(mode==='film'){
  if(typeof hideSplash==='function')hideSplash();
  filmBackdrop=legalEl('div');filmBackdrop.className='legal-film-stage';
  const poster=legalEl('img');poster.src=window.clubFilmPoster||'images/film-ya-podumayu.jpg';poster.alt='';
  filmBackdrop.append(poster,legalEl('span','Я подумаю · фильм о клубе'));document.body.append(filmBackdrop);
 }
 modal=legalEl('dialog');modal.className=mode==='film'?'legal-center':'legal-center legal-settings';
 modal.addEventListener('cancel',e=>{e.preventDefault();legalClose();});
 document.body.append(modal);legalRender();modal.showModal();
}
function applySettings(d){
 if(!d||typeof d.can_receive!=='boolean'||(d.marketing_materials&&
    (typeof d.data!=='boolean'||typeof d.ads!=='boolean')))throw Error('Invalid settings');
 legalSaved(d);
}
async function legalOpen(kind='settings',next=null){
 if(kind==='settings')filmLookup=null;
 legalClose(false);const n=run;mode=kind;continueFilm=next;state=null;busy=false;declined=false;choice={data:false,ads:false};
 legalChecking=true;
 if(kind==='film'){
  if(typeof prepareClubFilm==='function')prepareClubFilm();
  const check=filmStatusForAccount();
  if(check){
   const accepted=await check.result;
   if(n!==run)return;
   if(check.key!==filmConsentKey()||check!==filmLookup){legalClose(false);return;}
   if(accepted){
    filmLocalMemory.set(check.key,{version:filmConsentVersion,accepted:true,pending:false});
    legalClose(false);
    if(next)next();
    return;
   }
  }
  visit=crypto.randomUUID().replaceAll('-','');
 }
 legalShowModal();
 if(kind==='film'){legalChecking=false;window.ClubAppRescue?.mark('gate');return;}
 try{
  // Reopening during a save must not display the old status or replay a write.
  if(pendingSettingsSave){await pendingSettingsSave.catch(()=>{});if(n!==run)return;}
  const d=await legalRequest();if(n!==run)return;
  applySettings(d);legalRender();
 }catch(e){
  if(n!==run)return;
  try{window.__reportError?.('Не удалось проверить настройки согласия','stage=legal_choices; error='+(e?.name==='AbortError'?'timeout':'request_failed')+'; attempt='+(window.ClubClientDiagnostics?.parent()||'unknown'),'legal_check');}catch(_){}
  state=null;legalRender({message:label('error'),retry:true});
 }finally{if(n===run)legalChecking=false;}
}
// Data-only gate. Reuses the existing document/version and does not enable mailing.
let dataConsentPromise=null,dataConsentDialog=null;
window.ensureClubDataConsent=async function(entry={},checked=null){
 let d;
 try{d=checked||await legalRequest(entry);}catch(e){if(typeof showToast==='function')showToast('Не удалось проверить согласие. Попробуй открыть материал ещё раз.');return false;}
 if(!d.lead_data_gate||d.data)return true;
 if(d.data_declined){if(entry.lead_code&&typeof showToast==='function')showToast('Вы ранее отказались от обработки данных. Выбор можно изменить в разделе «Данные и рассылки».');return false;}
 if(dataConsentPromise)return dataConsentPromise;
 if(window.ClubAppRescue)ClubAppRescue.mark('gate');
 if(typeof hideSplash==='function')hideSplash();
 dataConsentPromise=new Promise(resolve=>{
  const box=legalEl('dialog');box.id='lead-data-consent';box.className='legal-center';dataConsentDialog=box;
  const body=legalEl('p',entry.lead_code?'Для получения материала нужно твоё согласие на обработку имени, юзернейма и ID аккаунта.':'Подтверди согласие на обработку имени, юзернейма и ID аккаунта.');
  const doc=legalLink('Согласие на обработку персональных данных',base+'/archive/'+d.version+'/consent.html');
  const owner=legalEl('p','ИП Кузнецов Денис Александрович. Оплаченный доступ и поддержка сохраняются независимо от ответа.');
  const status=legalEl('p');status.setAttribute('role','status');
  let saving=false,done=false;
  const finish=value=>{if(done)return;done=true;box.close();box.remove();dataConsentDialog=null;dataConsentPromise=null;window.closeClubDataConsent=null;if(typeof appSyncNavigation==='function')appSyncNavigation();resolve(value);};
  const save=async yes=>{if(saving)return;saving=true;accept.disabled=true;decline.disabled=true;close.disabled=true;status.textContent='Сохраняю выбор…';try{const saved=await legalRequest({purpose:'data',enabled:yes,version:d.version,data_only:true});legalSaved(saved);finish(yes&&saved.data);}catch(e){status.textContent='Не удалось сохранить выбор. Попробуй ещё раз.';saving=false;accept.disabled=false;decline.disabled=false;close.disabled=false;}};
  const accept=legalButton('Даю согласие',()=>save(true),true),decline=legalButton('Не согласен',()=>save(false)),close=legalButton('×',()=>finish(false));close.setAttribute('aria-label','Закрыть');
  const content=legalEl('div');content.className='legal-center-content';decline.classList.add('legal-decline');owner.className='legal-owner-note';const head=legalEl('header');head.append(body,close);const detail=legalEl('section');detail.className='legal-data-detail';detail.append(doc);content.append(head,detail,accept,decline,owner,status);box.append(content);box.addEventListener('cancel',e=>{e.preventDefault();if(!saving)finish(false)});
  window.closeClubDataConsent=()=>{if(!saving)finish(false)};
  document.body.append(box);box.showModal();if(typeof appSyncNavigation==='function')appSyncNavigation();
 });
 return dataConsentPromise;
};

// One account-level prompt; it never grants consent or interrupts an open film/dialog.
let promptChecks=0,promptChecking=false;
const promptTimer=setInterval(async()=>{
 if(++promptChecks>120){clearInterval(promptTimer);return;}
 if(filmLocalChoice()){clearInterval(promptTimer);return;}
 if((typeof filmLookup!=='undefined'&&filmLookup?.until>Date.now())||promptChecking||document.hidden||typeof splashHidden==='undefined'||!splashHidden||!legalInitialAuth()||new URLSearchParams(location.search).has('view'))return;
 if(legalChecking||modal||document.querySelector('dialog[open]')||document.querySelector('video:not([paused])')&&[...document.querySelectorAll('video')].some(v=>!v.paused))return;
 promptChecking=true;const before=run;
 try{const d=await legalRequest({claim_prompt:true});clearInterval(promptTimer);if(d.show_prompt&&before===run&&!legalChecking&&!modal){if(d.lead_data_gate){if(!d.data&&!d.data_declined)await window.ensureClubDataConsent({},d);}else if(!(d.can_receive??(d.data&&d.ads)))await legalOpen();}}catch(e){}finally{promptChecking=false;}
},500);
window.openLegalCenter=()=>legalOpen();window.ensureClubFilmConsent=next=>{if(filmLocalChoice()){void filmSyncChoice();return true;}if((legalChecking||modal)&&mode==='film')return false;legalOpen('film',next);return false;};
window.addEventListener('pagehide',()=>{let pending='';try{pending=sessionStorage.getItem('club_legal_pending')||'';}catch(e){}if(!pending||!identity)return;const body=JSON.stringify({...identity,event:'left',attempt:pending});try{navigator.sendBeacon(endpoint,new Blob([body],{type:'application/json'}));}catch(e){}});
window.addEventListener('pageshow',()=>{let pending='';try{pending=sessionStorage.getItem('club_legal_pending')||'';}catch(e){}if(pending)legalEvent('returned',pending);});
})();
