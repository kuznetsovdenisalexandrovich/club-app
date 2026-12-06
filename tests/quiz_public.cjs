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
 assert.equal(e.calls.filter(c=>c.u.endsWith('/session')).length,1);assert(e.calls[1].u.endsWith('/visit/invite'));assert(!e.storage.has('club_quiz_invite_pending'));
});
test('guest visit retained, login claims original guest session',async()=>{
 const e=env(async u=>u.endsWith('/session')?{token:'same',authenticated:!!e.c.telegramId}:{ok:true});e.storage.set('club_quiz_invite_pending','invite');
 await e.c.kqSession();assert(e.storage.has('club_quiz_invite_pending'));e.c.telegramId=77;await e.c.kqSession();
 assert.equal(JSON.parse(e.calls[1].o.body).token,'same');assert(!e.storage.has('club_quiz_invite_pending'));
});
