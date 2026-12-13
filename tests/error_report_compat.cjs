const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('  var ОТПРАВЛЕНО = {};'),end=html.indexOf("  window.addEventListener('error'",start);
test('error reporting survives Android without AbortSignal.timeout and clears deadline',async()=>{
 const requests=[],deadlines=new Map();let id=0;
 const c={window:{},location:{search:''},AbortController,AbortSignal:{},fetch:(u,o)=>{requests.push(o);return Promise.resolve({ok:true})},setTimeout:(f,ms)=>{deadlines.set(++id,{f,ms});return id},clearTimeout:i=>deadlines.delete(i)};
 vm.createContext(c);vm.runInContext(html.slice(start,end),c);
 c.window.__reportError('profile failed','','profile_timeout');
 assert.equal(requests.length,1);assert(requests[0].signal);
 await new Promise(r=>setImmediate(r));assert.equal(deadlines.size,0);
 c.window.__reportError('profile failed','','profile_timeout');assert.equal(requests.length,1);
});
test('a late WebKit exception reports the failing call and line without launch data or covering the app',()=>{
 const events={},requests=[];
 const window={__APP_READY:true,addEventListener:(k,fn)=>{events[k]=fn}};
 const ctx={window,location:{search:''},fetch:(u,o)=>{requests.push(JSON.parse(o.body));return Promise.resolve({ok:true})}};
 const stop=html.indexOf("  }, true);",end);
 assert(stop>end);
 vm.runInNewContext(html.slice(start,stop+"  }, true);".length),ctx);
 const url='https://example.invalid/club/?tgWebAppStartParam=bm#tgWebAppData=user%3DPRIVATE%26hash%3DSECRET';
 events.error({target:window,filename:url,lineno:43,message:"ReferenceError: Can't find variable: openPersonalDigest",error:{stack:'onclick@'+url+':43:6\n#tgWebAppData%3DPRIVATE'}});
 assert.equal(requests.length,1);
 assert.equal(requests[0].where,'window.onerror');
 assert.match(requests[0].message,/openPersonalDigest/);
 assert.match(requests[0].stack,/:43:6/);
 assert.doesNotMatch(JSON.stringify(requests),/PRIVATE|SECRET|tgWebApp|example\.invalid|https:/i);
});
