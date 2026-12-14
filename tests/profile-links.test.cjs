const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','member-profiles.js'),'utf8');
const ctx={URL};
vm.runInNewContext(source.slice(source.indexOf('function moveProfileLink'),source.indexOf('function profilePhoto')),ctx);
function check(value,addr=''){
 const bio={value},site={value:addr},note={hidden:true};
 const ok=ctx.moveProfileLink(bio,site,note);
 return [ok,bio.value,site.value,note.hidden];
}
test('move web links from profile bio, keep email and ordinary text',()=>{
 for(const site of ['t.me/name','www.example.com/a?test=1','пример.рф','example.org']){
  assert.deepEqual(check('Пишу '+site),[true,'Пишу','https://'+site,false]);
 }
 assert.deepEqual(check('info@test.ru'),[true,'info@test.ru','',true]);
 assert.deepEqual(check('Сайт https://example.com','https://example.com/'),[true,'Сайт','https://example.com/',false]);
});
test('do not silently discard conflicting websites',()=>{
 for(const text of ['t.me/two','https://second.site https://third.site']){
  assert.deepEqual(check(text,'https://first.site'),[false,text,'https://first.site',false]);
 }
 assert.equal(check('t.me/one example.org')[0],false);
});
