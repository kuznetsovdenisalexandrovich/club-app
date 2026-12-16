const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('function ggHelp(){');
const source = html.slice(start, html.indexOf('/* ═══ ПОЛЕ ВВОДА', start));

function fixture() {
  const layers = new Map();
  const copy = {h:{dataset:{}}, p:{dataset:{}}};
  const visible = () => [...layers.values()].filter(el => el.classList.contains('gg-open'));
  const document = {
    documentElement: {dataset:{}, hasAttribute:name => name === 'data-gg-play'},
    querySelector(selector) {
      if (selector === '#gg-pops .gg-overlay.gg-open') return visible()[0];
      return copy[selector.slice(-1)];
    },
    getElementById(id) {
      if (!layers.has(id)) {
        const classes = new Set();
        const modal = {scrollTop:82, focus(){}};
        layers.set(id, {id, querySelector:() => modal,
          addEventListener(){}, removeEventListener(){},
          classList:{contains:c => classes.has(c), add:c => classes.add(c), remove:c => classes.delete(c)}});
      }
      return layers.get(id);
    }
  };
  const ctx = vm.createContext({document, queueMicrotask, ggS:{failedTurn:{text:'ход'}},
    appBackLayer:() => visible()[0], t:key => key});
  vm.runInContext(source, ctx);
  return {ctx, copy, open:() => visible().map(el => el.id)};
}

test('Game help follows the selected section and restarts at the top', () => {
  const {ctx, copy, open} = fixture();
  for (const [category, key] of [['', 'categories'], ['quizzes', 'quizzes'], ['ai', 'howto']]) {
    ctx.document.documentElement.dataset.gamesCategory = category;
    ctx.ggHelp();
    assert.deepEqual(open(), ['gg-m-howto']);
    for (const part of ['h','p']) assert.equal(copy[part].textContent, 'games.'+key+'_'+part);
    const modal = ctx.document.getElementById('gg-m-howto').querySelector('.gg-modal');
    assert.equal(modal.scrollTop, 0);
    modal.scrollTop = 42;
    ctx.ggClose('gg-m-howto');
  }
});

for (const action of ['stay', 'exit', 'other game', 'already recovered']) {
  test('Late turn failure while deciding to exit: '+action, async () => {
    const {ctx, open} = fixture();
    ctx.ggPop('gg-m-quit');
    ctx.ggPop('gg-m-fail');
    assert.deepEqual(open(), ['gg-m-quit']);
    ctx.ggClose('gg-m-quit');
    if (action === 'exit') ctx.ggS = null;
    if (action === 'other game') ctx.ggS = {failedTurn:{text:'другой ход'}};
    if (action === 'already recovered') ctx.ggS.failedTurn = null;
    await Promise.resolve();
    assert.deepEqual(open(), action === 'stay' ? ['gg-m-fail'] : []);
  });
}

test('Dialog labels, game level links and icons', () => {
  const dialogs = html.slice(html.indexOf('<div id="gg-pops">'), html.indexOf('<!-- ══ ТУР ДЛЯ ГОСТЯ'));
  const labels = [...dialogs.matchAll(/role="dialog"[^>]+aria-labelledby="(gg-[^"]+)"/g)];
  assert.equal(labels.length, 8);
  for (const [, id] of labels) assert.ok(dialogs.includes('id="'+id+'"'));
  assert.doesNotMatch(dialogs, /\p{Emoji_Presentation}|✕/u);
  const level = dialogs.slice(0, dialogs.indexOf('id="gg-m-member"'));
  assert.match(level, /ggClose\('gg-m-level'\);openLessonLevels\(\)/);
  assert.doesNotMatch(level, /switchView/);
});
