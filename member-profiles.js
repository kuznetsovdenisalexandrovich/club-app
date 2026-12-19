/* Member profiles: lazy personal read, own revisions, member-only directory. */
(function(){
'use strict';
let directoryReturn=null,directoryPending=null,editorReturn=null;
let state=null,busy=false,sequence=0,lastFocus=null,crop=null,avatarDraft=null,photoSequence=0,photoLoading=false;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const profileTexts={
 'mp.photo_loading':'Подготавливаю фотографию…','mp.level':'Уровень','mp.points':'Баллы','mp.premium':'Премиум активен','mp.premium_get':'Получить премиум','mp.premium_title':'Премиум в клубе','mp.premium_pending':'Мы работаем над этой возможностью. Наполнение и условия появятся здесь позже.',
 'mp.god':'Твой бог продаж','mp.god_discover':'Узнай, кто ты из богов продаж','mp.crop_help':'Выбери кадр: передвигай фото пальцем или мышью и меняй масштаб. В профиле аватарка будет круглой.',
 'mp.zoom':'Масштаб','mp.crop_reset':'Вернуть исходный кадр','mp.photo_help':'JPG, PNG или WebP до 12 МБ. Выбери кадр и сохрани профиль.','mp.photo_choose':'Выбрать фотографию','mp.photo_missing':'Сначала выбери фотографию.','mp.photo_large':'Выбери изображение не больше 12 МБ.','mp.photo_invalid':'Не удалось открыть фотографию. Выбери JPG, PNG или WebP.','mp.crop_label':'Кадр аватарки. Для сдвига используй стрелки клавиатуры.','mp.photo_staged':'Фото будет удалено после сохранения профиля.','mp.close':'Закрыть','mp.save':'Сохранить профиль','mp.settings':'Настройки приложения','mp.help':'Справка','mp.people':'Найти участника','mp.projects':'Проекты клуба','mp.bot_chat':'Открыть переписку с ботом'
};
if(typeof APP_TEXTS!=='undefined')for(const [key,value] of Object.entries(profileTexts))APP_TEXTS[key]={c:'Профиль',l:value,w:'Профиль',i:false,t:value};
const tx=key=>typeof t==='function'&&typeof APP_TEXTS!=='undefined'?t(key):profileTexts[key];
const COVER_PREFIX='data:image/jpeg;base64,';
const editGlyph='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 20 4.7-1 11-11a2 2 0 0 0 0-3l-1-1a2.1 2.1 0 0 0-3 0L5 15zM13.5 6.5l4 4"/></svg>';
const PROFILE_GEM='<svg viewBox="0 0 32 32" fill="none"><path d="m7 9 9-4 9 4 3 6-12 13L4 15 7 9Z M4 15h24 M7 9l9 19 9-19 M7 9h18 M16 5l-5 10 5 13 5-13-5-10" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const profileWaves='<svg class="mp-waves" aria-hidden="true" viewBox="0 0 400 112" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width=".7">'+
 Array.from({length:34},(_,i)=>'<path d="M -5 '+(56+i*3)+' C 125 '+(180-i*5.2)+' 246 '+(-120+i*6)+' 410 '+(34+i*2.7)+'"/>').join('')+'</svg>';
function coverArt(p){
 return p.premium_active&&p.cover?.startsWith(COVER_PREFIX)
   ? '<img class="mp-banner-image" alt="" src="'+esc(p.cover)+'">' : profileWaves;
}
function profileActions(){
 const level=state.level??(typeof nbState!=='undefined'&&nbState?.active?nbState.level:typeof currentLevelNum==='function'?currentLevelNum():null);
 const points=(document.getElementById('p-points')?.textContent||'0').replace(/(\d)(?=(\d{3})+$)/g,'$1 ');
 let god='',icon='';
 try{const result=savedQuizResult();god=result&&QUIZ_RESULTS[result.code]?.god||'';icon=godSignFor(god,25);}catch(e){}
 const label=god||'Узнать архетип';
 return {
  stats:'<div class="mp-rail"><div><span>'+esc(tx('mp.level'))+'</span><strong>'+esc(level??'—')+'</strong></div><button type="button" data-mp="points"><span>'+esc(tx('mp.points'))+'</span><strong>'+esc(points)+'</strong></button></div>',
  archetype:'<button type="button" class="mp-feature mp-god" data-mp="god" aria-label="'+esc(god?'Мой архетип — '+god:label)+'"><span class="mp-feature-icon mp-god-attribute" aria-hidden="true">'+(icon||'<i class="tab-sign" data-i="3"></i>')+'</span><span><strong>'+esc(label)+'</strong></span></button>',
  premium:'<button type="button" class="mp-feature mp-premium-entry" data-mp="premium" aria-label="'+esc(state.premium_active?tx('mp.premium'):'Открыть премиум')+'"><span class="mp-feature-icon" aria-hidden="true">'+PROFILE_GEM+'</span><span><strong>Премиум</strong></span></button>'
 };
}
const arrow='<svg class="mp-arrow" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let premiumOrigin=null;
function premiumLink(label,cls='mp-premium-link'){
 return '<a href="#view-premium" class="'+cls+'" data-mp="premium-info">'+esc(label)+'</a>';
}
function showPremiumInfo(link){
 premiumOrigin={link,scroll:sheet().scrollTop,user:telegramId};
 overlay().hidden=true;
 return ClubPremium.open('info');
}
function resumePremium(){
 const origin=premiumOrigin;
 premiumOrigin=null;
 if(!origin||!isMember||origin.user!==telegramId||!origin.link.isConnected)return false;
 overlay().hidden=false;
 sheet().scrollTop=origin.scroll;
 origin.link.focus({preventScroll:true});
 return true;
}
function premiumBack(){
 if(!premiumOrigin||!document.getElementById('view-premium')?.classList.contains('active'))return false;
 switchView('profile');
 return true;
}
function badges(p){return '<div class="mp-member-meta">'+(p.premium_active?premiumLink('VIP','mp-vip'):'')+'<span>Уровень '+esc(p.level??'—')+'</span></div>';}
function contact(p){const u=p.contact_url||'';return (safeLink(u)||/^tg:\/\/user\?id=[1-9][0-9]*$/.test(u))?'<a class="mp-contact mp-button" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">Связаться'+arrow+'</a>':'';}
const root=()=>document.getElementById('member-profile-card');
const overlay=()=>document.getElementById('mp-overlay');
const sheet=()=>document.getElementById('mp-sheet');
const status=message=>{const e=document.getElementById('mp-status');if(e)e.textContent=message;};
async function api(path,method='GET',data){return apiRequest(API_URL+'/member-profiles'+path,{method,headers:{'Content-Type':'application/json',...(typeof sessionHeaders==='function'?sessionHeaders():{})},...(data===undefined?{}:{body:JSON.stringify(data)})},20000);}
// Keep these rules in sync with BioFields in member_profiles.py.
function moveProfileLink(bio,site,note){
 const match=/(?:https?:\/\/|www\.)[^\s<>"«»]+|(?:[\p{L}\p{N}_-]+\.)+(?:[a-z]{2,63}|рф|рус|москва|онлайн|сайт|xn--[a-z0-9-]+)(?![\p{L}\p{N}_-])(?:[:/?#][^\s<>"«»]*)?/giu;
 const links=new Set();
 const value=bio.value.replace(match,(raw,offset,text)=>{
  if(!/^(?:https?:\/\/|www\.)/i.test(raw)&&/[\p{L}\p{N}_@.-]/u.test(text[offset-1]||''))return raw;
  const link=raw.replace(/[.,;:!?\)\]}…]+$/u,'');
  links.add(link.includes('://')?link:'https://'+link);
  return raw.slice(link.length);
 });
 if(!links.size)return true;
 const url=[...links][0];
 let error='';
 try{
  const parsed=new URL(url);
  if(parsed.username||parsed.password||url.includes('\\')||url.length>500)throw Error();
  if(links.size>1)error='В поле «Сайт» можно оставить одну ссылку. Убери остальные из описания.';
  else if(site.value.trim()&&new URL(site.value.trim()).href!==parsed.href)error='Сайт уже заполнен. Убери ссылку из описания или замени адрес в поле «Сайт».';
 }catch(e){error='Проверь адрес сайта и убери ссылку из описания.'}
 note.hidden=false;note.textContent=error||'Ссылка перенесена в поле «Сайт».';
 if(error)return false;
 if(!site.value.trim())site.value=url;
 bio.value=value.trim();
 return true;
}
function watchProfileLinks(bio,site,note){
 const move=()=>moveProfileLink(bio,site,note);
 bio.addEventListener('input',e=>{
  note.hidden=true;note.textContent='';
  if(e.inputType==='insertFromPaste'||e.inputType==='insertFromDrop')move();
 });
 bio.addEventListener('change',move);
 site.addEventListener('input',()=>{note.hidden=true;note.textContent=''});
 move();
}
function zoomPhoto(p){
 const image=avatar(p);
 if(!image.startsWith('<img'))return image;
 return '<button type="button" class="mp-open-photo" data-mp="zoom" aria-label="Увеличить фото — '+esc(p.display_name)+'">'+image+'</button>';
}
function showPhoto(button){
 const img=button.querySelector('img');
 if(!img||document.getElementById('mp-photo-viewer'))return;
 const view=document.createElement('dialog');
 view.id='mp-photo-viewer';view.setAttribute('aria-label','Фото профиля');
 const close=document.createElement('button');
 close.type='button';close.className='ui-close-control';close.setAttribute('aria-label','Закрыть фото');
 close.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
 const picture=new Image();picture.alt='Фото профиля';picture.src=img.src;
 view.append(close,picture);
 view.addEventListener('click',()=>view.close());
 view.addEventListener('close',()=>{
   view.remove();
   if(button.isConnected)button.focus({preventScroll:true});
   appSyncNavigation();
 },{once:true});
 document.body.append(view);view.showModal();appSyncNavigation();
}
let promptState=null;
const answered=new Map();
function contactPrompt(owner,offer){
 const panel=document.getElementById('mp-contact-prompt');
 if(!panel||owner!==telegramId)return;
 const valid=isMember&&Number.isSafeInteger(offer?.id)&&Number.isSafeInteger(offer?.revision)
   &&!(answered.get(offer.id)>=offer.revision);
 if(valid&&promptState?.owner===owner&&promptState.id===offer.id&&promptState.revision>=offer.revision)return;
 promptState=valid?{owner,id:offer.id,revision:offer.revision}:null;
 panel.hidden=!valid;
 if(valid){
   panel.querySelectorAll('button').forEach(b=>b.disabled=false);
   panel.querySelector('[role=status]').textContent='';
 }
}
async function contactChoice(allow){
 const pending=promptState;
 if(!pending||pending.saving||pending.owner!==telegramId||!isMember)return;
 const panel=document.getElementById('mp-contact-prompt');
 const {id,owner,revision}=pending;
 pending.saving=true;
 const status=panel.querySelector('[role=status]');
 panel.querySelectorAll('button').forEach(b=>b.disabled=true);
 status.textContent='Сохраняю…';
 try{
   const result=await api('/me/contact','PUT',{id,revision,allow_contact:allow});
   if(result?.id!==id||result.allow_contact!==allow||result.revision!==revision+1)throw Error();
   answered.set(id,result.revision);
   if(owner!==telegramId||pending!==promptState)return;
   if(state?.id===id&&state.revision===revision){
     Object.assign(state,result,{contact_prompt:null});
     const box=document.getElementById('mp-contact');
     if(box&&!overlay().hidden)box.checked=allow;
   }
   contactPrompt(owner,null);
   showToast(allow?'Связь через профиль разрешена':'Связь через профиль выключена','journal');
 }catch(error){
   if(owner!==telegramId||pending!==promptState)return;
   if([401,403,409].includes(error.status)){
     contactPrompt(owner,null);
     showToast('Проверь настройку связи в профиле.','journal');
     return;
   }
   status.textContent='Не удалось подтвердить выбор. Попробуй ещё раз.';
 }finally{
   pending.saving=false;
   if(pending===promptState)panel.querySelectorAll('button').forEach(b=>b.disabled=false);
 }
}
function profilePhoto(p){
 if(!p.id)return avatar(p);
 return '<button class="mp-open-photo" type="button" data-mp="person" data-id="'+Number(p.id)+'" aria-label="Открыть профиль участника '+esc(p.display_name)+'">'+avatar(p)+'</button>';
}
function avatar(p){return p.avatar&&p.avatar.startsWith('data:image/jpeg;base64,')?'<img class="mp-avatar" src="'+esc(p.avatar)+'" alt="Аватарка" />':'<div class="mp-avatar" aria-hidden="true">'+esc((p.display_name||'У').slice(0,1))+'</div>';}
function theme(p){return 'mp-theme-'+(p.premium_active&&['graphite','lavender','sand'].includes(p.theme)?p.theme:'graphite')+(p.premium_active?' mp-premium':'');}
function safeLink(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch(e){return '';}}
function link(url,label){url=safeLink(url);return url?'<a class="mp-link" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+'</a>':'';}
function card(p,projectFirst=false){
 const author='<div class="mp-head">'+(projectFirst?profilePhoto(p):zoomPhoto(p))+'<div style="min-width:0">'+badges(p)+'<div class="mp-name">'+esc(p.display_name)+'</div></div></div>'+(p.profession?'<p class="mp-bio">'+esc(p.profession)+'</p>':'')+(p.bio?'<p class="mp-bio">'+esc(p.bio)+'</p>':'')+'<div class="mp-tags">'+(p.tags||[]).map(t=>'<span class="mp-tag">'+esc(t)+'</span>').join('')+'</div>'+'<div class="mp-person-links">'+contact(p)+(p.premium_active?link(p.website,'Сайт участника'):'')+'</div>';
 const project=p.project?'<div class="mp-project"><h3>'+esc(p.project.title)+'</h3><p class="mp-bio">'+esc(p.project.description)+'</p>'+link(p.project.url,'Открыть проект')+'</div>':'';
 const banner=!projectFirst&&p.premium_active?'<div class="mp-profile-banner">'+coverArt(p)+'</div>':'';
 return projectFirst?project+author:banner+author+project;
}
function sharePayload(){
 const id=state?.id;
 return isMember && Number.isSafeInteger(id) && id>0 && id<=2147483647 ? 'member-'+id : '';
}
function shareControl(){
 if(!sharePayload())return '';
 return '<button type="button" class="mp-share" data-mp="share" aria-label="Поделиться профилем" title="Поделиться профилем">'+SHARE_ICON+'</button>';
}
function ownCard(){
 const r=root();if(!r)return;
 if(!isMember){r.hidden=true;return;}
 if(!state)return;
 const p=state,pass=p.premium_active,actions=profileActions();
 r.hidden=false;
 r.className='card mp-own '+theme(p);
 r.dataset.shape=pass?'pass':'brief';
 const footer=buttons=>'<div class="mp-duo">'+buttons+'</div>';
 if(p.profile_deleted){
  r.innerHTML='<p class="mp-muted">Профиль удалён. Для восстановления обратись в поддержку.</p>'+actions.stats+footer(actions.archetype+actions.premium);
  return;
 }
 const photo=zoomPhoto(p),share=shareControl();
 const edit='<button type="button" class="mp-edit-link" data-mp="edit" aria-label="Редактировать профиль" title="Изменить профиль">'+editGlyph+(pass?'Изменить':'')+'</button>';
 const bio=p.bio?'<p class="mp-bio">'+esc(p.bio)+'</p>':'';
 const tags=p.tags?.length?'<div class="mp-tags">'+p.tags.map(t=>'<span class="mp-tag">'+esc(t)+'</span>').join('')+'</div>':'';
 const personal='<div class="mp-name">'+esc(p.display_name)+'</div>'+(p.profession?'<p class="mp-profession">'+esc(p.profession)+'</p>':'');
 const extended=pass||p.bio?.length>32||p.tags?.length>1||p.tags?.[0]?.length>16;
 const identity='<div class="mp-info">'+personal+(extended?'':bio+tags)+'</div>';
 const tools=pass?'':'<div class="mp-tools">'+share+edit+'</div>';
 const heading=pass?'<div class="mp-band">'+coverArt(p)+actions.archetype+share+'</div>':'';
 r.innerHTML=heading+'<div class="mp-identity">'+photo+identity+tools+'</div>'+
  (extended?'<div class="mp-about">'+bio+tags+(pass?link(p.website,'Ссылка участника'):'')+'</div>':'')+
  actions.stats+footer((pass?edit:actions.archetype)+actions.premium);
 // Give long names the entire line, including on the initial hidden render.
 const name=r.querySelector('.mp-name');
 if(p.display_name?.length>(pass?19:14)||name.clientHeight>parseFloat(getComputedStyle(name).lineHeight)*2.1)
  r.querySelector('.mp-identity').classList.add('mp-wide');
 for(const id of ['mp-people-entry','mp-projects-entry']){const e=document.getElementById(id);if(e)e.hidden=false;}
}
async function load(){const n=++sequence;const r=root();if(!r)return;try{await waitProfile();if(n!==sequence)return;if(!isMember){state=null;r.hidden=true;for(const id of ['mp-people-entry','mp-projects-entry']){const e=document.getElementById(id);if(e)e.hidden=true;}return;}const p=await api('/me');if(n!==sequence)return;state=p;contactPrompt(telegramId,p.contact_prompt);ownCard();return p;}catch(e){if(n!==sequence)return;r.hidden=e.status===401||e.status===403;if(!r.hidden)r.innerHTML='<p class="mp-muted">Профиль не загрузился.</p><button class="mp-button" data-mp="reload">Повторить</button>';}}
async function openEditor(){
 if(!isMember){openPaywall();return;}
 switchView('profile');
 open('<h2>Мой профиль</h2><p class="mp-muted">Загружаю профиль…</p><div class="mp-actions"><button data-mp="open-editor">Повторить</button><button data-mp="close" class="ui-close-control" aria-label="Закрыть" type="button"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button></div>');
 const request=load(), n=sequence;
 const p=await request;
 if(n!==sequence||overlay().hidden)return;
 if(p)edit();else status('Не удалось открыть профиль. Проверь вход в клуб и попробуй ещё раз.');
}
function open(html){sheet().classList.remove('mp-directory');if(overlay().hidden)lastFocus=document.activeElement;sheet().scrollTop=0;sheet().innerHTML=html+'<p class="mp-status" id="mp-status" role="status" aria-live="polite"></p>';const exit=sheet().querySelector('[data-mp=close]'),heading=sheet().querySelector(':scope>h2');if(exit&&heading){const head=document.createElement('div');head.className='ui-dialog-heading';heading.before(head);head.append(heading,exit);}overlay().hidden=false;sheet().focus();}
function profileSheetBack(){
 if(busy||overlay().hidden)return;
 if(directoryReturn&&document.getElementById('mp-person-view'))return returnToDirectory();
 if(editorReturn&&document.getElementById('mp-project-title'))return returnToEditor();
 close();
}
function returnToEditor(){
 if(!editorReturn)return edit();
 const saved=editorReturn;editorReturn=null;
 sheet().replaceChildren(...saved.nodes);
 sheet().scrollTop=saved.scroll;
 saved.trigger.focus({preventScroll:true});
}
function close(){if(busy)return;resetCoverDraft();editorReturn=null;directoryReturn=null;directoryPending=null;crop=null;avatarDraft=null;photoSequence++;photoLoading=false;overlay().hidden=true;sequence++;if(lastFocus&&lastFocus.isConnected)lastFocus.focus();}
function field(label,id,value,max,type='text'){return '<label class="mp-field" for="'+id+'">'+label+'<input id="'+id+'" type="'+type+'" maxlength="'+max+'" value="'+esc(value)+'"></label>';}
function edit(){if(!state)return;resetCoverDraft();if(state.profile_deleted){open('<h2>Профиль удалён</h2><p class="mp-muted">Для восстановления обратись в поддержку.</p><div class="mp-actions"><button data-mp="close">Закрыть</button></div>');return;}crop=null;avatarDraft=null;photoSequence++;photoLoading=false;const p=state;open('<div class="mp-editor-head"><div><span class="mp-eyebrow">Участникам клуба</span><h2>Мой профиль</h2></div><button class="mp-save" type="button" data-mp="save">Сохранить</button><button class="mp-editor-close ui-close-control" type="button" data-mp="close" aria-label="Закрыть редактор"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button></div><div class="mp-photo-row">'+zoomPhoto(p)+'<div><button class="mp-button" type="button" data-mp="choose-photo">Изменить фото</button><button class="mp-photo-remove" type="button" data-mp="remove-avatar" '+(!p.avatar?'disabled':'')+'>Убрать</button><p class="mp-muted">JPG, PNG или WebP · до 12 МБ</p></div><input id="mp-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" hidden></div><div id="mp-crop-wrap" hidden></div>'+coverEditor(p)+'<div class="mp-editor-fields">'+field('Имя в клубе','mp-name',p.display_name,80)+'<label class="mp-field" for="mp-bio">О себе<textarea id="mp-bio" aria-describedby="mp-link-note" maxlength="500" placeholder="Чем занимаешься и что тебе интересно">'+esc(p.bio)+'</textarea></label><p class="mp-field-help" id="mp-link-note" role="status" hidden></p>'+field('Профессия','mp-profession',p.profession||'',100)+field('Специализация','mp-tags',(p.tags||[]).join(', '),270)+'<p class="mp-field-help">До 8 тегов через запятую. Например: психолог, коуч, продюсер.</p>'+field('Сайт','mp-website',p.website,500,'url')+'<p class="mp-field-help">Сайт виден в карточке только с '+premiumLink('премиумом')+'.</p>'+(p.premium_active?'<label class="mp-field">Оформление<select id="mp-theme">'+[['graphite','Графит'],['lavender','Лаванда'],['sand','Песок']].map(([v,t])=>'<option value="'+v+'" '+(p.theme===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>':'')+'</div><div class="mp-choices" role="group" aria-label="Видимость и связь"><label class="mp-field mp-visibility"><input id="mp-directory" type="checkbox" '+(p.directory||p.specialist?'checked':'')+'><span>Показывать в поиске участников<small>Так одноклубники смогут тебя найти</small></span></label><label class="mp-field mp-visibility"><input id="mp-contact" type="checkbox" '+(p.allow_contact?'checked':'')+'><span>Разрешить участникам связываться со мной<small>В профиле появится кнопка «Связаться»</small></span></label></div><p class="mp-privacy">Имя, фото'+(p.premium_active?', обложка':'')+' и описание видны участникам клуба. Когда подписка заканчивается, профиль скрывается до возвращения.</p><div class="mp-actions mp-editor-actions"><button class="mp-save" type="button" data-mp="save">Сохранить профиль</button>'+(p.premium_active?'<button type="button" data-mp="project-edit">Мой проект</button>':'')+'</div>');watchProfileLinks(document.getElementById('mp-bio'),document.getElementById('mp-website'),document.getElementById('mp-link-note'));}
function draft(){return {revision:state.revision,...(Object.prototype.hasOwnProperty.call(state,'profession')?{profession:document.getElementById('mp-profession').value,specialist:false}:{}),display_name:document.getElementById('mp-name').value,bio:document.getElementById('mp-bio').value,tags:document.getElementById('mp-tags').value.split(',').map(s=>s.trim()).filter(Boolean),directory:document.getElementById('mp-directory').checked,website:document.getElementById('mp-website').value,allow_contact:document.getElementById('mp-contact').checked,theme:state.premium_active?document.getElementById('mp-theme').value:'graphite'};}
async function mutate(action,closeAfter=false){let success=false;if(busy)return;busy=true;const controls=[...overlay().querySelectorAll('button,input,textarea,select')].map(e=>[e,e.disabled]);controls.forEach(([e])=>e.disabled=true);try{await action();ownCard();success=true;}catch(e){status(e.message||'Не удалось сохранить. Попробуй ещё раз.');document.getElementById('mp-status')?.scrollIntoView({block:'nearest'});}finally{busy=false;controls.forEach(([e,disabled])=>{if(e.isConnected)e.disabled=disabled;});if(success&&closeAfter){close();window.ClubIntroduction?.profileSaved();}}}
// Keep unfinished project edits only for the lifetime of the parent editor.
const projectDrafts=new WeakMap();
let projectFlight=null;
function projectWithdrawal(profile){
 const pending=profile.project_status==='pending';
 return profile.published?(pending?'Скрыть проект и отозвать заявку':'Скрыть проект'):pending?'Отозвать заявку':'';
}
function sameSubmission(profile,values){
 return ['pending','approved'].includes(profile.project_status)&&
  ['title','description','url'].every(k=>values[k].trim()===(profile.project?.[k]||'').trim());
}
function projectEdit(feedback){
 const trigger=editorReturn.trigger,p=projectDrafts.get(trigger)||state.project||{};
 const labels={draft:'После одобрения проект появится в каталоге.',pending:'Заявка на рассмотрении у Дениса.',approved:'Проект одобрен.',rejected:'Нужны изменения.',hidden:'Проект скрыт администратором.'};
 const hint=feedback||labels[state.project_status]||labels.draft;
 const note=state.published?' До одобрения изменений в каталоге останется прежняя версия.':'';
 const withdraw=projectWithdrawal(state);
 open('<h2>Мой проект</h2><button type="button" class="ui-close-control mp-editor-close" data-mp="close" aria-label="Закрыть редактор"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button>'+
  '<p class="mp-muted" id="mp-project-state">'+hint+note+'</p>'+
  (state.review_note?'<p class="mp-bio">'+esc(state.review_note)+'</p>':'')+
  '<div class="mp-editor-fields mp-project-fields">'+field('Название проекта','mp-project-title',p.title,100)+
  '<label class="mp-field">Чем полезен участникам<textarea id="mp-project-description" maxlength="1200">'+esc(p.description)+'</textarea></label>'+
  field('Ссылка на проект','mp-project-url',p.url,500,'url')+'</div>'+
  '<div class="mp-actions mp-editor-actions mp-project-actions"><button type="button" data-mp="project-submit" class="mp-save">Отправить на одобрение</button>'+
  (withdraw?'<button type="button" data-mp="project-hide">'+withdraw+'</button>':'')+
  '<button type="button" data-mp="edit">Назад в профиль</button></div>');
 const fields=sheet().querySelector('.mp-project-fields');
 fields.addEventListener('input',e=>{
  if(e.target.hasAttribute('aria-invalid')){
   document.getElementById('mp-project-error')?.remove();
   e.target.removeAttribute('aria-invalid');
   e.target.removeAttribute('aria-describedby');
  }
  projectDrafts.set(trigger,projectValues());
  status('');
  syncProjectActions();
 });
 syncProjectActions();
}
function projectValues(){
 return Object.fromEntries(['title','description','url'].map(k=>[k,document.getElementById('mp-project-'+k).value]));
}
function syncProjectActions(){
 const form=sheet().querySelector('.mp-project-fields');
 if(!form)return;
 const waiting=!!projectFlight;
 for(const el of form.querySelectorAll('input,textarea'))el.readOnly=waiting;
 const submit=sheet().querySelector('[data-mp=project-submit]');
 submit.disabled=waiting||sameSubmission(state,projectValues());
 const hide=sheet().querySelector('[data-mp=project-hide]');
 if(hide)hide.disabled=waiting;
 if(waiting)status(projectFlight.hide?'Сохраняю изменения…':'Отправляю заявку…');
}
function projectError(values){
 if(!values.title.trim())return ['title','Введи название проекта.'];
 if(!values.description.trim())return ['description','Опиши, чем проект полезен участникам.'];
 const url=values.url.trim();
 if(!/^https?:\/\//i.test(url)||/[\s\\]/.test(url)||!safeLink(url))return ['url','Укажи полную ссылку с https:// или http://'];
}
async function changeProject(hide){
 if(projectFlight||!editorReturn||!state?.premium_active||!document.getElementById('mp-project-title'))return;
 const values=projectValues();
 if(hide ? !projectWithdrawal(state) : sameSubmission(state,values))return;
 status('');
 document.getElementById('mp-project-error')?.remove();
 const error=!hide&&projectError(values);
 if(error){
  const input=document.getElementById('mp-project-'+error[0]);
  input.setAttribute('aria-invalid','true');
  input.focus();
  input.setAttribute('aria-describedby','mp-project-error');
  const message=document.createElement('span');
  message.id='mp-project-error';
  message.setAttribute('role','alert');
  message.textContent=error[1];
  input.after(message);
  input.scrollIntoView({block:'center'});
  return;
 }
 const owner=state.id,revision=state.revision,trigger=editorReturn.trigger,user=telegramId;
 const withdrawn=state.published?'Проект скрыт.':'Заявка отозвана.';
 const current=()=>isMember&&telegramId===user&&state?.id===owner;
 const visible=()=>current()&&!overlay().hidden&&editorReturn?.trigger===trigger&&document.getElementById('mp-project-title');
 let confirmed=false;
 projectFlight={hide};
 syncProjectActions();
 try{
  const result=await api('/me/project',hide?'DELETE':'POST',hide?{revision}:{revision,project:values});
  if(!current())return;
  if(!result||result.id!==owner||result.revision!==revision+1||result.project_status!==(hide?'draft':'pending')||
     (hide?result.published!==false:!result.project))throw Error('Unconfirmed project');
  if(state.revision>result.revision)return;
  state=result;
  if(!hide)projectDrafts.delete(trigger);
  confirmed=true;
  ownCard();
 }catch(e){
  if(visible()){
   status(e.status===409?'Профиль изменился. Открой его заново и проверь статус проекта.':
    e.status===403?'Проверь доступ к премиум-профилю.':
    e.status===422?'Проверь название, описание и ссылку проекта.':'Не удалось подтвердить изменения. Проверь подключение и статус проекта.');
   document.getElementById('mp-status').scrollIntoView({block:'nearest'});
  }
 }finally{
  projectFlight=null;
  if(current()&&!overlay().hidden&&editorReturn){
   if(confirmed&&document.getElementById('mp-project-title'))projectEdit(hide?withdrawn:'');
   else syncProjectActions();
  }
 }
}
function directoryCard(p){return '<article class="mp-person '+theme(p)+'"><div class="mp-head">'+profilePhoto(p)+'<div class="mp-person-heading"><div class="mp-name">'+esc(p.display_name)+'</div>'+(p.profession?'<p class="mp-person-profession">'+esc(p.profession)+'</p>':'')+'</div></div>'+badges(p)+(p.bio?'<p class="mp-person-summary">'+esc(p.bio)+'</p>':'')+'<div class="mp-tags">'+(p.tags||[]).map(t=>'<span class="mp-tag">'+esc(t)+'</span>').join('')+'</div><button class="mp-person-open" type="button" data-mp="person" data-id="'+Number(p.id)+'">Посмотреть профиль'+arrow+'</button><div class="mp-person-links">'+contact(p)+(p.premium_active?link(p.website,'Сайт участника'):'')+'</div></article>';}
function setupDirectorySheet(){
 sheet().classList.add('mp-directory');
 document.getElementById('mp-more').parentElement.before(document.getElementById('mp-status'));
}
async function directory(kind='people',append=false){
 if(kind==='specialists')kind='people';
 if(!isMember){openPaywall();return;}
 const offset=append?sheet().dataset.offset:'0';
 const query=kind!=='people'||!append?'':offset==='0'?document.getElementById('mp-search')?.value||'':sheet().dataset.query||'';
 const key=kind+'|'+offset+'|'+query;
 if(directoryPending?.key===key)return;
 const n=++sequence;
 directoryPending={key,n};
 if(!append){
 const title=kind==='people'?'Участники клуба':kind==='specialists'?'Биржа специалистов':'Проекты участников';
 const close='<button class="ui-close-control" type="button" data-mp="close" aria-label="Закрыть"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button>';
 open('<h2>'+title+'</h2>'+close+'<p class="mp-directory-intro">'+(kind==='catalog'?'Проекты участников с '+premiumLink('премиумом')+', одобренные Денисом.':'В поиске видны участники, которые разрешили себя находить.')+'</p>'+(kind!=='catalog'?'<div class="mp-search-panel"><label class="mp-search-label" for="mp-search">Имя, описание или тег</label><div class="mp-search-row"><input id="mp-search" maxlength="80" placeholder="Дизайнер" enterkeyhint="search"><button class="mp-search-submit" type="button" data-mp="search">Найти</button></div></div>':'')+'<div id="mp-results"></div><div class="mp-actions"><button id="mp-more" data-mp="more" hidden>Показать ещё</button></div>');
 setupDirectorySheet();sheet().dataset.kind=kind;sheet().dataset.offset='0';const input=document.getElementById('mp-search');if(input)input.value=query;}
 const results=document.getElementById('mp-results'),more=document.getElementById('mp-more');
 // A detail sheet may temporarily own #mp-status while this page is loading.
 const feedback=document.getElementById('mp-status');
 const report=text=>{if(feedback)feedback.textContent=text;};
 if(offset==='0')sheet().dataset.query=query;
 more.disabled=true;
 try{
  report('Загружаю…');
  const data=await api('/'+kind+'?offset='+offset+'&q='+encodeURIComponent(query));
  if(directoryPending?.n!==n||(overlay().hidden&&!premiumOrigin))return;
  if(!Array.isArray(data?.items))throw Error('directory');
  const html=data.items.map(p=>kind==='catalog'?'<article class="mp-person '+theme(p)+'">'+card(p,true)+'</article>':directoryCard(p)).join('');
  results.insertAdjacentHTML('beforeend',html);
  more.textContent='Показать ещё';
  more.hidden=data.next_offset==null;
  sheet().dataset.offset=String(data.next_offset||0);
  report(results.children.length||!more.hidden?'':kind==='catalog'?'В каталоге пока нет проектов.':'Пока никого не найдено.');
 }catch(e){
  if(directoryPending?.n!==n)return;
  more.hidden=false;
  more.textContent='Повторить';
  report(kind==='catalog'?'Не удалось загрузить проекты.':'Не удалось загрузить список.');
 }finally{
  if(directoryPending?.n===n){directoryPending=null;more.disabled=false;}
 }
}
function returnToDirectory(){
 if(!directoryReturn)return directory();
 const saved=directoryReturn;
 directoryReturn=null;
 sequence++;
 sheet().replaceChildren(...saved.nodes);
 sheet().classList.add('mp-directory');
 sheet().scrollTop=saved.scroll;
 (saved.trigger||sheet()).focus({preventScroll:true});
}
async function person(path,sharedId=0,trigger=null){
 if(!isMember){openPaywall();return;}
 // Preserve the actual list, including pending pagination, search input and focus.
 directoryReturn=!sharedId&&!overlay().hidden&&sheet().classList.contains('mp-directory')?
  {nodes:Array.from(sheet().childNodes),trigger,scroll:sheet().scrollTop,kind:sheet().dataset.kind}:null;
 const backLabel=directoryReturn?.kind==='catalog'?'К проектам':'К результатам поиска';
 const back=directoryReturn?'<div class="mp-actions mp-person-back"><button type="button" data-mp="back-search">'+backLabel+'</button></div>':'';
 open('<h2>Профиль участника</h2><div id="mp-person-view"></div>'+back+'<button data-mp="close" class="ui-close-control" aria-label="Закрыть" type="button"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button>');
 const view=document.getElementById('mp-person-view');
 view.after(document.getElementById('mp-status'));
 const expected=sharedId||(path.startsWith('/people/')?Number(path.split('/').pop()):0);
 async function readPerson(){
  if(!isMember||overlay().hidden||!view.isConnected)return;
  const n=++sequence;
  if(view.contains(document.activeElement))sheet().focus({preventScroll:true});
  view.replaceChildren();
  status('Загружаю…');
  try{
   const p=await api(path);
   if(n!==sequence||overlay().hidden||!view.isConnected||!isMember)return;
   if(!Number.isSafeInteger(p?.id)||p.id<1||(expected&&p.id!==expected))throw Error('profile');
   view.innerHTML='<article class="mp-person '+theme(p)+'">'+card(p)+'</article>';
   status('');
  }catch(e){
   if(n!==sequence||overlay().hidden||!view.isConnected)return;
   if([401,403,404].includes(e.status)){status('Профиль сейчас недоступен.');return;}
   status('');
   view.innerHTML='<p class="mp-muted">Не удалось загрузить профиль.</p><button class="mp-button mp-person-retry" type="button">Повторить</button>';
   view.querySelector('button').addEventListener('click',readPerson,{once:true});
  }
 }
 return readPerson();
}
function shared(id){
 if(Number.isSafeInteger(id)&&id>0&&id<=2147483647)return person('/people/'+id,id);
}

async function action(name,button){if(busy)return;if(name==='close')return close();if(!isMember){close();openPaywall();return;}if(name==='zoom')return showPhoto(button);
 if(name==='contact-yes'||name==='contact-no')return contactChoice(name==='contact-yes');
 if(name==='points')return openRewards();if(name==='god'){close();return openQuiz();}if(name==='premium-info')return showPremiumInfo(button);if(name==='premium'){close();return ClubPremium.open('offer');}if(name==='choose-photo')return document.getElementById('mp-avatar-file')?.click();if(name==='crop-reset')return crop?.reset();
 if(name==='choose-cover')return document.getElementById('mp-cover-file')?.click();
 if(name==='remove-cover')return clearCover();
 if(name==='reload')return load();if(name==='open-editor')return openEditor();if(name==='edit')return returnToEditor();
 if(name==='share'){
  const payload=sharePayload();
  if(payload)return shareWithChoice('Мой профиль в клубе',payload);
  return;
 }
 if(name==='specialists')return directory('specialists');if(name==='people'||name==='projects')return directory(name==='people'?'people':'catalog');if(name==='search')return search();if(name==='back-search')return returnToDirectory();if(name==='more')return directory(sheet().dataset.kind,true);if(name==='person')return person('/people/'+Number(button.dataset.id),0,button);if(name==='project-edit'){
  if(photoLoading||coverLoading)return status(tx('mp.photo_loading'));
  editorReturn={nodes:Array.from(sheet().childNodes),scroll:sheet().scrollTop,trigger:button};
  return projectEdit();
 }
 if(name==='save'&&projectFlight)return status('Дождись сохранения проекта.');
 if(name==='save'&&(photoLoading||coverLoading)){status(tx('mp.photo_loading'));return;}
 if(name==='save'){
  const bio=document.getElementById('mp-bio'),site=document.getElementById('mp-website');
  if(!moveProfileLink(bio,site,document.getElementById('mp-link-note'))){bio.focus();document.getElementById('mp-link-note').scrollIntoView({block:'center'});return}
  if(site.value.trim()&&!safeLink(site.value.trim())){status('Проверь ссылку в поле «Сайт». Начни с https://');site.focus();return}
 }
 if(name==='save')return mutate(async()=>{const values=draft();const cover=stagedCover();if(cover!==undefined)values.cover=cover;if(crop)state=await api('/me/avatar','PUT',{revision:state.revision,image:crop.canvas.toDataURL('image/jpeg',.9).split(',')[1]});else if(avatarDraft==='remove')state=await api('/me/avatar','DELETE',{revision:state.revision});crop=null;avatarDraft=null;state=await api('/me','PUT',{...values,revision:state.revision});answered.set(state.id,state.revision);contactPrompt(telegramId,null);if(typeof onbDone==='function')onbDone('profile');},true);
 if(name==='remove-avatar'){crop=null;avatarDraft='remove';photoSequence++;photoLoading=false;document.getElementById('mp-crop-wrap').hidden=true;const file=document.getElementById('mp-avatar-file');if(file)file.value='';const img=sheet().querySelector('.mp-avatar');if(img)(img.closest('[data-mp=zoom]')||img).outerHTML=avatar({...state,avatar:''});status(tx('mp.photo_staged'));return;}
 if(name==='project-submit'||name==='project-hide')return changeProject(name==='project-hide');
}

// The two editors may be open simultaneously. Keep crop and request state independent.
let coverDraft,coverCrop,coverLoading=false,coverSequence=0;
function resetCoverDraft(){
 coverSequence++;coverLoading=false;coverDraft=undefined;coverCrop=null;
}
function coverEditor(p){
 if(!p.premium_active||typeof p.cover!=='string')return '';
 return '<div class="mp-cover-editor"><div class="mp-cover-preview">'+coverArt(p)+'</div>'+
  '<div class="mp-cover-buttons"><button type="button" class="mp-button" data-mp="choose-cover">'+(p.cover?'Изменить обложку':'Загрузить обложку')+'</button>'+
  '<button class="mp-photo-remove" type="button" data-mp="remove-cover" '+(p.cover?'':'hidden')+'>Убрать</button></div>'+
  '<input type="file" id="mp-cover-file" accept="image/jpeg,image/png,image/webp" hidden>'+
  '<p class="mp-muted" role="status" id="mp-cover-status"></p></div>';
}
function coverStatus(text){
 const note=document.getElementById('mp-cover-status');
 if(note)note.textContent=text;
}
function clearCover(){
 resetCoverDraft();coverDraft='';
 const editor=sheet().querySelector('.mp-cover-editor');
 editor.querySelector('.mp-cover-preview').innerHTML=profileWaves;
 editor.querySelector('[data-mp=remove-cover]').hidden=true;
 const choose=editor.querySelector('[data-mp=choose-cover]');
 choose.textContent='Загрузить обложку';choose.focus({preventScroll:true});
 coverStatus('Стандартная обложка вернётся после сохранения.');
}
function stagedCover(){
 if(!coverCrop)return coverDraft;
 const canvas=coverCrop.canvas;
 for(const quality of [.86,.73,.6]){
  const encoded=canvas.toDataURL('image/jpeg',quality).split(',')[1];
  if(encoded&&encoded.length<=400000)return encoded;
 }
 throw Error('Обложка слишком большая. Выбери другое изображение.');
}
function cropEditor(canvas,img,range){
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
 const base=Math.max(w/img.width,h/img.height),pointers=new Map();
 let x=0,y=0,zoom=1,distance=0;
 function paintCrop(){
  const width=img.width*base*zoom,height=img.height*base*zoom;
  x=Math.min(0,Math.max(w-width,x));y=Math.min(0,Math.max(h-height,y));
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,x,y,width,height);
 }
 function resetCrop(){
  zoom=1;x=(w-img.width*base)/2;y=(h-img.height*base)/2;
  range.value='1';paintCrop();
 }
 function zoomCrop(value){
  const next=Math.max(1,Math.min(4,value)),ratio=next/zoom;
  x=w/2-(w/2-x)*ratio;y=h/2-(h/2-y)*ratio;
  zoom=next;range.value=String(zoom);paintCrop();
 }
 canvas.onpointerdown=e=>{
  if(busy)return;
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});distance=0;
 };
 canvas.onpointermove=e=>{
  if(busy||!pointers.has(e.pointerId))return;
  const before=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){
   const [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);
   if(distance)zoomCrop(zoom*d/distance);distance=d;
  }else{
   const ratio=w/canvas.getBoundingClientRect().width;
   x+=(e.clientX-before.x)*ratio;y+=(e.clientY-before.y)*ratio;paintCrop();
  }
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);distance=0;};
 canvas.onkeydown=e=>{
  const shifts={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]};
  if(shifts[e.key]&&!busy){e.preventDefault();x+=shifts[e.key][0];y+=shifts[e.key][1];paintCrop();}
 };
 range.oninput=()=>{if(!busy)zoomCrop(Number(range.value));};
 resetCrop();
 return {canvas,reset:resetCrop};
}
async function choosePhoto(file,cover){
 if(!file||busy)return;
 const wrap=sheet().querySelector(cover?'.mp-cover-preview':'#mp-crop-wrap');
 if(!wrap)return;
 const version=cover?++coverSequence:++photoSequence;
 const current=()=>version===(cover?coverSequence:photoSequence)&&wrap.isConnected;
 const notify=cover?coverStatus:status;
 if(cover)coverLoading=true;else photoLoading=true;
 notify(tx('mp.photo_loading'));
 try{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error(tx('mp.photo_invalid'));
  if(file.size>12*1024*1024)throw Error(tx('mp.photo_large'));
  const url=URL.createObjectURL(file);
  const img=new Image();
  try{await new Promise((ok,fail)=>{img.onload=ok;img.onerror=()=>fail(Error(tx('mp.photo_invalid')));img.src=url;});}
  finally{URL.revokeObjectURL(url);}
  if(!current())return;
  if(!img.width||!img.height||img.width*img.height>40000000)throw Error(tx('mp.photo_invalid'));
  const slider='<label class="mp-field">'+esc(tx('mp.zoom'))+'<input type="range" min="1" max="4" step=".01" value="1" id="'+(cover?'mp-cover-zoom':'mp-crop-zoom')+'"></label>';
  if(cover){
   wrap.innerHTML='<canvas width="960" height="270" tabindex="0" aria-label="Кадр обложки"></canvas>'+slider;
   coverCrop=cropEditor(wrap.querySelector('canvas'),img,wrap.querySelector('input'));
   const editor=wrap.parentElement;
   editor.querySelector('[data-mp=remove-cover]').hidden=false;
   editor.querySelector('[data-mp=choose-cover]').textContent='Изменить обложку';
   notify('Подвинь фото и сохрани профиль.');
  }else{
   avatarDraft=null;wrap.hidden=false;
   wrap.innerHTML='<p class="mp-muted">'+esc(tx('mp.crop_help'))+'</p><div class="mp-crop-frame"><canvas id="mp-crop-canvas" width="512" height="512" tabindex="0" aria-label="'+esc(tx('mp.crop_label'))+'"></canvas><div class="mp-crop-mask" aria-hidden="true"></div></div>'+slider+'<button type="button" class="mp-button" data-mp="crop-reset">'+esc(tx('mp.crop_reset'))+'</button>';
   crop=cropEditor(wrap.querySelector('canvas'),img,wrap.querySelector('input'));
   notify('');
  }
 }catch(e){if(current())notify(e.message);}
 finally{if(current()){if(cover)coverLoading=false;else photoLoading=false;}}
}
document.addEventListener('change',e=>{
 const field=e.target;
 if(!['mp-avatar-file','mp-cover-file'].includes(field.id))return;
 const file=field.files[0];field.value='';
 choosePhoto(file,field.id==='mp-cover-file');
});
document.addEventListener('click',e=>{const b=e.target.closest('[data-mp]');if(b){if(b.dataset.mp==='premium-info')e.preventDefault();action(b.dataset.mp,b);}});
document.addEventListener('keydown',e=>{if(document.getElementById('mp-photo-viewer')||!overlay()||overlay().hidden||document.querySelector('#qa-sheet-overlay.open'))return;if(e.key==='Escape')profileSheetBack();if(e.key==='Enter'&&e.target.id==='mp-search'){e.preventDefault();search();}if(e.key==='Tab'){const els=[...sheet().querySelectorAll('button:not([disabled]):not([hidden]),input,textarea,select,a[href]')].filter(e=>e.offsetParent!==null);if(!els.length)return;const first=els[0],last=els.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
function search(){document.getElementById('mp-more').hidden=true;sheet().dataset.offset='0';document.getElementById('mp-results').innerHTML='';return directory(sheet().dataset.kind||'people',true);}
window.MemberProfiles={contactPrompt,back:profileSheetBack,shared,premiumBack,resumePremium,hasPremiumOrigin:()=>!!premiumOrigin,forgetPremium:()=>{premiumOrigin=null},isPremium:()=>!!state?.premium_active,load,openEditor,refreshSummary:ownCard,fromChat:id=>person('/from-chat/'+Number(id)),person:id=>person('/people/'+Number(id))};
})();
