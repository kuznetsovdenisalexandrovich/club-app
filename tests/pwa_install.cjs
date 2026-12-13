const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const src=html.slice(html.indexOf('function isIosSafari(ua)'),html.indexOf('function hsOpenInSafari()'))+html.slice(html.indexOf('function iosSafariDevice()'),html.indexOf('async function proceedToWebLogin('));
const key='a'.repeat(32);
function browser(standalone, cookie='', url='?installed=1'){
 const location=new URL('https://club.test/club-app/'+url),calls=[];
 const c={location,URL,AbortController,setTimeout,clearTimeout,document:{cookie},history:{replaceState(a,b,next){location.href=next}},
 navigator:{userAgent:'iPhone OS 18_6 Version/26.1 Safari'},isStandaloneWebApp:()=>standalone,
 currentPlatform:()=>'',appStartParam:()=>location.searchParams.get('startapp')||'',savedSessionToken:()=>'',
 funnelSuppressed:false,API_URL:'https://test',finishWebLogin:(id,token)=>calls.push([id,token]),
 fetch:async(u,opts)=>{assert.equal(JSON.parse(opts.body).token,key);return {ok:true,status:200,json:async()=>({session_token:'session',telegram_id:88})}}};
 vm.runInNewContext(src,c);return {c,calls};
}
test('Safari installation defers redemption until first standalone launch without local storage',async()=>{
 const {c}=browser(false,'','?install=1&startapp=link_'+key);
 assert.equal(c.setupInstallEntry(),true);
 assert.equal(c.safariRelease()[0],26);
 assert(!c.location.href.includes(key));
 assert.match(c.document.cookie,/Secure; SameSite=Strict; Max-Age=900/);
 const first=browser(true,c.document.cookie.split(';')[0]);
 assert.equal(first.c.setupInstallEntry(),false);
 assert(await first.c.webLinkLogin());
 assert.match(first.c.document.cookie,/Max-Age=0/);
 assert.equal(await first.c.webLinkLogin(),false);
 assert.deepEqual(first.calls,[[88,'session']]);
});
test('existing standalone session wins over a stale cookie and ordinary links stay direct',async()=>{
 const {c}=browser(true,'club_install='+key);c.savedSessionToken=()=>'active';
 c.setupInstallEntry();assert.equal(await c.webLinkLogin(),false);
 const normal=browser(false,'','?startapp=link_'+key);
 assert.equal(normal.c.setupInstallEntry(),false);assert(await normal.c.webLinkLogin());
});
test('a transport failure retains the install ticket for explicit retry',async()=>{
 const {c}=browser(true,'club_install='+key);
 c.setupInstallEntry();let attempts=0;c.openAccessRecovery=()=>attempts++;c.hideSplash=()=>{};
 const original=c.fetch;c.fetch=async()=>{throw Error('offline')};
 assert(await c.webLinkLogin());assert.equal(attempts,1);
 c.fetch=original;assert(await c.webLinkLogin());assert.match(c.document.cookie,/Max-Age=0/);
});
test('Login shows privacy information without promoting bot mailings',()=>{
 const notice=html.split('<p id="web-login-consent"')[1].split('</p>')[0];
 assert.match(notice,/openLegalDoc\('privacy'\)/);
 assert.doesNotMatch(notice,/рассыл|реклам|legalcenter\.(title|login")/i);
 assert.doesNotMatch(html.match(/loginAccess:'([^']+)'/)[1],/рассыл|реклам/i);
});

test('only current Safari gets the demo and the extra share-sheet step',()=>{
 const guide=html.slice(html.indexOf('function showInstallGuide(){')).split('\n}')[0]+'\n}';
 for(const [ua,show] of [['iPhone OS 18_6 Version/26.1 Safari',true],['iPhone OS 18_6 Version/18.6 Safari',false],['iPhone OS 18_6 CriOS/125 Safari',false],['Android Chrome',false]]){
  const {c}=browser(false),els={},get=id=>els[id]??={style:{},rows:[],replaceChildren(){this.rows=[]},append(...nodes){this.rows.push(...nodes)}};
  c.navigator.userAgent=ua;
  Object.assign(c.document,{getElementById:get,createElement:()=>({append(){}}),documentElement:{dataset:{theme:'dark'}}});
  Object.assign(c,{window:c,ClubTheme:{hold(){}},hideSplash(){}});
  vm.runInContext(guide+';showInstallGuide()',c);
  assert.equal(!get('hs-demo').hidden,show,ua);
  if(ua.includes('Version/'))assert.equal(get('web-add-home-screen-steps').rows.length,4);
 }
 assert(!/<video[^>]+id="hs-demo-player"[^>]+src=/.test(html));
});
