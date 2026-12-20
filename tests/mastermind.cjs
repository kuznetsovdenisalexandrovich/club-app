const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../premium.js','utf8');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const pending={required:true,joined:false,status:'pending',link:'https://t.me/+example'};
function setup(){
 const calls=[],nodes=new Map(),events={},opened=[];
 function node(){
  const children=new Map();
  return {dataset:{},focus(){},addEventListener(){},remove(){nodes.delete(this.id)},
   querySelector(s){if(!children.has(s))children.set(s,node());return children.get(s)}};
 }
 const mount=b=>nodes.set(b.id,b);
 const document={addEventListener:(key,fn)=>{(events[key]??=[]).push(fn)},createElement:node,
  body:{append:mount},getElementById:id=>nodes.get(id)};
 nodes.set('view-portal',{prepend:mount});
 const ctx={window:{},document,isMember:true,API_URL:'test',openUrl:url=>opened.push(url),
  apiRequest:(url,opt)=>new Promise((resolve,reject)=>calls.push({url,opt,resolve,reject}))};
 vm.runInNewContext(source,ctx);
 const refresh=ctx.window.ClubPremium.refreshMastermind;
 const click=async action=>{
  const button=action==='open'?nodes.get('vp-mastermind-banner'):node();
  button.dataset.mm=action;
  await events.click.at(-1)({target:{closest:()=>button}});
 };
 return {ctx,refresh,calls,click,opened,banner:()=>nodes.get('vp-mastermind-banner'),sheet:()=>nodes.get('vp-mastermind-overlay'),status:()=>nodes.get('vp-mastermind-status')};
}
test('A check during a passive premium refresh still asks Telegram once',async()=>{
 const f=setup(),reading=f.refresh(),first=f.refresh(true),again=f.refresh(true);
 assert.equal(f.calls.length,1);f.calls[0].resolve({mastermind:pending});await reading;
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.calls.length,2);assert.equal(f.calls[1].url,'test/premium/mastermind/check');
 assert.equal(f.calls[1].opt.method,'POST');
 f.calls[1].resolve({...pending,joined:true,status:'joined'});
 assert((await first).joined);assert((await again).joined);assert(!f.banner());
});
test('Guests and late responses after leaving membership do not show an invitation',async()=>{
 const f=setup(),reading=f.refresh();f.ctx.isMember=false;await f.refresh();
 f.calls[0].resolve({mastermind:pending});await reading;
 assert(!f.banner());assert(!f.sheet());assert.equal(f.calls.length,1);
});
test('No empty chat link. Retry restores the action and confirmed membership removes it',async()=>{
 const f=setup(),reading=f.refresh();f.calls[0].resolve({mastermind:{...pending,link:''}});await reading;
 assert(f.banner());assert(!f.sheet());await f.click('open');
 const join=f.sheet().querySelector('[data-mm=join]');
 assert(join.hidden);await f.click('join');assert.deepEqual(f.opened,[]);
 const check=f.click('check');f.calls.at(-1).resolve(pending);await check;
 assert(!join.hidden);await f.click('join');assert.deepEqual(f.opened,[pending.link]);
 const done=f.click('check');f.calls.at(-1).resolve({...pending,joined:true,status:'joined'});await done;
 assert(!f.sheet());assert(!f.banner());
});
test('Mastermind code and dialog navigation ship in the single page build',()=>{
 assert(html.includes(source));assert(html.includes("'vp-mastermind-overlay':()=>"));
 assert(html.includes("dialog?.id==='vp-details'"));
});
