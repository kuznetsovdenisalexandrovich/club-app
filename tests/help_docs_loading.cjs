const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),{test}=require('node:test');const source=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
function fixture(request){let open=true;const main={innerHTML:''};const c={API_URL:'https://test',apiRequest:request,t:k=>k,document:{getElementById:id=>id==='hd-main'?main:{classList:{contains:()=>open}}},helpDocsRenderHub:()=>main.innerHTML='hub',helpDocsGo:(s,a)=>main.innerHTML=s+':'+a};vm.createContext(c);vm.runInContext('let hdData=null,hdLoadPromise=null,hdVisit=0,hdTarget=null;'+source.slice(source.indexOf('async function helpDocsLoad(){'),source.indexOf('\nfunction helpDocsFindArticle')),c);return{c,main,run:s=>vm.runInContext(s,c),close:()=>{open=false;c}}}
const data={sections:[{key:'a',label:'A',articles:[{key:'b',title:'B',body:'text'}]}]};
test('invalid response is not cached; retry succeeds',async()=>{let calls=0;const f=fixture(async()=>++calls===1?{detail:'error'}:data);await f.run('helpDocsLoad()');assert.match(f.main.innerHTML,/hd-retry/);assert.equal(f.run('hdData'),null);await f.run('helpDocsLoad()');assert.equal(f.main.innerHTML,'hub');assert.equal(calls,2)});
test('parallel openings share request and latest target wins',async()=>{let resolve,calls=0;const f=fixture(()=>{calls++;return new Promise(r=>resolve=r)});const a=f.run("hdTarget={secKey:'old',artKey:'old'};helpDocsLoad()");const b=f.run("hdTarget={secKey:'a',artKey:'b'};helpDocsLoad()");resolve(data);await Promise.all([a,b]);assert.equal(calls,1);assert.equal(f.main.innerHTML,'a:b')});
test('closed window is not navigated by late response',async()=>{let resolve;const f=fixture(()=>new Promise(r=>resolve=r));const p=f.run('helpDocsLoad()');f.close();const before=f.main.innerHTML;resolve(data);await p;assert.equal(f.main.innerHTML,before)});
test('empty valid docs are cached, transport failures are retryable',async()=>{let calls=0;const f=fixture(async()=>{if(++calls===1)throw Error('timeout');return{sections:[]}});await f.run('helpDocsLoad()');assert.match(f.main.innerHTML,/hd-retry/);await f.run('helpDocsLoad()');await f.run('helpDocsLoad()');assert.equal(calls,2)});
test('help uses one top inset and Telegram Back dismisses the drawer first',()=>{
 const mobile=source.split('@media (max-width:880px){#hd-overlay .top{')[1].split('}')[0];
 assert.doesNotMatch(mobile,/env\(safe-area-inset-top|var\(--safe-top/);
 assert.match(source,/#hd-overlay \.top\{[^}]*margin-top:calc\(var\(--safe-top/);
 const action=source.match(/'hd-overlay':(.*),\n/)[1];
 const events=[];let open=true;
 const back=vm.runInNewContext(action,{
   document:{getElementById:id=>id==='hd-side'?{classList:{contains:()=>open}}:null},
   helpDocsToggleSide:value=>{open=value;events.push('menu')},
   helpDocsBack:()=>events.push('help')
 });
 back();back();assert.deepEqual(events,['menu','help']);
});

test('related article → original article → mobile search → caller',()=>{
  const input={value:'клуб'}, side={scrollTop:230,contains:el=>el===hit}, overlay={scrollTop:100};
  for (const el of [side,overlay]) el.scrollTo=({top,behavior})=>{assert.equal(behavior,'instant');el.scrollTop=top};
  let focus=null,open=true,closed=false;
  const hit={focus:()=>focus='hit'}, next={focus:()=>focus='next'};
  const context={
    document:{
      getElementById:id=>({'hd-side':side,'hd-overlay':overlay,'hd-search-input':input})[id],
      querySelectorAll:sel=>sel.includes('side-link')?[hit]:[next]
    },
    window:{innerWidth:390},hit,next,
    helpDocsSetSideOpen:v=>open=v,closeHelpDocs:()=>closed=true,
    helpDocsRenderHub:()=>{},hdOpenSecs:new Set(['start']),hdCurrentSection:null,hdCurrentArticle:null,
    helpDocsGo(sec,art){context.hdCurrentSection=sec;context.hdCurrentArticle=art;open=false;overlay.scrollTop=0}
  };
  vm.createContext(context);
  const run=code=>vm.runInContext(code,context);
  run(source.slice(source.indexOf('const hdHistory ='),source.indexOf('function helpDocsShowPage')));
  run("helpDocsNavigate(hit,'start','one')");
  overlay.scrollTop=780;side.scrollTop=0;input.value='новый запрос';
  run("helpDocsNavigate(next,'start','two');helpDocsBack()");
  assert.deepEqual([context.hdCurrentArticle,overlay.scrollTop,input.value,focus,open],['one',780,'новый запрос','next',false]);
  run('helpDocsBack()');
  assert.deepEqual([input.value,overlay.scrollTop,side.scrollTop,focus,open,closed],['клуб',100,230,'hit',true,false]);
  run('helpDocsBack()');assert.ok(closed);
});
