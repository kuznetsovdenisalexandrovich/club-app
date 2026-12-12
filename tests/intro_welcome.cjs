const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
test('welcome waits for the introduction request already started by home', async () => {
  let finish, calls = 0, renders = 0, opened = 0;
  const context = {
    telegramId: 77, isMember: true, nbPlatform: () => 'tg',
    ClubIntroduction: {load() {calls++; return new Promise(resolve => {finish = resolve})}},
    nbRenderAll() {renders++},
    openStepsPopup() {opened++}
  };
  context.window = context;
  const segment = (a,b) => html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  vm.runInNewContext('let nbLoading=false, nbFlight=null, nbState=null, nbLoaded=false;\n' +
    segment('async function nbLoad()', 'function nbRenderAll()') +
    segment('async function postPayContinue()', 'function renderPostPayTimeout()'), context);
  const home = context.nbLoad();
  const welcome = context.postPayContinue();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(opened, 0);
  assert.equal(calls, 1);
  finish(true);
  await Promise.all([home, welcome]);
  assert.equal(renders, 1);
  assert.equal(opened, 1);
});
