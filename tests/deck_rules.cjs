const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/../index.html','utf8');
const between=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
function env(){
 const box={},requests=[];
 const c={telegramId:7,API_URL:'https://test',document:{getElementById:()=>box},loadGods:async()=>{},
 apiRequest:url=>new Promise((resolve,reject)=>requests.push({url,resolve,reject})),
 renderPackBanner(){},renderCardsBadge(){},renderCollectionStrip(){},renderCardsAlbum(){},updateAppBadge(){},nbRenderStart(){}};
 vm.createContext(c);
 vm.runInContext('let cardCatalog=[],myCards=null;'+between('let cardsPending=null;','function ownedMap(){')+
 between('function isRegularCard(c){','\n')+between('async function renderDeckRulesChances(){','/* ── Сообщить о баге'),c);
 return {c,box,requests};
}
const rare={active:true,key:'a',rarity:'rare'};
test('rules share the pending album request and show only public regular cards without waiting for ownership',async()=>{
 const {c,box,requests}=env();const album=c.loadCards(),rules=c.renderDeckRulesChances();
 assert.equal(requests.length,2);
 requests[0].resolve([rare,{...rare,secret:true},{...rare,active:false},{...rare,card_class:'badge'}]);
 await rules;assert.equal(box.innerHTML,'<div><span>Редкие</span><strong>1</strong></div>');
 requests[1].resolve({owned:[]});await album;
});
test('catalog retry clears album error while preserving the fetched ownership',async()=>{
 const {c,box,requests}=env();const album=c.loadCards(),rules=c.renderDeckRulesChances();
 requests[0].reject(Error('private'));requests[1].resolve({owned:[]});await Promise.all([rules,album]);
 assert.match(box.innerHTML,/Повторить загрузку/);assert(vm.runInContext('cardsLoadError',c));
 const retry=c.renderDeckRulesChances();requests[2].resolve([]);await retry;
 assert.match(box.innerHTML,/наполняется/);assert(!vm.runInContext('cardsLoadError',c));
 await c.renderDeckRulesChances();assert.equal(requests.length,3);
});
test('switching to a guest discards late account data and only requests the public catalog',async()=>{
 const {c,requests}=env();const album=c.loadCards();c.telegramId=null;const rules=c.renderDeckRulesChances();
 assert.equal(requests[2].url,'https://test/cards/catalog');
 requests[2].resolve([]);await rules;
 requests[0].resolve([rare]);requests[1].resolve({owned:[rare]});await album;
 assert(vm.runInContext('!cardCatalog.length && myCards===null',c));
});
test('returning before a catalog retry finishes refreshes the open album without a new request',async()=>{
 const {c,requests}=env();
 const pending=c.loadCards();
 requests[0].reject(Error('offline'));requests[1].resolve({owned:[]});await pending;
 let album=0,strip=0;
 c.renderCardsAlbum=()=>album++;
 c.renderCollectionStrip=()=>strip++;
 const retry=c.renderDeckRulesChances();
 c.document.getElementById=id=>id==='view-cards'?{classList:{contains:k=>k==='active'}}:{};
 requests[2].resolve([rare]);await retry;
 assert.equal(requests.length,3);assert.equal(strip,1);assert.equal(album,1);
});
test('album and rules restore both previous positions, and discard stale account origins',()=>{
 const views={portal:{id:'view-portal',contains:()=>true},cards:{id:'view-cards'},rules:{id:'view-deck-rules'}};
 const focus=[],strip={scrollLeft:86},deck={focus:()=>focus.push('rules')},link={isConnected:true,focus:()=>focus.push('home')};
 const c={telegramId:123,window:{scrollY:432,scrollTo:({top})=>c.window.scrollY=top},view:views.portal,
  document:{querySelector:()=>c.view,activeElement:link,getElementById:id=>id==='coll-strip'?strip:deck},
  switchView(v){if(v==='cards')c.rememberAlbumReturn();c.view=views[v];c.window.scrollY=0;}};
 vm.createContext(c);
 vm.runInContext('let albumReturn=null,deckFromCards=null;'+between('function rememberAlbumReturn()', 'async function renderDeckRulesChances()'),c);
 c.switchView('cards');strip.scrollLeft=0;c.view=views.rules;
 vm.runInContext('deckFromCards={owner:telegramId,top:98}',c);
 c.deckBack();assert.equal(c.view,views.cards);assert.equal(c.window.scrollY,98);
 c.albumBack();assert.equal(c.view,views.portal);assert.equal(c.window.scrollY,432);
 assert.deepEqual(focus,['rules','home']);assert.equal(strip.scrollLeft,86);
 c.switchView('cards');c.telegramId=456;c.albumBack();
 assert.equal(c.view,views.portal);assert.equal(c.window.scrollY,0);assert.equal(focus.length,2);
});

test('incomplete ownership replies cannot erase a previously loaded album, real empty lists can',async()=>{
 const {c,requests}=env();
 async function refresh(mine){
  const n=requests.length,pending=c.loadCards();
  requests[n].resolve([rare]);requests[n+1].resolve(mine);
  await pending;
 }
 const current={owned:[{card_key:'a',count:1}],unopened_packs:[]};
 await refresh(current);
 for(const bad of [{},{owned:[null]},{owned:[{card_key:'a',count:0}]},{owned:[],unopened_packs:'unknown'}]){
  await refresh(bad);
  assert.equal(vm.runInContext('myCards',c),current);
  assert.equal(vm.runInContext('cardsLoadError',c),false);
 }
 await refresh({owned:[]});
 assert.equal(vm.runInContext('myCards.owned.length',c),0);
});
test('malformed first collection response leaves retry available, no previous account data',async()=>{
 const {c,requests}=env();
 const first=c.loadCards();requests[0].resolve([rare]);requests[1].resolve({owned:[{card_key:'a',count:1}]});await first;
 c.telegramId=8;
 const second=c.loadCards();requests[2].resolve([rare]);requests[3].resolve({});await second;
 assert(vm.runInContext('myCards===null && cardsLoadError',c));
});
