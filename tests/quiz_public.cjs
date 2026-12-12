const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../knowledge-quizzes.js'),'utf8');
function env(api,token='old'){
 const storage=new Map([['club_quiz_guest_v1',token]]),calls=[];
 const c={telegramId:null,API_URL:'https://test',window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},apiRequest:async(u,o)=>{calls.push({u,o});return api(u,o)}};
 vm.createContext(c);vm.runInContext(code,c);return {c,calls,storage};
}
test('expired token replaced once; network errors preserve token',async()=>{
 let n=0;const e=env(async()=>{if(!n++)throw Object.assign(Error('expired'),{status:401});return {token:'new',authenticated:false}});
 await e.c.kqSession();assert.equal(e.calls.length,2);assert.equal(JSON.parse(e.calls[1].o.body).token,'');assert.equal(e.storage.get('club_quiz_guest_v1'),'new');
 const offline=env(async()=>{throw Error('offline')});await assert.rejects(offline.c.kqSession());assert.equal(offline.calls.length,1);assert.equal(offline.storage.get('club_quiz_guest_v1'),'old');
});
test('cached authenticated session still consumes a newly opened invitation',async()=>{
 const e=env(async u=>u.endsWith('/session')?{token:'new',authenticated:true}:{ok:true});e.c.telegramId=77;
 await e.c.kqSession();e.storage.set('club_quiz_invite_pending','invite');await e.c.kqSession();
 assert.equal(e.calls.filter(c=>c.u.endsWith('/session')).length,1);assert(e.calls[1].u.endsWith('/visit/invite'));await new Promise(setImmediate);assert(!e.storage.has('club_quiz_invite_pending'));
});
test('guest visit retained, login claims original guest session',async()=>{
 const e=env(async u=>u.endsWith('/session')?{token:'same',authenticated:!!e.c.telegramId}:{ok:true});e.storage.set('club_quiz_invite_pending','invite');
 await e.c.kqSession();assert(e.storage.has('club_quiz_invite_pending'));e.c.telegramId=77;await e.c.kqSession();
 assert.equal(JSON.parse(e.calls[1].o.body).token,'same');assert(!e.storage.has('club_quiz_invite_pending'));
});
test('a pending visit neither blocks quiz data nor consumes a newer invitation',async()=>{
 let finish;const pending=new Promise(r=>finish=r);
 const e=env(async u=>u.endsWith('/session')?{token:'new',authenticated:true}:u.includes('/visit/')?pending:{quizzes:[]});
 e.c.telegramId=77;e.storage.set('club_quiz_invite_pending','first');
 let loaded=false;
 const load=e.c.kqAPI('').then(()=>loaded=true);
 await new Promise(setImmediate);
 assert(loaded);await load;await e.c.kqSession();
 assert.equal(e.calls.filter(x=>x.u.includes('/visit/')).length,1);
 e.storage.set('club_quiz_invite_pending','second');finish({ok:true});
 await new Promise(setImmediate);assert.equal(e.storage.get('club_quiz_invite_pending'),'second');
});
test('failed visit is retained without retrying on each answer',async()=>{
 const e=env(async u=>u.endsWith('/session')?{token:'new',authenticated:true}:{ok:false});
 e.c.telegramId=77;e.storage.set('club_quiz_invite_pending','first');
 await e.c.kqSession();await new Promise(setImmediate);await e.c.kqSession();
 assert.equal(e.storage.get('club_quiz_invite_pending'),'first');
 assert.equal(e.calls.filter(x=>x.u.includes('/visit/')).length,1);
});
test('direct quiz entry skips a second catalogue and ignores stale home results',async()=>{
 const e=env(async()=>({}));let finish;
 e.c.kqPanel=()=>({hidden:true});e.c.kqDots=()=>{};
 e.c.kqAPI=()=>new Promise(r=>finish=r);
 const old=e.c.kqLoad();
 vm.runInContext('kqViewEpoch++;kqCatalog={fresh:true}',e.c);
 finish({fresh:false});await old;
 e.c.kqPanel=()=>({hidden:false});let count=0;e.c.kqAPI=async()=>{count++;return{}};
 assert.equal((await e.c.kqLoad()).fresh,true);assert.equal(count,0);
});
