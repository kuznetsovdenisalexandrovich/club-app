'use strict';
const boardButton=$('#leaders'),heartButton=$('#heart'),modal=$('#league'),content=$('#league-body');
let ledger,clockTicks=0,dialogEpoch=0,offered=false,heartBusy=false;
const sending=new WeakMap();
const leagueNumber=x=>Number(x).toLocaleString('ru-RU');
const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
function eventStep(kind,ref=''){
 const feedback=globalThis.ArcadeHaptics;
 if(kind==='bonus')feedback?.pulse('bonus');
 // Add the setting to existing milestones, never log individual vibrations.
 if(!ref&&['start','pass','loss','end'].includes(kind)&&feedback?.status)ref='haptics:'+feedback.status;
 club.visit(kind,{level,wave,hp:lives,score,sec:Math.floor(clockTicks/60),ref})
}
function freshRun(){
 const {uid,seed,stamp,sign}=club.pass;
 bossRules=club.pass.rules===2?2:1;
 clockTicks=0;offered=false;
 ledger=club.pass.ranked?{game:{uid,seed,stamp,sign,rules:bossRules,run:nonce()},owner:uid?club.owner():'',pending:[],previous:'',result:null,checking:false}:null
}
function resumeInsights(){
 parent.GameInsights?.open('invasion',!!ledger&&state!=='menu');
 if(ledger&&state!=='menu'){
  if(state!=='lose')eventStep('start','resume');
  if(ledger.checking&&state==='lose')verifyPayment();
  else if(ledger.pending.length)submitLevels(ledger)
 }
}
function submitLevels(log){
 if(!log)return Promise.resolve();
 if(sending.has(log))return sending.get(log);
 const job=(async()=>{
  while(log.pending.length){
   const part=log.pending[0];
   let data;
   for(let tries=0;tries<3;tries++){
    try{
     data=await club.service('score',{...log.game,previous:log.previous,...part});break
    }catch(e){
     if(e.status<500||tries===2)throw e;
     await new Promise(resolve=>setTimeout(resolve,900+tries*1900))
    }
   }
   if(!data?.ticket||data.state!==part.state)throw Error('score');
   if(part.state==='pass')log.previous=data.ticket;
   log.result=data;log.pending.shift();
   if(!log.owner&&data.score>0)void club.keep(data,'',false);
   if(log===ledger&&['passed','pause','bonus'].includes(state))saveMatch();
   if(log===ledger&&state==='lose'&&data.state==='loss')maybeOffer(data)
  }
  return log.result
 })().catch(()=>{
  if(log===ledger)eventStep('error','score')
 }).finally(()=>sending.delete(log));
 sending.set(log,job);
 return job
}
function queueResult(label){
 if(!ledger||!tapeRow?.moves)return;
 if(ledger.last===level+':'+tapeRow.moves.length)return;
 ledger.last=level+':'+tapeRow.moves.length;ledger.result=null;
 ledger.pending.push({height:tapeRow.height,moves:tapeRow.moves,state:label});
 submitLevels(ledger)
}
async function claimDesign(log){
 const data=await submitLevels(log);
 if(!data||data.level<9)return 'Проверим подарок при подключении';
 const ok=await club.keep(data,log.owner,true);
 if(!ok)return log.owner?'Сохраним подарок при подключении':'Войди здесь, чтобы забрать «Аркаду»';
 if(log===ledger)eventStep('gift');
 return ok.available?'«Аркада» открыта в профиле':'«Аркада» твоя. Включи её после вступления'
}
window.addEventListener('online',()=>{if(ledger?.pending.length)submitLevels(ledger)});
function node(tag,text,className){
 const el=document.createElement(tag);el.className=className||'';el.textContent=text;return el
}
function line(text){content.append(node('p',text))}
function dialogAction(label,run){
 const btn=node('button',label,'league-go');btn.type='button';btn.onclick=run;content.append(btn);
 return btn
}
function panel(title,kind){
 const k=++dialogEpoch;
 modal.dataset.kind=kind;$('#league-title').textContent=title;content.replaceChildren();
 if(!modal.open)modal.showModal();
 content.scrollTop=0;$('#league-close').focus({preventScroll:true});
 return k
}
function arcadeBack(){
 if(!modal.open)return false;
 const kind=modal.dataset.kind;
 if(kind==='invite')eventStep('decline');
 dialogEpoch++;modal.close();
 return true
}
modal.addEventListener('cancel',e=>{e.preventDefault();arcadeBack()});
$('#league-close').onclick=arcadeBack;
modal.addEventListener('click',e=>{
 if(e.target!==modal)return;
 const b=modal.getBoundingClientRect();
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)arcadeBack()
});
function maybeOffer(result){
 if(offered||club.pass.member||result.score<5000||modal.open||sharing||heartBusy||document.hidden||state!=='lose')return;
 if(read('offered-'+playerId)==='1')return;
 offered=true;save('offered-'+playerId,'1');
 eventStep('offer');
 panel('Очень крутой результат!','invite');
 line('Если решишь стать участником клуба, твой результат отобразится на общей доске.');
 dialogAction('А давай!',()=>{
  eventStep('join');modal.close();dialogEpoch++;saveMatch();club.join()
 })
}
async function resultBoardReady(){
 const log=ledger;
 if(log?.pending.length)await submitLevels(log);
 if(log!==ledger||log?.pending.length)throw Error('score pending')
}
async function leaders(){
 if(heartBusy)return;
 club.visit('board',{level:level||1});
 const k=panel('Доска лидеров','board');
 line('Загружаем рекорды…');
 try{
  if(ledger&&ledger.pending.length)await submitLevels(ledger);
  const list=await club.service('board',{});
  if(k!==dialogEpoch||!modal.open)return;
  content.replaceChildren();
  if(!Array.isArray(list.rows))throw Error();
  if(!list.rows.length){
   line('Здесь появятся лучшие результаты участников клуба.');
   return
  }
  const add=entry=>{
   const row=node('div','','league-row'+(entry.mine?' mine':''));
   const pilot=node('div',entry.name+(entry.mine?' · ты':''),'league-player');
   pilot.append(node('small','Уровень '+entry.level));
   row.append(node('span',String(entry.rank),'place'),pilot,node('b',leagueNumber(entry.score)));
   content.append(row)
  };
  if(list.me?.rank>20)add(list.me);
  list.rows.forEach(add);
  line('Лучшие результаты действующих участников клуба. У каждого игрока один рекорд.')
 }catch{
  if(k!==dialogEpoch||!modal.open)return;
  content.replaceChildren();line('Не удалось загрузить рекорды.');dialogAction('Повторить',leaders)
 }
}
boardButton.onclick=leaders;
function refreshActions(){
 boardButton.hidden=!['menu','lose','ended','passed'].includes(state);
 $('header strong').hidden=!boardButton.hidden;
 heartButton.hidden=state!=='lose'||!ledger?.game.uid||(!ledger.checking&&(club.pass.points<100||ledger.short));
 heartButton.textContent=ledger?.checking?'Проверить списание':'Вернуть сердце · 100 баллов';
 action.disabled=shareButton.disabled=heartButton.disabled=boardButton.disabled=heartBusy||sharing;
}
function confirmHeart(){
 if(heartBusy||state!=='lose'||!ledger)return;
 if(ledger.checking)return verifyPayment();
 panel('Вернуть 1 сердце?','heart');
 line('Продолжишь с того же места. Уровень и счёт сохранятся.');
 line('Баланс · '+leagueNumber(club.pass.points)+' баллов клуба');
 dialogAction('Потратить 100 баллов',()=>buyHeart(false))
}
heartButton.onclick=confirmHeart;
function verifyPayment(){
 panel('Проверяем списание','heart');
 return buyHeart(true)
}
async function buyHeart(checkOnly){
 if(heartBusy||!ledger||state!=='lose')return;
 const log=ledger,token=dialogEpoch;
 heartBusy=true;refreshActions();
 content.replaceChildren();line(checkOnly?'Сверяем баланс…':'Проверяем партию…');
 try{
  const verified=await submitLevels(log);
  if(!verified||verified.state!=='loss'||verified.level!==level||verified.score!==score){
   if(modal.open&&dialogEpoch===token){
    content.replaceChildren();line('Проверка партии не завершилась. Нового списания нет.');
    dialogAction('Повторить проверку',confirmHeart)
   }
   return
  }
  if(!checkOnly&&(!modal.open||dialogEpoch!==token||document.hidden))return;
  log.checking=true;saveMatch();
  const ticket=verified.ticket;
  const receipt=await club.service(checkOnly?'heart-status':'heart',checkOnly?{ticket}:{ticket,cost:100});
  if(ledger!==log||state!=='lose')return;
  club.balance(receipt.points);
  if(!receipt.confirmed||receipt.lives!==1){
   if(receipt.confirmed!==false)throw Error();
   log.checking=false;saveMatch();
   if(modal.open&&token===dialogEpoch){content.replaceChildren();line('Списания нет. Можно попробовать ещё раз.')}
   return
  }
  const active=modal.open&&token===dialogEpoch&&!document.hidden;
  if(modal.open)arcadeBack();
  if(!restoreHeart())return;
  log.checking=false;log.result=null;carry=0;prize='';finalLine='';
  eventStep('revive');mode('pause');
  if(active){heartBusy=false;refreshActions();play();globalThis.ArcadeHaptics?.pulse('bonus');signal('Одно сердце · щит на 3 секунды')}
 }catch(e){
  if(e.status===409||e.status===403||e.status===401){
   log.checking=false;
   if(e.status===409)log.short=true
  }
  saveMatch();eventStep('error','heart');
  if(modal.open&&token===dialogEpoch){
   content.replaceChildren();
   line(log.checking?'Ответ не пришёл. Проверим списание без повторной покупки.':e.status===409?'Для продолжения нужно 100 баллов.':'Проверь вход в клуб. Баллы не списаны.');
   if(log.checking)dialogAction('Проверить списание',verifyPayment)
  }
 }finally{heartBusy=false;refreshActions()}
}
refreshActions();
