const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const tour=html.slice(html.indexOf('let gtData ='),html.indexOf('/* ══ ЗНАКОМСТВО С ПРИЛОЖЕНИЕМ',html.indexOf('function gtLeave()')));
const onView=html.slice(html.indexOf('function switchView(name, preserveGame)'),html.indexOf("  if(name==='club-info')refreshClubInfoButtons()"));

function fixture(){
  const nodes=new Map(),events=[];
  function el(id){
    if(!nodes.has(id)){
      const classes=new Set();
      nodes.set(id,{id,offsetWidth:0,classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)},
        setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},closest(){return this},focus(){}});
    }
    return nodes.get(id);
  }
  let view=el('view-club-info'),loads=0,resolve;
  view.classList.add('active');
  const response=new Promise(r=>resolve=r);
  const c={API_URL:'https://fixture',AbortController,setTimeout,clearTimeout,telegramId:7,isMember:false,isPaused:false,
    libraryLoading:null,streamsLoading:null,appTextOverrides:{},clubGameReturn:{owner:7},bonusResumeEpoch:0,gtPending:null,howtoReturn:null,nbPtsReturn:null,scheduleVisit:0,scheduleOrigin:null,
    document:{getElementById:el,querySelector:()=>view},window:{scrollY:175,scrollTo(x,y){this.scrollY=y}},
    fetch:()=>{loads++;return response},track:key=>events.push(key),appBackLayer:()=>null,t:k=>k,tf:k=>k,
    show:name=>{view.classList.remove('active');view=el('view-'+name);view.classList.add('active');c.window.scrollY=0;}};
  vm.createContext(c);
  vm.runInContext(onView+'show(name);}'+tour,c);
  return {c,el,events,loads:()=>loads,view:()=>view.id,
    respond:(enabled=true)=>resolve({ok:true,json:async()=>({enabled})}),
    open:id=>el(id).classList.contains('open')};
}

test('repeated taps share one guest tour request; skip leaves the current section without an offer',async()=>{
  const f=fixture(),{c}=f;
  const start=c.gtStart();await c.gtStart();
  assert.equal(f.loads(),1);f.respond();await start;
  assert.equal(f.view(),'view-portal');c.gtNext();c.gtSkip();
  assert.equal(f.view(),'view-library');assert(!f.open('gt-wrap')&&!f.open('gt-fin'));
  await c.gtStart();assert.equal(f.loads(),1);assert(f.open('gt-wrap'));
});

test('returning to the same page, changing identity, or activating membership cancels a late tour',async()=>{
  for(const leave of [c=>{c.switchView('portal');c.switchView('club-info')},c=>c.telegramId++,c=>c.isMember=true,c=>c.isPaused=true,c=>c.appBackLayer=()=>({})]){
    const f=fixture(),start=f.c.gtStart();
    leave(f.c);f.respond();await start;
    assert.equal(f.view(),'view-club-info');assert(!f.open('gt-wrap'));
    assert.equal(f.el('club-info-browse')['aria-busy'],undefined);
  }
});

test('a later explicit request can reuse the pending data without opening twice',async()=>{
  const f=fixture(),{c}=f;
  const old=c.gtStart();c.switchView('portal');const current=c.gtStart();
  f.respond();await Promise.all([old,current]);
  assert.equal(f.loads(),1);assert.equal(f.events.filter(k=>k==='guest_tour_step').length,1);
});

test('back from the last choice visits the quiz, games, library, film and original position in order',async()=>{
  const f=fixture(),{c}=f;f.respond();await c.gtStart();
  for(let i=0;i<4;i++)c.gtNext();
  assert(f.open('gt-fin'));assert(!f.open('gt-wrap'));
  for(const name of ['games','games','library','portal','club-info']){
    c.gtBack();assert.equal(f.view(),'view-'+name);assert(!f.open('gt-fin'));
  }
  assert(!f.open('gt-wrap'));assert.equal(c.window.scrollY,175);
  assert(!f.events.includes('guest_tour_to_pay'));
});

test('disabled guest tour goes to home, a failed request still gives a usable library step',async()=>{
  const f=fixture();f.respond(false);await f.c.gtStart();
  assert.equal(f.view(),'view-portal');assert(!f.open('gt-wrap'));
  const other=fixture();other.c.fetch=async()=>({ok:false});
  await other.c.gtStart();other.c.gtNext();
  assert(other.open('gt-wrap'));assert.equal(other.view(),'view-library');
  assert(!other.el('gt-text').textContent.includes('undefined'));
});

test('Telegram Back cancels the film prompt only over a visible app, never invoking a consent action',()=>{
  const back=html.slice(html.indexOf('function appBackLayer(){'),html.indexOf('function appSyncNavigation(){'));
  const shell={offsetWidth:0},events=[];
  const dialog={matches:s=>s==='.legal-film-stage + dialog.legal-center',dispatchEvent:event=>events.push(event.type)};
  const document={getElementById:id=>id==='app-shell'?shell:null,querySelectorAll:s=>s==='dialog[open]'?[dialog]:[]};
  const getLayer=vm.runInNewContext(back+'appBackLayer',{document,Event});
  assert.equal(getLayer(),null);
  shell.offsetWidth=320;
  getLayer().dismiss();
  assert.deepEqual(events,['cancel']);
  dialog.matches=()=>false;
  assert.equal(getLayer(),null);
});
