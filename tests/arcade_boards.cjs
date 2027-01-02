const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const board=html.slice(html.indexOf(' // A board is a layer'),html.indexOf(' function close(){',html.indexOf(' // A board is a layer')));
function controller(context){
 return vm.runInNewContext('(()=>{'+board+';return {boardNumber,bindTileBoard,boardLayerClose}})()',context)
}
test('every arcade has two separate actions, including a single tile in the last row',()=>{
 const shelf=html.slice(html.indexOf('<div class="arcade-grid">'),html.indexOf('<div id="arcade-message"'));
 const ids=['arcade',...Object.keys(vm.runInNewContext('('+html.split(' const scheduled={').at(-1).split('};')[0].replace(/^/,'{')+'})'))];
 assert(ids.length>=6);
 for(const id of ids){
  const card=shelf.split('id="'+id+'-launch"')[1].split('</div>')[0];
  assert.match(card,/<button[^>]+arcade-play[^>]*>[^<]+<\/button>/);
  assert.match(card,/<button[^>]+arcade-badge[^>]*>[^<]+<\/button>/);
 }
 assert.doesNotMatch(html,/\.arcade-grid[^{}]*:last-child[^{}]*nth-child\(odd\)/);
 assert.match(html,/for\(const id of titles\)\{bindTileBoard\(id,cardFor\(id\)\)/)
});
test('click on a trophy never launches a game, even while locked or on a slow launch',()=>{
 const badge={setAttribute(){},disabled:true};
 let stopped=0;
 const ctrl=controller({scheduled:{plan:{title:'План горит'}},frame:null,titles:['plan'],shelf:()=>({hidden:false}),button:()=>({disabled:true})});
 ctrl.bindTileBoard('plan',{querySelector:()=>badge});
 for (const disabled of [true,false]){
  badge.disabled=disabled;
  badge.onclick({stopPropagation:()=>stopped++});
 }
 assert.equal(stopped,2);
 assert.equal(ctrl.boardLayerClose(),false)
});
test('each board reports the game’s actual unit',()=>{
 const {boardNumber}=controller({});
 assert.equal(boardNumber('wolf',5000).replace(/\s/g,' '),'5 000 ₽');
 assert.equal(boardNumber('rodeo',1),'1 встреча');
 assert.equal(boardNumber('rodeo',2),'2 встречи');
 assert.equal(boardNumber('rodeo',10),'10 встреч');
 assert.equal(boardNumber('plan',710),'710')
});
test('the default score binding follows the current game and pauses before showing a board',()=>{
 assert.match(board,/querySelectorAll\('\[data-arcade-score\]'\)/);
 assert.match(board,/win\.pause\?\.\(\);[\s\S]+boardLayerOpen\(id,el,true\)/);
 assert.match(board,/if\(token!==rankEpoch\|\|!box\.open\)return false/);
 assert.match(html,/function back\(\)\{\s+if\(boardLayerClose\(\)\)return true;/)
});
function renderResult(id,mode,member,respond){
 const child={setAttribute(){},addEventListener(){},remove(){this.isConnected=false}};
 const holder={append(el){el.isConnected=true},after(el){el.isConnected=true}};
 const events=[],win={resultBoardReady:async()=>{}},frame={contentWindow:win};
 const box={id,game:id,mode,pass:{member},win,frame,owner:()=>box.identity,identity:'one',
  q:()=>holder,doc:{createElement:()=>child},request:respond,boardNumber:()=>'',join:()=>events.push('join'),
  openRank:()=>events.push('show'),window:{GameInsights:{emit:(kind,v)=>events.push([kind,v.ref]),scoreReady:async()=>true}}};
 const code=board.slice(board.indexOf('  const finalModes='),board.indexOf('  function syncRankSurfaces'));
 const sync=vm.runInNewContext('(()=>{'+code+';return syncOutcome})()',box);sync();
 return {child,events,box,sync}
}
test('all final modes use server personal best for members and only a join action for guests',async()=>{
 for(const [game,states] of Object.entries({invasion:['lose','ended','win'],plan:['over'],wolf:['won','lost'],tower:['won','lost'],rodeo:['end'],drive:['won','lost']})){
  for(const mode of states){
   let count=0;
   const reply=async()=>{count++;return {total:43,me:{rank:32,mine:true,score:88},rows:[]}};
   const guest=renderResult(game,mode,false,reply);
   const member=renderResult(game,mode,true,reply);member.sync();guest.sync();
   await new Promise(resolve=>setImmediate(resolve));
   assert.equal(count,1);
   assert.match(member.child.textContent,/32-е место из 43/);
   assert.equal(guest.child.textContent,'Вступить в клуб');
   const e={stopPropagation(){}};member.child.onclick(e);guest.child.onclick(e);
   assert.deepEqual(member.events,['show']);assert.deepEqual(guest.events,[['offer','game.result'],['join','game.result'],'join'])
  }
 }
});
test('a pending board response never crosses profiles or restarts, no fictitious place for no score',async()=>{
 for(const change of ['restart','profile','empty','error']){
  let done;
  const r=renderResult('plan','over',true,()=>new Promise(resolve=>done=resolve));
  await new Promise(resolve=>setImmediate(resolve));
  if(change==='restart'){r.box.mode='run';r.sync()}
  if(change==='profile')r.box.identity='two';
  done(change==='empty'?{rows:[],me:null}:change==='error'?{}:{me:{mine:true,rank:1},total:2});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(r.child.textContent,change==='empty'?'Пока без места':'Доска лидеров')
 }
});

test('landscape uses a grid of covers with wrapping scores',()=>{
 const landscape=html.slice(html.indexOf('/* A wide shelf'),html.indexOf('@media(max-width:420px){\n html[data-gg-play][data-tg-native-back]:not([data-gg-keyboard]) #gg-root #gg-play-title'));
 assert.match(landscape,/@media \(orientation:landscape\)[\s\S]*?\.arcade-grid\{[^}]*repeat\(auto-fill,minmax\(/);
 assert.match(landscape,/\.arcade-badge\{[^}]*white-space:normal;overflow-wrap:anywhere/);
 assert.doesNotMatch(html,/\.arcade-grid \.card\{[^}]*padding-block:0;/)
});

test('arcades retain fixed navigation and reserve the measured bar and safe area for the last row',()=>{
 assert.match(html,/\.tabbar\{position:fixed;/);
 const start=html.indexOf('/* A wide shelf');
 const shelf=html.slice(start,html.indexOf('</style>',start));
 const rules=[...shelf.matchAll(/#tabbar\s*\{([^}]+)\}/g)].map(m=>m[1]).join(';');
 assert.doesNotMatch(rules,/position:\s*(?!fixed\b)\w+|inset:\s*auto/);
 assert.match(rules,/bottom:var\(--shelf-bottom\)/);
 assert.match(shelf,/--shelf-clearance:calc\(var\(--shelf-bottom\) \+ var\(--pl-nav,\d+px\) \+ 14px\)/);
 assert.match(shelf,/padding-bottom:var\(--shelf-clearance\)/);
 assert.match(shelf,/scroll-margin-block:[^}]*var\(--shelf-clearance/);
});

test('a clipped personal row is revealed within the board on load and on rotation',()=>{
 const code=board.slice(board.indexOf("const mine=list.querySelector('.rank-row.mine')"),board.indexOf("try{track('arcade_board_view'"));
 let height=200,observer,observed,alive=true;
 const mine={isConnected:true,getBoundingClientRect:()=>({top:270-list.scrollTop,bottom:310-list.scrollTop,height:40})};
 const list={scrollTop:0,querySelector:()=>mine,getBoundingClientRect:()=>({top:100,height,bottom:100+height})};
 class ResizeObserver{
  constructor(fn){observer=fn}
  observe(el){observed=el}
 }
 vm.runInNewContext(code,{list,window:{ResizeObserver},ResizeObserver,rankLayout:null,active:()=>alive});
 assert.equal(observed,list);
 assert.equal(list.scrollTop,90);
 list.scrollTop=40;
 observer();
 assert.equal(list.scrollTop,40);
 height=120;
 observer();
 assert.equal(list.scrollTop,130);
 alive=false;
 list.scrollTop=0;observer();
 assert.equal(list.scrollTop,0);
 assert.match(board,/rankLayout\?\.disconnect\(\);rankLayout=null/)
});
