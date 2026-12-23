const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('nonrf/controller.js','utf8');
function setup(){let shows=0,calls=0;const listeners=new Set();const element=()=>({style:{},append(){},remove(){}});const d={hidden:false,body:{append(){},classList:{add(){},remove(){}}},createElement:element,addEventListener:(name,f)=>listeners.add(f),removeEventListener:(name,f)=>listeners.delete(f)};const w={fetch:()=>{calls++;return Promise.resolve({})},ClubConnectionHelp:{create:()=>({show(){shows++},close(){}})}};vm.runInNewContext(source,{window:w,document:d,sessionStorage:{getItem:()=>null},URL,location:{href:'https://example.test'},AbortController,setTimeout,clearTimeout});return{w,d,listeners,get shows(){return shows},get calls(){return calls},resume(){d.hidden=false;for(const f of [...listeners])f()}}}
test('terminal background failure opens help once on return, without requests',()=>{let s=setup();s.d.hidden=true;s.w.ClubNonrf.show({name:'TypeError'});s.w.ClubNonrf.show({name:'AbortError'});assert.equal(s.shows,0);assert.equal(s.listeners.size,1);s.resume();s.resume();assert.equal(s.shows,1);assert.equal(s.calls,0);assert.equal(s.listeners.size,0)});
test('successful profile cancels deferred failure',()=>{let s=setup();s.d.hidden=true;s.w.ClubNonrf.show({name:'TypeError'});s.w.ClubNonrf.close();s.resume();assert.equal(s.shows,0);assert.equal(s.listeners.size,0)});
test('HTTP errors do not become network help; visible failures still work',()=>{let s=setup();s.w.ClubNonrf.show({name:'Error',status:403});assert.equal(s.shows,0);s.w.ClubNonrf.show({name:'TypeError'});assert.equal(s.shows,1)});
test('ordinary fetch remains unchanged with no extra network',async()=>{let s=setup();await s.w.fetch('https://example.test');assert.equal(s.calls,1);assert.equal(s.shows,0)});
test('inline controller is the tested source',()=>assert(fs.readFileSync('index.html','utf8').includes(source.trim())));
test('connection help lets a member retry without choosing a region or changing routes',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const start=html.indexOf('(function(global){',html.indexOf('/* Connection help after terminal transport failure.'));
 const code=html.slice(start,html.indexOf('})(window);',start)+'})(window);'.length);
 const window={};vm.runInNewContext(code,{window});
 const node=()=>({children:[],dataset:{},querySelectorAll(){return this.children.filter(n=>n.onclick)},setAttribute(){},append(...nodes){this.children.push(...nodes)},appendChild(n){this.append(n)},replaceChildren(...nodes){this.children=nodes}});
 const host={...node(),ownerDocument:{createElement:node,visibilityState:'visible'}};
 let reloads=0,bot=0,closed=0;
 const panel=window.ClubConnectionHelp.create(host,{reload:()=>reloads++,onVideo:()=>bot++,dismiss:()=>closed++});
 panel.show('network');
 const box=host.children[0],primary=()=>box.children.find(el=>el.className==='ch-primary');
 assert.equal(primary().textContent,'Обновить страницу');
 assert.deepEqual([reloads,bot,closed],[0,0,0]);primary().onclick();
 assert.deepEqual([reloads,bot,closed],[1,0,0]);
 panel.close();panel.show('network');
 assert.deepEqual(box.querySelectorAll('button').map(el=>el.textContent),['Обновить страницу','Продолжить в боте','Закрыть']);
 box.children.find(el=>el.textContent==='Продолжить в боте').onclick();
 box.children.find(el=>el.textContent==='Закрыть').onclick();
 assert.deepEqual([reloads,bot,closed],[1,1,1]);
});
