const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('let pauseMutationBusy = false;'),html.indexOf('function closeSubManage(){'));
function fixture(){const calls=[],c={subStatus:{pause_revision:'snapshot-1'},telegramId:77,API_URL:'https://test',showToast(){},loadSubStatus:async()=>{},loadProfile(){},apiRequest:async(u,o)=>{calls.push(JSON.parse(o.body));return {}}};vm.createContext(c);vm.runInContext(source,c);return {c,calls};}
test('double click uses one request with confirmed snapshot',async()=>{const {c,calls}=fixture();let done;c.apiRequest=async(u,o)=>{calls.push(JSON.parse(o.body));await new Promise(r=>done=r);return {}};const a=c.extendPause(1);await c.extendPause(1);assert.equal(calls.length,1);assert.equal(calls[0].expected_revision,'snapshot-1');done();await a;});
test('retry after network error keeps same snapshot',async()=>{const {c,calls}=fixture();c.apiRequest=async(u,o)=>{calls.push(JSON.parse(o.body));throw new Error('timeout')};await c.extendPause(1);await c.extendPause(1);assert.equal(calls.length,2);assert.equal(calls[0].expected_revision,calls[1].expected_revision);});
test('missing subscription snapshot does not mutate',async()=>{const {c,calls}=fixture();c.subStatus=null;await c.extendPause(1);assert.equal(calls.length,0);});
test('all inline scripts remain parseable',()=>{for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)){if(m[1].trim())new vm.Script(m[1]);}});
