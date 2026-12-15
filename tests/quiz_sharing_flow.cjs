const fs=require('fs'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');const root=require('path').join(__dirname,'..');const code=fs.readFileSync(process.env.QUIZ_SOURCE||root+'/knowledge-quizzes.js','utf8');
function deferred(){let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j});return{promise,resolve,reject}}
function env(){const sent=[],toasts=[];let previews=0;const c={window:{addEventListener(){}},localStorage:{getItem:()=>''},document:{documentElement:{removeAttribute(){}},getElementById:id=>id==='kq-panel'?{hidden:false}:{classList:{contains:()=>true}}},isInsideVk:()=>false,telegramId:123,gameShareBusy:false,showToast:x=>toasts.push(x),API_URL:'https://test',AbortController,File:class{constructor(a,n,o){this.name=n}},setTimeout,clearTimeout};vm.createContext(c);vm.runInContext(code,c);vm.runInContext("kqQuiz={id:'one',title:'One',result_attempt_id:'result-one'}",c);c.kqSession=async()=>{};c.kqAPI=async(p,b)=>{sent.push({p,b});return{id:'share-one',url:'https://test/result'}};c.kqWebResultShare=()=>previews++;return{c,sent,toasts,previews:()=>previews,run:s=>vm.runInContext(s,c)}}
test('leaving during session prevents share for a different quiz',async()=>{const e=env(),d=deferred();e.c.kqSession=()=>d.promise;const p=e.c.kqShare(true);e.c.kqLeave();e.run("kqQuiz={id:'two',title:'Two'}");d.resolve();await p;assert.equal(e.sent.length,0);assert.equal(e.c.gameShareBusy,false)});
test('leaving after share preparation prevents bot send',async()=>{const e=env(),d=deferred();e.c.kqAPI=async(p,b)=>{e.sent.push({p,b});return d.promise};const p=e.c.kqShare(true);await new Promise(r=>setImmediate(r));e.c.kqLeave();d.resolve({id:'share-one'});await p;assert.equal(e.sent.length,1);assert.equal(e.toasts.length,0)});
test('late web image does not reopen preview after leaving',async()=>{const e=env(),d=deferred();e.c.telegramId=null;e.c.fetch=async()=>({ok:true,blob:()=>d.promise});const p=e.c.kqShare(true);await new Promise(r=>setImmediate(r));e.c.kqLeave();d.resolve('image');await p;assert.equal(e.previews(),0)});
test('image deadline releases lock and allows retry',async()=>{const e=env();e.c.telegramId=null;e.c.setTimeout=f=>setTimeout(f,5);e.c.fetch=(u,o)=>new Promise((r,reject)=>o.signal.addEventListener('abort',()=>reject(Object.assign(Error('aborted'),{name:'AbortError'}))));await e.c.kqShare(true);assert.equal(e.c.gameShareBusy,false);assert.equal(e.toasts.length,1);e.c.fetch=async()=>({ok:true,blob:async()=>new Blob(['image'])});await e.c.kqShare(true);assert.equal(e.previews(),1)});
test('web result keeps the personal link when card download fails',async()=>{
 const e=env();e.c.telegramId=null;
 e.c.kqAPI=async()=>({id:'share',url:'https://test/quiz',caption:'Result https://test/quiz'});
 e.c.fetch=async()=>{throw Error('offline')};
 await e.c.kqShare(true);
 assert.equal(e.previews(),1);assert.equal(e.c.gameShareFile,null);
 assert.equal(e.c.gameShareData.caption,'Result https://test/quiz');assert.equal(e.c.gameShareBusy,false);
});
test('web cancellation never copies the invitation or opens a fallback',async()=>{
 const e=env();e.c.telegramId=null;let copies=0;
 e.c.navigator={share:async()=>{throw Object.assign(Error(),{name:'AbortError'})},clipboard:{writeText:async()=>copies++}};
 await e.c.kqShare();assert.equal(copies,0);assert.equal(e.previews(),0);assert.deepEqual(e.toasts,[]);
});
test('blocked clipboard keeps the exact quiz URL available without a previous card',async()=>{
 const e=env();e.c.telegramId=null;e.c.gameShareFile={};e.c.navigator={};
 await e.c.kqShare();assert.equal(e.previews(),1);
 assert.equal(e.c.gameShareFile,null);assert.equal(e.c.gameShareData.caption,'https://test/result');
 assert.deepEqual(e.toasts,[]);
});
test('late clipboard denial after closing a result does not select a different text',async()=>{
 const e=env(),d=deferred();let field={value:'result'};
 e.c.document.querySelector=()=>field;e.c.navigator={clipboard:{writeText:()=>d.promise}};
 const pending=e.c.kqCopyResult();field={value:'another'};d.reject(Error('denied'));
 await pending;assert.deepEqual(e.toasts,[]);
});
test('anonymous game entry resolves on guest confirmation without unblocking member profiles',async()=>{
 const token='c'.repeat(24),opened=[],profile=deferred();
 const c={isInsideVk:()=>false,telegramId:null,currentPlatform:()=>'',appStartParam:()=>'play_'+token,waitProfile:()=>profile.promise,
  apiRequest:async()=>({kind:'quiz',game_key:'one'}),API_URL:'test',localStorage:{setItem(){}},
  document:{getElementById:()=>({style:{display:'block'}})},switchView(){},kqOpen:id=>opened.push(id),showToast:assert.fail};
 vm.runInNewContext(fs.readFileSync(root+'/game-sharing.js','utf8'),c);
 const first=c.openGameInvitation(token);await new Promise(r=>setImmediate(r));assert.equal(opened.length,0);
 vm.runInContext('gameGuestReady()',c);await first;assert.deepEqual(opened,['one']);
 c.telegramId=99;
 const second=c.openGameInvitation(token);await new Promise(r=>setImmediate(r));assert.equal(opened.length,1);
 profile.resolve();await second;assert.equal(opened.length,2);
});
