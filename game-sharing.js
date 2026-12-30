/* One share flow for AI games, archetypes and knowledge quizzes. */
let gameShareData=null,gameShareFile=null,gameShareBusy=false,gameInvite=null;
const gsText=(key)=>t('resultshare.'+key);
async function gameShareAPI(path,body){return apiRequest(API_URL+'/game-sharing'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined,45000)}
function closeGameShare(){document.getElementById('game-share-overlay')?.classList.remove('open');if(typeof kqSharePreviewUrl!=='undefined'&&kqSharePreviewUrl){URL.revokeObjectURL(kqSharePreviewUrl);kqSharePreviewUrl=''}appSyncNavigation()}
// A delayed preview or card must not follow the player into another round.
// Knowledge quizzes use their own view epoch and a boolean busy flag.
function cancelGameShare(kind){
 if(gameShareBusy?.kind===kind)gameShareBusy=false;
}
async function openGameShare(kind,skipOffer=false){
 if(gameShareBusy)return;
 const owner=telegramId,member=isMember;
 const platform=isInsideVk()?'vk':'tg';
 const result=kind==='ai'?ggS:kind==='gods'?quizResult:kqAttempt;
 if(!result)return;
 const job={kind};
 const current=()=>gameShareBusy===job&&owner===telegramId&&member===isMember&&
   platform===(isInsideVk()?'vk':'tg')&&result===(kind==='ai'?ggS:kind==='gods'?quizResult:kqAttempt);
 gameShareBusy=job;
 try{
  if(kind==='gods'&&!skipOffer&&!member){
   const offered=await quizShareOffer(current);
   if(offered||!current())return;
  }
  const payload={kind,guest_key:ggGuestKey(),platform};
  if(kind==='ai')payload.result_id=result.session_id||'';
  if(kind==='quiz')payload.result_id=result.attempt_id||'';
  if(kind==='gods'){payload.code=result.code;payload.percentages=result.axes?.map(a=>Math.round(a.share*100))||[];}
  const data=await gameShareAPI('',payload);
  if(!current())return;
  if(!data?.id)throw Error('missing result');
  if(!owner){
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),15000);
   let blob;
   try{
    const r=await fetch(API_URL+'/game-sharing/'+encodeURIComponent(data.id)+'/card.jpg?platform='+platform,{signal:controller.signal});
    if(!current())return;
    if(!r.ok)throw Error('card unavailable');
    blob=await r.blob();
   }finally{clearTimeout(timer)}
   if(!current())return;
   if(!blob.size)throw Error('empty card');
   gameShareData=data;
   gameShareFile=new File([blob],'game-result.jpg',{type:'image/jpeg'});
   await gameShareImage(current);return;
  }
  if(platform==='vk')await vkAskMessages(true);
  if(!current())return;
  showToast(gsText('sending'));
  await gameShareAPI('/'+encodeURIComponent(data.id)+'/send',{platform});
  if(current())showToast(gsText('sent'));
 }catch(e){if(current())showToast(gsText('error'))}
 finally{if(gameShareBusy===job)gameShareBusy=false}
}
async function gameShareImage(current=()=>true){
 if(!gameShareFile||!gameShareData)return;
 const text=gameShareData.caption||gameShareData.title+' — '+gameShareData.score+'\n'+gsText('free')+'\n'+gameShareData.url;
 if(navigator.share&&navigator.canShare?.({files:[gameShareFile]})){
  try{await navigator.share({files:[gameShareFile],title:gameShareData.title,text})}catch(e){if(current()&&e.name!=='AbortError')showToast(gsText('error'))}return;
 }
 const href=URL.createObjectURL(gameShareFile),a=document.createElement('a');a.href=href;a.download='game-result.jpg';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),10000);showToast(gsText('saved'));
}
function gameShareLink(){if(gameShareData)shareWithChoice(gameShareData.title+' — '+gameShareData.score+'. '+gsText('free'),gameShareData.payload)}
async function gameShareBot(button){if(!gameShareData)return;button.disabled=true;try{await gameShareAPI('/'+gameShareData.id+'/send',{platform:isInsideVk()?'vk':'tg'});showToast(gsText('sent'))}catch(e){showToast(e.message||gsText('error'))}finally{button.disabled=false}}
// A confirmed anonymous browser has no member profile to wait for.
let gameGuestReady,gameGuestConfirmed=false;
function confirmedGameGuest(){
 return gameGuestConfirmed && !telegramId && !currentPlatform() && appDemoMode;
}
const gameGuestEntry=new Promise(resolve=>{gameGuestReady=()=>{gameGuestConfirmed=true;resolve()}});
let gameInvitationSerial=0;
async function openGameInvitation(token){
 const serial=++gameInvitationSerial;
 const origin=typeof ggViewEpoch==='number'?ggViewEpoch:null;
 const current=()=>serial===gameInvitationSerial && (origin===null||origin===ggViewEpoch);
 try{
  if(!telegramId&&!currentPlatform()&&/^play_[a-f0-9]{24}$/.test(appStartParam()))await Promise.race([waitProfile(8000),gameGuestEntry]);
  else await waitProfile(8000);
  if(!current())return;
  const data=await gameShareAPI('/'+token+'?platform='+(isInsideVk()?'vk':'tg'));
  if(!current())return;
  gameInvite=data;globalThis.GameInsights?.invitation(data);
  if(data.ref_code){try{localStorage.setItem(REF_PENDING_KEY,data.ref_code)}catch(e){}if(data.kind==='quiz'){
   const flight=attachPendingReferral().catch(()=>{});
   kqReferralFlights.set(token,flight);
   flight.finally(()=>{if(kqReferralFlights.get(token)===flight)kqReferralFlights.delete(token)});
  }else if(data.kind==='ai')void attachPendingReferral().catch(()=>{});
  else await attachPendingReferral()}
  if(!current())return;
  const shell=document.getElementById('app-shell');if(!shell||shell.style.display==='none'||shell.style.display==='')enterDemoMode();
  if(data.kind==='quiz'){try{localStorage.setItem('club_quiz_invite_pending',token)}catch(e){}switchView('games');await kqOpen(data.game_key);return}
  if(data.kind==='gods'){openQuiz(true);return}
  if(data.kind==='ai'){await ggOpenTo(data.game_key,'rules');return}
  switchView('games');document.documentElement.setAttribute('data-games-category','quizzes');document.querySelector('.kq-categories').hidden=true;document.getElementById('gg-list').style.display='none';kqPanel().hidden=false;
  kqCatalog={access:{allowed:true},quizzes:[data.quiz]};kqIntro(data.quiz.id);syncTgBackButton('games');
 }catch(e){if(current())showToast(e.message||gsText('error'))}
}
function gameInviteToken(key){return gameInvite?.kind==='ai'&&(!key||gameInvite.game_key===key)?gameInvite.id:''}
function gameInviteQuiz(){return gameInvite?.kind==='quiz'&&kqQuiz?.id===gameInvite.game_key}
