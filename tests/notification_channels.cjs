const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const src=html.slice(html.indexOf('async function saveNotifySetting('),html.indexOf('async function toggleNotif(key)'));
function fixture(){
  const hint={},posts=[],errors=[];
  const c={API_URL:'',telegramId:42,notifyChannel:'bot',notifyCards:true,notifyCardsPending:false,notifyChannelPending:false,
    NOTIF_CHANNELS:[{key:'bot'},{key:'push'},{key:'both'}],
    renderNotifChannel(){},renderNotificationLists(){},notificationSaveMessage:m=>errors.push(m),
    appBackLayer:()=>true,document:{getElementById:()=>hint},
    apiRequest:async(url,params)=>{const saved=JSON.parse(params.body);posts.push(saved);return {status:'ok',...saved}},
    enablePushNotifications:async()=>true};
  vm.runInNewContext(src,c);
  return {c,hint,posts,errors};
}
test('permission refusal and failed push registration never disable bot delivery',async()=>{
  for(const ch of ['push','both']){
    const {c,hint,posts}=fixture();
    c.enablePushNotifications=async(_,report)=>{report('Нет разрешения.')};
    await c.setNotifyChannel(ch);
    assert.equal(c.notifyChannel,'bot');
    assert.match(hint.textContent,/Нет разрешения/);
    assert.equal(posts.length,0);
    assert.equal(c.notifyChannelPending,false);
  }
});
test('switches wait for the setting itself and reject incomplete and contradictory replies',async()=>{
  for(const result of [{},{status:'error'},{ok:false,status:'ok',notify_cards:false,notify_channel:'push'},
      {status:'ok',notify_cards:true,notify_channel:'bot'}]){
    const {c,errors,hint}=fixture();
    c.apiRequest=async()=>result;
    await c.setNotifyChannel('push');await c.toggleNotifyCards();
    assert.equal(c.notifyChannel,'bot');assert.equal(c.notifyCards,true);
    assert.equal(errors.length,1);assert.match(hint.textContent,/подтвердить/);
  }
});
test('only one save per repeated selection and no registration for bot-only',async()=>{
  const {c,posts}=fixture();
  let requests=0;
  c.enablePushNotifications=async()=>{requests++;return true};
  await Promise.all([c.setNotifyChannel('push'),c.setNotifyChannel('push')]);
  assert.equal(c.notifyChannel,'push');
  await c.setNotifyChannel('bot');
  await Promise.all([c.toggleNotifyCards(),c.toggleNotifyCards()]);
  assert.equal(c.notifyCards,false);
  assert.equal(requests,1);assert.equal(posts.length,3);
});
test('a late permission and card update cannot change the next profile',async()=>{
  const {c,posts}=fixture();
  const permission=c.setNotifyChannel('push'), card=c.toggleNotifyCards();
  c.telegramId++;
  await Promise.all([permission,card]);
  assert.deepEqual(posts,[{telegram_id:42,notify_cards:false}]);
  assert.equal(c.notifyCards,true);
  assert.equal(c.notifyChannel,'bot');
});
