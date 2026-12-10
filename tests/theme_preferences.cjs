const fs=require('fs'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const code=html.match(/<script id="club-theme-controller">([\s\S]*?)<\/script>/)[1];
function setup({saved=null,dark=false,tg=null,blocked=false}={}){
 const store=new Map(saved===null?[]:[['club_app_theme',saved]]),events={},docEvents={},hostEvents={},writes=[];
 const media={matches:dark,addEventListener:(k,fn)=>media.change=fn};
 const document={documentElement:{dataset:{},style:{}},hidden:false,addEventListener:(k,f)=>docEvents[k]=f};
 if(tg){tg.onEvent=(k,f)=>hostEvents[k]=f;tg.offEvent=()=>{};}
 const c={document,CustomEvent:class{constructor(type){this.type=type;}},localStorage:{getItem:k=>{if(blocked)throw Error('denied');return store.get(k)},setItem:(k,v)=>{if(blocked)throw Error('denied');writes.push(v);store.set(k,v)}},matchMedia:()=>media,Telegram:tg?{WebApp:tg}:undefined,dispatchEvent:e=>events[e.type]?.()};c.window=c;vm.createContext(c);vm.runInContext(code,c);
 return {c,store,writes,media,hostEvents,docEvents,theme:()=>document.documentElement.dataset.theme};
}
test('new web user follows system without persisting an inferred choice',()=>{const x=setup({dark:true});assert.equal(x.theme(),'dark');assert.equal(x.c.ClubTheme.preference,'auto');assert.deepEqual(x.writes,[]);x.media.matches=false;x.media.change();assert.equal(x.theme(),'light')});
test('Telegram theme takes priority over device and follows host changes',()=>{const tg={initData:'fixture',colorScheme:'light'};const x=setup({tg,dark:true});assert.equal(x.theme(),'light');tg.colorScheme='dark';x.hostEvents.themeChanged();assert.equal(x.theme(),'dark');assert.deepEqual(x.writes,[])});
test('SDK object in ordinary web does not override system',()=>{const x=setup({dark:true,tg:{initData:'',platform:'unknown',colorScheme:'light'}});assert.equal(x.theme(),'dark')});
test('existing explicit preferences survive first load and system changes',()=>{for(const saved of ['light','dark']){const x=setup({saved,dark:saved==='light'});assert.equal(x.theme(),saved);x.media.matches=!x.media.matches;x.media.change();assert.equal(x.theme(),saved)}});
test('manual selection persists, ignores host updates, auto opts back in',()=>{const tg={initData:'fixture',colorScheme:'dark'},x=setup({tg});x.c.ClubTheme.set('light');tg.colorScheme='dark';x.hostEvents.themeChanged();assert.equal(x.theme(),'light');assert.equal(setup({saved:x.store.get('club_app_theme'),tg}).theme(),'light');x.c.ClubTheme.set('auto');assert.equal(x.theme(),'dark');assert.equal(x.store.get('club_app_theme'),'auto')});
test('invalid storage and rejected storage preserve a usable theme',()=>{assert.equal(setup({saved:'garbage',dark:true}).theme(),'dark');const x=setup({blocked:true});x.c.ClubTheme.set('dark');assert.equal(x.theme(),'dark')});
test('temporary home installation dark screen never overwrites preference',()=>{const x=setup();x.c.ClubTheme.hold('dark');assert.equal(x.theme(),'dark');x.media.change();assert.equal(x.theme(),'dark');x.c.ClubTheme.release();assert.equal(x.theme(),'light');assert.deepEqual(x.writes,[])});
test('foreground return discovers late Telegram host without repeated binding',()=>{const x=setup();let n=0;x.c.Telegram={WebApp:{initData:'fixture',colorScheme:'dark',onEvent:()=>n++}};x.docEvents.visibilitychange();x.c.ClubTheme.refresh();assert.equal(n,1);assert.equal(x.theme(),'dark')});
test('controller resolves before body and all inline scripts compile',()=>{assert(html.indexOf('id="club-theme-controller"')<html.indexOf('<body'));for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){if(/type=["'](?:application\/ld\+json|application\/json)["']/.test(m[1]))continue;new vm.Script(m[2]);}});
