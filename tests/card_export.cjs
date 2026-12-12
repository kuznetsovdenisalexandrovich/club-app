const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/../index.html','utf8');
function fixture(){
  const label={textContent:'PNG'},btn={querySelector:()=>label,focus(){},classList:{add(){},remove(){}}};
  const calls=[];
  const ctx=vm.createContext({document:{getElementById:()=>btn},navigator:{canShare:()=>true,share:async({files})=>calls.push(files[0].name)},
    File,AbortController,telegramId:1,API_URL:'',t:k=>k,setTimeout,clearTimeout,
    fetch:async()=>new Response(new Blob(['png'],{type:'image/png'}))});
  vm.runInContext(html.slice(html.indexOf('let cardExport ='),html.indexOf('/* Бот присылает карточку')),ctx);
  ctx.openCardShareSheet('a');
  return {ctx,calls,btn,label};
}
test('cancel aborts export and a late response cannot share or reset the next sheet',async()=>{
  const {ctx,calls,btn}=fixture();
  const original=ctx.fetch;
  let finish,signal;
  ctx.fetch=(_,opts)=>new Promise(resolve=>{signal=opts.signal;finish=()=>resolve(original())});
  const old=ctx.cardShareImage();
  ctx.closeCardShareSheet();
  assert.ok(signal.aborted);
  ctx.openCardShareSheet('b');
  ctx.fetch=original;
  finish();await old;
  assert.deepEqual(calls,[]);
  await ctx.cardShareImage();
  assert.deepEqual(calls,['b.png']);
  assert.equal(btn.disabled,false);
});
test('account switch cancels pending card export',async()=>{
  const {ctx,calls}=fixture();
  const pending=ctx.cardShareImage();ctx.telegramId=2;await pending;
  assert.deepEqual(calls,[]);
});
test('native dismissal allows retry, denied share offers download',async()=>{
  const {ctx,btn,label}=fixture();
  for(const name of ['AbortError','NotAllowedError']){
    ctx.navigator.share=async()=>{throw {name}};
    await ctx.cardShareImage();
    assert.equal(btn.disabled,false);
    assert.equal(label.textContent,name==='AbortError'?'PNG':'share.download');
  }
});
test('failed export keeps retry available without sharing error documents',async()=>{
  const {ctx,calls,btn}=fixture();
  const original=ctx.fetch;
  ctx.fetch=async()=>new Response('unavailable');
  await ctx.cardShareImage();assert.equal(btn.disabled,false);
  assert.deepEqual(calls,[]);
  ctx.fetch=original;await ctx.cardShareImage();assert.deepEqual(calls,['a.png']);
});
