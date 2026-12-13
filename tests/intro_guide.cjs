const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('async function videoPopupMount(');
const mount = html.slice(start, html.indexOf('function videoPopupUnmount(', start));

async function openGuide(sources) {
  const slot = {
    closest: () => ({style: {removeProperty() {}}}),
    replaceChildren() {}
  };
  const ctx = {
    telegramId: 7, isMember: true, onboardingPopupPlayer: null, onboardingPopupGeneration: 0,
    API_URL: 'https://example.test', apiRequest: async () => ({sources, expires_in: 7200}),
    document: {
      getElementById: () => slot,
      createElement: () => ({setAttribute() {}, appendChild() {}})
    },
    t: key => key, fitGuideVideo() {},
    ClubFilmPlayer: class {
      constructor(element, opts) {
        this.sources = opts.sources;
        this.low = {hidden: false};
        this.auto = {hidden: false};
        this.other = {textContent: 'mirror'};
      }
    }
  };
  ctx.window = ctx;
  vm.runInNewContext(mount, ctx);
  await ctx.videoPopupMount('onboarding');
  return ctx.onboardingPopupPlayer;
}

const mp4 = {type: 'mp4', url: 'https://example.test/guide.mp4'};
test('guide with MP4 mirrors offers another server without fake quality options', async () => {
  const player = await openGuide([mp4, {...mp4, url: 'https://mirror.test/guide.mp4'}]);
  assert.equal(player.low.hidden, true);
  assert.equal(player.auto.hidden, true);
  assert.equal(player.other.textContent, 'mirror');
});
test('single video source offers retry instead of a nonexistent mirror', async () => {
  const player = await openGuide([mp4]);
  assert.equal(player.other.textContent, 'film.try_again');
});
test('a guide with a low rendition keeps both quality options', async () => {
  const player = await openGuide([{type: 'hls', url: 'https://example.test/master.m3u8', lowUrl: 'https://example.test/360.m3u8'}]);
  assert.equal(player.low.hidden, false);
  assert.equal(player.auto.hidden, false);
});
