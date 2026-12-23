const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/../legal-center.js','utf8');
function setup(){
 const metrics={shown:0,requests:0};let resolve;
 const c={filmStatusForAccount:()=>null,filmLookup:null,pendingSettingsSave:null,run:0,mode:'settings',modal:null,state:null,busy:false,declined:false,legalChecking:false,continueFilm:null,validUntil:0,Date,crypto:{randomUUID:()=> 'id'},prepareClubFilm(){},legalRender(){},legalShowModal(){metrics.shown++;c.modal={};},legalClose(){c.run++;c.legalChecking=false;c.continueFilm=null;c.modal=null;},legalRequest(){metrics.requests++;return new Promise(r=>resolve=r)},legalSaved(d){c.state=d;c.validUntil=Date.now()+30000},legalEvent(){},label:x=>x,filmLocalChoice:()=>null,filmSyncChoice(){},ClubAppRescue:{mark(){}}};c.window=c;
 vm.createContext(c);vm.runInContext(source.slice(source.indexOf('function applySettings('),source.indexOf('// Data-only gate.'))+source.slice(source.indexOf('window.openLegalCenter='),source.indexOf("window.addEventListener('pagehide'")),c);
 return {c,metrics,resolve:d=>resolve(d)};
}
test('public film asks locally with no server prerequisite',async()=>{const s=setup();await s.c.legalOpen('film',()=>{});assert.equal(s.metrics.shown,1);assert.equal(s.metrics.requests,0);});
test('repeated click while modal open does not duplicate it',()=>{const s=setup();assert.equal(s.c.ensureClubFilmConsent(()=>{}),false);assert.equal(s.c.ensureClubFilmConsent(()=>{}),false);assert.equal(s.metrics.shown,1);assert.equal(s.metrics.requests,0);});
test('remembered local choice skips modal on repeated entry',()=>{const s=setup();s.c.filmLocalChoice=()=>({accepted:true});assert.equal(s.c.ensureClubFilmConsent(()=>{}),true);assert.equal(s.metrics.shown,0);assert.equal(s.metrics.requests,0);});
test('merely initializing legal script never opens a film modal',()=>{const s=setup();assert.equal(s.metrics.shown,0);assert.equal(s.metrics.requests,0);});
test('manual settings still load authoritative server choices',async()=>{const s=setup();const pending=s.c.legalOpen();assert.equal(s.metrics.shown,1);assert.equal(s.metrics.requests,1);s.resolve({can_receive:true});await pending;assert.equal(s.metrics.shown,1);});
test('inline and standalone implementations match',()=>{const html=fs.readFileSync(__dirname+'/../index.html','utf8');assert.equal(html.match(/<script id="legal-center-js">([\s\S]*?)<\/script>/)[1].trim(),source.trim());});
