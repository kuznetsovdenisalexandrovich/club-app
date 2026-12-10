/* ACCESS_DIAGNOSTICS_V1: opt-in, bounded, never participates in access decisions. */
(function(w,d){
 'use strict';
 var key='club_access_diagnostics_v1', ticket='', expiry=0, events=[], sends=0, timer=null, busy=false, began=Date.now();
 var nativeFetch=w.fetch&&w.fetch.bind(w), attempt=w.crypto&&w.crypto.randomUUID?w.crypto.randomUUID():'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'.replace(/x/g,function(){return Math.floor(Math.random()*16).toString(16);}), context=function(){return {};};
 var pattern=/^[a-f0-9]{12}_[a-f0-9]{32}$/;
 function arm(value){
  if(!pattern.test(value||''))return;
  if(ticket!==value){ticket=value;expiry=Date.now()+72*3600000;try{localStorage.setItem(key,JSON.stringify({ticket:ticket,expires:expiry}));}catch(ignore){}}
 }
 function route(raw){if(/^ad_/.test(raw||'')){arm(raw.slice(3));if(!events.length)snapshot('entry','boot');return '';}return raw;}
 try{
  var stored=JSON.parse(localStorage.getItem(key)||'null');
  if(stored&&stored.expires>Date.now()&&stored.expires<=Date.now()+72*3600000&&pattern.test(stored.ticket)){ticket=stored.ticket;expiry=stored.expires;}
  else if(stored)localStorage.removeItem(key);
  var q=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1));
  arm(q.get('access_probe'));
  route(q.get('startapp')||h.get('tgWebAppStartParam')||new URLSearchParams(h.get('tgWebAppData')||'').get('start_param')||location.hash.slice(1).split('&')[0]);
  if(q.has('access_probe')){var url=new URL(location.href);url.searchParams.delete('access_probe');history.replaceState(null,'',url.href);}
 }catch(ignore){}
 var entryToken='';try{if(ticket)entryToken=localStorage.getItem('club_session_token')||'';}catch(ignore){}
 function native(){
  var h=new URLSearchParams(location.hash.slice(1)),tg=w.Telegram&&w.Telegram.WebApp;
  var tgData=tg&&tg.initData||h.get('tgWebAppData')||'',vk='';
  [location.search,location.hash].some(function(part){var raw=(part||'').replace(/^[#?]/,'');if(raw.indexOf('?')>=0)raw=raw.slice(raw.indexOf('?')+1);var p=new URLSearchParams(raw);if(p.get('vk_user_id')&&p.get('sign')){vk=raw;return true;}return false;});
  var user;try{user=JSON.parse(new URLSearchParams(tgData).get('user')||'null');}catch(ignore){}
  return {tg_data:tgData,vk_query:vk,native_tg:positive(user&&user.id),native_vk:positive(new URLSearchParams(vk).get('vk_user_id')),platform:tgData?'tg':vk?'vk':'web'};
 }
 function positive(id){return Number.isSafeInteger(Number(id))&&Number(id)>0?Number(id):null;}
 function snapshot(stage,reason,fields){
  if(!ticket||expiry<Date.now()||events.length>=32)return;
  var c={};try{c=context()||{};}catch(ignore){}
  var r={seq:events.length+1,ms:Math.min(86400000,Date.now()-began),stage:stage,reason:reason,http:0,observed_id:null,found:null,member:null,paused:null};
  fields=Object.assign({},c,fields||{});
  ['found','member','paused'].forEach(function(k){if(typeof fields[k]==='boolean')r[k]=fields[k];});
  if(fields.observed_id!=null&&Number.isSafeInteger(Number(fields.observed_id)))r.observed_id=Number(fields.observed_id);
  if(Number.isInteger(fields.http)&&fields.http>=0&&fields.http<=599)r.http=fields.http;
  r.api_host=/^(primary|reserve)$/.test(fields.api_host)?fields.api_host:'unknown';
  events.push(r);if(!timer&&!busy&&sends<8)timer=setTimeout(flush,1500);
 }
 function flush(){
  if(timer)clearTimeout(timer);timer=null;
  if(!ticket||expiry<Date.now()||!events.length||busy||sends>=8||!nativeFetch)return;
  var n=native(),c={};try{c=context()||{};}catch(ignore){}
  var token='';try{token=localStorage.getItem('club_session_token')||'';}catch(ignore){}
  var sessionSource=token?'current':entryToken?'entry':'none';
  var headers={'Content-Type':'application/json'};if(token||entryToken)headers['X-Session-Token']=token||entryToken;
  var payload=Object.assign(n,{ticket:ticket,attempt:attempt,build:w.CLUB_BUILD_ID,standalone:!!(w.navigator.standalone||(w.matchMedia&&w.matchMedia('(display-mode: standalone)').matches)),session_present:!!token,session_source:sessionSource,events:events.slice()});
  var ctrl=new AbortController(),timeout=setTimeout(function(){ctrl.abort();},6000),sent=events.length;
  busy=true;sends++;
  // Match the app API host using a fixed first-party allowlist; no peer race.
  var origin=c.api_host==='reserve'?'https://kuznetsovdenisalexandrovich-club-backend-3c7e.twc1.net':'https://selectel-api.youselllikeagod-magazine.ru';
  nativeFetch(origin+'/access-diagnostics/record',{method:'POST',headers:headers,credentials:'include',body:JSON.stringify(payload),keepalive:true,signal:ctrl.signal}).then(function(r){if(r.status===404||r.status===429){ticket='';try{localStorage.removeItem(key);}catch(ignore){}}}).catch(function(){}).then(function(){clearTimeout(timeout);busy=false;if(events.length>sent&&sends<8&&!timer)timer=setTimeout(flush,1500);});
 }
 w.ClubAccessDiagnostics={record:snapshot,route:route,configure:function(fn){context=fn;},flush:flush};
 if(!events.length)snapshot('entry','boot');
 w.addEventListener('pagehide',function(){snapshot('closed','manual');flush();});
 d.addEventListener('visibilitychange',function(){if(d.hidden){snapshot('hidden','manual');flush();}});
})(window,document);
/* END_ACCESS_DIAGNOSTICS_V1 */
