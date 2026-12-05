/* Isolated public-film test. No auth, business API, telemetry, retries or routing hooks. */
(()=>{'use strict';
const $=id=>document.getElementById(id), storageKey='railway-film-pilot-position-v1';
let player=null,loading=false,generation=0,controller=null,deadline=null,expires=0,startedAt=0;
const report={test:'railway-film-pilot-v1',result:'not_started',events:[]};
const text={ 'film.start':'Смотреть','film.resume':'Продолжить','film.switching':'Подключаем видео…',
 'film.unavailable':'Видео недоступно','film.tap_play':'Нажми «Смотреть»','film.help':'Помощь',
 'film.low':'360p','film.auto':'Авто','film.other_server':'Другой источник'};
function render(){ $('result').textContent=JSON.stringify(report,null,2); }
function format(t){t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');}
function position(s){if(!/^\d{1,3}:[0-5]\d$/.test(s))return null;const [m,sx]=s.split(':').map(Number);return m*60+sx;}
function save(){if(!player)return;const t=player.resumePending?player.position:player.video.currentTime; if(Number.isFinite(t)){report.position=Math.round(t);try{sessionStorage.setItem(storageKey,JSON.stringify({position:t,quality:player.quality}));}catch(_){}}}
function sync(){if(!player)return;$('low').setAttribute('aria-pressed',String(player.quality==='360'));$('auto').setAttribute('aria-pressed',String(player.quality==='auto'));$('pause').textContent=player.wantsPlay?'Пауза':'Продолжить';}
function stop(message){++generation;loading=false;if(controller)controller.abort();controller=null;clearTimeout(deadline);deadline=null;save();if(player){player.destroy();player=null;}$('controls').hidden=true;$('setup').hidden=false;$('start').disabled=false;if(report.position!=null)$('position').value=format(report.position);if(message)$('status').textContent=message;render();}
try{const old=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(Number.isFinite(old?.position))$('position').value=format(old.position);}catch(_){}
const fragment=new URLSearchParams(location.hash.slice(1));if(/^\d{1,4}$/.test(fragment.get('t')||''))$('position').value=format(Number(fragment.get('t')));
$('start').onclick=async()=>{
 if(loading||player)return;
 const target=position($('position').value.trim());if(target===null){$('status').textContent='Укажи позицию как минуты:секунды, например 11:40.';return;}
 loading=true;const current=++generation;$('start').disabled=true;$('status').textContent='Открываем тестовую ссылку…';
 controller=new AbortController();const timeout=setTimeout(()=>controller?.abort(),6000);
 try{
  const response=await fetch('./fixture.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
  if(!response.ok)throw Error('config');const c=await response.json();
  if(current!==generation)return;
  expires=Date.parse(c.expiresAt);
  if(c.enabled!==true)throw Error('disabled');
  if(c.publicFilmOnly!==true||!Number.isFinite(expires)||!Number.isFinite(c.duration)||c.duration<1)throw Error('config');
  if(Date.now()>=expires-30000)throw Error('expired');
  if(target>=c.duration-1)throw Error('position');
  if(typeof ClubFilmPlayer!=='function')throw Error('player');
  report.events=[];report.result='starting';report.requestedPosition=target;report.expiresAt=c.expiresAt;startedAt=Date.now();
  const source={label:'Railway',type:'hls',url:new URL('./master.m3u8',location.href).href,lowUrl:new URL('./360.m3u8',location.href).href};
  player=new ClubFilmPlayer($('slot'),{sources:[source],position:target,expiresIn:Math.floor((expires-Date.now())/1000),text:k=>text[k]||'',onEvent:()=>{save();sync();},
   onDiagnostic:e=>{if(report.events.length<40)report.events.push({event:e.event,reason:e.reason||'',elapsed:Date.now()-startedAt,position:e.position,quality:e.quality,engine:e.engine,http:e.http||null});if(e.event==='frame'||e.event==='recovered'){report.result='played';$('status').textContent='Видео воспроизводится. Проверь перемотку, паузу и 360p.';}if(e.event==='unavailable'){report.result='unavailable';$('status').textContent='Видео не запустилось. Можно завершить тест и скопировать результат.';}render();}});
  player.video.addEventListener('play',()=>{if(Date.now()>=expires-5000){report.result='expired';stop('Тестовая ссылка истекла. Нужна новая ссылка.');}else sync();});
  player.video.addEventListener('pause',sync);
  $('setup').hidden=true;$('controls').hidden=false;
  deadline=setTimeout(()=>stop('Две минуты теста завершены. Позиция сохранена в этой вкладке; можно скопировать результат.'),Math.min(120000,expires-Date.now()-5000));
  player.play();sync();render();
 }catch(e){if(current!==generation)return;report.result=['disabled','expired','position','config','player'].includes(e.message)?e.message:'connection_error';const messages={disabled:'Тест выключен. Обычное приложение работает по прежнему маршруту.',expired:'Тестовая ссылка истекла. Попроси Дениса обновить её.',position:'Эта позиция за пределами фильма. Укажи более раннее время.',player:'Не загрузился плеер. Обнови эту тестовую страницу.'};stop(messages[report.result]||'Не удалось открыть тест. Обычное приложение не затронуто.');}
 finally{clearTimeout(timeout);if(current===generation){loading=false;controller=null;$('start').disabled=false;}}
};
function quality(q){if(!player)return;if(Date.now()>=expires-5000){stop('Тестовая ссылка истекла.');return;}player.setQuality(q);sync();}
$('auto').onclick=()=>quality('auto');$('low').onclick=()=>quality('360');
$('pause').onclick=()=>{if(!player)return;player.action(player.wantsPlay?'pause':'play');sync();};
$('stop').onclick=()=>stop('Тест завершён. Позиция сохранена в этой вкладке.');
$('copy').onclick=async()=>{save();render();try{await navigator.clipboard.writeText(JSON.stringify(report,null,2));$('copy').textContent='Скопировано';}catch(_){document.querySelector('details').open=true;$('status').textContent='Скопируй текст результата из блока ниже.';}};
window.addEventListener('pagehide',()=>stop(),{once:true});
})();
