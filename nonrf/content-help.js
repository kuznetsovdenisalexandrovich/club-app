/* Passive non-RF media help. No requests, retries, player or route mutations. */
(function(w,d){
 'use strict';
 let shown=false,overlay=null,previous=null;
 function visible(el){if(!el||!el.isConnected)return false;const b=el.getBoundingClientRect();return b.width>0&&b.height>0&&b.bottom>0&&b.top<w.innerHeight&&getComputedStyle(el).visibility!=='hidden'&&getComputedStyle(el).opacity!=='0';}
 function allowed(){return !shown&&!d.hidden&&w.ClubNonrf?.active()&&!d.body.classList.contains('nonrf-help-visible')&&!Array.from(d.querySelectorAll('video')).some(v=>visible(v)&&!v.paused&&!v.ended&&v.readyState>=3);}
 function close(){if(!overlay)return;overlay.remove();overlay=null;d.removeEventListener('keydown',keys);if(previous?.isConnected)previous.focus();}
 function keys(e){if(e.key==='Escape'){e.preventDefault();close();}else if(e.key==='Tab'&&overlay){const buttons=overlay.querySelectorAll('button'),first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&d.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&d.activeElement===last){e.preventDefault();first.focus();}}}
 function show(){
  if(!allowed())return false;shown=true;previous=d.activeElement;
  overlay=d.createElement('div');overlay.className='nonrf-content-overlay';
  overlay.innerHTML='<section class="connection-help" role="dialog" aria-modal="true" aria-labelledby="nonrf-content-title"><div class="ch-eyebrow">Помощь с подключением</div><h1 id="nonrf-content-title">Контент не загрузился</h1><p>Не удалось загрузить контент через текущее подключение. Попробуйте использовать средство для изменения IP-адреса, затем нажмите «Обновить».</p><button type="button" class="ch-primary">Обновить</button><button type="button" class="ch-secondary">Вернуться в приложение</button></section>';
  const buttons=overlay.querySelectorAll('button');buttons[0].onclick=()=>w.location.reload();buttons[1].onclick=close;
  d.body.append(overlay);d.addEventListener('keydown',keys);buttons[0].focus();return true;
 }
 function error(e){
  if(!allowed())return;const el=e.target;
  if(!el||!['AUDIO','VIDEO'].includes(el.tagName)||!el.getAttribute('src')&&!el.querySelector('source[src]'))return;
  if(el.closest('.native-film')||el.error?.code===1)return; // Managed players own their recovery; aborted loads are not failures.
  const surface=el.id==='player-audio'?d.getElementById('mini-player'):el.closest('.lesson-podcast')||el;
  if(visible(surface))show();
 }
 w.addEventListener('error',error,true);
 w.ClubNonrfContentHelp={
  close,
  terminal(content,event){
   // Only an exhausted, visible managed player; no reaction to stalls/source changes.
   if(content==='film'||event?.event!=='unavailable'||!allowed())return;
   queueMicrotask(()=>{if(Array.from(d.querySelectorAll('.native-film-failed')).some(visible))show();});
  }
 };
})(window,document);
