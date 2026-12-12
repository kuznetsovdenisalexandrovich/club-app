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
