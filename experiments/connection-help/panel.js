/* Dormant connection-help UI. No import from production index.html.
 * Host supplies existing rescue/video and encrypted-route actions. No fetching,
 * storage, polling, location detection or automatic retries in this component.
 */
(function(global){
 'use strict';
 function create(host,options){
  options=options||{};
  let busy=false,closed=true,generation=0;
  const doc=host.ownerDocument;
  function node(tag,text,className){const el=doc.createElement(tag);el.textContent=text||'';if(className)el.className=className;return el;}
  const box=node('section','','connection-help');box.hidden=true;box.setAttribute('aria-label','Помощь с подключением');host.appendChild(box);
  function button(label,action,secondary,safe){const b=node('button',label,secondary?'ch-secondary':'ch-primary');b.type='button';if(safe)b.dataset.safe='1';b.onclick=()=>{if((!busy||safe)&&!closed)action();};box.appendChild(b);return b;}
  function render(title,text){box.replaceChildren();box.append(node('div','Подключение','ch-eyebrow'),node('h1',title),node('p',text));}
  async function once(action,waiting){
   if(busy||closed)return;busy=true;const mine=++generation;
   const status=node('p',waiting,'ch-status');status.setAttribute('role','status');box.appendChild(status);
   box.querySelectorAll('button').forEach(b=>b.disabled=b.dataset.safe!=='1');
   try{await action();if(!closed&&mine===generation)status.textContent='';}
   catch(error){if(!closed&&mine===generation){status.textContent='Не получилось. Можно обновить страницу или попробовать позже.';busy=false;box.querySelectorAll('button').forEach(b=>b.disabled=false);}}
   // Do not automatically replay an ambiguous action. Reload is always explicit.
  }
  function support(russian){
   render(russian?'Попробуем восстановить связь':'Другой способ подключения пока недоступен',russian?'Если средство для изменения IP-адреса включено — выключите его. Если выключено — попробуйте включить. Затем обновите страницу.':'Попробуйте средство для изменения IP-адреса или получите видео в боте.');
   button('Обновить страницу',()=>{busy=true;(options.reload||(()=>global.location.reload()))();},false,true);
   if(typeof options.onVideo==='function')button(options.videoLabel||'Получить видео в боте',()=>once(options.onVideo,'Открываем бота…'),true);
   button('Назад',choice,true);
  }
  function choice(){
   if(busy||closed)return;
   render('Не можем подключиться к серверам','Вы сейчас в России? Подскажем, как продолжить.');
   button('Я из РФ',()=>{options.onRF?.();support(true)});
   button('Я не из РФ',()=>{
    // The host must check its authoritative kill switch again before forwarding.
    if(options.routeEnabled===true&&typeof options.onNonRF==='function')once(options.onNonRF,'Подключаемся…');
    else support(false);
   },true);
  }
  return {
   show(failure){
    if(failure!=='network'||doc.visibilityState==='hidden')return false;
    if(!closed)return true;
    closed=false;busy=false;generation++;box.hidden=false;choice();return true;
   },
   close(){closed=true;busy=false;generation++;box.hidden=true;box.replaceChildren();},
   destroy(){this.close();box.remove();}
  };
 }
 global.ClubConnectionHelp={create:create};
})(window);
