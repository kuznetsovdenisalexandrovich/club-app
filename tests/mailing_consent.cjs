const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
for(const marketing of [false,true])test('film button records only displayed data purpose; settings retain mode '+marketing,()=>{
 const c={state:{marketing_materials:marketing},mode:'film'};
 vm.runInNewContext(html.slice(html.indexOf('function legalPurposes()'),html.indexOf('function legalRender()')),c);
 assert.deepEqual(Array.from(c.legalPurposes()),['data']);c.mode='settings';assert.deepEqual(Array.from(c.legalPurposes()),marketing?['data','ads']:['data']);
});
test('explicit click opens film synchronously before background sync, never waits for a request',()=>{
 const calls=[];const c={busy:false,Date,filmConsentVersion:'v1',filmStoreChoice:r=>calls.push(['local',r]),continueFilm:()=>calls.push(['play']),sessionStorage:{removeItem(){}},legalClose:()=>calls.push(['close']),filmSyncChoice:()=>calls.push(['sync'])};c.window=c;
 vm.runInNewContext(html.slice(html.indexOf('function legalAcceptFilm(){'),html.indexOf('async function legalRejectFilm()')),c);c.legalAcceptFilm();assert.deepEqual(calls.map(x=>x[0]),['local','close','play','sync']);assert.equal(c.clubFilmAutoStart,true);assert.equal(calls[0][1].accepted,true);
});
