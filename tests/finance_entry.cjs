const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('async function openFinanceEntry('),html.indexOf('/* Вход по диплинку `startapp=card`'));
function fixture(){
 const nodes=new Map();const make=()=>({style:{},children:[],textContent:'',classList:{s:new Set(),add(x){this.s.add(x)},remove(x){this.s.delete(x)},contains(x){return this.s.has(x)}},replaceChildren(){this.children=[]},append(...x){this.children.push(...x)}});
 const calls=[];
 const c={financeProfile:null,financeEntrySerial:0,telegramId:123,document:{getElementById(id){if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)},createElement:make},hideSplash(){},waitProfile:async()=>{},loadProfile:async()=>{},loadSubStatus:async()=>calls.push('status'),closeSubManage(){c.financeEntrySerial++;nodes.get('sub-manage-overlay').classList.remove('open')},openCardChange:()=>calls.push('card')};
 vm.createContext(c);vm.runInContext(source,c);return {c,calls,nodes};
}
test('slow profile does not become a paywall after four seconds',async()=>{const {c,calls}=fixture();let finish;c.waitProfile=ms=>{assert.equal(ms,55000);return new Promise(r=>finish=r)};const work=c.openFinanceEntry('card');await Promise.resolve();assert.deepEqual(calls,[]);c.financeProfile={id:'123',member:true};finish();await work;assert.deepEqual(calls,['card']);});
test('unconfirmed and missing identity have no payment action',async()=>{for(const id of [null,123]){const {c,calls,nodes}=fixture();c.telegramId=id;await c.openFinanceEntry('card');assert.deepEqual(calls,[]);assert.match(nodes.get('sub-manage-body').children[0].textContent,/Повторно оплачивать.*не нужно/);}});
test('confirmed guest or paused member goes to server subscription status',async()=>{for(const profile of [{member:false},{member:true,paused:true}]){const {c,calls}=fixture();c.financeProfile={id:'123',...profile};await c.openFinanceEntry('card');assert.deepEqual(calls,['status']);}});
test('different identity cannot reuse a profile',async()=>{const {c,calls}=fixture();c.financeProfile={id:'999',member:true};await c.openFinanceEntry('card');assert.deepEqual(calls,[]);});
test('closed dialog is not reopened by late profile',async()=>{const {c,calls}=fixture();let finish;c.waitProfile=()=>new Promise(r=>finish=r);const work=c.openFinanceEntry('card');c.closeSubManage();c.financeProfile={id:'123',member:true};finish();await work;assert.deepEqual(calls,[]);});
test('explicit retry reads profile once, never writes subscription',async()=>{const {c,calls}=fixture();let reads=0;c.loadProfile=async()=>{reads++;c.financeProfile={id:'123',member:true}};await c.openFinanceEntry('card',true);assert.equal(reads,1);assert.deepEqual(calls,['card']);});
test('subscription link uses server status and does not start card change',async()=>{const {c,calls}=fixture();c.financeProfile={id:'123',member:true};await c.openFinanceEntry('subscription');assert.deepEqual(calls,['status']);});
test('financial URLs bypass generic guest conversion; unrelated URLs stay unchanged',()=>{assert.match(html,/if \(\['card','karta','subscription'\]\.includes\(param\)\)\{openFinanceEntry\(param\);return true;\}/);assert.match(html,/if \(!route.guests && !isMember\)\{ openPaywall\(\); return; \}/);});
