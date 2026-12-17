const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const html=fs.readFileSync('index.html','utf8');
const code=html.slice(html.indexOf('function urlBase64ToUint8Array'),html.indexOf('function startTourFromSteps'));
const key=()=>crypto.createECDH('prime256v1').generateKeys();
function setup({permission='granted',vapid=key(),old=vapid,fail=false,save='ok'}={}){
  const events=[];
  const sub={
    options:{applicationServerKey:old},
    unsubscribe:async()=>{events.push('remove');return true},
    toJSON:()=>({endpoint:'test',keys:{}})
  };
  const registration={pushManager:{
    getSubscription:async()=>old?sub:null,
    subscribe:async()=>{events.push('subscribe');return sub}
  }};
  const c={API_URL:'https://api.test',telegramId:12,hasPushSubscription:false,
    setTimeout,clearTimeout,atob,Uint8Array,crypto:crypto.webcrypto,
    isInTelegramApp:()=>false,showToast:()=>{},checkLevelUp(){},renderLevelCard(){},renderStepsPopup(){},
    PushManager:{},Notification:{requestPermission:async()=>{events.push('ask');return permission}},
    navigator:{serviceWorker:{register:async()=>registration,ready:Promise.resolve(registration)}},
    apiRequest:async(url,params)=>{
      if(url.endsWith('/vapid-public-key')){
        events.push('key');
        if(fail)throw Error('offline');
        return {public_key:vapid.toString('base64url')};
      }
      events.push('save:'+JSON.parse(params.body).telegram_id);
      return {status:save};
    }
  };
  c.window=c;
  vm.runInNewContext(code,c);
  return {c,events};
}
test('permission refusal and key failures preserve the current subscription',async()=>{
  for(const options of [{permission:'denied'},{fail:true},{old:key(),vapid:Buffer.alloc(65,4)}]){
    const {c,events}=setup(options);
    const button={};
    await c.enablePushNotifications(button);
    assert.deepEqual(events,options.permission?['ask']:['ask','key']);
    assert.equal(button.disabled,false);
    assert.equal(c.hasPushSubscription,false);
  }
});
test('repeat taps reuse a subscription and submit it once',async()=>{
  const {c,events}=setup();
  await Promise.all([c.enablePushNotifications(),c.enablePushNotifications()]);
  assert.deepEqual(events,['ask','key','save:12']);
  assert.equal(c.hasPushSubscription,true);
});
test('only a verified replacement key requires removing an old subscription',async()=>{
  const {c,events}=setup({old:key()});
  await c.enablePushNotifications();
  assert.deepEqual(events,['ask','key','remove','subscribe','save:12']);
  assert.equal(c.hasPushSubscription,true);
});
test('failed registration on server never claims success',async()=>{
  const {c,events}=setup({old:null,save:'error'});
  await c.enablePushNotifications();
  assert.deepEqual(events,['ask','key','subscribe','save:12']);
  assert.equal(c.hasPushSubscription,false);
});
test('an account change while awaiting permission stops registration',async()=>{
  const {c,events}=setup();
  const result=c.enablePushNotifications();
  c.telegramId=13;
  await result;
  assert.deepEqual(events,['ask']);
});
