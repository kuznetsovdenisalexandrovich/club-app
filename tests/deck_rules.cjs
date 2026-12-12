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
