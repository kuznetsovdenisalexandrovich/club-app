const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../personal-digest.js'),'utf8');
function reader(){
 const calls=[],events=[];
 let resolve;
 const edition=new Promise(r=>resolve=r);
 const ctx={window:{addEventListener(){}},navigator:{},matchMedia:()=>({matches:false}),API_URL:'https://test',URLSearchParams,
  document:{getElementById:()=>null},dgsMode:'',dgsLoading(){},dgsPdfBtn(){},dgsShareBtnShow(){},
  apiRequest:url=>{calls.push(url);return url.includes('feature-open')?Promise.resolve():edition},
  dgsEmpty:()=>events.push('reopened'),showToast:t=>events.push(t),sessionHeaders:()=>({})};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {ctx,calls,events,resolve};
}
test('discard an edition that arrives after closing the digest',async()=>{
 const f=reader(),pending=f.ctx.openPersonalDigest();
 f.ctx.destroyPersonalDigest();f.resolve({start:'2026-10',pages:[]});await pending;
 assert.equal(vm.runInContext('pdEdition',f.ctx),null);assert.deepEqual(f.events,[]);
});
test('closing during level lookup prevents a late personal digest request',async()=>{
 const f=reader();f.ctx.kqDigestAccess=async()=>true;
 const pending=f.ctx.openPersonalDigest();f.ctx.destroyPersonalDigest();await pending;
 assert.deepEqual(f.calls,[]);
});
test('HTML and truncated downloads never produce a PDF link',async()=>{
 const f=reader();vm.runInContext("pdEdition={start:'2026-09',end:'2026-11'}",f.ctx);
 let links=0;f.ctx.URL={createObjectURL(){links++}};
 for(const body of ['<html>Unavailable</html>','%PDF-1.4 truncated']){
  f.ctx.fetchWithTimeout=async()=>({ok:true,response:{ok:true,blob:async()=>new Blob([body])}});
  await f.ctx.pdDownload();assert.match(f.events.at(-1),/Не удалось/);
 }
 assert.equal(links,0);
});
test('closing during a PDF export prevents stale downloads and success notices',async()=>{
 const f=reader();let finish,links=0;
 vm.runInContext("pdEdition={start:'2026-09',end:'2026-11'}",f.ctx);
 f.ctx.URL={createObjectURL(){links++}};
 f.ctx.fetchWithTimeout=()=>new Promise(resolve=>{finish=resolve});
 const pending=f.ctx.pdDownload();f.ctx.destroyPersonalDigest();
 finish({ok:true,response:{ok:true,blob:async()=>new Blob(['%PDF-1.4\n%%EOF'])}});
 await pending;assert.equal(links,0);assert.deepEqual(f.events,['Готовим PDF…']);
});
test('a level lock stops loading before content and analytics',async()=>{
 const f=reader();f.ctx.kqDigestAccess=async()=>false;
 await f.ctx.openPersonalDigest();assert.deepEqual(f.calls,[]);
});
