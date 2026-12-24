const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('var streamCoverRecovery;'),html.indexOf('function loadStreams() {'));
function fixture(){
 const timers=new Map(),events={},observed=new Set();let serial=0;
 const c={URL,WeakSet,Map,Date,document:{hidden:false,baseURI:'https://club.test/app/',addEventListener:(n,f)=>events[n]=f},navigator:{onLine:true},location:{origin:'https://club.test'},setTimeout:f=>{timers.set(++serial,f);return serial},clearTimeout:id=>timers.delete(id)};
 c.window=c;c.innerHeight=800;c.innerWidth=390;c.addEventListener=(n,f)=>events[n]=f;
 c.IntersectionObserver=class{constructor(f){events.intersection=f}observe(n){observed.add(n)}unobserve(n){observed.delete(n)}disconnect(){observed.clear()}};
 vm.createContext(c);vm.runInContext(source,c);
 const node=(src='images/streams/friday_meetings.png')=>({style:{},isConnected:true,src,getAttribute(){return this.src},getBoundingClientRect(){return{width:140,height:93,top:50,bottom:143,left:0,right:140}}});
 return{c,node,events,timers,observed,tick(){const tasks=[...timers.values()];timers.clear();tasks.forEach(f=>f())}};
}
test('one retry bypasses local failed cache, successful load restores visibility',()=>{const f=fixture(),n=f.node();f.c.streamCoverFailed(n);assert.equal(n.style.visibility,'hidden');f.tick();assert.match(n.src,/cover_retry=/);f.c.streamCoverLoaded(n);assert.equal(n.style.visibility,'');assert.equal(f.observed.size,0);f.c.streamCoverFailed(n);assert.equal(f.timers.size,0)});
test('hidden and offline failures wait for visible online screen',()=>{const f=fixture(),n=f.node();f.c.document.hidden=true;f.c.streamCoverFailed(n);assert.equal(f.timers.size,0);f.c.document.hidden=false;f.c.navigator.onLine=false;f.events.visibilitychange();assert.equal(f.timers.size,0);f.c.navigator.onLine=true;f.events.online();assert.equal(f.timers.size,1);f.c.document.hidden=true;f.tick();assert(!n.src.includes('cover_retry'));f.c.document.hidden=false;f.events.visibilitychange();f.tick();assert(n.src.includes('cover_retry'))});
test('offscreen cover waits for intersection; replaced or removed nodes are never retried',()=>{const f=fixture(),n=f.node();n.getBoundingClientRect=()=>({width:140,height:93,top:900,bottom:993,left:0,right:140});f.c.streamCoverFailed(n);assert.equal(f.timers.size,0);n.getBoundingClientRect=f.node().getBoundingClientRect;f.events.intersection();n.isConnected=false;f.tick();assert(!n.src.includes('cover_retry'));assert.equal(f.observed.size,0);const other=f.node();f.c.streamCoverFailed(other);other.src='replacement.png';f.tick();assert.equal(other.src,'replacement.png')});
test('signed external URLs stay exact; repeated failures and page budget cannot loop',()=>{const f=fixture(),url='https://media.test/cover.png?signature=synthetic',n=f.node(url);f.c.streamCoverFailed(n);f.tick();assert.equal(n.src,url);f.c.streamCoverFailed(n);assert.equal(f.timers.size,0);for(let i=0;i<20;i++)f.c.streamCoverFailed(f.node());assert.equal(f.timers.size,11);f.tick();assert.equal(f.timers.size,0)});
test('stream renderer defers decoding and hidden-screen network work',()=>{const render=html.slice(html.indexOf('function loadStreams() {'),html.indexOf('let renderedItems ='));assert.match(render,/loading="lazy" decoding="async"/);assert.match(render,/onload="streamCoverLoaded\(this\)" onerror="streamCoverFailed\(this\)"/)});
test('club image changes origin once, signed links, unrelated hosts and private keys never move',()=>{
 const f=fixture(),host='https://selectel-api.youselllikeagod-magazine.ru',n=f.node(host+'/media/lessons/poster.jpg');
 f.c.clubCoverFailed(n);f.tick();assert.equal(n.src,'https://reserve-api.youselllikeagod-magazine.ru/media/lessons/poster.jpg');
 f.c.clubCoverFailed(n);assert.equal(f.timers.size,0);
 for(const url of [host+'/media/a.jpg?key=private',host+'/media/backups/a.jpg',host+'/media/a.mp4','https://unrelated.test/media/a.jpg',host+'/profile.jpg']){
  assert.equal(f.c.alternateClubCover(new URL(url)),'');
 }
});
test('issue dialog drops the broken cover after a single public fallback, keeps the restored one',()=>{
 const render=html.slice(html.indexOf('function openMagazineIssue('),html.indexOf('function closeMagazineIssue('));
 assert.match(render,/class="mag-modal-cover"[^>]+onload="streamCoverLoaded\(this\)" onerror="clubCoverFailed\(this,true\)"/);
 for(const restored of [true,false]){
  const f=fixture(),n=f.node('https://selectel-api.youselllikeagod-magazine.ru/media/journal/issue.jpg');
  n.remove=()=>{n.isConnected=false};
  f.c.clubCoverFailed(n,true);f.tick();
  assert.equal(n.src,'https://reserve-api.youselllikeagod-magazine.ru/media/journal/issue.jpg');
  assert.equal(n.isConnected,true);
  if(restored)f.c.streamCoverLoaded(n);else f.c.clubCoverFailed(n,true);
  assert.equal(n.isConnected,restored);
  assert.equal(f.timers.size,0);
 }
});
