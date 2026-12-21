const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const range = (start,end) => html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const API_PROD = 'https://selectel-api.youselllikeagod-magazine.ru';
const reserve = 'https://reserve-api.youselllikeagod-magazine.ru';
const path = '/media/stories/sample-1.mp4';
function fixture(){
  const marks=[], timers=new Map(), classes=new Set(), sources=[];
  const nodes={'story-viewer':{classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}},'story-retry':{},'story-mute':{}};
  const item={id:1,video_url:API_PROD+path};
  const media=()=>({
    duration:20,currentTime:0,cloneNode:media,replaceWith(el){nodes['story-video']=el;sources.push(el)},
    play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true},load(){},removeAttribute(){},
  });
  nodes['story-video']=media();
  const c={API_PROD, API_STANDBY:'https://standby.test', URL,item,
    document:{getElementById:id=>nodes[id],querySelectorAll:()=>[{style:{}}]},
    setTimeout:fn=>{timers.set(fn,fn);return fn},clearTimeout:fn=>timers.delete(fn),
    storyCurrent:()=>item,storyNext:()=>marks.push('next'),
    track:name=>marks.push(name),storyMarkLocal(){},telegramId:42,API_URL:API_PROD,fetch:async()=>({ok:true})};
  vm.createContext(c);
  vm.runInContext('let storyGesture=null,storyPlayback=null,storySound=false,storyIdx=0;'+
    range('function storyAlternate(', 'function storyNext(')+range('function storyTogglePause(', 'function storyToggleSound(')+
    range('function storyMark(s, done)', 'function storyActionTarget(')+'storyStart(item,item.video_url,0,true);',c);
  return {c,classes,marks,nodes,sources,timers,expire(){assert.equal(timers.size,1);[...timers.values()][0]()}};
}
test('story fallback is restricted to public club story objects',()=>{
  const {c}=fixture();
  assert.equal(c.storyAlternate(API_PROD+path),reserve+path);
  assert.equal(c.storyAlternate(reserve+path),API_PROD+path);
  for (const url of [API_PROD+path+'?signature=test',API_PROD+path+'#pos',API_PROD+'/media/other.mp4','https://other.test'+path,'']){
    assert.equal(c.storyAlternate(url),'');
  }
});
test('failed sources do not mark seen or skip the story, retry marks only playback',()=>{
  const {c,marks,nodes,sources,expire}=fixture();
  expire();assert.equal(sources[1].src,reserve+path);expire();
  assert.equal(nodes['story-retry'].hidden,false);assert.deepEqual(marks,[]);assert.equal(sources.length,2);
  c.storyRetry();const v=sources[2];assert.equal(v.src,API_PROD+path);
  assert.deepEqual(marks,[]);v.onplaying();v.onplaying();v.onended();
  assert.deepEqual(marks,['story_view','story_done','next']);
});
test('resume the current position once without restarting a paused story',()=>{
  const {c,sources,timers,expire,marks}=fixture();
  const v=sources[0];v.onplaying();v.currentTime=12;v.ontimeupdate();
  c.storyTogglePause();assert(v.paused);assert.equal(timers.size,0);
  c.storyTogglePause();expire();assert.equal(sources[1].currentTime,12);sources[1].onplaying();
  assert.deepEqual(marks,['story_view']);
});
test('late media events and timers cannot reopen a closed story or mark a view',()=>{
  const {c,sources,timers,marks}=fixture();
  const v=sources[0], late=[v.onplaying,v.onerror,v.onended,...timers.values()];
  c.storyStop();for(const notify of late)notify();
  assert(v.paused);assert.equal(timers.size,0);assert.equal(sources.length,1);assert.deepEqual(marks,[]);
});
test('hidden time does not consume the deadline, explicit pause survives foreground',()=>{
  const {c,sources,timers,expire}=fixture();
  const v=sources[0];v.onplaying();v.currentTime=2;
  expire();assert.equal(sources.length,1);
  c.document.hidden=true;c.storyVisibility();assert(v.paused);assert.equal(timers.size,0);
  c.document.hidden=false;c.storyVisibility();assert(!v.paused);assert.equal(timers.size,1);
  c.storyTogglePause();c.document.hidden=true;c.storyVisibility();c.document.hidden=false;c.storyVisibility();
  assert(v.paused);assert.equal(timers.size,0);
});
test('only exhausted playback reports a story failure, including when a mirror stalls',()=>{
 const {c,sources,expire}=fixture(),alerts=[];
 c.window={ClubClientDiagnostics:{storyFailed:(video,id)=>alerts.push([video,id])}};
 assert.equal(sources[0].clubStoryPlayback,true);
 sources[0].onerror();assert.equal(alerts.length,0);
 sources[1].onplaying();assert.equal(alerts.length,0);
 expire();assert.deepEqual(alerts,[[sources[1],1]]);
});
