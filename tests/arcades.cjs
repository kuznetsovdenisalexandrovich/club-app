const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const root='arcades/v1/';
const html=fs.readFileSync('index.html','utf8');
const read=f=>fs.readFileSync(root+f,'utf8');
test('game and tiles have complete production assets and no test ledger',()=>{
 const page=read('index.html');
 const scripts=Array.from(page.matchAll(/<script src="([^"]+)"/g),m=>m[1]);
 const joined=scripts.map(read).join('\n');
 new vm.Script(joined);
 assert(!/sandboxPrizes|\btestPrize\b|[?]test=|\bdashboard\./.test(joined+page));
 assert(!/[\p{Extended_Pictographic}\uFE0F\u20E3\p{Regional_Indicator}]/u.test(joined+page));
 for(const name of ['cover.png','invasion.png','arcade-ios.mp3','invasion.mp3','tiny.ttf','sky-dark.png','sky-light.png','buddy.png','coin.png'])assert(fs.statSync(root+name).size>30);
 assert(html.includes('id="arcade-shelf"')&&html.includes("shareLink('gs_invasion_l'+level+'s'+score)"));
});
test('new badge uses only this player’s high score, with no reset on lower scores',()=>{
 const ctx={values:{},document:{querySelector:()=>({})},club:{},level:4,record:0,rating:0,score:5020};
 ctx.save=(name,x)=>ctx.values[name]=String(x);ctx.read=name=>ctx.values[name];
 const code=read('result.js');
 vm.runInNewContext(code.slice(code.indexOf('function saveRecord'),code.indexOf('function prepareResult')),ctx);
 ctx.saveRecord();ctx.score=100;ctx.level=1;ctx.saveRecord();
 assert.deepEqual(ctx.values,{level:'4',best:'5020'});
 const storage=read('game.js');
 vm.runInNewContext(storage.slice(storage.indexOf('function localKey'),storage.indexOf('function read')),ctx);
 ctx.playerId='guest';const key=ctx.localKey('best');ctx.playerId='123';
 assert.notEqual(ctx.localKey('best'),key);
});
test('three waves and a boss continue across circuits, with stable enemy choices',()=>{
 const code=read('physics.js');
 const context=vm.createContext({fx(){},assert});
 vm.runInContext(code+`
 lives=3;score=streak=0;
 for(const n of [1,8,9,10,16,17,200]){
  changeLevel(n);
  assert.equal(stage(),(n-1)%8);
  assert.equal(wave,1);
  nextWave();nextWave();nextWave();
  assert.equal(wave,4);
  assert.equal(enemies.at(-1).hp,Math.round((36+2*(n-1))*1.30));
 }
 rng=128;const a=chooseEnemy([1,2,3]);rng=128;
 assert.equal(chooseEnemy([1,2,3]),a);
 `,context);
});
