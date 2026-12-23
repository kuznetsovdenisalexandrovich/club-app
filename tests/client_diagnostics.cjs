const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('client-diagnostics.js','utf8');
function setup({down=false,view=false}={}){
 const calls=[],timers=new Map(),events={};let id=0;
 const w={location:{search:view?'?view=123':''},navigator:{onLine:true},AbortController,URLSearchParams,
 fetch:async(url,options)=>{calls.push({url,options});if(down||!url.includes('railway.app'))throw Error('PRIVATE URL TOKEN');return {ok:true,status:200,text:async()=> '{}'};},
 addEventListener:(key,fn)=>events[key]=fn};
 Object.assign(w,{window:w,document:{hidden:false},setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id)});
 vm.runInNewContext(source,w);
 return {w,calls,events,timers,async flush(){const item=[...timers].find(([k,t])=>t.ms===400);if(item){timers.delete(item[0]);item[1].fn();}for(let i=0;i<20;i++)await Promise.resolve();}};
}
const attempt='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
test('external resource failures have fixed distinct names without media IDs or secrets',()=>{
 const s=setup(),reports=[];s.w.URL=URL;s.w.location.href='https://example.test/';s.w.__reportError=(...args)=>reports.push(args);
 const urls=['https://play.boomstream.com/assets/javascripts/biframesdk.js?v=SECRET','https://play.boomstream.com/PRIVATE/config.jsonp?secret=SECRET','https://player.kinescope.io/latest/iframe.player.js?token=SECRET','https://example.test/vendor/hls-1.7.3.min.js?token=SECRET'];
 for(const url of [...urls,...urls])s.events.error({target:{tagName:'SCRIPT',src:url}});
 assert.equal(reports.length,4);
 for(const label of ['boomstream_sdk','boomstream_config','kinescope_sdk','hls_js'])assert(reports.some(r=>r[0].endsWith(label)));
 assert(!JSON.stringify(reports).match(/SECRET|PRIVATE|https:/));
});
test('independent channel records failed RF probes without identity or raw errors',async()=>{
 const s=setup(),d=s.w.ClubClientDiagnostics;d.bind(attempt);
 d.emit({attempt,kind:'startup',event:'ready',launch:'secret',url:'secret',peer:123});await s.flush();
 assert.equal(s.calls.length,1);assert(s.calls[0].url.includes('railway.app'));
 d.probe();d.probe();for(let i=0;i<20;i++)await Promise.resolve();await s.flush();
 const batches=s.calls.filter(c=>c.options.method==='POST').map(c=>JSON.parse(c.options.body));
 const facts=batches.flatMap(b=>b.records);assert.equal(facts.filter(x=>x.kind==='probe').length,3);
 assert(facts.some(x=>x.route==='selectel_bot'&&x.outcome==='network'));
 assert(facts.some(x=>x.route==='railway'&&x.outcome==='ok'));
 assert(!JSON.stringify(facts).includes('secret'));assert(!JSON.stringify(facts).includes('PRIVATE'));
 assert(s.calls.every(c=>c.options.credentials==='omit'));
});
test('healthy path does not probe; queue, sends and failure retries are bounded',async()=>{
 const s=setup({down:true}),d=s.w.ClubClientDiagnostics;d.bind(attempt);
 for(let i=0;i<200;i++){d.emit({attempt,kind:'startup',event:'ready'});await s.flush();}
 for(let i=0;i<200;i++){s.events.online();await s.flush();}
 assert(s.calls.length<=12);assert(s.calls.every(c=>c.url.endsWith('/client-diagnostics')));
 assert(s.calls.every(c=>JSON.parse(c.options.body).records.length<=12));
});
test('JS evidence strips exception message, stack and URL; preview emits nothing',async()=>{
 const s=setup();s.w.ClubClientDiagnostics.bind(attempt);
 s.events.error({target:s.w,error:{name:'TypeError',message:'PRIVATE',stack:'PRIVATE'},filename:'PRIVATE',lineno:123,colno:4});await s.flush();
 const f=JSON.parse(s.calls[0].options.body).records[0];assert.equal(f.error,'TypeError');assert.equal(f.line,123);assert(!JSON.stringify(f).includes('PRIVATE'));
 const v=setup({view:true});v.w.ClubClientDiagnostics.bind(attempt);v.w.ClubClientDiagnostics.emit({attempt,kind:'startup',event:'ready'});v.w.ClubClientDiagnostics.probe();await v.flush();assert.equal(v.calls.length,0);
});
test('inline module exactly matches canonical source',()=>assert(fs.readFileSync('index.html','utf8').includes(source.trim())));
test('early build is used and resource reports never leak signed URLs',async()=>{
 const s=setup();s.w.CLUB_BUILD_ID='app-v680';s.w.URL=URL;s.w.location.href='https://example.test/';const d=s.w.ClubClientDiagnostics;d.bind(attempt);
 s.events.error({target:{tagName:'SCRIPT',src:'https://cdn.test/film-player.js?token=SECRET'}});
 const reports=[];s.w.__reportError=(...args)=>reports.push(args);d.reportResources();
 assert.equal(reports.length,1);assert(reports[0][0].includes('film-player.js'));assert(!JSON.stringify(reports).includes('SECRET'));
 s.events.error({target:{tagName:'SCRIPT',src:'https://cdn.test/film-player.js?token=SECRET'}});assert.equal(reports.length,1);
 await s.flush();assert.equal(JSON.parse(s.calls[0].options.body).records[0].build,'app-v680');
});
test('failed telemetry schedules bounded retry without requiring another user event',async()=>{
 const s=setup({down:true}),d=s.w.ClubClientDiagnostics;d.bind(attempt);d.emit({attempt,kind:'startup',event:'closed'});await s.flush();
 for(let i=0;i<20;i++){const t=[...s.timers].find(([k,v])=>v.ms===2000);if(!t)break;s.timers.delete(t[0]);t[1].fn();for(let j=0;j<20;j++)await Promise.resolve();}
 assert.equal(s.calls.length,12);assert(![...s.timers.values()].some(x=>x.ms===2000));
});
test('resource metadata survives before main code, strips URL secrets, distinguishes HTTP from unknown',async()=>{
 const s=setup();s.w.URL=URL;s.w.location.href='https://example.test/club-app/';s.w.ClubClientDiagnostics.bind(attempt);
 s.w.performance={getEntriesByName:()=>[{responseStatus:404,duration:123}]};
 s.events.error({target:{tagName:'SCRIPT',src:'https://example.test/club-app/film-player.js?token=SECRET#PRIVATE'}});
 const snapshot=s.w.ClubClientDiagnostics.resources();assert.equal(snapshot[0].asset,'film-player.js');assert.equal(snapshot[0].http,404);assert.equal(snapshot[0].cause,'http');assert.equal(snapshot[0].type,'script');
 s.w.performance={getEntriesByName:()=>[]};s.w.navigator.onLine=false;
 s.events.error({target:{tagName:'IMG',src:'https://private.invalid/signed-SECRET.png?signature=PRIVATE'}});
 const x=s.w.ClubClientDiagnostics.resources()[1];assert.equal(x.asset,'other_img');assert.equal(x.cause,'browser_unknown');assert.equal(x.online,false);
 await s.flush();const bodies=JSON.stringify(s.calls.map(c=>JSON.parse(c.options.body)));assert(!/SECRET|PRIVATE|private.invalid/.test(bodies));assert(bodies.includes('film-player.js'));assert(bodies.includes('browser_unknown'));
});
test('media error records browser code without inventing HTTP or a network diagnosis',()=>{
 const s=setup();s.w.URL=URL;s.w.location.href='https://example.test/';s.w.ClubClientDiagnostics.bind(attempt);
 s.events.error({target:{tagName:'VIDEO',src:'https://media.invalid/secret?key=PRIVATE',error:{code:3}}});
 const x=s.w.ClubClientDiagnostics.resources()[0];assert.equal(x.media_code,3);assert.equal(x.cause,'media_decode');assert.equal(x.http,0);assert(!JSON.stringify(x).includes('PRIVATE'));
});

test('empty image src is identified before browser resolves it to the HTML page',()=>{
 const s=setup(),reports=[];s.w.URL=URL;s.w.location.href='https://example.test/';s.w.__reportError=(...a)=>reports.push(a);s.w.ClubClientDiagnostics.bind(attempt);
 s.events.error({target:{tagName:'IMG',src:'https://example.test/',getAttribute:k=>k==='src'?'':null}});
 const r=s.w.ClubClientDiagnostics.resources()[0];assert.equal(r.asset,'empty_source');assert.equal(r.cause,'empty_source');
 assert(reports[0][1].includes('attempt='+attempt));assert(reports[0][1].includes('cause=empty_source'));assert(!reports[0][1].includes('https:'));
});
test('hidden stream placeholder never requests the HTML document as an image',()=>{
 const html=fs.readFileSync('index.html','utf8');assert(html.includes('<img id="stream-hero-img" alt="">'));assert(!html.includes("document.getElementById('stream-hero-img').src = ''"));
});
for(const tagName of ['IMG','VIDEO','AUDIO'])test(tagName+' alert waits only for the path digest, never exposes host or credentials',async()=>{
 const s=setup(),reports=[];let finish;
 Object.assign(s.w,{URL,TextEncoder,crypto:{subtle:{digest:(algo,bytes)=>{
  assert.equal(new TextDecoder().decode(bytes),'https://private.invalid/photo.jpg');
  return new Promise(r=>finish=r);
 }}},__reportError:(...args)=>reports.push(args)});
 s.w.location.href='https://app.test/';
 s.events.error({target:{tagName,src:'https://private.invalid/photo.jpg?user=SECRET'}});
 assert.equal(reports.length,0);
 finish(new Uint8Array(32).fill(28).buffer);await new Promise(setImmediate);
 assert.equal(reports.length,1);assert(reports[0][1].includes('resource_key='+'1c'.repeat(32)));
 assert(!JSON.stringify(reports).match(/private|SECRET|photo.jpg/));
});
test('stalled digest never loses or duplicates the technical alert',async()=>{
 const s=setup(),reports=[];let finish;
 Object.assign(s.w,{URL,TextEncoder,crypto:{subtle:{digest:()=>new Promise(r=>finish=r)}},__reportError:(...args)=>reports.push(args)});
 s.w.location.href='https://app.test/';
 s.events.error({target:{tagName:'IMG',src:'https://private.invalid/photo.jpg'}});
 [...s.timers.values()].find(t=>t.ms===300).fn();assert.equal(reports.length,1);
 finish(new ArrayBuffer(32));await new Promise(setImmediate);assert.equal(reports.length,1);
});
test('extension rejections consume no JS diagnostic slots, unknown and app errors still do',async()=>{
 const s=setup();s.w.ClubClientDiagnostics.bind(attempt);
 const target=vm.runInContext('window',s.w);
 const stack='Error: failed\n    at Object.connect (chrome-extension://fixture/scripts/inpage.js:9:5361)';
 s.events.unhandledrejection({target,reason:{stack}});
 s.events.error({target,filename:'moz-extension://fixture/script.js',error:{stack:'connect@moz-extension://fixture/script.js:1:2'}});
 await s.flush();assert.equal(s.calls.length,0);
 s.events.unhandledrejection({reason:{stack:stack+'\n    at start (index.html:2:1)'}});
 s.events.error({target,error:{name:'ReferenceError'}});
 await s.flush();
 assert.deepEqual(s.calls.flatMap(c=>JSON.parse(c.options.body).records.map(r=>r.event)),['rejection','error']);
});
test('a story transport error is retained, only a terminal failure alerts, unrelated video still reports',()=>{
 const s=setup(),reports=[];s.w.URL=URL;s.w.location.href='https://example.test/';s.w.__reportError=(...args)=>reports.push(args);
 const video={tagName:'VIDEO',clubStoryPlayback:true,src:'https://media.test/PRIVATE.mp4?token=SECRET',error:{code:4}};
 s.events.error({target:video});
 assert.equal(s.w.ClubClientDiagnostics.resources()[0].cause,'media_unsupported');
 assert.equal(reports.length,0);
 s.events.error({target:{...video,clubStoryPlayback:false}});
 assert.equal(reports.length,1);assert.match(reports[0][0],/other_video/);
 const mirror={...video,src:'https://reserve.test/PRIVATE.mp4?token=SECRET'};
 s.events.error({target:mirror});
 s.w.ClubClientDiagnostics.storyFailed(mirror,9);
 s.w.ClubClientDiagnostics.storyFailed(mirror,9);
 assert.equal(reports.length,2);
 assert.match(reports[1][1],/story=9/);assert.match(reports[1][1],/cause=media_unsupported/);
 assert(!/PRIVATE|SECRET|reserve.test/.test(JSON.stringify(reports)));
});

test('digest keeps first failure evidence and alerts once on mirror failure without swallowing other images',()=>{
 const s=setup(),reports=[];s.w.URL=URL;s.w.location.href='https://example.test/';s.w.__reportError=(...args)=>reports.push(args);
 const fail=stage=>s.events.error({target:{tagName:'IMG',dataset:{dgsCover:stage},src:stage==='local'?'images/digest/issue-2-cover.jpg':'https://example.invalid/SECRET.jpg'}});
 fail('local');fail('local');
 assert.equal(reports.length,0);assert.equal(s.w.ClubClientDiagnostics.resources().length,1);
 fail(undefined);assert.equal(reports.length,1);assert.match(reports[0][0],/other_img/);
 fail('mirror');fail('mirror');
 assert.equal(reports.length,2);assert.match(reports[1][0],/обложка дайджеста №2/);
 assert.equal(reports[1][2],'resource_load');assert.ok(!JSON.stringify(reports).includes('SECRET'));
});
test('video incident keeps the content category but never sends the meeting link',()=>{
 const s=setup(),reports=[];s.w.URL=URL;s.w.location.href='https://example.test/';s.w.__reportError=(...args)=>reports.push(args);
 s.events.error({target:{tagName:'VIDEO',src:'https://reserve.test/media/meeting-hls/PRIVATE/master.m3u8?signature=SECRET',error:{code:4}}});
 assert.equal(reports.length,1);assert.match(reports[0][1],/media_kind=meeting/);
 assert(!/PRIVATE|SECRET|reserve.test/.test(JSON.stringify(reports)));
});
test('story watchdog names its stage and route without inventing an HTTP status',()=>{
 const s=setup(),reports=[];s.w.URL=URL;s.w.location.href='https://example.test/';s.w.__reportError=(...args)=>reports.push(args);
 s.w.ClubClientDiagnostics.storyFailed({tagName:'VIDEO',clubStoryPlayback:true,clubStoryFailure:'reserve_startup',src:'https://test.invalid/test.mp4?token=SECRET'},5);
 assert.equal(reports.length,1);const text=reports[0][1];
 assert.match(text,/story=5; story_failure=reserve_startup/);
 assert.match(text,/cause=progress_timeout; http=0/);assert.doesNotMatch(text,/SECRET|test\.invalid/);
});
