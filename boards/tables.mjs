import {titles,initial,play,moves,robot,ready,view,deploy,fits,near,chessCells} from './rules.mjs'
import {icon,desc,facts,colors,status as messages} from './ui.mjs'
import {piece,symbol,defs,crown} from './pieces.mjs'

const status={...messages,waiting:'Сначала закрой открытый стол или вернись к нему.',busy:'Сейчас все столы заняты',retry:'Сервер занят. Попробуй ещё раз.'}
const searching=()=>room?.auto&&room.phase==='wait'
const $=q=>document.querySelector(q), stage=$('#stage'),modal=$('#modal')
const club=parent!==window&&parent.ClubTables?.connect(window)
if(!club)location.replace('../?startapp=g_tables')
const prefix='club.tables.v1.'+club.owner+'.'
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('')
const get=k=>{try{return localStorage.getItem(prefix+k)}catch{}}
const set=(k,v)=>{try{localStorage.setItem(prefix+k,v)}catch{}}
const player=get('id')||random();set('id',player)
const tg=()=>parent.Telegram?.WebApp
let light=get('theme')?get('theme')==='light':club.light,alerts=get('alerts')!=='off',cap='',pass='',initializing=false,me='',game='',room=null,cpu=null,seq=0,waiting=false,selected=null,ships=[],otherField=false,toastTimer,focusReturn,returnY=0,tableList=[],banner=null,previousList=null,cpuTimer,liveId='',network=false,retry=null
const online=()=>room&&!cpu,side=()=>room?.seat??0
const all=()=>cap==='club'||cap==='all',allowed=k=>all()||cap===k
const valid=s=>typeof s==='string'&&/^[\da-f]{36}$/.test(s)
const link=club.link
const btt=(action,name,ic='',style='',extra='')=>`<button data-a="${action}" class="${style}" ${extra}>${icon(ic)}<span>${name}</span></button>`
const ico=(action,name,ic)=>`<button class="round" data-a="${action}" aria-label="${name}" title="${name}">${icon(ic)}</button>`
const svg=k=>`<img class="art" src="${k}.svg" alt="" width="600" height="320">`
const row=(title,body)=>`<section class="stack"><h2>${title}</h2>${body}</section>`
function notice(txt){const a=$('#toast');if(modal.open){$('#feedback').textContent=txt;return}a.textContent=txt;a.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>a.hidden=true,3200)}
function pulse(kind='selectionChanged'){
 try{if(tg()?.HapticFeedback)kind==='selectionChanged'?tg().HapticFeedback.selectionChanged():tg().HapticFeedback.impactOccurred('light')
 else navigator.vibrate?.(kind==='selectionChanged'?7:15)}catch{}
}
function track(kind,ref=''){
 try{club.event(kind,{ref,level:1,score:room?.board?.steps||0})}catch{}
}
function theme(){
 document.documentElement.classList.toggle('light',light)
 document.querySelector('meta[name=theme-color]').content=light?'#eef2ff':'#101531'
}
function top(){
 theme()
 const native=club.native()
 const back=!native?ico('back','Назад','back'):''
 $('#bar').innerHTML=back+(game?`<h1>${titles[game]}</h1>`:`<div class="brand"><span>Игры клуба</span></div>`)+`<div class="tools">${game?ico('rules','Правила','help'):ico('alerts',alerts?'Отключить приглашения':'Включить приглашения',alerts?'bell':'silent')}${ico('theme',light?'Тёмная тема':'Светлая тема',light?'moon':'sun')}</div>`
}
function dialog(title,html,kind='',focus){
 if(!modal.open)focusReturn=document.activeElement
 modal.dataset.kind=kind
 modal.innerHTML=`<div class="paper"><div class="heading"><h2 id="modal-title">${title}</h2>${ico('dismiss','Закрыть','close')}</div>${html}<div role="status" id="feedback"></div></div>`
 $('#toast').hidden=true
 if(!modal.open)modal.showModal()
 document.body.classList.add('frozen');top();modal.scrollTop=0
 if(focus)modal.querySelector(focus)?.focus()
}
function dismiss(){
 if(!modal.open)return
 modal.close();document.body.classList.remove('frozen');modal.innerHTML='';modal.dataset.kind='';top();wakeRobot()
 if(focusReturn?.isConnected)focusReturn.focus({preventScroll:true})
}
modal.oncancel=e=>{e.preventDefault();dismiss()}
modal.addEventListener('click',e=>{if(e.target===modal)dismiss()})
function reset(){
 clearTimeout(cpuTimer);retry=null;selected=null;otherField=false;ships=[];waiting=false
}
function show(k='',saveScroll=true){
 if(!game&&k&&saveScroll)returnY=scrollY
 dismiss();reset();room=null;cpu=null;liveId='';game=k;seq++;stage.removeAttribute('aria-busy')

 render();window.scrollTo(0,k?0:returnY)

}
function tile(k){
 const [a,b]=facts[k]
 return `<button class="tile${!allowed(k)?' limited':''}" data-a="game:${k}">${svg(k)}<span class="bottom"><strong>${titles[k]}</strong><span class="facts">${allowed(k)?a+' · '+b:icon('lock')+'По приглашению'}</span></span></button>`
}
function catalog(){
 const order=Object.keys(titles)
 return `<section class="stack"><h1>Онлайн настолки</h1><div class="tiles">${order.map(tile).join('')}</div></section>`
}
function menu(){
 if(!allowed(game))return `<div class="menu"><div class="poster">${svg(game)}</div><section class="choices stack">
 ${network?'<h2>Проверяем доступ</h2>':`<h2>Для участников клуба и гостей по приглашению</h2>
 <p class="hint">Открой ссылку от друга или выбери свободный стол ниже.</p>
 ${btt('club','Вступить в клуб','mark','primary')}`}
 ${cap&&titles[cap]?btt('game:'+cap,'Играть в «'+titles[cap]+'»'):''}</section></div>`
 return `<div class="menu"><div class="poster">${svg(game)}</div><section class="choices stack">
 <div class="facts">${facts[game].join(' · ')}</div>
 ${btt('match','Найти соперника','person','primary')}${btt('friend','Пригласить друга','link')}${btt('public','Открыть стол для всех','radio')}
 ${btt('solo','Сыграть с компьютером','bot')}
 ${cap===game&&pass!==get('seatPass')?btt('shareGame','Поделиться игрой','share','text'):''}
 </section></div>`
}
function render(){
 top()
 const pending=room&&room.phase==='wait'
 stage.dataset.view=room?(pending?'wait':'play'):game?'menu':'catalog'
 if(!room)stage.innerHTML=game?menu():catalog()
 else if(pending)stage.innerHTML=waitScreen()
 else stage.innerHTML=boardScreen()
 renderList()
 if(!initializing&&!network)club.show(game)
}
function renderList(){
 const available=tableList.filter(t=>!t.mine&&(!game||t.game===game))
 const l=$('#lobby'),a=$('#announcement')
 if(room||initializing){a.innerHTML=l.innerHTML='';return}
 const entries=(liveId||valid(get('active'))?btt('reopen','Вернуться к партии','redo','reopen'):'')+row('Свободные столы',available.length?available.map(t=>`<button class="free" data-a="preview:${t.id}">${svg(t.game)}<span><b>${titles[t.game]}</b><small>${t.host}</small></span><i>Играть</i></button>`).join(''):`<p class="quiet">${network?'Список обновится при подключении.':'Пока никто не ищет соперника.'}</p>`)
 if(l.dataset.content!==entries||!l.innerHTML){l.innerHTML=entries;l.dataset.content=entries}
 if(!alerts||!banner||!tableList.some(t=>t.id===banner.id)){banner=null;a.innerHTML='';return}
 if(a.dataset.id!==banner.id||!a.innerHTML){
 a.dataset.id=banner.id
 a.innerHTML=`<div class="note"><button class="notice" data-a="preview:${banner.id}">${icon('radio')}<span>${banner.host} зовёт играть<br><b>${titles[banner.game]}</b></span></button>${ico('hide','Скрыть','close')}</div>`
 }
}
function waitScreen(){
 if(searching())return `<div class="menu"><div class="poster">${svg(game)}</div><div class="stack"><h2 class="seeking" role="status">Ищем соперника</h2><p class="hint">Оставайся на этом экране. Когда найдём пару, партия начнётся сама.</p>${btt('stop','Отменить поиск','','')}${btt('practice','Сыграть с компьютером','bot','text')}</div></div>`
 if(room.seat===null)return `<div class="menu"><div class="poster">${svg(game)}</div><div class="stack"><h2>${room.host} приглашает за стол</h2>${btt('join','Принять приглашение','check','primary')}${btt('back','Не сейчас')}</div></div>`
 return `<div class="menu"><div class="poster">${svg(game)}</div><div class="stack"><h2 class="seeking">${room.listed?'Стол открыт':'Ждём соперника'}</h2><p class="hint">${room.listed?'Приглашение видно всем в приложении.':'Место займёт первый, кто примет приглашение.'} Стол открыт 15 минут.</p>${btt('copyRoom','Скопировать ссылку','link','primary')}${btt('post','Поделиться постом','share')}${btt('cancel','Закрыть стол','','text')}</div></div>`
}
function net(bad){
 network=bad
 const n=$('#network');n.hidden=!bad
 if(bad)n.innerHTML=`<div class="note"><span>${room?status.network:'Не удалось обновить столы.'}</span>${btt('retry','Обновить','','text')}</div>`
}
async function rpc(op,params={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),params.wait?12500:9000)
 try{
 const v=await club.rpc({op,player,pass,...params},controller.signal)
 if(v.error)throw Error(v.error)
 return v
 }catch(e){if(!Object.hasOwn(status,e.message))throw Error('network');throw e}
 finally{clearTimeout(timer)}
}
function remember(id){
 if(valid(id))set('active',id)
 else if(room?.id===get('active')||!room)set('active','')
}
function install(r,sync=false){
 const prev=room
 const changed=!prev||prev.id!==r.id||prev.seq!==r.seq
 if(!changed&&!sync)return
 if(prev?.id===r.id&&prev.seq>r.seq)return
 if(r.phase==='closed'){
  if(get('active')===r.id)set('active','')
  if(r.board?.win!=null){room=r;game=r.game;dismiss();render();return}
  show(r.game);notice('Стол закрыт');return
 }
 if(modal.open&&(!prev||r.phase!==prev.phase||modal.dataset.kind==='promote'))dismiss()
 if(!prev||prev.phase!==r.phase){reset();window.scrollTo(0,0)}
 if(r.phase==='play'&&prev?.phase==='wait')pulse('join')
 if(r.phase==='play'||r.phase==='wait')kick(580)
 game=r.game;room=r;liveId=r.id;banner=null;cpu=null
 if(r.seat!==null){
  if(!all()&&(!pass||cap!==r.game||pass===r.id)){pass=r.id;set('seatPass',pass);cap=r.game}
  remember(r.id)
 }
 club.show(game)
 if(r.phase==='play'&&prev?.phase!=='play'){
  if(r.auto&&prev?.phase!=='done')track('answer','paired')
  track('start',prev?.phase==='done'?'rematch':r.auto?'match':prev?.phase==='wait'?'online':'resume')
 }
 if(r.phase==='play'&&r.board?.steps>0&&prev?.seq!==r.seq)track('answer','move')
 selected=r.board?.chain??null
 if(r.game==='fleet'&&r.board&&!r.board.ready[r.seat]&&!ships.length)ships=deploy()
 if(r.board?.last&&r.game==='fleet')otherField=r.board.turn!==r.seat&&r.phase==='play'
 if(r.phase==='done'&&prev?.phase!=='done')track('result',r.board.win===2?'draw':r.board.win===r.seat?'win':'loss')
 render()
 if(sync)notice('Поле обновилось. Проверь ход.')
}
function occupied(){
 track('error','tables_busy')
 const local=allowed(game)&&!room?.seat&&room?.phase!=='play'
 dialog('Сейчас все столы заняты',`<p>Попробуй найти соперника чуть позже.</p>${local?btt('fallback','Сыграть с компьютером','bot','primary'):''}${btt('dismiss','Закрыть')}`,'busy')
}
async function act(op,params={},practice=false){
 if(waiting)return
 const token=seq
 const q={id:room?.id,seq:room?.seq,...params}
 waiting=true;stage.setAttribute('aria-busy','true')
 const delay=setTimeout(()=>{if(seq===token&&waiting)stage.classList.add('pending')},350)
 try{
  let result
  try{result=await rpc(op,q)}catch(e){
   if(e.message!=='retry'||!['move','ready'].includes(op))throw e
   track('error','tables_retry')
   await new Promise(resolve=>setTimeout(resolve,480))
   if(token!==seq)return
   result=await rpc(op,q)
  }
  if(seq!==token)return
  net(false);retry=null
  if(result.room?.phase==='closed'&&op==='cancel'&&searching()){
   remember('');track('answer',practice?'search_solo':'search_cancel');show(game)
   if(practice)solo()
   else refresh()
   return
  }
  if(result.room)install(result.room,result.sync&&op!=='ready')
  if(op==='match'&&result.room?.phase==='wait')kick(1700)
  if(op==='join')track('answer','accepted')
  if(op==='create'&&result.room.listed)set('seen',result.room.id)
  if(op==='create'&&result.room.game!==params.game)notice('У тебя уже есть открытый стол')
  if(op==='ready'&&result.sync&&room?.phase==='play'&&!room.board.ready[side()]&&ships.length){
   waiting=false;return await act('ready',{ships})
  }
 }catch(e){
  if(token!==seq)return
  if(e.message==='network'){
   net(true)
   if(['create','poll','join','match'].includes(op))retry=()=>act(op,q)
   else notice('Связь прервалась. Проверь поле после обновления.')
  }else if(e.message==='busy')occupied()
  else if(e.message==='retry'){notice(status.retry)}
  else if(e.message==='locked'){
   cap='';render();notice(status.locked);track('blocked','access')
  }else if(['taken','expired'].includes(e.message)){
   if(q.id===get('active'))set('active','')
   if(q.id===pass&&(!get('pass')||get('seatPass')===pass)){pass='';cap='';set('pass','')}
   show(game);notice(status[e.message]);refresh()
  }else notice(status[e.message])
 }finally{clearTimeout(delay);if(seq===token)waiting=false;stage.classList.remove('pending');stage.removeAttribute('aria-busy')}
}
async function preview(id){
 if(waiting||!valid(id))return
 dismiss();reset();cpu=null;room=null;seq++;retry=null;liveId=id;renderList()
 stage.innerHTML='<p class="quiet">Открываем стол…</p>'
 await act('poll',{id})
}
async function create(listed){
 dismiss();track('share',listed?'public':'link')
 await act('create',{id:random(),game,listed})
}
let polling=false
async function refresh(){
 if(polling||document.hidden||waiting||cpu)return
 if(retry){const f=retry;retry=null;await f();return}
 if(online()){
  if(room.phase==='closed')return
  polling=true
  const token=seq,id=room.id
  try{
   const looking=searching()
   const v=looking?await rpc('match',{id,game}):await rpc('poll',{id,seq:room.seq,wait:room.phase!=='closed'})
   if(token===seq&&!waiting&&room?.id===id){
    net(false)
    if(v.room)install(v.room)
   }
  }catch(e){
   if(token===seq&&!waiting){
    if(e.message==='network')net(true)
    else if(e.message==='busy'&&searching()){remember('');show(game);occupied()}
    else if(e.message==='busy'||e.message==='retry'){notice(status.retry)}
    else {const looking=searching();remember('');show(game);notice(looking?'Поиск остановлен. Можно начать снова.':status[e.message])}
   }
  }finally{polling=false}
  return
 }
 polling=true
 const token=seq
 try{
  const v=await rpc('lobby')
  if(token!==seq||room)return
  net(false);me=v.me;set('me',me)
  const changed=cap!==v.cap;cap=v.cap
  if(v.target)set('pass',pass)
  if(initializing&&club.token&&titles[v.target])game=v.target
  if(initializing&&club.token&&!v.target)notice('Эта ссылка больше не действует')
  if(previousList&&alerts&&!modal.open&&!initializing){
   const found=v.list.find(t=>!t.mine&&!previousList.has(t.id)&&get('seen')!==t.id)
   if(found){banner=found;set('seen',found.id)}
  }
  previousList=new Set(v.list.map(t=>t.id));tableList=v.list
  if(changed&&!initializing&&!modal.open){render()}
  else if(!initializing)renderList()
 }catch{if(token===seq&&!room)net(true)}
 finally{polling=false}
}


function solo(){
 dismiss();seq++;reset();retry=null;net(false);liveId=''
 cpu=initial(game)
 if(game==='fleet'){ships=deploy();ready(cpu,1,deploy())}
 room={seat:0,game,me:'Ты',other:'Компьютер',board:view(cpu,0),phase:'play',again:[]}
 track('start','computer');render();window.scrollTo(0,0)
}
function localStep(m){
 play(cpu,cpu.turn,m)
 room.board=view(cpu,0);selected=cpu.chain??null;otherField=cpu.game==='fleet'&&cpu.turn!==0
 if(cpu.win!==null){room.phase='done';track('result','computer')}
 render()
 if(cpu.win===null&&cpu.turn===1)cpuTimer=setTimeout(()=>{if(cpu&&!document.hidden&&!modal.open)localStep(robot(cpu));else wakeRobot()},550)
}
function wakeRobot(){
 clearTimeout(cpuTimer)
 if(cpu&&cpu.win===null&&cpu.turn===1&&!modal.open&&!document.hidden)cpuTimer=setTimeout(()=>{if(cpu&&!modal.open&&!document.hidden)localStep(robot(cpu))},560)
}
function send(m){pulse('move');if(cpu){localStep(m);track('answer','move')}else act('move',{move:m})}
const coords=(i,n)=>n===10?'АБВГДЕЖЗИК'[i%10]+(1+(i/10|0)):'abcdefgh'[i%8]+(8-(i>>3))
const ownPiece=p=>p&&(game==='chess'?(side()?p===p.toLowerCase():p===p.toUpperCase()):side()?p<0:p>0)
function chessBoard(b){
 const n=game==='xo'?3:8
 const c=game==='chess'?chessCells(b):b.cells,available=side()===b.turn&&b.win===null?moves(b):[]
 const forced=game==='draughts'&&available[0]?.take!=null
 let html=''
 for(let z=0;z<n*n;z++){
  const i=side()&&n===8?63-z:z,v=c[i],dark=((i%8+(i>>3))%2)
  const target=selected!=null&&available.some(x=>x.from===selected&&x.to===i)
  const must=forced&&available.some(x=>x.from===i)
  const pieceName=game==='chess'&&v?({p:'пешка',n:'конь',b:'слон',k:'король',q:'ферзь',r:'ладья'})[v.toLowerCase()]:game==='draughts'&&v?(Math.abs(v)===2?'дамка':'шашка'):''
  const title=n===3?`${i+1} ${v===1?'крестик':v?'нолик':'пусто'}`:coords(i,8)+' '+(v?(ownPiece(v)?'своя ':'соперника ')+pieceName:'пусто')
  const fig=!v?'':n===3?symbol(v):game==='chess'?piece(v):`<span class="disc ${v>0?'ivory':'red'}">${Math.abs(v)===2?crown:''}</span>`
  html+=`<button data-a="cell:${i}" aria-label="${title}" class="cell${dark?' dark':''}${target?' target':''}${target&&v?' capture':''}${i===selected?' selected':''}${must?' forced':''}${b.last&&(i===b.last.from||i===b.last.to)?' previous':''}${b.taken?.includes(i)?' ghost':''}${b.line?.includes(i)?' winner':''}">${fig}</button>`
 }
 return `<div class="board ${game}" style="--n:${n}">${html}</div>`
}
function prepare(b){return game==='fleet'&&!b.ready.every(Boolean)&&b.win===null}
function fleetBoard(b){
 const me=side(),setup=prepare(b),ours=setup||otherField
 const board=ours?(b.ready[me]?b.own:ships):b.sunk
 const known=board.flat(),shots=b.shots[ours?1-me:me],hits=ours?known:b.hits
 const surround=ours?[]:b.sunk.flat().flatMap(near)
 let html=''
 for(let i=0;i<100;i++){
  const ship=board.findIndex(s=>s.includes(i)),hit=shots.includes(i)&&hits.includes(i)
  const splash=shots.includes(i)||surround.includes(i)
  const current=ours?b.last?.who===1-me:b.last?.who===me
  const cls=ship<0?'':` ship ${setup&&ship===selected?' chosen':''} ${board[ship].includes(i+1)?'east':''} ${board[ship].includes(i-1)?'west':''} ${board[ship].includes(i+10)?'south':''} ${board[ship].includes(i-10)?'north':''}`
  html+=`<button data-a="cell:${i}" class="cell${cls}${hit?' hit':splash?' splash':''}${current&&b.last?.to===i?' aim':''}" aria-label="${coords(i,10)} ${hit?'попадание':splash?'мимо':ship>=0?'корабль':''}">${ship>=0?'<i></i>':''}</button>`
 }
 return `<div class="board fleet" style="--n:10">${html}</div>`
}
function boardScreen(){
 const b=room.board,i=side(),playing=b.win===null,ours=b.turn===i,prep=prepare(b),setting=prep&&!b.ready[i]
 let statusText=!playing?b.win===2?'Ничья':b.win===i?'Твоя победа!':'Победа соперника':prep?setting?'Расставь флот':'Ждём второй флот':ours?'Твой ход':cpu?'Компьютер думает…':'Ход соперника'
 if(playing&&b.check)statusText=ours?'Шах! Твой ход':'Шах сопернику'
 let tip=!playing?b.reason:prep?(setting?'Выбери корабль и новую клетку. Ещё один тап по кораблю повернёт его.':'Расстановка принята. Как только соперник будет готов, начнём.'):game==='fleet'?
  (otherField?'Твой флот':'Поле соперника')+(b.hit?' · '+(b.last.who===i?'Твой выстрел':'Соперник')+' · '+b.hit+' '+coords(b.last.to,10):''):game==='draughts'&&ours&&moves(b)[0]?.take!=null?(b.chain!=null?'Продолжай бить этой шашкой':'Взятие обязательно'):game==='chess'&&b.san?'Последний ход · '+b.san:colors[game][i]+' · '+(b.steps+1)+'-й ход'
 let bottom=''
 if(!playing){
  const asked=room.again.includes(i),invited=room.again.includes(1-i)
  bottom=room.phase==='closed'?btt('leave','К выбору игр','','primary'):(asked?'<p class="hint">Ждём ответа на реванш</p>':btt('again',cpu?'Ещё раз':invited?'Принять реванш':'Предложить реванш','redo','primary'))+btt('leave','К выбору игр')
 }else{
  if(setting)bottom=btt('ready','Флот готов','check','primary')+btt('shuffle','Перемешать','redo')
  if(!prep&&game==='fleet')bottom=btt('swap',otherField?'Поле соперника':'Мой флот','mark')
  bottom+=btt('quit',cpu?'Закончить партию':'Сдаться','flag','text')
 }
 const seats=game==='fleet'?'':`<span class="color color-${game}-${i}"></span>`
 const fields=game==='fleet'&&!prep?`<div class="counter"><span>Твои корабли <b>${b.own.filter(s=>!s.every(x=>b.shots[1-i].includes(x))).length}</b></span><span>Соперника <b>${10-b.sunk.length}</b></span></div>`:''
 return `<article class="match"><div class="playArea">${game==='fleet'?fleetBoard(b):chessBoard(b)}</div><div class="matchHead">
 <div class="players"><span>${seats}Ты${game!=='fleet'?' · '+colors[game][i]:''}</span><span>${room.other}</span></div>
 <h2 class="${playing&&!ours&&!prep?'muted':''}" role="status">${statusText}</h2><p class="hint">${tip}</p></div><div class="matchFoot stack">${fields}${bottom}</div></article>`
}
function cell(i){
 if(waiting||!room||room.phase!=='play')return
 const b=room.board
 if(prepare(b)){
  if(b.ready[side()])return notice('Ждём соперника')
  const j=ships.findIndex(s=>s.includes(i))
  if(j!==-1&&j!==selected){selected=j;render();pulse();return}
  if(selected==null)return notice('Сначала выбери корабль')
  const ship=ships[selected],origin=j===selected?ship[0]:i
  const step=(ship[1]-ship[0]===10)!==(j===selected)?10:1,next=ship.map((_,k)=>origin+step*k)
  if(!fits(next,ships.filter(s=>s!==ship)))return notice('Оставь между кораблями одну клетку')
  ships[selected]=next;selected=null;render();pulse();return
 }
 if(b.turn!==side())return notice('Подожди ход соперника')
 if(game==='fleet'&&otherField)return notice('Сначала открой поле соперника')
 if(game==='xo'||game==='fleet'){
  if(game==='xo'?b.cells[i]:b.shots[side()].includes(i)||b.sunk.flat().flatMap(near).includes(i))return
  return send({to:i})
 }
 const list=moves(b),options=list.filter(x=>x.from===selected&&x.to===i)
 if(options.length>1){
  dialog('Выбери фигуру',`<div class="promo">${options.map(m=>`<button data-a="promote:${i}:${m.promotion}" aria-label="${({n:'Конь',b:'Слон',q:'Ферзь',r:'Ладья'})[m.promotion]}">${piece(side()?m.promotion:m.promotion.toUpperCase())}</button>`).join('')}</div>`,'promote');return
 }
 if(options.length)return send({from:selected,to:i})
 if(b.chain!=null)return notice('Продолжай бить этой шашкой')
 if(i===selected)selected=null
 else if(list.some(x=>x.from===i)){selected=i;pulse()}
 else return notice(list[0]?.take!=null&&game==='draughts'?'Нужно побить шашку':'Выбери фигуру с доступным ходом')
 stage.innerHTML=boardScreen()
}


function back(){
 if(modal.open){dismiss();wakeRobot();return}
 if(searching())return act('cancel')
 if(room?.phase==='play'){
 if(cpu)return quit()
 dialog('Выйти из партии?',`<p>Можно вернуться на этом устройстве. После суток без ходов стол закроется.</p>${btt('dismiss','Продолжить','','primary')}${btt('return','Выйти и сохранить')}`);return
 }
 if(['done','closed'].includes(room?.phase))return leave()
 if(room){show(game);refresh();return}
 if(game){show();refresh()}else club.close()
}
function leave(){
 if(room&&!cpu&&room.phase!=='closed'){
  remember('')
  const id=room.id
  rpc('decline',{id,seq:room.seq}).catch(()=>{})
 }
 show();refresh()
}
function quit(){dialog(cpu?'Выйти из партии?':'Сдаться?',`<p>${cpu?'Текущая игра с компьютером завершится.':'Победа достанется сопернику.'}</p>${btt('dismiss','Продолжить','','primary')}${btt('resign',cpu?'Завершить игру':'Сдаться')}`)}
async function copy(txt){
 try{await navigator.clipboard.writeText(txt);notice('Скопировано')}
 catch{
  dialog('Скопируй текст',`<textarea readonly id="manual"></textarea>${btt('dismiss','Готово')}`)
  $('#manual').value=txt;$('#manual').focus();$('#manual').select()
 }
}
function roomLink(){return link('r',room.id)}
function post(){
 dialog('Приглашение',`<textarea id="caption" aria-label="Текст поста" maxlength="400">Сыграем в «${titles[game]}»? Я уже за столом. Кто первый примет приглашение, с тем и играю!</textarea><div class="url">${roomLink()}</div>${navigator.share?btt('sendPost','Поделиться','share','primary'):''}${btt('copyPost','Скопировать пост','link',navigator.share?'':'primary')}`,'post')
}
async function sendPost(copyOnly){
 const text=$('#caption').value.trim(),url=roomLink()
 track('share','post')
 if(copyOnly)return copy(text+'\n\n'+url)
 try{await navigator.share({text,url});dismiss();track('shared','post')}
 catch(e){if(e.name!=='AbortError')notice('Можно скопировать пост и вставить его вручную.')}
}
async function action(a,arg,p){
 switch(a){
  case 'theme':light=!light;set('theme',light?'light':'dark');top();return
  case 'alerts':alerts=!alerts;set('alerts',alerts?'on':'off');banner=null;top();renderList();return notice(alerts?'Приглашения включены':'Приглашения скрыты')
  case 'hide':banner=null;renderList();return
  case 'game':show(arg);return
  case 'back':return back()
  case 'dismiss':dismiss();wakeRobot();return
  case 'rules':return dialog('Как играть',`<p>${desc[game]}</p>${btt('dismiss','Понятно','','primary')}`,'rules')
  case 'club':track('join','club');return club.membership(game)
  case 'solo':if(allowed(game))return solo();return
  case 'match':
   if(waiting)return
   track('answer','search')
   return act('match',{id:random(),game})
  case 'stop':return act('cancel')
  case 'practice':return act('cancel',{},true)
  case 'fallback':
   dismiss()
   if(allowed(game)){track('answer','busy_solo');show(game);solo()}
   return
  case 'friend':return create(false)
  case 'public':return dialog('Найти соперника?',`<p>Покажем приглашение тем, кто сейчас в приложении. Стол открыт 15 минут. Вместо имени будет игровой псевдоним${me?' «'+me+'»':''}.</p>${btt('list','Открыть стол','radio','primary')}${btt('dismiss','Отмена')}`,'public')
  case 'list':return create(true)
  case 'shareGame':return copy(link('p',pass))
  case 'copyRoom':track('share','direct');return copy(roomLink())
  case 'post':return post()
  case 'copyPost':case 'sendPost':return sendPost(a==='copyPost')
  case 'cancel':return act('cancel')
  case 'preview':return preview(arg)
  case 'reopen':return preview(get('active'))
  case 'join':return act('join')
  case 'retry':return refresh()
  case 'cell':return cell(Number(arg))
  case 'promote':dismiss();return send({from:selected,to:Number(arg),promotion:p})
  case 'return':track('pause','exit');show();refresh();return
  case 'leave':return leave()
  case 'quit':return quit()
  case 'resign':dismiss();if(cpu){track('end','quit');return show(game)}return act('resign')
  case 'again':return cpu?solo():act('again')
  case 'shuffle':ships=deploy();selected=null;render();pulse();return
  case 'ready':
   selected=null
   if(cpu){ready(cpu,0,ships);room.board=view(cpu,0);render();return}
   return act('ready',{ships})
  case 'swap':otherField=!otherField;return render()
 }
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-a]')
 if(!button||button.disabled)return
 action(...button.dataset.a.split(':')).catch(()=>notice('Попробуй ещё раз'))
})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open&&game)back()})
async function boot(){
 initializing=true
 const id=club.id
 pass=club.token||get('pass')||get('seatPass')||''
 game=Object.hasOwn(titles,club.requested)?club.requested:''
 if(valid(get('active')))liveId=get('active')
 top();theme()
 club.ready(back)
 if(valid(id)){
  initializing=false
  await preview(id)
  if(!room&&!stage.querySelector('button'))render()
  return
 }
 await refresh()
 initializing=false
 render()
}
$('#icons').innerHTML=defs
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();wakeRobot()}if(room)track(document.hidden?'pause':'resume','visibility')})
window.addEventListener('online',refresh)
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
let tick
function kick(ms){clearTimeout(tick);tick=setTimeout(loop,ms)}
async function loop(){
 if(club.native()===!!document.querySelector('#bar [data-a="back"]'))top()
 if(!document.hidden&&!initializing)await refresh()
 kick(network?6100:searching()?2700:room?room.phase==='done'?2400:room.phase==='play'&&room.board?.turn!==side()?380:950:12500)
}
boot().finally(()=>kick(1700))
