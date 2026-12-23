/* No networking on the ordinary path. Loaded inline before the existing auth wrapper. */
(function(w,d){
 'use strict';
 const native=w.fetch.bind(w);
 const hosts=new Set(['api.youselllikeagod-magazine.ru','selectel-api.youselllikeagod-magazine.ru','reserve-api.youselllikeagod-magazine.ru','kuznetsovdenisalexandrovich-club-backend-3c7e.twc1.net','bot.youselllikeagod-magazine.ru','kuznetsovdenisalexandrovich-club-bot-9e57.twc1.net']);
 let selected=false,client=null,pending=null,help=null,host=null,pendingFailure=null;
 // A legacy manual choice must not pin subsequent launches to the relay.
 const config=w.CLUB_NONRF_CONFIG;
 let epoch=0,attempted=false,supportsBarrier=false,refresh=false;
 function disable(){epoch++;selected=false;refresh=false;pending=null;for(const job of [...queue])job.cancel();client?.stop();client=null;}
 async function check(){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),6000);
  try{const r=await native(config.relayOrigin+'/control',{signal:c.signal,credentials:'omit',cache:'no-store'});const data=await r.json();return r.ok&&data.enabled===true?data:null}
  finally{clearTimeout(timer)}
 }
 async function prepare(){
  if(client)return client;if(pending)return pending;
  const serial=epoch;
  const task=pending=(async()=>{
   const status=config?.publicConfig&&await check();
   if(serial!==epoch)throw cancelled();
   if(!status)throw new TypeError('Дополнительный маршрут сейчас выключен');
   supportsBarrier=status.minTimeweb===true;
   let timer;const module=await Promise.race([import(new URL('nonrf/client.bundle.mjs',d.baseURI).href),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new TypeError('Не удалось загрузить подключение')),8000)})]).finally(()=>clearTimeout(timer));
   if(serial!==epoch)throw cancelled();
   client=module.createClient({...config,onDisabled:disable});return client;
  })();try{return await task}finally{if(pending===task)pending=null}
 }
 function owned(input){
  try{
   const url=new URL(typeof input==='string'?input:input.url,location.href);
   if(url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&hosts.has(url.hostname))return url;
  }catch(ignore){}
 }
 const cancelled=()=>new DOMException('Aborted','AbortError');
 function routeOwner(){try{return String(telegramId||'')+'|'+savedSessionToken()}catch(ignore){return ''}}
 const queue=[];
 let running=0;
 function routedHeaders(url,initial){
  const headers=new Headers(initial);
  const barrier=w.__rfTransport?.state().returnBarrier||0;
  if(barrier&&!url.hostname.startsWith('bot.')&&!url.hostname.includes('-club-bot-')){
   if(!supportsBarrier)throw new TypeError('Ожидаем синхронизацию');
   headers.set('x-rf-min-timeweb',String(barrier));
  }
  return headers;
 }
 function drain(){
  while(queue.length&&running<4){
   const job=queue[0];
   if(running===3&&job.priority<2)break;
   queue.shift();job.cleanup();
   if(job.signal?.aborted||!selected||job.owner!==routeOwner()||job.client!==client){job.reject(cancelled());continue}
   running++;
   job.start().then(job.resolve,job.reject).finally(()=>{running--;drain()});
  }
 }
 async function request(input,init={}){
  const url=owned(input),signal=init.signal||input?.signal,owner=routeOwner();
  if(!selected||!url||signal?.aborted)throw cancelled();
  const c=await prepare();
  if(!selected||signal?.aborted||owner!==routeOwner()||c!==client||init.rfCardCurrent?.()===false)throw cancelled();
  const priority=['/auth/pass','/auth/me','/users/me'].includes(url.pathname)?2:
    ['/settings','/schedule','/lectures','/streams','/content/app-rescue'].includes(url.pathname)?1:0;
  if(queue.length>=(priority===2?64:60))throw new TypeError('Слишком много запросов');
  return new Promise((resolve,reject)=>{
   const job={client:c,owner,signal,priority,resolve,reject,start:async()=>{
    const headers=routedHeaders(url,init.headers||input?.headers);
    const method=(init.method||input?.method||'GET').toUpperCase();
    if(method!=='GET'&&!headers.has('Idempotency-Key'))headers.set('Idempotency-Key',crypto.randomUUID());
    if(signal&&(method==='GET'||url.pathname==='/content/app-rescue'||url.pathname==='/auth/pass')){
     // An aborted browser fetch does not free the relay's upstream slot.
     // Reject the caller now, keep counting a dispatched read until settled.
     const abort=()=>reject(cancelled());
     signal.addEventListener('abort',abort,{once:true});
     try{return await c.request(input,{...init,headers,signal:new AbortController().signal})}
     finally{signal.removeEventListener('abort',abort)}
    }
    if(init.rfCardCurrent?.()===false)throw cancelled();
    return c.request(input,{...init,headers});
   }};
   job.cancel=()=>{
    const i=queue.indexOf(job);if(i<0)return;
    queue.splice(i,1);job.cleanup();reject(cancelled());
   };
   const write=(init.method||input?.method||'GET').toUpperCase()!=='GET';
   const timer=setTimeout(job.cancel,write?5000:15000);
   job.cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',job.cancel)};
   signal?.addEventListener('abort',job.cancel,{once:true});
   const i=queue.findIndex(other=>other.priority<priority);
   queue.splice(i<0?queue.length:i,0,job);drain();
  });
 }
 w.fetch=function(input,init){return selected&&!init?.rfDirect&&owned(input)?request(input,init):native(input,init)};
 function outage(facts){
  if(!Array.isArray(facts)||facts.some(f=>['caller_abort','barrier','readiness_unready','readiness_decode'].includes(f.phase)||
    (['headers','readiness_http'].includes(f.phase)&&f.http>=300&&![502,503,504].includes(f.http))))return false;
  return ['selectel','timeweb'].every(node=>facts.some(f=>f.node===node&&['request','readiness'].includes(f.phase)));
 }
 // Only a portable session or a read-only profile is allowed to switch the
 // session. Never replay a visit, a payment, a sign-in or an arbitrary GET.
 function recover(input,init={},direct){
  const url=typeof input==='string'&&owned(input);
  if(!url||!['/auth/me','/users/me'].includes(url.pathname)||url.origin!==API_PROD||init.rfNoRetry||init.rfPrimaryOnly||(init.method||'GET').toUpperCase()!=='GET')return direct;
  const profile=!!telegramId&&url.pathname==='/users/me'&&url.searchParams.get('bootstrap')==='1'&&url.searchParams.get('telegram_id')===String(telegramId);
  const session=url.pathname==='/auth/me'&&!!new Headers(init.headers).get('X-Session-Token');
  if(!profile&&!session)return direct;
  const owner=routeOwner(),serial=epoch;
  async function fallback(error){
   if(!outage(error?.rfTrace)||(profile&&(accessRestricted||clubPassDenied===owner))||d.hidden||w.navigator?.onLine===false||init.signal?.aborted||
     serial!==epoch||owner!==routeOwner()||attempted){
    if(error instanceof Response)return error;
    throw error;
   }
   attempted=true;
   try{
    const c=await prepare();
    if(serial!==epoch||c!==client||init.signal?.aborted||owner!==routeOwner()||d.hidden)throw cancelled();
    const current=()=>serial===epoch&&c===client&&!init.signal?.aborted&&owner===routeOwner()&&!d.hidden;
    // Do not join an unfinished direct pass request or move other traffic
    // until the protected route has returned a valid profile/session.
    let proof='';
    if(profile){
     proof=clubPassId===String(telegramId)&&Number(clubPass.split('.')[1])>Date.now()/1000+60?clubPass:'';
     if(!proof){
      const auth=await c.request(API_PROD+'/auth/pass',{method:'POST',signal:init.signal,
       headers:routedHeaders(url,{'Content-Type':'application/json',...sessionHeaders()}),body:JSON.stringify(clubPassPayload())});
      if(!current())throw cancelled();
      if(!auth.ok){if(auth.status>=500)throw new TypeError('Не подтверждён вход');return auth;}
      proof=(await auth.json()).passes?.[String(telegramId)];
      if(!proof)throw new TypeError('Не подтверждён вход');
     }
     url.searchParams.set('_cp',proof);
    }
    if(!current())throw cancelled();
    const r=await c.request(url.href,{...init,headers:routedHeaders(url,{...Object.fromEntries(new Headers(init.headers)),...sessionHeaders()})});
    if(!current())throw cancelled();
    if(!r.ok){if(r.status>=500)throw new TypeError('Нет ответа');return r;}
    const data=await r.clone().json();
    if(!current())throw cancelled();
    if(profile){
     if(typeof data?.found!=='boolean'||(data.found&&typeof data.is_member!=='boolean'))throw new TypeError('Не получен профиль');
     clubPassId=String(telegramId);clubPass=proof;
    }else if(!data?.telegram_id)throw new TypeError('Не подтверждён вход');
    selected=true;refresh=profile;
    return r;
   }catch(e){
    if(serial!==epoch||init.signal?.aborted||owner!==routeOwner()||d.hidden){attempted=false;throw e;}
    disable();
    throw Object.assign(new TypeError('Связь прервалась'),{relayFailed:true,rfTrace:error.rfTrace});
   }
  }
  return direct.then(r=>r.rfTrace?fallback(r):r,fallback);
 }
 function resume(){if(d.hidden)return;const error=pendingFailure;pendingFailure=null;d.removeEventListener('visibilitychange',resume);if(error)show(error)}
 function helpKeys(event){
  if(event.key==='Escape'){event.preventDefault();close();return}
  if(event.key!=='Tab')return;
  const buttons=Array.from(host.querySelectorAll('button:not(:disabled)')).filter(el=>el.offsetHeight);
  if(!buttons.length)return;
  const i=buttons.indexOf(d.activeElement);
  event.preventDefault();
  buttons[(i+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
 }
 let previousFocus=null;
 function close(){if(host){d.removeEventListener('keydown',helpKeys);if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});previousFocus=null}
  pendingFailure=null;d.removeEventListener('visibilitychange',resume);help?.close();host?.remove();help=null;host=null;d.body?.classList.remove('nonrf-help-visible')}
 function show(error){
  if(!error||!['TypeError','AbortError'].includes(error.name)||help)return;
  if(d.hidden){pendingFailure=error;d.addEventListener('visibilitychange',resume);return;}
  host=d.createElement('div');host.style.cssText='position:fixed;inset:0;z-index:2147483647;background:var(--bg,#151023);display:flex;align-items:center;justify-content:center;padding:20px;padding-top:max(20px,var(--safe-top,0px),env(safe-area-inset-top));padding-bottom:max(20px,env(safe-area-inset-bottom));box-sizing:border-box;overflow:auto';
  const inner=d.createElement('div');inner.style.cssText='width:100%;max-width:390px;margin:auto';host.append(inner);d.body.append(host);d.body.classList.add('nonrf-help-visible');

  help=w.ClubConnectionHelp.create(inner,{dismiss:close,
   reload:()=>{disable();location.reload()},
   videoLabel:/^(film|namedfilm|bonus)/.test(w.__leadMaterialBoot?.code||'')?'Получить видео в боте':'Продолжить в боте',
   onVideo:()=>{if(w.ClubAppRescue?.openBot)w.ClubAppRescue.openBot();else throw Error('bot unavailable')},
  });help.show('network');
  if(host.querySelector){
   previousFocus=d.activeElement;
   host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');
   host.setAttribute('aria-label','Связь прервалась');
   d.addEventListener('keydown',helpKeys);
   host.querySelector('.ch-primary')?.focus({preventScroll:true});
  }
 }
 w.ClubNonrf={active:()=>selected,recover,takeRefresh:()=>{const value=refresh;refresh=false;return value},request,show,close,disable};
})(window,document);
