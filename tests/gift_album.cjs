const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const html=read('index.html');
const part=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
function setup(from='profile'){
 const focus=[],active={id:'view-'+from,contains:()=>false},overlay={scrollTop:312,classList:{contains:()=>true,add(){}},
  querySelector:()=>({focus:opts=>focus.push(opts.preventScroll)})};
 const ctx={telegramId:1,quizResult:{code:'ENMI'},quizEntryContext:'member',albumReturn:null,deckFromCards:null,
  window:{scrollY:217,scrollTo:opts=>ctx.window.scrollY=opts.top},
  document:{querySelector:()=>active,getElementById:id=>id==='quiz-overlay'?overlay:null},
  closeGiftPoints(){},closeQuiz(){overlay.scrollTop=0},loadCards(){},renders:0,
  renderQuizResult(){ctx.renders++;overlay.scrollTop=0},
  switchView(v){if(v==='cards')ctx.rememberAlbumReturn();active.id='view-'+v;ctx.window.scrollY=0}};
 vm.createContext(ctx);
 vm.runInContext(part('function rememberAlbumReturn()', 'function deckBack()')+part('function openGiftAlbum()', 'function closeGiftPoints()'),ctx);
 return {ctx,focus,active,overlay};
}
test('return from gift album via deck rules restores the same archetype result and both scroll positions',()=>{
 for(const page of ['profile','games','portal']){
  const {ctx,focus,active,overlay}=setup(page);
  ctx.openGiftAlbum();assert.equal(active.id,'view-cards');
  ctx.deckFromCards={owner:1};ctx.switchView('deck-rules');ctx.switchView('cards');ctx.albumBack();
  assert.equal(active.id,'view-'+page);assert.equal(ctx.window.scrollY,217);
  assert.equal(overlay.scrollTop,312);assert.deepEqual(focus,[true]);assert.equal(ctx.renders,1);assert.equal(ctx.albumReturn,null);
 }
});
test('album cannot revive a previous account or superseded result',()=>{
 for(const change of [ctx=>ctx.telegramId++,ctx=>ctx.quizResult={code:'ENFS'}]){
  const {ctx,focus}=setup();ctx.openGiftAlbum();change(ctx);ctx.albumBack();
  assert.equal(ctx.renders,0);assert.deepEqual(focus,[]);
 }
});
test('gift details keep a keyboard trigger, dialog focus, cross and outside dismissal together',()=>{
 assert.match(html,/<button type="button" class="qr-gift tap" aria-haspopup="dialog"/);
 assert.match(html,/id="giftpoints-overlay" data-compact-dialog onclick="if\(event.target===this\) closeGiftPoints\(\)"/);
 assert.match(html,/id="giftpoints-popup" role="dialog" aria-modal="true" tabindex="-1"/);
 assert.match(html,/onclick="closeGiftPoints\(\)"><svg/);
 assert.match(html,/next\.querySelector\('[^']*#giftpoints-popup/);
});
test('point links use the theme link colour for both text and underline, leaving buttons neutral',()=>{
 for(const css of [html,read('premium.css')]){
  for(const name of ['#view-premium .vp-goal-card a[data-vp-earn]','#donate-section .points-presets button','#donate-section #donate-refresh']){
   const rule=css.split(name+'{')[1].split('}')[0];
   assert.match(rule,/color:var\(--club-link-ink\)/);assert.match(rule,/text-decoration:underline/);
   assert.doesNotMatch(rule,/text-decoration-color:(?!currentColor)/);
  }
  assert.match(css,/\[data-theme="dark"\]\{--club-link-ink:/);
  assert.match(css,/#donate-section #donate-btn\{[^}]*color:var\(--text\)/);
 }
});
