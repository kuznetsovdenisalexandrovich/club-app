const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../member-profiles.js','utf8');
const code=source.slice(source.indexOf('const projectDrafts='),source.indexOf('function directoryCard('));
const project={title:'Клуб',description:'Обмен опытом',url:'https://example.test/club'};
function form(){
 const requests=[],renders=[],notes=[];
 const ctx=vm.createContext({
  state:{id:123,premium_active:true,project_status:'draft',revision:4},
  document:{getElementById:id=>id==="mp-project-error"?null:{scrollIntoView(){}}},editorReturn:{trigger:{}},telegramId:19,
  isMember:true,overlay:()=>({hidden:false}),status:m=>notes.push(m),ownCard(){},
  api:(url,method,data)=>new Promise(resolve=>requests.push({url,method,data,resolve})),URL
 });
 vm.runInContext(source.slice(source.indexOf('function safeLink('),source.indexOf('function link('))+code,ctx);
 ctx.projectValues=()=>project;ctx.projectEdit=()=>renders.push(ctx.state.project_status);ctx.syncProjectActions=()=>{};
 return {ctx,requests,renders,notes};
}
test('project controls follow both moderation and publication',()=>{
 const {ctx}=form(),p={project,project_status:'pending'};
 assert.equal(ctx.projectWithdrawal(ctx.state),'');
 assert.equal(ctx.projectWithdrawal(p),'Отозвать заявку');
 assert.equal(ctx.projectWithdrawal({...p,published:true}),'Скрыть проект и отозвать заявку');
 assert.equal(ctx.projectWithdrawal({project_status:'rejected',published:true}),'Скрыть проект');
 for(const project_status of ['approved','pending']){
  assert(ctx.sameSubmission({...p,project_status},project));
  assert(!ctx.sameSubmission({...p,project_status},{...project,title:'Переговоры'}));
 }
 assert(!ctx.sameSubmission({...p,project_status:'draft'},project));
});
test('incomplete or unsupported project links never pass local validation',()=>{
 const {ctx}=form();
 for(const url of ['','example.test','https://','javascript:alert(1)','https://me:auth@example.test','https://example.test/has space']){
  assert.equal(ctx.projectError({...project,url})[0],'url');
 }
 for(const k of ['title','description'])assert.equal(ctx.projectError({...project,[k]:'  '})[0],k);
 assert.equal(ctx.projectError(project),undefined);
});
test('submit and withdraw refresh status and send the new revision once',async()=>{
 const {ctx,requests,renders}=form();
 await ctx.changeProject(true);assert.equal(requests.length,0);
 const submit=ctx.changeProject(false);await ctx.changeProject(false);
 assert.equal(requests.length,1);assert.equal(requests[0].method,'POST');assert.equal(requests[0].data.revision,4);
 requests[0].resolve({...ctx.state,revision:5,project_status:'pending',project});await submit;
 await ctx.changeProject(false);assert.equal(requests.length,1);
 const withdraw=ctx.changeProject(true);assert.equal(requests[1].method,'DELETE');
 assert.deepEqual({...requests[1].data},{revision:5});
 requests[1].resolve({...ctx.state,revision:6,project_status:'draft',published:false});await withdraw;
 await ctx.changeProject(true);assert.equal(requests.length,2);
 assert.deepEqual(renders,['pending','draft']);
});
test('late receipt never reopens a closed project or writes another account',async()=>{
 for(const switched of [true,false]){
  const {ctx,requests,renders}=form();
  const submit=ctx.changeProject(false);
  if(switched)ctx.telegramId=20;else ctx.editorReturn=null;
  requests[0].resolve({...ctx.state,revision:5,project_status:'pending',project});await submit;
  assert.equal(ctx.state.revision,switched?4:5);assert.deepEqual(renders,[]);
 }
});
test('unconfirmed receipt preserves the profile and never claims success',async()=>{
 const {ctx,requests,renders,notes}=form();
 const submit=ctx.changeProject(false);requests[0].resolve({});await submit;
 assert.equal(ctx.state.revision,4);assert.deepEqual(renders,[]);assert.match(notes.at(-1),/Не удалось/);
});
