const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
function section(a,b){
  const start=html.indexOf(a),end=html.indexOf(b,start);
  assert(start>=0&&end>start,a);
  return html.slice(start,end);
}

function fixture({prev=99000,fails=1,on=false}={}){
  const store=new Map([['club_app_bad_boots',String(fails)],['club_app_lite',on?'1':'0']]);
  if(prev)store.set('club_app_boot',String(prev));
  const timers=new Map(), listeners=new Map(),card={style:{}};
  const portal={offsetWidth:320,classList:{contains:()=>true}};
  const offer={open:false,querySelector:()=>({focus(){}}),classList:{
    add(){offer.open=true},remove(){offer.open=false}
  }};
  const c={
    Date:{now:()=>100000}, Event, profileReadyResolve:null, appBackLayer:()=>null,
    document:{hidden:false,body:{classList:{contains:()=>false}},documentElement:{toggleAttribute(){}},
      querySelector:()=>null,getElementById:id=>({'lite-profile-card':card,'lite-offer-overlay':offer,'view-portal':portal})[id]},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    setTimeout:(f,n)=>timers.set(n,f),
    window:{
      addEventListener(k,f){const list=listeners.get(k)||new Set();list.add(f);listeners.set(k,list)},
      removeEventListener(k,f){const list=listeners.get(k);list.delete(f);if(!list.size)listeners.delete(k)},
      dispatchEvent(){}
    },
    cardMotionRelease(){},track(){},telegramId:0
  };
  vm.createContext(c);
  // Preserve the real ordering of viewer state and boot code to catch early access.
  const source=section('/* ══ ЩАДЯЩИЙ РЕЖИМ: ВКЛЮЧЕНИЕ','/* ═══════════════════════════════════════════════════════════════════════════\n   ЗНАКОМСТВО');
  const viewer=section('/* v486 · ГОЛОГРАФИЧЕСКИЙ ПЕРЕЛИВ','/* v497: настройки перелива');
  vm.runInContext(source+'\nliteApply();liteBootStart();\n'+viewer,c);
  const emit=name=>listeners.get(name).forEach(f=>f());
  return {c,card,offer,store,listeners,emit,fire:()=>timers.get(1200)?.()};
}
test('saved lite mode restores the profile control on first render and still records startup',()=>{
  const {card,store,offer,fire}=fixture({on:true});
  assert.equal(card.style.display,'block');
  assert.equal(store.get('club_app_boot'),'100000');
  fire();assert(!offer.open);
});
test('a normal exit breaks a run of short sessions and does not erase another tab’s marker',()=>{
  const {store,emit,offer,fire}=fixture({prev:null});
  assert.equal(store.get('club_app_bad_boots'),'0');
  store.set('club_app_boot','100001');
  emit('pagehide');
  assert.equal(store.get('club_app_boot'),'100001');
  fire();assert(!offer.open);
});
test('a single interrupted start, an old marker or a clock change is not a double failure',()=>{
  for(const settings of [{fails:0},{prev:1},{prev:101000}]){
    const x=fixture(settings);x.fire();assert(!x.offer.open);
  }
});
test('offer is skipped after interaction, during startup, behind other dialogs or off home',()=>{
  for(const change of [
    x=>x.emit('pointerdown'),x=>x.emit('keydown'),x=>x.emit('pagehide'),
    x=>x.c.profileReadyResolve=()=>{},x=>x.c.appBackLayer=()=>({}),x=>x.c.document.hidden=true,
    x=>x.c.document.getElementById('view-portal').offsetWidth=0,
    x=>x.store.set('club_app_lite','1')
  ]){
    const x=fixture();change(x);x.fire();assert(!x.offer.open);
    assert.equal(x.listeners.has('pointerdown'),false);
  }
});
test('Back dismisses the only offer without changing preferences or starting another prompt',()=>{
  const {offer,store,fire,c}=fixture();
  fire();assert(offer.open);
  assert.match(html,/'lite-offer-overlay':\(\)=>liteOfferNo\(\)/);
  c.liteOfferNo();assert(!offer.open);
  assert.equal(store.get('club_app_bad_boots'),'0');
  assert.equal(store.get('club_app_lite'),'0');
  c.liteOfferPopup();assert(!offer.open);
});
test('initializing a reminder and choosing to keep lite mode need no news reload',()=>{
  const {c}=fixture({on:true});
  let requests=0,removed=0;
  c.loadNews=()=>requests++;
  c.document.querySelector=()=>({parentElement:{childElementCount:1},remove(){removed++}});
  assert.equal(c.liteRemindDue(),false);
  assert.equal(removed,0);
  c.liteRemindLater();
  assert.equal(removed,1);
  assert.equal(requests,0);
  assert.equal(c.liteOn(),true);
});
