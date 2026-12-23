const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');

test('only dismissible dialogs opt into simultaneous native Back, close and backdrop',()=>{
  const tags=Array.from(html.matchAll(/<div class="center-modal-overlay" id="([^"]+)" data-compact-dialog[^>]*>/g));
  const names=tags.map(m=>m[1]);
  for(const name of ['reward-confirm','nb-cal','lite-offer','perf-offer','schedule-lesson','mag-issue'])
    assert.ok(names.includes(name+'-overlay'),name);
  for(const name of ['nb-mand','paid-claim','sub-cancel','ask-denis-popup'])
    assert.ok(!names.includes(name+'-overlay'),name);
  for(const [tag,id] of tags){
    assert.match(tag,/onclick="if\(event.target===this\)\s*\w+\(\)"/,id);
    const start=html.indexOf(tag);
    const body=id==='mag-issue-overlay'?html.slice(html.indexOf('function openMagazineIssue('),html.indexOf('function closeMagazineIssue(')):html.slice(start,html.indexOf('\n</div>',start));
    assert.match(body,/<button [^>]*aria-label="Закрыть[^"]*"[^>]*>\s*<svg/,id);
  }
  assert.match(html,/hasNativeTgBack\(\)&&!layer.el.hasAttribute\('data-compact-dialog'\)/);
});

test('correct browser touch adjustment only for a backdrop tap, never a control or scroll',()=>{
  const handlers={};
  let dismissals=0,hit;
  const overlay={click:()=>dismissals++};
  const panel={parentElement:overlay,addEventListener:(type,fn)=>handlers[type]=fn};
  const start=html.indexOf("function bindCompactBackdrop(panel)");
  assert.ok(start>0);
  vm.runInNewContext(html.slice(start,html.indexOf("window.addEventListener('DOMContentLoaded'",start))+'bindCompactBackdrop(panel)',{panel,
    document:{querySelectorAll:()=>[panel],elementFromPoint:()=>hit}
  });
  const tap={pointerType:'touch',target:panel,detail:1};
  hit=overlay;
  handlers.pointerdown(tap);handlers.pointercancel();handlers.click(tap);
  handlers.pointerdown(tap);handlers.click({...tap,target:{}});
  hit=panel;
  handlers.pointerdown(tap);handlers.click(tap);
  assert.equal(dismissals,0);
  hit=overlay;
  handlers.pointerdown(tap);handlers.click(tap);handlers.click(tap);
  assert.equal(dismissals,1);
});

test('changing the discount requires fresh confirmation and one submission',async()=>{
  const btn={isConnected:true}, slider={value:'500'}, calls=[];
  const fields={'fd-slider':slider,'fd-preview':{},'freediscount-overlay':{classList:{contains:()=>false}}};
  const ctx=vm.createContext({
    document:{querySelector:()=>btn,getElementById:id=>fields[id]},
    telegramId:7,API_URL:'',smSliderFill(){},t:s=>s,showToast(){},
    async apiRequest(url,opts){calls.push(JSON.parse(opts.body));return {new_price:390}}
  });
  vm.runInContext(html.slice(html.indexOf('let freeDiscountRevision='),html.indexOf('function openSubManageAt(')),ctx);
  vm.runInContext('freeDiscountStatus={cost:990}',ctx);
  await ctx.applyFreeDiscount(btn);
  slider.value='600';
  ctx.updateFreeDiscountPreview();
  assert.equal(btn.textContent,'freediscount.apply');
  await ctx.applyFreeDiscount(btn);
  assert.deepEqual(calls,[]);
  const pending=ctx.applyFreeDiscount(btn);
  assert.ok(slider.disabled && btn.disabled);
  await Promise.all([pending,ctx.applyFreeDiscount(btn)]);
  assert.deepEqual(calls,[{telegram_id:7,amount:600}]);
});
