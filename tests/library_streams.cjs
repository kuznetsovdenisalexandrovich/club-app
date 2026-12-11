const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const covers=html.slice(html.indexOf('function plLoadStreamCovers(){'),html.indexOf('function plCoverHtml'));
test('pending catalog request is shared, timeout releases it for manual retry',async()=>{
 let abort,requests=0,remembered=0;
 const c={plCoverStreamsPromise:null,API_URL:'https://test',AbortController,setTimeout:f=>(abort=f,1),clearTimeout:()=>{},plRememberStreams:()=>remembered++,fetch:(_,o)=>{requests++;return new Promise((resolve,reject)=>o.signal.addEventListener('abort',()=>reject(Error('aborted'))))}};
 vm.createContext(c);vm.runInContext(covers,c);
 const a=c.plLoadStreamCovers(),b=c.plLoadStreamCovers();assert.equal(a,b);assert.equal(requests,1);abort();await assert.rejects(a);assert.equal(c.plCoverStreamsPromise,null);
 c.fetch=async()=>({ok:true,json:async()=>[{stream_key:'texting'}]});await c.plLoadStreamCovers();assert.equal(remembered,1);
});
test('entering a preloaded lecture library still starts the missing stream block',()=>{
 let calls=0;const row={dataset:{}};
 const c={name:'library',allLectures:[{slug:'found'}],screenRefreshedAt:{library:Date.now()},document:{getElementById:()=>row},renderFreeDemo:()=>{},loadStreams:()=>calls++};
 vm.createContext(c);const line=html.split('\n').find(l=>l.includes("if (name === 'library') { renderFreeDemo();"));assert(line);vm.runInContext(line,c);assert.equal(calls,1);
 row.dataset.loadedOnce='1';vm.runInContext(line,c);assert.equal(calls,1);
});
