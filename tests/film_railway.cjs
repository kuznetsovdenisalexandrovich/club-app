const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('player-diagnostics.js','utf8');
const edge='https://film-standin.up.railway.app';
const host='https://selectel-api.youselllikeagod-magazine.ru';
const film='a'.repeat(32),path='/media/film-hls/'+film+'/'+'b'.repeat(16)+'/0/';
function load(fetch,origin=edge){
 const c={fetch,URL,AbortController,DOMException,Promise,setTimeout,clearTimeout};c.window=c;
 vm.runInNewContext(src.replace(/const filmOrigin='[^']*';/,"const filmOrigin='"+origin+"';"),c);
 return c.clubPublicFilmManifest;
}
function manifest(origin=host){
 return Response.json({film,sources:[{url:origin+path+'master.m3u8',type:'hls'}]});
}
test('RF playback has a third path pinned to the same edition and release without preflight',async()=>{
 const calls=[];const get=load(async u=>{calls.push(u);return manifest()});
 const res=await (await get(host+'/media/film')).json();
 assert(!calls.some(u=>u.startsWith(edge)));
 assert.equal(res.sources.at(-1).lowUrl,edge+path+'360/index.m3u8');
 assert.equal(res.sources.at(-1).url,edge+path+'master.m3u8');
});
test('cold public path never includes name, referrer, auth or cookies',async()=>{
 const calls=[];const get=load(async (u,opts)=>{
  if(!u.startsWith(edge))throw new TypeError('network');
  calls.push(u);assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');assert(!opts.headers);
  return manifest(edge);
 });
 for(const q of ['','&edition='+film,'&video_key=v1234']){
  const out=await (await get(host+'/media/film?name=Alice&telegram_id=2&token=secret'+q)).json();
  assert.equal(out.sources.length,1);assert.equal(out.sources[0].url,edge+path+'master.m3u8');
 }
 assert.deepEqual(calls,['','?edition='+film,'?video_key=v1234'].map(q=>edge+'/media/film'+q));
 await assert.rejects(get(host+'/media/meeting/7/replay'));assert.equal(calls.length,3);
 await assert.rejects(get(host+'/media/film?edition='+'c'.repeat(32)));
});
test('disabled and untrusted hosts cannot receive film requests',async()=>{
 for(const origin of ['','https://other.invalid','https://fake.up.railway.app/path']){
  const get=load(async u=>{if(u.startsWith(host))return manifest();throw Error('offline')},origin);
  assert.equal((await (await get(host+'/media/film')).json()).sources.length,1);
 }
});
test('private recording or lesson is never promoted to the public mirror',async()=>{
 for(const kind of ['bonus','meeting']){
  const read=load(async()=>Response.json({film,sources:[{url:host+path.replace('film',kind)+'master.m3u8',type:'hls'}]}));
  assert.equal((await (await read(host+'/media/film')).json()).sources.length,1);
 }
});
test('Railway can resume the same personalized cut without sending a name',async()=>{
 const get=load(async u=>{
  if(!u.startsWith(edge))throw new Error('offline');
  assert.equal(u,edge+'/media/film?edition='+film);
  return manifest(edge);
 });
 const url=host+'/media/film?name=Alice';
 assert.equal((await (await get(url,undefined,film)).json()).film,film);
 await assert.rejects(get(url,undefined,'b'.repeat(32)));
});
const page=fs.readFileSync(__dirname+'/../index.html','utf8');
test('the public film never competes with the lead-material gate, adjacent lessons still do',()=>{
 const ctx={appStartParam:()=>ctx.param,openLeadMaterial:()=>ctx.opened++,opened:0,isMember:false,isPaused:false};
 vm.runInNewContext(page.slice(page.indexOf('function leadMaterialFromUrl(){'),page.indexOf('Object.assign(APP_TEXTS',page.indexOf('function leadMaterialFromUrl(){')))+
  page.slice(page.indexOf('function publicFilmEntry(){'),page.indexOf('function openFilmRoute(){')),ctx);
 for(const platform of ['ig','tt','yt','tg','vk','web','email']){
  ctx.param=platform+'_film';assert.equal(ctx.publicFilmEntry(),true);assert.equal(ctx.leadMaterialFromUrl(),false);
  ctx.param+='_lesson';assert.equal(ctx.publicFilmEntry(),false);assert.equal(ctx.leadMaterialFromUrl(),true);
 }
 assert.equal(ctx.opened,7);
});
test('post-credit bonus purchase closes the film through its gated exit exactly once',()=>{
 const calls=[],ctx={bwPreview:false,bwClose(){},track(){},funnelBuy:()=>calls.push('film'),
   openAccessPage:()=>calls.push('regular'),document:{getElementById:()=>({style:{display:ctx.display}})}};
 vm.runInNewContext(page.slice(page.indexOf('function bwBuy(){'),page.indexOf('function funnelVeilTap(){')),ctx);
 ctx.display='flex';ctx.bwBuy();ctx.display='none';ctx.bwBuy();
 assert.deepEqual(calls,['film','regular']);
});
test('an offline retry never starts a checkout or overwrites a navigation away',async()=>{
 const calls=[],ctx={telegramId:123,accessPageEpoch:1,isPaused:false,isMember:false,
  loadProfile:async()=>{},openAccessPage:()=>calls.push('plans'),switchView:id=>calls.push(id)};
 vm.runInNewContext(page.slice(page.indexOf('async function retryFilmAccess('),page.indexOf('function accessLinksErrorHtml(')),ctx);
 const button={isConnected:true,closest:()=>true};
 const retry=ctx.retryFilmAccess(button);ctx.accessPageEpoch++;await retry;
 assert.equal(button.disabled,false);assert.deepEqual(calls,[]);
 ctx.isMember=true;await ctx.retryFilmAccess(button);assert.deepEqual(calls,['portal']);
 ctx.isMember=false;await ctx.retryFilmAccess(button);assert.deepEqual(calls,['portal','plans']);
});
