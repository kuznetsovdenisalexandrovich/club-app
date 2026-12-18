const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const js=src('member-profiles.js');
function block(from,to){
 const start=js.indexOf(from),end=js.indexOf(to,start+1);
 assert(start>=0&&end>start);
 return js.slice(start,end);
}
function profile(){
 const ctx=vm.createContext({esc:String});
 vm.runInContext(block('const COVER_PREFIX=', 'function profileActions()')+block('let coverDraft,','function cropEditor('),ctx);
 return ctx;
}
test('profile stylesheet in the app matches the maintained source',()=>{
 assert.equal(src('index.html').match(/<style id="member-profiles-css">([\s\S]*?)<\/style>/)[1].trim(),src('member-profiles.css').trim());
});
test('only premium owners with server support can stage a cover',()=>{
 const ctx=profile();
 const cover='data:image/jpeg;base64,abc';
 assert.equal(ctx.coverEditor({premium_active:false,cover}),'');
 assert.equal(ctx.coverEditor({premium_active:true}),'');
 assert.match(ctx.coverEditor({premium_active:true,cover:''}),/Загрузить обложку/);
 assert.match(ctx.coverEditor({premium_active:true,cover}),/Изменить обложку/);
 assert.doesNotMatch(ctx.coverArt({premium_active:false,cover}),/<img/);
 assert.doesNotMatch(ctx.coverArt({premium_active:true,cover:'https:\/\/example.test'}),/<img/);
 assert.match(ctx.coverArt({premium_active:true,cover}),/mp-banner-image/);
});
test('unchanged, empty and newly cropped covers remain distinct',()=>{
 const ctx=profile();
 assert.equal(ctx.stagedCover(),undefined);
 vm.runInContext("coverDraft=''",ctx);
 assert.equal(ctx.stagedCover(),'');
 ctx.canvas={toDataURL:(_,quality)=>'data:image/jpeg;base64,'+(quality>.8?'A'.repeat(410000):'jpeg')};
 vm.runInContext('coverCrop={canvas}',ctx);
 assert.equal(ctx.stagedCover(),'jpeg');
 ctx.resetCoverDraft();
 assert.equal(ctx.stagedCover(),undefined);
});
test('avatar and cover keep independent pan, zoom and reset state',()=>{
 const ctx=vm.createContext({});
 vm.runInContext('let busy=false;'+block('function cropEditor(', 'async function choosePhoto('),ctx);
 function setup(w,h){
  const frames=[],range={};
  const canvas={width:w,height:h,getContext:()=>({fillRect(){},drawImage(_, ...coords){frames.push(coords)}})};
  const editor=ctx.cropEditor(canvas,{width:960,height:540},range);
  return {frames,editor,range,canvas};
 }
 const a=setup(512,512),b=setup(960,270);
 assert.deepEqual(b.frames.at(-1),[0,-135,960,540]);
 b.range.value='2';b.range.oninput();assert.deepEqual(b.frames.at(-1),[-480,-405,1920,1080]);
 b.canvas.onkeydown({key:'ArrowUp',preventDefault(){}});assert.equal(b.frames.at(-1)[1],-415);
 b.editor.reset();assert.deepEqual(b.frames.at(-1),b.frames[0]);
 assert.equal(a.frames.length,1);assert.equal(a.range.value,'1');
});
