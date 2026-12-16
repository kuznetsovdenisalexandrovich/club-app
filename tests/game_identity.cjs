const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('index.html');
const ui = read('ignore-game-ui.js');
function fn(text, name) {
  const match = text.match(new RegExp('(?:async )?function ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}'));
  assert.ok(match, name);
  return match[0];
}

test('game primaries and score use the game palette, including detached dialogs', () => {
  assert.match(html, /#gg-root #gg-final-wrap \.gg-btn-primary,\s*#gg-pops [^{]+\.gg-btn-primary\{[^}]*background:var\(--gg-send\)/);
  assert.match(html, /\.gg-score\{[^}]*background:var\(--gg-fill\)/);
  assert.doesNotMatch(html, /#gg-final-wrap \.gg-score\{[^}]*background:none/);
  assert.doesNotMatch(html, /(?:#gg-final-wrap|#gg-pops|#gg-root #kq-panel|#kq-lecture|#game-share-overlay)[^{}\n]*\{[^}]*var\(--warm\)/);
  assert.ok(html.includes(ui.trim()), 'messenger bundle must match the standalone file');
});

test('native Back in the messenger follows web leave, AI games still confirm', () => {
  const calls = [];
  const c = {ggS:null,ggBackToList:()=>calls.push('list'),ggPop:id=>calls.push(id)};
  for(const messenger of [true,false]){
    c.document={getElementById:()=>({classList:{contains:key=>messenger&&key==='ignore-open'}})};
    vm.runInNewContext(fn(html,'ggQuitAsk')+';ggQuitAsk()',c);
  }
  assert.deepEqual(calls,['list','gg-m-quit']);
});

test('only live messenger parties are offered for continuation', () => {
  const calls=[];
  const c={savedKey:()=>'key',localStorage:{setItem(){}},ggRemember:()=>calls.push('live'),
    ggFinished:(p,title,notify)=>calls.push([p.session_id,notify])};
  for(const status of ['live','won','finished','lost']){
    c.state={id:status,status};
    vm.runInNewContext(fn(ui,'ignoreRemember')+';ignoreRemember()',c);
  }
  assert.deepEqual(calls,['live',['won',false],['finished',false],['lost',false]]);
});

test('a failed restore keeps the draft, retry restores the same session, only missing sessions restart',async()=>{
  const el={value:'draft',classList:{remove(){}}}, calls=[];
  let status=503;
  const c={busy:false,active:true,state:null,pending:null,options:{resumeId:'party'},
    root:{querySelector:()=>el},$:()=>el,setBusy:on=>c.busy=on,loadFailed:()=>calls.push('retry'),
    ignoreStart:()=>calls.push('start'),ignoreRender:()=>calls.push('render'),ignoreRemember:()=>{},
    ignoreApi:async(action,{id})=>{
      assert.equal(c.busy,true);
      assert.equal(id,'party');
      if(status) throw {status};
      return {id,status:'live',turns:[]};
    }};
  const run=vm.runInNewContext(fn(ui,'loadParty')+';loadParty',c);
  await run();
  assert.equal(c.busy,false);
  assert.equal(el.value,'draft');
  status=0;
  await run();
  assert.equal(c.state.id,'party');
  assert.equal(el.value,'draft');
  c.state=null;
  status=404;
  await run();
  assert.deepEqual(calls,['retry','render','start']);
});

test('expanded video recovery remains in flow in both game players', () => {
  const learning = read('quiz-recommendations.css');
  assert.ok(html.includes(learning.trim()));
  for (const [css,scope] of [[ui, '#dialog-body'], [learning,'#learning-slot']]) {
    assert.ok(css.includes(scope+' .native-film-help-panel{position:static'));
    assert.ok(css.includes(scope+' .native-film-notice{right:60px'));
    assert.ok(css.includes(scope+' .native-film-help:not(:has(> :not([hidden]))){display:none}'));
  }
});
