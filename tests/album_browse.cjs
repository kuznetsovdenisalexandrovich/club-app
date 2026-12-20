const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
function slice(start,end){
 const pos=html.indexOf(start),stop=html.indexOf(end,pos+1);
 assert(pos>=0&&stop>pos);
 return html.slice(pos,stop);
}
function fixture(){
 const owned={a:1,b:2,c:1,d:1,e:1,f:1,g:1};
 const cards=[['a','regular','rare'],['c','regular','common'],['b','regular','rare'],
              ['d','regular','legendary',true],['e','badge','rare',true],['f','raffle','rare',true],
              ['g','badge','common'],['h','badge','rare'],['i','prologue','rare',true]];
 const cardCatalog=cards.map(([key,card_class,rarity,secret])=>({key,title:key,card_class,rarity,secret,active:true}));
 const layer={scrollTop:300,classList:{add(){},remove(){}},style:{}};
 const c={cardCatalog,ownedMap:()=>owned,showToast(){},getShowSecretPref:()=>c.secret,
  telegramId:123,document:{getElementById:()=>layer,querySelector:()=>c.active},window:{},t:String,escapeHtml:String,jsArg:JSON.stringify,
  showCardDetail:card=>{c.shown=card.key;},myCards:{},wireBrowseSwipe(){},browseResetShift(){}};
 vm.createContext(c);
 vm.runInContext(slice('const CARD_RARITY_ORDER','\n')+slice('let albumRarity=', 'function setAlbumRarity')+
  slice('function isRegularCard(c)','function specialShelfHtml')+
  slice('let cardBrowseList =','function renderBrowseCard()')+
  slice('function renderBrowseCard()', 'function browseSetShift(')+
  "albumRarity='rare';this.keys=()=>cardBrowseList.map(c=>c.key).join('');",c);
 return {c,owned,layer};
}
test('album arrows follow rarity and ownership, including duplicates and both edges',()=>{
 const {c,layer}=fixture();
 c.openAlbumCard('a',true);assert.equal(c.keys(),'ab');c.browseCard(-1);assert.equal(c.shown,'a');
 layer.scrollTop=500;c.browseCard(1);assert.equal(layer.scrollTop,0);
 c.browseCard(1);assert.equal(c.shown,'b');
});
test('home ignores an old album filter, but still honours hidden cards of every class',()=>{
 const {c}=fixture();
 c.openAlbumCard('a');assert.equal(c.keys(),'abcg');
 c.secret=true;c.openAlbumCard('a',true);assert.equal(c.keys(),'abef');
 c.openAlbumCard('a');assert.equal(c.keys(),'dabefcg');
 c.secret=false;c.openAlbumCard('c');assert.equal(c.keys(),'abcg');
});
test('direct reward opens on its own and unowned cards cannot open',()=>{
 const {c}=fixture();
 c.openAlbumCard('d');assert.equal(c.keys(),'d');assert.equal(c.shown,'d');
 c.openAlbumCard('i');assert.equal(c.shown,'d');
});
test('locked badge shelf counts the owned badges in the main grid and omits hidden badges',()=>{
 const {c,owned}=fixture();vm.runInContext("albumRarity='all'",c);
 assert.match(c.badgeShelfHtml(owned,[],true),/1\/2/);
 c.secret=true;assert.match(c.badgeShelfHtml(owned,[],true),/2\/3/);
});
test('showcase returns after level block layout, without scrolling a different screen',()=>{
 const {c,layer}=fixture();
 c.active={classList:{contains:()=>true}};
 layer.removeAttribute=()=>{};layer.classList.contains=()=>false;
 c.closeCardShareSheet=c.cardHoloStop=c.loadCards=()=>{};
 let paint;c.requestAnimationFrame=fn=>paint=fn;
 c.window.scrollTo=({top})=>c.window.scrollY=top;
 for(const leave of [false,true]){
  c.window.scrollY=50;c.openAlbumCard('a',true);c.window.scrollY=0;c.closeShowcase();
  assert.equal(c.window.scrollY,0);if(leave)c.active.classList.contains=()=>false;
  paint();assert.equal(c.window.scrollY,leave?0:50);
 }
});

test('showcase returns keyboard focus to the opened album tile after a refresh, even without scroll changes',()=>{
 const {c,layer}=fixture();let paint,focused=0;
 c.active={id:'view-cards',classList:{contains:()=>true},querySelectorAll:()=>[
  {dataset:{albumKey:'b'},focus:()=>assert.fail('wrong card')},
  {dataset:{albumKey:'a'},focus:opt=>{assert(opt.preventScroll);focused++}}
 ]};
 layer.removeAttribute=()=>{};layer.classList.contains=()=>false;
 c.closeCardShareSheet=c.cardHoloStop=c.loadCards=()=>{};
 c.requestAnimationFrame=fn=>paint=fn;
 c.window.scrollY=25;c.openAlbumCard('a',true);c.closeShowcase();paint();
 assert.equal(focused,1);
});
