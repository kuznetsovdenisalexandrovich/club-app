/* Full-app RF transport. Enable only with the parallel journal runtime. */
(function(root){
'use strict';
function createRFParallelTransport(config){
  const fetcher=config.fetch || root.fetch.bind(root);
  const endpoints=config.endpoints;
  if (!Array.isArray(endpoints)||endpoints.length!==2||new Set(endpoints).size!==2) throw Error('Two distinct endpoints required');
  endpoints.forEach(x=>{const u=new URL(x);if(u.pathname!=='/'||u.search||u.hash||u.username||u.password||(!config.isolated && u.protocol!=='https:'))throw Error('Invalid endpoint');});
  const timeout=config.timeoutMs || 3500;
  // Same Timeweb service, different DNS/TLS route. Never accept a hostname
  // from a probe, query parameter, local storage or an arbitrary alias.
  const reserveDomain='https://reserve-api.youselllikeagod-magazine.ru';
  const reserveReadRoute=endpoints[1]==='https://kuznetsovdenisalexandrovich-club-backend-3c7e.twc1.net'
    && config.aliases?.includes(reserveDomain) ? reserveDomain : null;
  let active=0, streak=0, returnBarrier=0;
  const storage=config.storage;const storageKey='club_rf_parallel_route_v2';
  try{const saved=JSON.parse(storage.getItem(storageKey)||'null');if(saved&&[0,1].includes(saved.active)&&Number.isSafeInteger(saved.returnBarrier)&&saved.returnBarrier>=0){active=saved.active;returnBarrier=saved.returnBarrier;}}catch(e){}
  function persist(){try{storage.setItem(storageKey,JSON.stringify({active,returnBarrier}));}catch(e){}}
  async function timed(url,options,healthIndex=null){
    const controller=new AbortController();
    const parent=options && options.signal;
    if(parent && parent.aborted)throw new DOMException('Aborted','AbortError');
    const abort=()=>controller.abort();
    if(parent)parent.addEventListener('abort',abort,{once:true});
    let timer,done=false;
    const started=Date.now();
    // Checkout already carries verified launch data and a stable order key.
    // A separate readiness probe cannot establish whether this write failed.
    // Bound the request itself; never cancel it because the probe was blocked.
    const checkout=(options.method||'GET').toUpperCase()==='POST' &&
      (/^\/payments\/checkouts(?:\/[a-f0-9]{24}\/resume)?$/.test(new URL(url).pathname)||new URL(url).pathname==='/nurture/offers/checkout');
    const cardChange=(options.method||'GET').toUpperCase()==='POST' &&
      new URL(url).pathname==='/subscription/card-change';
    const check=async()=>{
      if(done)return;
      if(checkout || cardChange || healthIndex===null || Date.now()-started>=(config.requestTimeoutMs||120000))return abort();
      const alive=await readiness(healthIndex);
      if(done)return;
      if(!alive)return abort();
      timer=setTimeout(check,timeout);
    };
    timer=setTimeout(check,checkout?(config.checkoutTimeoutMs||60000):cardChange?30000:timeout);
    try{
      const raw=await fetcher(url,{...options,signal:controller.signal});
      // JSON is consumed by every API caller. Keep cancellation/deadlines alive
      // until its body arrives, not just until HTTP headers arrive.
      if(!/\bapplication\/(?:[a-z0-9.-]+\+)?json\b/i.test(raw.headers.get('content-type')||''))return raw;
      const bytes=await raw.arrayBuffer();
      const response=new Response([204,205,304].includes(raw.status)||(options.method||'GET').toUpperCase()==='HEAD'?null:bytes,
        {status:raw.status,statusText:raw.statusText,headers:raw.headers});
      Object.defineProperty(response,'url',{value:raw.url});
      return response;
    }
    finally{done=true;clearTimeout(timer);if(parent)parent.removeEventListener('abort',abort);}
  }
  const healthPending=[null,null];
  async function probeReplicaReadiness(index,signal,base=endpoints[index]){
    let r;
    try{
      r=await fetcher(base+'/rf/readiness',{cache:'no-store',redirect:'error',signal});
      if(!r.ok)return {phase:'readiness_http',http:r.status};
      const d=await r.json();
      if(d?.protocol===2 && d.ready===true && d.node===['selectel','timeweb'][index] && Number.isSafeInteger(d.own_seq) && Number.isSafeInteger(d.peer_seq))return {node:d};
      return {phase:'readiness_unready',http:r.status};
    }catch(e){
      return {phase:e?.name==='AbortError'?'readiness_timeout':r?'readiness_decode':'readiness_network',http:r?.status||0};
    }
  }
  function sharedProbe(index){
    if(healthPending[index])return healthPending[index];
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
    healthPending[index]=probeReplicaReadiness(index,controller.signal).finally(()=>{clearTimeout(timer);healthPending[index]=null;});
    return healthPending[index];
  }
  async function readiness(index){return (await sharedProbe(index)).node||null;}
  function remember(response,index){
    const seq=Number(response.headers.get('x-rf-own-seq'));
    if(index===1 && Number.isSafeInteger(seq)&&seq>=0){returnBarrier=Math.max(returnBarrier,seq);persist();}
  }
  // /auth/pass only verifies credentials and signs a capability; it creates no
  // session or business state. Session creation and all actual writes stay serial.
  const lectureAudio=/^\/lectures\/[^/?]+\/audio(?:\?|$)/;
  function fastRead(path,method,headers){
    // A cookie alone cannot identify the listener on a different host.
    if(method==='GET' && lectureAudio.test(path))return !!config.portableAudioAuth?.();
    if(method==='GET' && path==='/payments/config')return true;
    // Read-only calendar. A silent primary should not leave the home grid
    // pending after a ready Timeweb has already restored membership.
    if(method==='GET' && /^\/schedule(?:\/archive)?(?:\?|$)/.test(path))return true;
    // A portable session token can be verified on either ready RF node.
    // Cookie-only auth is host-scoped: a reserve 401 would not prove expiry.
    if(['GET','HEAD'].includes(method)&&path.split('?')[0]==='/auth/me')return !!headers.get('X-Session-Token');
    if(method==='POST'&&path.split('?')[0]==='/auth/pass')return true;
    if(['GET','HEAD'].includes(method)&&path.split('?')[0]==='/users/me')return new URL(path,endpoints[0]).searchParams.get('bootstrap')==='1';
    return ['GET','HEAD'].includes(method) && (/^\/(?:settings|app-texts|streams(?:\/[^/]+\/lectures)?|lectures(?:\/[^/]+)?|media\/(?:film|onboarding|bonus\/[^/?]+\/[^/?]+|meeting\/[0-9]+\/replay))(?:\?|$)/.test(path));
  }
  async function hedgedRead(path,options,headers){
    const paymentConfig=path==='/payments/config';
    const origin=active,target=1-origin;
    const controller=new AbortController(),parent=options.signal;
    if(parent&&parent.aborted)throw new DOMException('Aborted','AbortError');
    const savedBootstrap=origin===1 && reserveReadRoute && path.split('?')[0]==='/users/me';
    let aliasTimer,aliasStarted=false;
    let timer,deadline,blackout,finished=false,otherStarted=false,completed=0,lastResponse,lastError;
    const began=Date.now(),facts=[];
    const fact=(index,phase,http=0)=>{if(facts.length<12)facts.push({node:['selectel','timeweb'][index],phase,ms:Math.min(60000,Date.now()-began),http});};
    return await new Promise((resolve,reject)=>{
      const finish=(response,error,index,alternate=false)=>{
        if(finished)return;finished=true;clearTimeout(timer);clearTimeout(aliasTimer);clearTimeout(deadline);clearTimeout(blackout);
        if(parent)parent.removeEventListener('abort',abort);controller.abort();
        if(response && [502,503,504].includes(response.status))response.rfTrace=facts.slice();
        if(response){remember(response,index);if(!alternate&&(!paymentConfig||response.ok)&&![425,502,503,504].includes(response.status)&&active!==index){active=index;streak=0;persist();if(config.onSwitch)config.onSwitch(active);}resolve(response);}
        else {const failure=error||new Error('Both API nodes unavailable');try{failure.rfTrace=facts.slice();}catch(ignore){}reject(failure);}
      };
      const abort=()=>{fact(origin,parent&&parent.aborted?'caller_abort':'deadline');finish(null,new DOMException('Aborted','AbortError'));};
      if(parent)parent.addEventListener('abort',abort,{once:true});
      const fail=()=>{
        completed++;
        if(savedBootstrap && completed===2 && !aliasStarted)return startAlias();
        if(completed===(savedBootstrap?3:2))finish(lastResponse,lastError,lastResponse?lastResponse.__rfIndex:origin);
      };
      const send=async (index,base=endpoints[index])=>{
        try{
          fact(index,'request');
          const h=new Headers(headers);
          if(index===0&&returnBarrier)h.set('x-rf-min-timeweb',String(returnBarrier));else h.delete('x-rf-min-timeweb');
          const raw=await fetcher(base+path,{...options,headers:h,redirect:'error',signal:controller.signal});
          fact(index,'headers',raw.status);
          const bytes=await raw.arrayBuffer();
          fact(index,'body',raw.status);
          const r=new Response([204,205].includes(raw.status)||(options.method||'GET')==='HEAD'?null:bytes,{status:raw.status,statusText:raw.statusText,headers:raw.headers});
          Object.defineProperty(r,'url',{value:raw.url});
          if(finished)return;
          // A proxy can answer 200 with a broken JSON body. Don't let it
          // win the race against the other node. Explicit denials still win.
          if(paymentConfig && r.ok){
            try{await r.clone().json();if(finished)return;}
            catch(e){fact(index,'config_decode',r.status);throw e;}
          }
          const retryable=[425,502,503,504].includes(r.status) || (paymentConfig && r.status>=500);
          if(!retryable)return finish(r,null,index,base!==endpoints[index]);
          lastResponse=r;lastResponse.__rfIndex=index;
        }catch(e){if(!finished)fact(index,e&&e.name==='AbortError'?'aborted':'network');lastError=e;}
        if(!finished){fail();startOther();}
      };
      // If the saved route is Timeweb, a stalled Selectel probe must not
      // block the other Timeweb address. Keep the original read deadline.
      const startAlias=async()=>{
        if(!savedBootstrap||aliasStarted||finished)return;
        aliasStarted=true;
        fact(1,'alternate_readiness');
        const result=await probeReplicaReadiness(1,controller.signal,reserveReadRoute);
        if(finished)return;
        if(!result.node || result.node.own_seq<returnBarrier){
          fact(1,result.node?'barrier':result.phase,result.http);
          fail();return;
        }
        fact(1,'ready');
        send(1,reserveReadRoute);
      };
      const startOther=async()=>{
        if(otherStarted||finished)return;otherStarted=true;
        fact(target,'readiness');
        let base=endpoints[target];
        let result=await sharedProbe(target);
        if(finished)return;
        // A shared probe can already be near its deadline. Profile and public
        // payment settings can use a fresh probe within the read deadline.
        // The first completed read, cancellation or deadline stops it too.
        const retryConfig=paymentConfig && target===1 && reserveReadRoute &&
          ['readiness_timeout','readiness_network'].includes(result.phase);
        const bootstrap=path.split('?')[0]==='/users/me';
        const retryProfile=bootstrap && (result.phase==='readiness_timeout' ||
          (target===1 && reserveReadRoute && result.phase==='readiness_network'));
        if(retryConfig || retryProfile){
          fact(target,result.phase,result.http);
          // Reuse the second probe slot. Verify the alternate origin itself
          // before sending the same read there. It cannot change the
          // default route for subsequent visits, writes or payments.
          if(target===1 && reserveReadRoute) base=reserveReadRoute;
          fact(target,base===endpoints[target]?'readiness':'alternate_readiness');
          result=await probeReplicaReadiness(target,controller.signal,base);
          if(finished)return;
        }
        const ready=result.node;
        if(!ready)fact(target,result.phase,result.http);
        fact(target,!ready?'readiness_failed':target===0&&ready.peer_seq<returnBarrier?'barrier':'ready');
        if(!ready||(target===0&&ready.peer_seq<returnBarrier)){fail();return;}
        if(bootstrap && target===1 && base===reserveReadRoute && ready.own_seq<returnBarrier){
          fact(target,'barrier');fail();return;
        }
        send(target,base);
      };
      deadline=setTimeout(abort,/^\/auth\/(?:pass|me)(?:\?|$)/.test(path)?(config.authTimeoutMs||12000):(config.readTimeoutMs||(/^\/media\//.test(path)||lectureAudio.test(path)||path.split('?')[0]==='/users/me'?12000:7000)));
      // Preserve the full deadline for a responsive peer, including a slow
      // bootstrap alias. Bound dead air only after a failed second route.
      if(config.blackoutMs && ['/auth/pass','/auth/me','/users/me'].includes(path.split('?')[0])){
        blackout=setTimeout(()=>{
          if(!finished && facts.some(f=>['readiness_network','readiness_timeout'].includes(f.phase)) &&
             !facts.some(f=>['headers','ready','barrier','readiness_unready'].includes(f.phase)))abort();
        },config.blackoutMs);
      }
      timer=setTimeout(startOther,config.hedgeMs||900);
      if(savedBootstrap)aliasTimer=setTimeout(startAlias,2500);
      send(origin);
    });
  }
  // Probe before a new checkout write: choosing a route is safe, replaying
  // an already dispatched write is not. No additional work at app startup.
  async function checkoutRoute(signal){
    const origin=active;
    if(signal?.aborted)throw new DOMException('Aborted','AbortError');
    return new Promise((resolve,reject)=>{
      let done=false,startedOther=false,completed=0,timer;
      const finish=(index,error)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve(index);};
      const abort=()=>finish(null,new DOMException('Aborted','AbortError'));
      const probe=async index=>{
        const ready=await readiness(index);
        if(done)return;
        if(ready && (index!==0 || ready.peer_seq>=returnBarrier))return finish(index);
        // Health routes may be blocked separately. Keep the original write
        // available; its barrier header still prevents stale-node execution.
        if(++completed===2)return finish(origin);
        startOther();
      };
      const startOther=()=>{if(done||startedOther)return;startedOther=true;probe(1-origin);};
      signal?.addEventListener('abort',abort,{once:true});
      timer=setTimeout(startOther,config.hedgeMs||900);
      probe(origin);
    });
  }
  async function recoverCheckout(index,options,headers){
    if(options.signal?.aborted)throw new DOMException('Aborted','AbortError');
    const ready=await readiness(index);
    if(!ready || ready.checkout_lookup!==1 || (index===0 && ready.peer_seq<returnBarrier))return null;
    // This POST is a read: signed launch data must never go in the URL.
    // Do not cache it as an idempotent write; a paid status can change later.
    const h=new Headers(headers);h.delete('Idempotency-Key');h.delete('x-rf-min-timeweb');
    if(index===0&&returnBarrier)h.set('x-rf-min-timeweb',String(returnBarrier));
    const r=await timed(endpoints[index]+'/payments/checkouts/lookup',{...options,headers:h,redirect:'error',cache:'no-store'});
    if(r.status!==200)return null;
    remember(r,index);return r;
  }
  async function request(input,options={}){
    if(input instanceof URL)input=input.href;
    if(typeof Request!=='undefined' && input instanceof Request){
      const request=new Request(input,options);
      options={method:request.method,headers:request.headers,mode:request.mode,
        credentials:request.credentials,cache:request.cache,referrer:request.referrer,
        referrerPolicy:request.referrerPolicy,integrity:request.integrity,
        keepalive:request.keepalive,signal:request.signal,
        body:['GET','HEAD'].includes(request.method)?undefined:await request.clone().blob()};
      input=request.url;
    }
    if(typeof input!=='string' || !/^https?:\/\//i.test(input))return fetcher(input,options);
    const u=new URL(input);
    if(!endpoints.includes(u.origin) && !(config.aliases||[]).includes(u.origin))return fetcher(input,options);
    const method=(options.method||'GET').toUpperCase();
    const headers=new Headers(options.headers||{});
    if(config.identity){const identity=config.identity();if(identity.tg_init)headers.set("x-rf-tg-init",identity.tg_init);if(identity.vk_query)headers.set("x-rf-vk-query",identity.vk_query);}
    const mutation=!['GET','HEAD','OPTIONS'].includes(method);
    if(mutation&&!headers.has('Idempotency-Key')){
      if(!root.crypto||!root.crypto.randomUUID)throw Error('Secure operation ID unavailable');
      headers.set('Idempotency-Key',root.crypto.randomUUID());
    }
    const retry=options.rfNoRetry!==true;
    const path=u.pathname+u.search;
    const send=async i=>{if(i===0&&returnBarrier)headers.set('x-rf-min-timeweb',String(returnBarrier));else headers.delete('x-rf-min-timeweb');const r=await timed(endpoints[i]+path,{...options,headers,redirect:'error'},i);remember(r,i);return r;};
    // Choose the route before the single financial POST. Only probe a pinned
    // alias of the same owner after a transport failure, never on sync lag.
    if(method==='POST' && u.pathname==='/subscription/card-change'){
      const alias='https://api.youselllikeagod-magazine.ru';
      const hasAlias=endpoints[0]==='https://selectel-api.youselllikeagod-magazine.ru' &&
        config.aliases?.includes(alias);
      const current=()=>{
        if(options.signal?.aborted || options.rfCardCurrent?.()===false)throw new DOMException('Aborted','AbortError');
      };
      const facts=[];
      let retryAlias=false,reason='unreachable';
      for(const delay of [0,500,1300,2500]){
        if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
        current();
        const alternate=retryAlias;
        let result;
        if(alternate){
          const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
          try{result=await probeReplicaReadiness(0,controller.signal,alias);}
          finally{clearTimeout(timer);}
        }else result=await sharedProbe(0);
        current();
        if(result.node && result.node.peer_seq>=returnBarrier){
          if(!alternate)return send(0);
          if(returnBarrier)headers.set('x-rf-min-timeweb',String(returnBarrier));
          else headers.delete('x-rf-min-timeweb');
          return timed(alias+path,{...options,headers,redirect:'error',rfCardAlias:true},0);
        }
        reason=result.node?'sync':'unreachable';
        facts.push((alternate?'alias':'primary')+'.'+(result.node?'lag':result.phase)+(result.http?'_'+result.http:''));
        retryAlias=hasAlias && !alternate && ['readiness_network','readiness_timeout'].includes(result.phase);
      }
      throw Object.assign(new Error('Card change was not submitted'),{cardNotSent:reason,cardProbes:facts.join(',')});
    }
    // Assistant and public quiz sessions are not installed on the pinned reserve runtime.
    // Keep the ordinary route unchanged; never replay their writes on that node.
    if(['/subscription/card-change','/subscription/freeze','/subscription/winback','/nurture/offers/restore'].includes(u.pathname) || /^\/(?:assistant|quiz-public)(?:\/|$)/.test(u.pathname) || (u.pathname==='/settings'&&options.rfPrimaryOnly===true)){
      const ready=await readiness(0);
      if(options.signal&&options.signal.aborted)throw new DOMException('Aborted','AbortError');
      if(!ready||ready.peer_seq<returnBarrier)throw new Error('Feature server is not ready');
      return send(0);
    }
    if(retry&&fastRead(path,method,headers)){
      // Authentication has its own bounded deadline; do not spend the read
      // budget waiting for it. Caller cancellation still bounds the whole task.
      if(config.beforeRead)await config.beforeRead(path,options);
      return hedgedRead(path,options,headers);
    }
    const newCheckout=method==='POST' && u.pathname==='/payments/checkouts';
    const original=newCheckout&&retry?await checkoutRoute(options.signal):active;

    let response,error;
    try{response=await send(original);if(![425,502,503,504].includes(response.status)){if(newCheckout&&response.ok&&active!==original){active=original;streak=0;persist();if(config.onSwitch)config.onSwitch(active);}return response;}}
    catch(e){error=e;if(options.signal&&options.signal.aborted)throw e;}
    // A checkout may still be running after a lost response. Only 425 proves
    // rejection before execution; provider retries belong to the server alone.
    if(method==='POST' && (['/payments/checkouts','/nurture/offers/checkout'].includes(u.pathname)||/^\/payments\/checkouts\/[a-f0-9]{24}\/resume$/.test(u.pathname)) && (!response || response.status!==425)){
      if(newCheckout&&retry){
        try{const recovered=await recoverCheckout(1-original,options,headers);if(recovered)return recovered;}
        catch(lookupError){if(options.signal?.aborted)throw lookupError;}
      }
      if(error)throw error;return response;
    }
    if(!retry){if(error)throw error;return response;}
    const target=1-original;
    const ready=await readiness(target);
    // Returning requires a positive proof that the primary includes reserve writes.
    if(!ready || (target===0 && ready.peer_seq<returnBarrier)) {if(error)throw error;return response;}
    const next=await send(target);
    if(![425,502,503,504].includes(next.status)){active=target;streak=0;persist();if(config.onSwitch)config.onSwitch(active);}
    return next;
  }
  let returning=false;
  async function considerReturn(){
    if(returning)return false;
    returning=true;
    try{
    if(active!==1)return false;
    const reserve=await readiness(1);
    if(reserve){returnBarrier=Math.max(returnBarrier,reserve.own_seq);persist();}
    const primary=await readiness(0);
    if(!primary||primary.peer_seq<returnBarrier){streak=0;return false;}
    if(++streak<3)return false;
    active=0;streak=0;persist();if(config.onSwitch)config.onSwitch(active);return true;
    }finally{returning=false;}
  }
  return {request,considerReturn,state:()=>({active:['selectel','timeweb'][active],returnBarrier})};
}
if(typeof module==='object'&&module.exports)module.exports={createRFParallelTransport};
else root.createRFParallelTransport=createRFParallelTransport;
})(typeof globalThis==='object'?globalThis:this);

(function(){
 if(window.__rfTransport)return;
 const transport=createRFParallelTransport({
  endpoints:['https://selectel-api.youselllikeagod-magazine.ru','https://kuznetsovdenisalexandrovich-club-backend-3c7e.twc1.net'],
  aliases:['https://api.youselllikeagod-magazine.ru','https://reserve-api.youselllikeagod-magazine.ru','https://club-backend-production-fc7f.up.railway.app'],
  fetch:window.fetch.bind(window),storage:(()=>{try{return localStorage;}catch(e){return null;}})()
 });
 window.__rfTransport=transport;window.fetch=transport.request;
 setInterval(()=>transport.considerReturn().catch(()=>{}),5000);
})();
