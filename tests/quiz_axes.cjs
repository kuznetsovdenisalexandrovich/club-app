const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function part(a,b){
  const start=html.indexOf(a),end=html.indexOf(b,start);
  assert.ok(start>=0&&end>start);
  return html.slice(start,end);
}
function setup(){
  const storage=new Map();
  const c=vm.createContext({telegramId:1,quizResult:null,QUIZ_RESULTS:{ENMI:{}},escapeHtml:String,
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  const run=s=>vm.runInContext(s,c);
  run(part('const QUIZ_AXES =','const QUIZ_RESULTS ='));
  run(part('function quizStorageKey()', '/* ЗНАК БОГА'));
  run(part('function savedQuizResult()', 'function openQuiz(restart,context)'));
  run(part('function quizVotesAxes(', 'function renderQuizResult('));
  return c;
}
test('Every possible answer pattern survives the four-vote round trip',()=>{
  const c=setup();
  for(let n=0;n<4096;n++){
    const r=c.quizScore(Array.from({length:12},(_,i)=>(n>>i)&1));
    const votes=r.axes.map(a=>Math.round(a.share*3));
    assert.deepEqual(c.quizVotesAxes(r.code,votes),r.axes);
  }
  assert.match(html,/axis_votes: score.axes.map/);
});
test('Legacy profile gives four directions outside details, without invented percentages',()=>{
  const c=setup();
  const u={quiz_code:'ENMI',quiz_second_code:'LNMI'};
  c.restoreQuizProfile(u);
  const old=c.quizAxesHtml(c.savedQuizResult());
  assert.equal((old.match(/direction-only/g)||[]).length,4);
  assert.doesNotMatch(old,/qr-axis-pct/);
  assert.doesNotMatch(part('function renderQuizResult(', 'async function shareQuizResult('),/<details class="quiz-details"/);
  const counts={code:'ENMI',second:'LNMI',votes:[2,3,2,3]};
  c.restoreQuizProfile({...u,ui_prefs:{quiz_axes_v1:counts}});
  c.restoreQuizProfile(u);
  const shown=c.quizAxesHtml(c.savedQuizResult());
  assert.equal((shown.match(/67%/g)||[]).length,2);
  assert.equal((shown.match(/100%/g)||[]).length,2);
  c.telegramId=2;
  assert.equal(c.savedQuizResult(),null);
  c.restoreQuizProfile({...u,ui_prefs:{quiz_axes_v1:{...counts,code:'LNMI'}}});
  assert.equal(c.savedQuizResult().axes.length,0);
});
