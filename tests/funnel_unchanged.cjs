const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
test('film preload and prepare stay identical to 78572dd independently of bonus UI',()=>{
 const code=html.slice(html.indexOf('function stopClubFilmPreload()'),html.indexOf('function filmEdition()'));
 assert.equal(require('crypto').createHash('sha256').update(code).digest('hex'),'a757a9b0e2f16148ad9a9fdab6bd5ff2c95731e5a439e010cf31fb5f6fb27380');
});
test('post-film bonus opens only for a guest with time left outside quiet mode',async()=>{
 const code=html.slice(html.indexOf('async function bwOnFilmDone('),html.indexOf('async function bwResume('));
 for(const [member,quiet,left,expected] of [[false,false,10,1],[true,false,10,0],[false,true,10,0],[false,false,0,0]]){
  let opens=0;const ctx={isMember:member,telegramId:1,API_URL:'',ivIdent:()=>({}),bwWindowMin:()=>10,apiRequest:async()=>({known:true,seconds_left:left}),bwStart:s=>assert.equal(s,left),bwOpen:()=>opens++};
  vm.runInNewContext(code,ctx);await ctx.bwOnFilmDone(true,quiet);assert.equal(opens,expected);
 }
});
test('bonus caption is neutral while loading, on empty or failed lists and outside a limited window',async()=>{
 const code=html.slice(html.indexOf('async function bwNameLoot('),html.indexOf('function bwStart('));
 const label={textContent:'Успей забрать'};
 const ctx={document:{getElementById:()=>label},bwPreview:false,saleOffer:null,saleBonusOnly:false,performance:{now:()=>1},saleDeadline:20};
 vm.runInNewContext(code,ctx);
 const neutral='Бонусы за вступление';
 for(const [limited,rows] of [[false,[]],[false,[{title:'План'}]],[true,[]],[true,null],[true,[{title:'План'}]]]){
  label.textContent='Успей забрать';ctx.saleBonusOnly=limited;
  ctx.bwLoadList=async()=>{if(!rows)throw Error('offline');return rows};
  const pending=ctx.bwNameLoot();assert.equal(label.textContent,neutral);await pending;
  assert.equal(label.textContent,limited&&rows?.length?'Забери «План»':neutral);
 }
 const pending=ctx.bwNameLoot();ctx.saleOffer={};label.textContent='Акция';await pending;
 assert.equal(label.textContent,'Акция');await ctx.bwNameLoot();assert.equal(label.textContent,'Акция');
});
test('late text settings preserve a visible offer and keep other labels editable',()=>{
 const code=html.slice(html.indexOf('function applyAppTexts('),html.indexOf('async function loadAppTexts('));
 let active=true;
 const items=['bw.bar','bw.sub','bw.title'].map(key=>({getAttribute:()=>key,textContent:'current'}));
 const ctx={t:()=> 'generic',document:{querySelectorAll:()=>items,getElementById:()=>({classList:{contains:()=>active}})}};
 vm.runInNewContext(code,ctx);ctx.applyAppTexts();
 assert.deepEqual(items.map(i=>i.textContent),['current','current','generic']);
 active=false;ctx.applyAppTexts();assert(items.every(i=>i.textContent==='generic'));
});
