const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync('index.html','utf8');
function fn(name){const start=html.search(new RegExp('^(?:async )?function '+name+'\\(','m'));assert(start>=0);const next=html.slice(start+1).search(/\n(?:async )?function /);return html.slice(start,start+1+next);}
function context(member,level,manual=false){
 const calls=[],els={};const c={isMember:member,rewardLevel:level,pdfManualUnlocked:manual,tourActive:false,appSettings:{insights_unlock_level:2,pdf_unlock_level:3},document:{getElementById:id=>els[id]||(els[id]={textContent:'',innerHTML:'',setAttribute(k,v){this[k]=v},querySelector:()=>({}),classList:{add:()=>calls.push(id)}})},alert:()=>calls.push('tour'),openPaywall:()=>calls.push('paywall'),cardList:()=>[{slug:'lesson',title:'Lesson',key_insights:[{insight:'Demo insight'}]}],pdFeatureOpened:()=>{},nbEvent:()=>{},SHARE_ICON:'share',jsArg:x=>JSON.stringify(x),escapeHtml:x=>x,t:x=>x,fetch:()=>{calls.push('fetch');return Promise.resolve({ok:true,json:async()=>({url:'signed'})});},API_URL:'https://fixture',telegramId:77,isInsideVk:()=>true,window:{},setTimeout:()=>{},openUrl:()=>calls.push('url')};
 vm.createContext(c);
 vm.runInContext(html.slice(html.indexOf('function openInsightsModal('),html.indexOf('function closeInsightsModal(')),c);
 for(const name of ['insightsLevelIsLocked','pdfAccessAllowed','openInsightsLevelLockNotice','openPdfLockNotice','downloadPdf'])vm.runInContext(fn(name),c);
 return {c,calls,els};
}
test('insights direct opening shares card level/tour gates, guest demo retained',()=>{
 let x=context(true,1);x.c.openInsightsModal(0);assert(x.calls.includes('insights-lock-overlay'));assert(!x.calls.includes('insights-modal-overlay'));
 x=context(true,3);x.c.tourActive=true;x.c.openInsightsModal(0);assert.deepEqual(x.calls,['tour']);
 for(const member of [false,true]){x=context(member,3);x.c.openInsightsModal(0);assert(x.calls.includes('insights-modal-overlay'));}
});
test('summary sharing uses a labelled icon and follows the current lesson across PDF lock states',()=>{
 for(const member of [false,true]){
  const {c,els}=context(member,3);
  const shared=[];
  c.t=key=>key==='share.ideas_btn'?'Поделиться выжимкой':key;
  c.shareLecture=(slug,mode)=>shared.push([slug,mode]);
  c.cardList=()=>['one','two'].map(slug=>({slug,title:slug,key_insights:[{insight:'Demo'}]}));
  for(const index of [0,1]){
   c.openInsightsModal(index);
   const button=els['insights-share'];
   assert.equal(button.innerHTML,c.SHARE_ICON);
   assert.equal(button['aria-label'],'Поделиться выжимкой');
   assert.equal(button.title,button['aria-label']);
   assert.equal(els['insights-modal-links'].innerHTML,'');
   button.onclick();
  }
  assert.deepEqual(shared,[['one','insights'],['two','insights']]);
 }
});
test('PDF manual grant only overrides level for active member',()=>{
 for(const [member,level,manual,allowed] of [[false,10,true,false],[true,1,false,false],[true,1,true,true],[true,3,false,true]]){
  const {c,els}=context(member,level,manual);assert.equal(c.pdfAccessAllowed(),allowed);c._renderPdfBtn('lesson');assert.equal(els['insights-modal-pdf'].innerHTML.includes('downloadPdf('),allowed);
 }
});
test('blocked download never uses stale link or issues network request',async()=>{
 for(const member of [false,true]){const {c,calls}=context(member,1);await c.downloadPdf('lesson',{dataset:{pdfUrl:'stale'},textContent:'PDF'});assert(!calls.includes('url')&&!calls.includes('fetch'));assert(calls.includes(member?'pdf-lock-overlay':'paywall'));}
});
test('manual grant still uses normal signed VK PDF flow',async()=>{const {c,calls}=context(true,1,true),btn={dataset:{},textContent:'PDF'};await c.downloadPdf('lesson',btn);assert(calls.includes('fetch'));assert.equal(btn.dataset.pdfUrl,'signed');assert.equal(btn.disabled,false);});
test('onboarding quiz lock clears when tour ends',()=>{const values=[];const c={onbActive:true,document:{querySelector:()=>({classList:{toggle:(name,v)=>values.push(v)}})},showToast:()=>{},t:x=>x};vm.createContext(c);vm.runInContext(fn('onbApplyLocks')+'\n'+fn('onbQuizBlocked'),c);c.onbApplyLocks();assert(c.onbQuizBlocked());c.onbActive=false;c.onbApplyLocks();assert(!c.onbQuizBlocked());assert.deepEqual(values,[true,false]);});
test('plan glow stays behind only expanded groups and clears prior glows',()=>{let removed=0;const children=[],style={setProperty(){}};const c={document:{getElementById:()=>({querySelectorAll:()=>[{remove:()=>removed++}],appendChild:x=>children.push(x)}),createElement:()=>({style:{...style}})},pfRoots:()=>['root','closed','single'],planDraft:{expanded:['root','single']},pfCluster:k=>k==='alone'?'single':'root',pfPos:{a:{x:0,y:0},b:{x:200,y:80},alone:{x:0,y:0}},pfSizes:{},PF_COLORS:['red']};vm.createContext(c);vm.runInContext(fn('pfGlows'),c);c.pfGlows({list:['a','b','alone'],color:{}});assert.equal(removed,1);assert.equal(children.length,1);assert.equal(children[0].className,'pf-glow');assert(!children[0].style.transform.includes('NaN'));});
test('PDF requires delivery confirmation for the requested channel',async()=>{
 for(const [web,data,expected] of [[true,{},false],[true,{ok:true},false],[false,{},false],[false,{ok:false},false],[false,{ok:true},true]]){
  const {c}=context(true,3),btn={dataset:{},textContent:'PDF'};
  c.isInsideVk=()=>false;c.hasRealTg=()=>!web;c.fetch=async()=>({ok:true,json:async()=>data});
  await c.downloadPdf('lesson',btn);
  assert.equal(btn.textContent,expected?'lib.pdf_sent_tg':'lib.pdf_retry');
  assert.equal(btn.disabled,expected);
 }
});
test('failed PDF retry never resets a new signed link with a stale timer',async()=>{
 const {c}=context(true,3),btn={dataset:{},textContent:'PDF'},timers=[];
 c.setTimeout=(fn,ms)=>timers.push({fn,ms});
 const ok=c.fetch;c.fetch=async()=>{throw Error('offline')};
 await c.downloadPdf('lesson',btn);assert.equal(btn.disabled,false);
 c.fetch=ok;await c.downloadPdf('lesson',btn);
 for(const timer of timers.filter(x=>x.ms<=3000))timer.fn();
 assert.equal(btn.textContent,'lib.pdf_open');assert.equal(btn.dataset.pdfUrl,'signed');
 timers.find(x=>x.ms>3000).fn();assert.equal(btn.textContent,'PDF');assert(!btn.dataset.pdfUrl);
});

test('PDF refusals distinguish level, paused subscription and other access errors',async()=>{
 for(const [detail,expected,canEarn] of [
  ['Буклеты открываются с 7 уровня. У тебя сейчас 4.',/с 7 уровня/,true],
  ['На паузе выжимки закрыты — они вернутся вместе с подпиской.',/паузы/,false],
  ['private failure',/подписку/,false]
 ]){
  const {c,els}=context(true,4),action={};
  c.document.getElementById('insights-modal-overlay').classList.contains=()=>true;
  c.document.getElementById('pdf-lock-overlay').querySelector=()=>action;
  c.fetch=async()=>({status:403,json:async()=>({detail})});
  const btn={dataset:{},isConnected:true,textContent:'PDF'};
  await c.downloadPdf('lesson',btn);
  assert.match(els['pdf-lock-text'].textContent,expected);
  assert.equal(action.hidden,!canEarn);
  assert.equal(btn.disabled,false);
 }
});
test('late PDF response cannot interrupt another lesson or deliver to a switched account',async()=>{
 for(const change of ['closed','replaced','signedOut']){
  const {c,calls}=context(true,3),btn={dataset:{},textContent:'PDF',isConnected:true};
  c.document.getElementById('insights-modal-overlay').classList.contains=()=>change!=='closed';
  c.fetch=async()=>({status:change==='signedOut'?200:403,ok:change==='signedOut',json:async()=>({url:'stale'})});
  const request=c.downloadPdf('lesson',btn);
  if(change==='replaced')btn.isConnected=false;
  if(change==='signedOut')c.telegramId=null;
  await request;
  assert(!calls.includes('pdf-lock-overlay'));assert(!btn.dataset.pdfUrl);assert(!btn.disabled);
 }
});
test('both lock notices use local levels without navigating underneath an open summary',()=>{
 const locks=html.slice(html.indexOf('id="pdf-lock-overlay"'),html.indexOf('id="insights-modal-overlay"'));
 assert.equal((locks.match(/openLessonLevels\(\)/g)||[]).length,2);
 assert.doesNotMatch(locks,/switchView|\p{Emoji_Presentation}|✕/u);
});
test('summary video links use the same Telegram and VK entry checks as other club materials',()=>{
  for(const member of [false,true]){
    const {c,els}=context(member,3);
    c.cardList=()=>[{slug:'lesson',title:'Lesson',key_insights:[{insight:'Demo'}],link:'tg',link_vk:'vk'}];
    c.openInsightsModal(0);
    const links=els['insights-modal-links'].innerHTML;
    if(member){
      assert.match(links,/openTgVideo\(/);
      assert.match(links,/openVkLink\(/);
    }else{
      assert.equal(links.match(/openPaywall\(/g)?.length,2);
      assert.doesNotMatch(links,/openTgVideo|openVkLink/);
    }
  }
});

test('reopened summary follows one pending PDF and receives its result or retry',async()=>{
 for(const outcome of ['tg','link','failure']){
  const {c,els}=context(true,4);
  let resolve,reject,count=0;
  c.isInsideVk=()=>outcome==='link';c.hasRealTg=()=>true;
  c.fetch=()=>new Promise((yes,no)=>{count++;resolve=yes;reject=no});
  const first={dataset:{},textContent:'PDF',isConnected:true};
  const task=c.downloadPdf('lesson',first);
  first.isConnected=false;
  const next={dataset:{},textContent:'PDF',isConnected:true};
  els['insights-modal-pdf']={querySelector:()=>next};
  c._renderPdfBtn('lesson');
  assert.equal(next.disabled,true);
  await c.downloadPdf('lesson',next);
  assert.equal(count,1);
  if(outcome==='failure')reject(Error('offline'));
  else resolve({ok:true,json:async()=>outcome==='link'?{ok:true,url:'signed'}:{ok:true}});
  await task;
  assert.equal(next.textContent,({tg:'lib.pdf_sent_tg',link:'lib.pdf_open',failure:'lib.pdf_retry'})[outcome]);
  assert.equal(next.disabled,outcome==='tg');
  if(outcome==='failure'){
   const retry=c.downloadPdf('lesson',next);assert.equal(count,2);
   resolve({ok:true,json:async()=>({ok:true})});await retry;
   assert.equal(next.textContent,'lib.pdf_sent_tg');
  }
 }
});
test('pending PDF does not bind to a different account or lesson',async()=>{
 for(const change of ['account','lesson']){
  const {c,els}=context(true,4);
  const old={dataset:{},textContent:'PDF',isConnected:true};
  const task=c.downloadPdf('lesson',old);old.isConnected=false;
  const next={dataset:{},textContent:'PDF'};
  els['insights-modal-pdf']={querySelector:()=>next};
  if(change==='account')c.telegramId++;
  c._renderPdfBtn(change==='lesson'?'other':'lesson');
  await task;
  assert.equal(next.textContent,'PDF');assert(!next.disabled);assert(!next.dataset.pdfUrl);
 }
});
