const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
require('node:test')('VK prompt stays quiet during a check, on failure and for a different account',async()=>{
for(const [desc,value,expect] of [['notLinked',{found:true,linked:false,in_group:false},true],['inside',{found:true,checked:true,in_group:true},false],['error',{found:true,error:'no',in_group:false},false],['unknown',{found:true,in_group:false},false],['stale',{found:true,linked:false,in_group:false},false]]){
 let finish,box={innerHTML:''},c={homeHasMark:()=>false,homeMarks:()=>({ready:true}),isMember:true,homeScreenAdded:true,tourDone:true,onbActive:false,telegramId:123,vkAccessGranted:false,API_URL:'',document:{getElementById:()=>box},fetch:()=>new Promise(r=>finish=r),t:s=>s,escapeHtml:s=>s,jsArg:JSON.stringify};
 vm.createContext(c);vm.runInContext(html.slice(html.indexOf('const ONB_NOTES ='),html.indexOf('/* ══ ПОДСКАЗКИ-ЗАСАДЫ')),c);
 c.renderOnbNotes();assert.equal(box.innerHTML,'');
 if(desc==='stale')c.telegramId=555;
 finish({ok:true,json:async()=>value});await new Promise(r=>setImmediate(r));
 assert.equal(box.innerHTML.includes('note_vk_t'),expect,desc);
 console.log('PASS',desc);
}
})
