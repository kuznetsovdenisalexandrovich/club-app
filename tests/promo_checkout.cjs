const fs=require('fs'),vm=require('vm'),assert=require('assert'),cp=require('child_process');
const repo=require('path').resolve(__dirname,'..');
const html=fs.readFileSync(repo+'/index.html','utf8');
const before=cp.execFileSync('git',['show','HEAD:index.html'],{cwd:repo,encoding:'utf8',maxBuffer:20e6});
// Vendored SDK has private duplicate names; application declarations stay guarded.
const names=s=>[...s.replace(/<script id="club-telegram-sdk">[\s\S]*?<\/script>/,'').matchAll(/(?:async\s+)?function\s+(\w+)\s*\(/g)].map(x=>x[1]);
// v924 retires the meeting-to-library jump and both scroll observers.
// v930 removes the assistant rating buttons and their handler.
// v952 replaces facts with profileActions and moves clamping and encoding into the two image editors.
const retired=new Set(['showMeetingLecture','stopMeetingAlignment','alignMeetingLesson','aiFeedback','facts','clampCrop','cropData']);
const oldNames=names(before),currentNames=names(html);
for(const n of retired)assert(!html.includes(n+'('));
assert.deepEqual(oldNames.filter(n=>!retired.has(n)&&!currentNames.includes(n)),[]);
for(const n of new Set(currentNames))assert(currentNames.filter(x=>x===n).length<=Math.max(1,oldNames.filter(x=>x===n).length));
const scripts=[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1]).join('\n');
new vm.Script(scripts);console.log('OK live script syntax; no lost functions or new duplicate declarations');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
let id='77',platform='telegram',calls=[],answer='ok';const values=new Map();
const ctx=vm.createContext({URL,Map,Date,JSON,Number,String,crypto:require('crypto').webcrypto,ggGuestKey:()=> 'test-guest',API_URL:'https://synthetic.test',promoCode:'oct',ivIdent:()=>platform==='telegram'?{tg_init:'signed'}:{vk_query:'signed'},vkUserId:()=>id,telegramId:id,localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},fetch:async(u,o)=>{const p=JSON.parse(o.body);calls.push(p);return {ok:answer!=='expired',json:async()=>answer==='expired'?{code:'checkout_expired'}:{payment_url:'https://payform.ru/test',platform,platform_user_id:answer==='foreign'?'999':id,request_id:p.request_id,plan:'promo',source:'app',status:'pending',checkout_id:'ck',expires_at:new Date(Date.now()+3600000).toISOString()}}}});
vm.runInContext(part('function personalPaymentIdentity(){','async function personalPaymentLinks(')+part('function promoRequestId(){','async function promoGo(){'),ctx);
(async()=>{const run=()=>vm.runInContext('promoServerLink()',ctx);
assert((await run()).link);const first=calls.at(-1).request_id;
assert((await run()).link);assert.equal(calls.at(-1).request_id,first);
id='88';ctx.telegramId=id;assert((await run()).link);assert.notEqual(calls.at(-1).request_id,first);
platform='vk';const tg=calls.at(-1).request_id;assert((await run()).link);assert.notEqual(calls.at(-1).request_id,tg);
answer='foreign';assert(!(await run()).link);
answer='expired';const previous=calls.at(-1).request_id;assert.equal((await run()).code,'checkout_expired');answer='ok';assert((await run()).link);assert.notEqual(calls.at(-1).request_id,previous);
console.log('OK promo: replay, account switch, platform isolation, foreign response, expired retry');})().catch(e=>{console.error(e);process.exit(1)});
