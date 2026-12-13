/* No networking on the ordinary path. Loaded inline before the existing auth wrapper. */
(function(w,d){
 'use strict';
 const native=w.fetch.bind(w),key='club_nonrf_choice_v1';
 const hosts=new Set(['api.youselllikeagod-magazine.ru','selectel-api.youselllikeagod-magazine.ru','reserve-api.youselllikeagod-magazine.ru','kuznetsovdenisalexandrovich-club-backend-3c7e.twc1.net','bot.youselllikeagod-magazine.ru','kuznetsovdenisalexandrovich-club-bot-9e57.twc1.net']);
 let selected=false,client=null,pending=null,help=null,host=null,generation=0,pendingFailure=null;
 try{selected=sessionStorage.getItem(key)==='1'}catch(e){}
 const config=w.CLUB_NONRF_CONFIG;
 function disable(){selected=false;client?.stop();client=null;try{sessionStorage.removeItem(key)}catch(e){}}
 async function check(){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),6000);
  try{const r=await native(config.relayOrigin+'/control',{signal:c.signal,credentials:'omit',cache:'no-store'});const data=await r.json();return r.ok&&data.enabled===true}
  finally{clearTimeout(timer)}
 }
 async function prepare(){
  if(client)return client;if(pending)return pending;
  pending=(async()=>{
   if(!config?.publicConfig||!await check()){disable();throw Error('Дополнительный маршрут сейчас выключен')}
   let timer;const module=await Promise.race([import(new URL('nonrf/client.bundle.mjs',d.baseURI).href),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new TypeError('Не удалось загрузить подключение')),8000)})]).finally(()=>clearTimeout(timer));
   client=module.createClient({...config,onDisabled:disable});return client;
  })();try{return await pending}finally{pending=null}
 }
 function owned(input){try{return hosts.has(new URL(typeof input==='string'?input:input.url,location.href).hostname)}catch(e){return false}}
 async function request(input,init){const c=await prepare();return c.request(input,init)}
 w.fetch=function(input,init){return selected&&owned(input)?request(input,init):native(input,init)};
 function resume(){if(d.hidden)return;const error=pendingFailure;pendingFailure=null;d.removeEventListener('visibilitychange',resume);if(error)show(error)}
 function close(){pendingFailure=null;d.removeEventListener('visibilitychange',resume);generation++;help?.close();host?.remove();help=null;host=null;d.body?.classList.remove('nonrf-help-visible')}
 function show(error){
  if(!error||!['TypeError','AbortError'].includes(error.name)||help)return;
  if(d.hidden){pendingFailure=error;d.addEventListener('visibilitychange',resume);return;}
  host=d.createElement('div');host.style.cssText='position:fixed;inset:0;z-index:2147483647;background:var(--bg,#151023);display:flex;align-items:center;justify-content:center;padding:20px;padding-top:max(20px,var(--safe-top,0px),env(safe-area-inset-top));padding-bottom:max(20px,env(safe-area-inset-bottom));box-sizing:border-box;overflow:auto';
  const inner=d.createElement('div');inner.style.cssText='width:100%;max-width:390px;margin:auto';host.append(inner);d.body.append(host);d.body.classList.add('nonrf-help-visible');
  const mine=++generation;
  help=w.ClubConnectionHelp.create(inner,{routeEnabled:true,
   reload:()=>location.reload(),onRF:disable,
   videoLabel:/^(film|namedfilm|bonus)/.test(w.__leadMaterialBoot?.code||'')?'Получить видео в боте':'Продолжить в боте',
   onVideo:()=>{if(w.ClubAppRescue?.openBot)w.ClubAppRescue.openBot();else throw Error('bot unavailable')},
   onNonRF:async()=>{await prepare();if(mine!==generation)return;selected=true;try{sessionStorage.setItem(key,'1')}catch(e){disable();throw Error('Не удалось сохранить выбор')}location.reload()}
  });help.show('network');
 }
 w.ClubNonrf={active:()=>selected,request,show,close,disable};
})(window,document);
