const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
test('review scripts and styles match published inline copies',()=>{
 for(const file of ['reviews.js','reviews.css']){
  const text=read('index.html').split('data-club-bundle="'+file+'">')[1].split('</'+(file.endsWith('js')?'script':'style')+'>')[0];
  assert.equal(text,read(file));
 }
});
function setup(){
 const els=new Map();
 function el(id){if(!els.has(id))els.set(id,{classList:{contains:()=>false},addEventListener(){},querySelectorAll:()=>[],replaceChildren(){},append(){}});return els.get(id)}
 let clock;
 const c={AbortController,document:{readyState:'complete',getElementById:el,createElement:()=>({...el('child'),dataset:{},setAttribute(){}}),addEventListener(){}},
  setTimeout:fn=>clock=fn,clearTimeout(){},switchView(){},isMember:true};
 c.window=c;vm.runInNewContext(read('reviews.js'),c);
 return {el,c,timeout:()=>clock()};
}
test('timeout clears in-flight catalogue; invalid records do not poison next retry',async()=>{
 const {el,c,timeout}=setup();let n=0;
 c.fetch=async(_,o)=>{
  n++;
  if(n===1)return new Promise((ok,no)=>o.signal.addEventListener('abort',()=>no(Error('timeout'))));
  return {ok:true,json:async()=>n===2?[{}]:[{id:'test',kind:'image',src:'reviews/test.jpg'}]};
 };
 const stalled=c.ClubReviews.open();timeout();await stalled;
 assert.equal(el('review-retry').hidden,false);
 await c.ClubReviews.open();assert.equal(el('review-retry').hidden,false);
 await c.ClubReviews.open();assert.equal(el('review-count').textContent,'1');assert.equal(n,3);
});
test('leaving during a slow catalogue read does not raise an alert',async()=>{
 const {el,c,timeout}=setup();c.fetch=(_,o)=>new Promise((ok,no)=>o.signal.addEventListener('abort',()=>no(Error())));
 const request=c.ClubReviews.open();c.ClubReviews.stop();timeout();await request;assert.equal(el('review-retry').hidden,true);
});

test('only the lesson opened from the review owns Back, never a later tab switch',async()=>{
 for(const route of ['lesson','saved','catalogue','switched','account']){
  const {c,el}=setup();
  let active='reviews',button,started,finish,focused=false,delta;
  c.telegramId=99;
  c.contentKeyWithoutTail=key=>key;
  c.scrollBy=options=>delta=options.top;
  c.switchView=name=>{
   active=name;
   if(name!=='reviews')c.ClubReviews.stop();
  };
  for(const name of ['reviews','library'])el('view-'+name).classList.contains=()=>active===name;
  el('review-list').querySelector=()=>null;
  c.document.createElement=tag=>{
   const node={dataset:{},isConnected:true,append(){},setAttribute(){},
    getBoundingClientRect:()=>({top:focused?290:220}),
    focus:()=>{focused=true},addEventListener(type,fn){if(type==='click')this.click=fn}};
   if(tag==='button')button=node;
   return node;
  };
  c.fetch=async()=>({ok:true,json:async()=>[{id:'test',kind:'image',src:'reviews/demo.jpg',target:'l_demo'}]});
  c.openLectureByKey=(key,mode,seconds,current,onOpened)=>new Promise(resolve=>{
   started=key;
   finish=()=>{
    if(current()){c.switchView('library');onOpened({slug:key});}
    resolve();
   };
  });
  await c.ClubReviews.open();
  const task=button.click();
  assert.equal(started,'demo');
  if(route==='switched')c.switchView('library');
  finish();await task;
  assert.equal(button.disabled,false);
  if(route==='saved'){
   c.ClubReviews.syncLesson(null,true);
   assert.equal(el('review-return').hidden,true);
   assert.equal(c.ClubReviews.back(),false);
   c.ClubReviews.syncLesson({slug:'demo'},false);
  }
  if(route==='catalogue')c.ClubReviews.syncLesson(null,false);
  if(route==='account')c.telegramId=100;
  const returns=['lesson','saved'].includes(route);
  assert.equal(c.ClubReviews.back(),returns);
  assert.equal(active,returns?'reviews':'library');
  assert.equal(delta,returns?70:undefined);
  assert.equal(el('review-return').hidden,true);
 }
});

test('the first review error keeps retry reachable and only a failed retry requests rescue',async()=>{
 const {c,el}=setup();
 const failures=[];
 c.ClubAppRescue={target(){},fail(reason){failures.push(reason);el('club-app-rescue').offsetHeight=220}};
 c.fetch=async()=>({ok:false});
 await c.ClubReviews.open();
 assert.equal(el('review-retry').hidden,false);
 assert.deepEqual(failures,[]);
 await c.ClubReviews.open(true);
 assert.deepEqual(failures,['content_error']);
 assert.equal(el('review-retry').hidden,true);
});
