const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const sync=html.slice(html.indexOf('function appSyncChrome(){'),html.indexOf('function syncThemeSettings(){'));

function fixture(){
 const meta={},root={dataset:{theme:'dark'},hasAttribute:name=>name==='data-gg'&&root.games};
 const env={
  document:{documentElement:root,querySelector:()=>meta,getElementById:()=>root.stage},
  window:{},getComputedStyle:node=>node===root?
    {getPropertyValue:n=>n==='--gg-bg'?'#0c1227':root.base}:node.style
 };
 root.base='#1c1c1c';
 vm.runInNewContext(sync,env);
 return {root,meta,env,update:env.appSyncChrome};
}

test('Browser and late Telegram SDK follow design, game and return even with unsupported header',()=>{
 const {root,meta,env,update}=fixture();
 update();
 assert.equal(meta.content,'#1c1c1c');
 const sent=[];
 env.window.Telegram={WebApp:{
  initData:'fixture',setBackgroundColor:c=>sent.push(c),
  setHeaderColor:()=>{throw Error('unsupported')},setBottomBarColor:c=>sent.push(c)
 }};
 update();
 root.games=true;
 update();
 root.stage={classList:{contains:()=>true},querySelector:()=>({contentDocument:{body:{style:{
  getPropertyValue:()=>'',backgroundColor:'rgb(16, 11, 37)'
 }}}})};
 update();
 assert.equal(meta.content,'#100b25');
 root.stage=null;
 root.games=false;
 root.base='#ede9e2';
 update();
 assert.deepEqual(sent,['#1c1c1c','#0c1227','#100b25','#ede9e2'].flatMap(c=>[c,c]));
});

test('Orientation and full-screen changes use the same palette with a solid games underlay',()=>{
 assert.match(html,/viewport-fit=cover/);
 assert.match(html,/matchMedia.*orientation: landscape.*change.*appSyncChrome/);
 assert.match(html,/MutationObserver\(appSyncChrome\)[\s\S]{1,140}data-tg-full/);
 assert.match(html,/html\[data-gg="1"\]\{\s*background:var\(--gg-page\);\s*background-color:var\(--gg-bg\)/);
});
