const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const read=name=>fs.readFileSync('arcades/posts/'+name);
const media=html.match(/const postMedia=new Set\(\[([^\]]+)\]\)/)[1].replace(/'/g,'').split(',');
const validation=html.slice(html.indexOf(' function validPostLink('),html.indexOf(' let rankDialog,rankEpoch'));
const context={};
for(const key of ['BOT_LINK','VK_APP_LINK','APP_URL']){
 const match=new RegExp("const "+key+"\\s*=\\s*'([^']+)';").exec(html);
 context[key]=match[1]
}
vm.runInNewContext(validation,context);
const accepts=context.validPostLink;
test('every arcade has a complete animation and thumbnail, loaded only on demand',()=>{
 assert.deepEqual(media,['invasion','plan','wolf','rodeo','tower','drive','friday']);
 for(const id of media){
  const gif=read(id+'.gif');
  assert.match(gif.subarray(0,6).toString(),/^GIF8[79]a$/);
  assert.equal(gif.at(-1),59);
  assert.ok(gif.includes('NETSCAPE2.0')&&gif.length<8000000);
  assert.equal(read(id+'.jpg').readUInt16BE(0),0xffd8)
 }
 assert(!html.includes('rel="preload" href="arcades/posts/'));
});
test('destinations cannot change the game or include a session, redirect, or arbitrary query',()=>{
 for(const id of media){
  for(const start of [context.BOT_LINK+'/app?startapp=',context.VK_APP_LINK+'#',context.APP_URL+'?startapp=']){
   for(const suffix of ['','_l1s0','_l530s12990904','__tg_friend','__web_friend','__vk_friend','_l12s1500__ig_story']){
    const url=start+'gs_'+id+suffix;
    assert.ok(accepts(url,id),url);
    assert.ok(!accepts(url,media.find(x=>x!==id)));
    for(const extra of ['#redirect','%0aevil','&view=1','?session=x','/../'])assert.ok(!accepts(url+extra,id))
   }
  }
  for(const prefix of ['https://t.me.evil.org/','https://vk.ru@fake.site/','http://vk.ru/app54715238#','javascript:','https://max.ru/?startapp=']){
   assert.ok(!accepts(prefix+'gs_'+id,id))
  }
 }
 assert.ok(!accepts(context.VK_APP_LINK+'#gs_invasion_l0s5','invasion'));
 assert.ok(!accepts(context.VK_APP_LINK+'#gs_invasion_l4s000000000000','invasion'))
});

test('a short portrait Telegram frame still has a playable result screen',()=>{
 const game=fs.readFileSync('arcades/v1/index.html','utf8');
 const rotationRules=[...game.matchAll(/@media\s*([^{]+)\{main\{display:none\}#rotate\{display:block/g)];
 assert.ok(rotationRules.length);
 for(const rule of rotationRules)assert.match(rule[1],/orientation:\s*landscape/);
});
