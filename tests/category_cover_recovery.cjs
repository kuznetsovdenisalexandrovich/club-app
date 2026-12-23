const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('knowledge-quizzes.js','utf8');
test('game category requests are deferred, repeated entries share the gallery, broken JPEG gets one fresh URL',async()=>{
 const images=[],events={},calls=[];
 const img={dataset:{gameCover:'ai'},style:{removeProperty(){}},addEventListener:(k,fn)=>events[k]=fn,hasAttribute:k=>!!img[k],getAttribute:k=>img[k],after(){img.placeholder=true}};
 const c={window:{},Image:class {constructor(){images.push(this)}},document:{querySelectorAll:()=>[img],createElement:()=>({setAttribute(){},remove(){img.placeholder=false}})},kqAPI:async path=>{calls.push(path);throw new TypeError('offline')}};
 vm.createContext(c);vm.runInContext(src.slice(src.indexOf('const GAME_COVER_DEFAULTS'),src.indexOf('/* Completion and correctness')),c);
 assert.equal(images.length,0);assert.equal(calls.length,0);
 await c.gameCategoryCovers();await c.gameCategoryCovers();
 assert.deepEqual(calls,['/gallery']);assert.equal(images.length,1);
 assert.equal(images[0].src,'game-covers/ai.jpg');images[0].onerror();
 assert.equal(img.src,'game-covers/ai.jpg?retry=1');
 img.complete=true;events.error();assert(img.placeholder);assert.equal(img.src,'game-covers/ai.jpg?retry=1');
 events.load();assert(!img.placeholder);
});
test('a late local cover cannot displace a loaded gallery cover',async()=>{
 const images=[],img={dataset:{gameCover:'ai'},addEventListener(){},hasAttribute:k=>!!img[k],getAttribute:k=>img[k]};
 const c={window:{},Image:class {constructor(){images.push(this)}},document:{querySelectorAll:()=>[img],createElement:()=>({setAttribute(){},})},kqAPI:async()=>({ai:'https://example.test/cover.jpg'})};
 vm.createContext(c);vm.runInContext(src.slice(src.indexOf('const GAME_COVER_DEFAULTS'),src.indexOf('/* Completion and correctness')),c);
 await c.gameCategoryCovers();
 images[1].naturalWidth=960;images[1].onload();images[0].onerror();
 assert.equal(img.src,'https://example.test/cover.jpg');
});
