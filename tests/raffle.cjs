const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync('index.html','utf8');
const code=html.slice(html.indexOf('let raffleCurrent ='),html.indexOf('let cardBrowseList ='));
function fixture(apiRequest){
 const el={style:{}},c={telegramId:null,isMember:false,document:{getElementById:()=>el},API_URL:'',apiRequest,t:k=>k,escapeHtml:s=>s,showToast:()=>{}};
 vm.runInNewContext(code,c);return {c,el};
}
test('restored account reads its own registration only when a draw exists',async()=>{
 for(const active of [true,false]){
  let count=0;
  const {c,el}=fixture(async url=>{count++;return {current:active?{key:'one',registered:url.includes('telegram_id=9')}:null}});
  await c.loadRaffle();c.telegramId=9;c.isMember=true;c.syncRaffleProfile();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(count,active?2:1);if(active)assert.match(el.innerHTML,/raffle.registered/);
 }
});
test('successful registration survives double tap and failed refresh',async()=>{
 let posts=0;
 const {c,el}=fixture(async (url,opts)=>{
  if(opts.method==='POST'){posts++;return {registered:true}}
  if(posts)throw Error('offline');
  return {current:{key:'one'}};
 });
 c.telegramId=1;await c.loadRaffle();c.isMember=true;c.syncRaffleProfile();
 assert.match(el.innerHTML,/raffle.cta/);
 await Promise.all([c.registerForRaffle(),c.registerForRaffle()]);
 assert.equal(posts,1);assert.match(el.innerHTML,/raffle.registered/);
});
test('server deadline is UTC, honours explicit offsets and stops expired clicks',async()=>{
 let calls=0;
 const {c,el}=fixture(async()=>{calls++;return {current:{key:'one',register_to:'2020-01-01T10:00:00'}}});
 assert.equal(c.raffleDeadline('2026-12-12T10:00:00'),Date.parse('2026-12-12T13:00:00+03:00'));
 assert.equal(c.raffleDeadline('2026-12-12T10:00:00+03:00'),Date.parse('2026-12-12T07:00:00Z'));
 c.telegramId=1;c.isMember=true;await c.loadRaffle();await c.registerForRaffle();
 assert.doesNotMatch(el.innerHTML,/button/);assert.equal(calls,1);
});
test('winner shows the API entry count rather than a missing participant field',async()=>{
 const {c,el}=fixture(async()=>({current:null,last:{winner_name:'Денис',participants:37}}));
 await c.loadRaffle();assert.match(el.innerHTML,/Записалось: 37/);
});
