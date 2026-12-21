const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
test('opening a long queue restores controls and keeps the selected track',()=>{
 const nodes={'fp-sheet':{scrollTop:617,focus(){document.activeElement=this}},'fp-overlay':{classList:{contains:()=>false,add(){}}}};
 const document={createElement(tag){
   return {tag,setAttribute(k,v){this[k]=v},querySelector(){return this.title={}},focus(){document.activeElement=this}};
 }};
 nodes['fp-list']={children:[],set innerHTML(v){this.children=[]},appendChild(row){this.children.push(row)}};
 const c={document,plEl:k=>nodes[k],plQueue:[{title:'Одна тема — часть 1'},{title:'Одна тема — часть 2'}],plIndex:1,
   plTrack:null,plTab:'queue',plCoverHtml:()=>'',hideOnbTip(){},plLoadCurrent(){c.started=c.plIndex}};
 vm.runInNewContext(html.slice(html.indexOf('function plOpenFull(){'),html.indexOf('function plJumpToMark(')),c);
 c.plOpenFull();
 assert.equal(document.activeElement,nodes['fp-sheet']);
 assert.equal(nodes['fp-sheet'].scrollTop,0);
 const rows=nodes['fp-list'].children;
 assert.equal(rows[1]['aria-current'],'true');
 assert.equal(rows[0].tag,'button');
 assert.equal(rows[0].title.textContent,c.plQueue[0].title);
 rows[0].focus();rows[0].onclick();assert.equal(c.started,0);
 c.plRenderList();assert.equal(document.activeElement,nodes['fp-list'].children[0]);
 assert.equal(document.activeElement['aria-current'],'true');
});
test('queue and timecodes use keyboard controls and expose selection',()=>{
 for(const id of ['marks','queue'])assert.match(html,new RegExp('<button [^>]*id="fp-tab-'+id+'"[^>]*aria-pressed='));
});

test('open material menu stays with its lesson when audio advances, Back can return one layer',()=>{
  const visible=new Set(), actions=[];
  const nodes={'player-video-links':{},'player-video-title':{},'player-video-lesson':{},
    'fp-overlay':{classList:{contains:()=>true}},'fp-clapper':{focus(){this.focused=true}},
    'player-video-overlay':{classList:{contains:k=>visible.has(k),
    add:k=>visible.add(k), remove:k=>visible.delete(k)
  }}};
  const c={plEl:id=>nodes[id],plIndex:0,t:()=>'Материалы',tf:(_,v)=>v.title,plQueue:[{slug:'a',title:'<Урок А>',link:'a',key_insights:[{}]},{slug:'b',link:'b'}],
    openInsightsModal:(i,src)=>actions.push([src,c.playerCardItems[i].slug]),
    openLectureLink:(i,platform,src)=>actions.push([src,platform,c.playerCardItems[i].slug])};
  const i=html.indexOf('function plOpenVideoOptions()');
  vm.runInNewContext(html.slice(i,html.indexOf('/* ── Подключение обработчиков',i)),c);
  c.plOpenVideoOptions();
  c.plIndex=1;
  assert.equal(nodes['player-video-lesson'].textContent,'<Урок А>');
  c.plGoInsights();
  assert(visible.has('open'));
  c.plGoVideo('tg');
  assert(!visible.has('open'));
  assert.ok(nodes['fp-clapper'].focused);
  c.plOpenVideoOptions();
  c.plGoVideo('tg');
  c.plQueue[1]={link:' ',title:'Только звук'};
  c.plOpenVideoOptions();
  assert.equal(nodes['player-video-lesson'].textContent,'Только звук');
  assert.doesNotMatch(nodes['player-video-links'].innerHTML,/button/);
  assert.deepEqual(actions,[['player','a'],['player','tg','a'],['player','tg','b']]);
});

test('player and material chooser have separate keyboard boundaries',()=>{
  assert.match(html,/id="fp-sheet"[^>]+role="dialog"[^>]+onkeydown="scheduleDayKeys\(event,plCloseFull\)"/);
  assert.match(html,/id="player-video-overlay" data-compact-dialog[^>]+>\s*<div[^>]+role="dialog"[^>]+onkeydown="scheduleDayKeys\(event,plCloseVideoOptions\)"/);
});
