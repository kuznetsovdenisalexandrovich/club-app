const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('async function loadContinueWidget()'),html.indexOf('let isMember = false;',html.indexOf('async function loadContinueWidget()')));
for(const slug of ['sales_p04_l09_lecture','funnels_p01_l08_lecture'])test('purchased '+slug+' wins over previous content and live event',async()=>{
 const els={'continue-kicker':{},'continue-title':{}};let live=0;const calls=[];
 const c={document:{getElementById:id=>els[id]},localStorage:{getItem:()=>JSON.stringify({title:'Old',ts:1})},lastMagazineRead:()=>({title:'Magazine',ts:2}),welcomeLectureSlug:slug,welcomeLectureData:null,API_URL:'https://fixture.test',apiRequest:async url=>{calls.push(url);return {slug,title:'Promised lecture'}},continueLiveState:async()=>{live++;return {state:'live'}}};c.window=c;vm.createContext(c);vm.runInContext(code,c);
 await c.loadContinueWidget();assert.equal(els['continue-kicker'].textContent,'Твоя полная версия');assert.equal(els['continue-title'].textContent,'Promised lecture');assert.equal(c.welcomeLectureData.slug,slug);assert.equal(live,0);assert.deepEqual(calls,['https://fixture.test/lectures/'+slug]);
});
test('refresh keeps an existing library title until the new one arrives for the same viewer',async()=>{
 const title={},els={'continue-kicker':{},'continue-title':title};
 const c={telegramId:1,document:{getElementById:id=>els[id]},localStorage:{getItem:()=>null},lastMagazineRead:()=>null,
  welcomeLectureSlug:'',continueLiveState:async()=>null,API_URL:'',apiRequest:async()=>[{title:'First'}]};
 c.window=c;vm.createContext(c);vm.runInContext(code,c);
 await c.loadContinueWidget();assert.equal(title.textContent,'First');
 let resolve;c.apiRequest=()=>new Promise(r=>resolve=r);
 const refresh=c.loadContinueWidget();await new Promise(setImmediate);
 assert.equal(title.textContent,'First');resolve([{title:'Next'}]);await refresh;
 assert.equal(title.textContent,'Next');
 c.apiRequest=async()=>{throw Error('offline')};
 await c.loadContinueWidget();assert.equal(title.textContent,'Next');
 c.telegramId=2;await c.loadContinueWidget();assert.equal(title.textContent,'Загляни в раздел «Библиотека»');
});
