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
