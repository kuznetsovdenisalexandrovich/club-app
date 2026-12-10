const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const html=fs.readFileSync('index.html','utf8');
const helpers=html.slice(html.indexOf('// Public film confirmation is local.'),html.indexOf('function legalEvent('));
function env({fail=false,blocked=false}={}){
 const saved=new Map(),events={},calls=[];
 const c={Map,Date,JSON,String,URLSearchParams,navigator:{onLine:true},auth:{platform:'tg',launch:'user='+encodeURIComponent(JSON.stringify({id:42}))},
 localStorage:{getItem:k=>{if(blocked)throw Error('disabled');return saved.get(k)},setItem:(k,v)=>{if(blocked)throw Error('disabled');saved.set(k,v)},removeItem:k=>saved.delete(k)},
 window:{addEventListener:(k,v)=>events[k]=v},legalInitialAuth:()=>c.auth,legalRequest:async body=>{calls.push(body);if(fail)throw Error('offline');return {data:true}}};
 vm.createContext(c);vm.runInContext(helpers,c);
 return {c,calls,saved,events};
}
const accept=c=>vm.runInContext("filmStoreChoice({version:filmConsentVersion,accepted:true,at:1,pending:true})",c);
test('opening has no acceptance; explicit click stores only a versioned local choice',()=>{const {c,saved}=env();assert.equal(c.filmLocalChoice(),null);accept(c);assert(c.filmLocalChoice().accepted);assert(![...saved.values()].join('').includes('launch'));});
test('blocked storage retains explicit choice for current tab',()=>{const {c}=env({blocked:true});accept(c);assert(c.filmLocalChoice().accepted);});
test('local choice is scoped to platform and account',()=>{const {c}=env();accept(c);c.auth={platform:'tg',launch:'user='+encodeURIComponent('{"id":43}')};assert.equal(c.filmLocalChoice(),null);c.auth={platform:'vk',launch:'vk_user_id=42'};assert.equal(c.filmLocalChoice(),null);});
test('corrupt identity cannot persist or sync choice for another account',async()=>{const {c,calls,saved}=env();c.auth={platform:'tg',launch:'broken'};accept(c);assert(c.filmLocalChoice());await c.filmSyncChoice();assert.equal(calls.length,0);assert.equal(saved.size,0);});
test('sync writes data only, once, and acknowledges confirmed success',async()=>{const {c,calls}=env();accept(c);await c.filmSyncChoice();await c.filmSyncChoice();assert.equal(calls.length,1);assert.deepEqual(JSON.parse(JSON.stringify(calls[0])),{purpose:'data',enabled:true,version:'2026-11-15-v1',data_only:true});assert.equal(c.filmLocalChoice().pending,false);});
test('network failure retains local permission and bounds event retries',async()=>{const {c,calls}=env({fail:true});accept(c);for(let i=0;i<8;i++)await c.filmSyncChoice();assert(c.filmLocalChoice().accepted);assert(c.filmLocalChoice().pending);assert.equal(calls.length,3);});
test('offline click requires no request; online event flushes receipt',async()=>{const {c,calls,events}=env();c.navigator.onLine=false;accept(c);await c.filmSyncChoice();assert.equal(calls.length,0);c.navigator.onLine=true;events.online();await new Promise(r=>setImmediate(r));assert.equal(calls.length,1);});
test('clearing choice stops further sync and late result cannot restore it',async()=>{const {c}=env();let finish;c.legalRequest=()=>new Promise(r=>finish=r);accept(c);const pending=c.filmSyncChoice();c.filmClearChoice();finish({data:true});await pending;assert.equal(c.filmLocalChoice(),null);});
test('film branch renders active UI and returns before any server read',()=>{const code=html.slice(html.indexOf('async function legalOpen('),html.indexOf('// Data-only gate.'));assert(code.indexOf("if(kind==='film'){legalChecking=false;")<code.indexOf('await legalRequest()'));assert(!html.includes('watch.disabled=busy||!state'));const accept=html.slice(html.indexOf('function legalAcceptFilm(){'),html.indexOf('async function legalRejectFilm()'));assert(!accept.includes('await'));assert(accept.indexOf('if(next)next()')<accept.indexOf('void filmSyncChoice()'));});
