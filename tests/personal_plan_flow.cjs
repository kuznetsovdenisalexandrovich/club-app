const fs=require('fs'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');const root=require('path').join(__dirname,'..');const s=fs.readFileSync(process.env.PLAN_SOURCE||root+'/index.html','utf8');function slice(a,b){return s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)))}function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}}
test('leaving during topic loading does not render questionnaire',async()=>{const d=deferred();let active=true,paint=0;const c={document:{getElementById:()=>({classList:{contains:()=>active}})},switchView(){},loadPlanProblems:()=>d.promise,renderPlanQuestion:()=>paint++};vm.createContext(c);vm.runInContext("let planQuizOpen=false,planStep=0,planDraft={};"+slice('async function startPlanQuiz(){','/* ══ Поле выбора тем'),c);const p=c.startPlanQuiz();active=false;d.resolve();await p;assert.equal(paint,0)});
function saveEnv(api){const c={telegramId:7,API_URL:'https://test',apiRequest:api};vm.createContext(c);vm.runInContext("let planAnswerRevision=1,planSaveFlight=null,planSaveFailed=false,planAnswers={problems:['one']};"+slice('async function savePersonalPlan(){','async function finishPlanQuiz(){'),c);c.planSaveNotice=()=>{};return{c,run:s=>vm.runInContext(s,c)}}
test('save failure is visible, explicit retry succeeds',async()=>{let calls=0;const e=saveEnv(async()=>{if(++calls===1)throw Error('500')});await e.c.savePersonalPlan();assert.equal(e.run('planSaveFailed'),true);await e.c.savePersonalPlan();assert.equal(e.run('planSaveFailed'),false);assert.equal(calls,2)});
test('duplicate save shares pending write without repeating it on failure',async()=>{const d=deferred();let calls=0;const e=saveEnv(()=>{calls++;return d.promise});const a=e.c.savePersonalPlan(),b=e.c.savePersonalPlan();d.reject(Error('offline'));await Promise.all([a,b]);assert.equal(calls,1);assert.equal(e.run('planSaveFailed'),true)});
test('new explicit plan saves after old write, latest failure is not hidden',async()=>{const d=deferred(),calls=[];const e=saveEnv(async(u,o)=>{calls.push(JSON.parse(o.body));if(calls.length===1)return d.promise;throw Error('offline')});const a=e.c.savePersonalPlan();e.run("planAnswerRevision++;planAnswers={problems:['two']}");const b=e.c.savePersonalPlan();assert.equal(calls.length,1);d.resolve();await Promise.all([a,b]);assert.equal(calls[1].problems[0],'two');assert.equal(e.run('planSaveFailed'),true)});
test('old hide timer cannot hide a reopened field',()=>{let callback,shown=true;const c={document:{getElementById:()=>({classList:{remove:k=>{if(k==='show')shown=false}}})},planFieldChrome(){},pfStopAnim(){},clearTimeout(){},setTimeout:f=>{callback=f;return 1}};vm.createContext(c);vm.runInContext('let planFieldEpoch=0,planFieldHideTimer=null;'+slice('function hidePlanField(){','function closePlanField(){'),c);c.hidePlanField();vm.runInContext('planFieldEpoch++',c);callback();assert.equal(shown,true)});
test('late account read cannot replace newly built route',async()=>{const d=deferred();const c={telegramId:7,API_URL:'https://test',apiRequest:()=>d.promise,console};vm.createContext(c);vm.runInContext('let planAnswerRevision=0,planAnswers=null,planAnswersLoaded=false;'+slice('async function loadPlanAnswers(){','// Проблема, под которой'),c);const p=c.loadPlanAnswers();vm.runInContext("planAnswerRevision++;planAnswers={problems:['new']}",c);d.resolve({exists:true,problems:['old']});await p;assert.equal(vm.runInContext('planAnswers.problems[0]',c),'new')});
test('account load failure is distinct from an absent route',async()=>{const c={telegramId:7,API_URL:'https://test',apiRequest:async()=>{throw Error('offline')},console:{warn(){}}};vm.createContext(c);vm.runInContext('let planAnswerRevision=0,planAnswers=null,planAnswersLoaded=false,planAnswersError=false;'+slice('async function loadPlanAnswers(){','// Проблема, под которой'),c);await c.loadPlanAnswers();assert.equal(vm.runInContext('planAnswersError&&planAnswersLoaded',c),true);c.apiRequest=async()=>({exists:false});await c.loadPlanAnswers();assert.equal(vm.runInContext('planAnswersError',c),false)});
test('camera fits parent and selected topic inside measured free height',()=>{const c={innerWidth:390,innerHeight:844,pfFocus:'leaf',pfPos:{root:{x:900,y:700},leaf:{x:900,y:1100}},pfSizes:{root:{w:100,h:50},leaf:{w:250,h:70}},PF_ZOOM_MIN:.5};vm.createContext(c);vm.runInContext(slice('let pfViewport =','/* Фоновый блоб направления:'),c);vm.runInContext('pfViewport={top:300,bottom:690,center:495}',c);const v={cluster:{root:'group',leaf:'group'}},list=['root','leaf'];const z=c.pfFitZoom(list,v),target=c.pfCamTarget(list,v);assert(z<1);for(const k of list){const top=495+(c.pfPos[k].y-target.y)*z;assert(top>=300-1);assert(top+c.pfSizes[k].h*z<=690+1)}});

test('home, library and early route click share the pending route for this account',async()=>{
  const d=deferred();
  let requests=0;
  const c={telegramId:7,planSeedStops:[],planPlaylistHead:[],planAnswers:null,
    loadPlanProblems:async()=>{},loadPlanAnswers:()=>{requests++;return d.promise},
    loadPlaylistHead:async()=>{},loadPlanSeed:async()=>{}};
  vm.runInNewContext(slice('let planRouteFlight =','let libraryLoading ='),c);
  assert(c.planRoutePending());
  const first=c.loadPlanRoute();
  assert.equal(first,c.loadPlanRoute());
  assert.equal(requests,1);
  d.resolve();
  await first;
  assert(!c.planRoutePending());
  c.telegramId=8;
  assert(c.planRoutePending());
});

test('same route survives slow or failed refresh but an empty result, new topics or account replaces it',async()=>{
  let reply=async()=>({ok:true,json:async()=>({seed:['one'],items:['two']})});
  const c={telegramId:7,window:{},API_URL:'https://test',fetch:()=>reply(),renderPersonalPlanBody(){}};
  vm.createContext(c);
  vm.runInContext(slice('let planPlaylistHead = [];','function buildPlan(answers'),c);
  const read=()=>vm.runInContext('JSON.stringify([planSeedStops,planPlaylistHead])',c);
  const load=(key='one')=>Promise.all([c.loadPlanSeed(),c.loadPlaylistHead({problems:[key]})]);
  await load();
  const d=deferred();
  reply=()=>d.promise;
  const pending=load();
  assert.equal(read(),'[["one"],["two"]]');
  d.reject(Error('offline'));
  await pending;
  assert.equal(read(),'[["one"],["two"]]');
  await load('new');
  assert.equal(read(),'[["one"],[]]');
  c.telegramId=8;
  await load();
  assert.equal(read(),'[[],[]]');
  reply=async()=>({ok:true,json:async()=>({seed:['three'],items:['four']})});
  await load();
  assert.equal(read(),'[["three"],["four"]]');
  reply=async()=>({ok:true,json:async()=>({seed:[],items:[]})});
  await load();
  assert.equal(read(),'[[],[]]');
});
