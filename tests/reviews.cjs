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
