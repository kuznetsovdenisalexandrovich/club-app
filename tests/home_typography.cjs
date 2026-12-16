const test = require('node:test');
const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');

if (require.main === module) {
  test('home headings and their links share the collection styles', () => {
    for (const block of ['coll', 'schedule', 'menu']) {
      const match = html.match(new RegExp('data-block="' + block + '">([\\s\\S]*?)<!-- /' + block + ' -->'));
      assert.ok(match, block);
      assert.match(match[1], /class="section-label\b/);
      if (block !== 'menu') {
        assert.match(match[1], /class="section-label home-section-row\b/);
        assert.match(match[1], /class="portal-section-link"[^>]*>[^<]+<\/button>/);
      }
    }
    assert.doesNotMatch(html, /\.week-title\b[^{}]*\{[^}]*(?:font|color|letter-spacing|text-transform)/);
  });
}

// Run with page.evaluate() on a populated home page after fonts and transitions settle.
module.exports = function checkHomeTypography() {
  const props = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight',
    'letterSpacing', 'textTransform', 'color', 'textDecorationLine', 'textUnderlineOffset'];
  const styles = selector => {
    const el = document.querySelector(selector);
    if (!el || !el.getClientRects().length) throw Error('Missing visible element ' + selector);
    return getComputedStyle(el);
  };
  const labels = ['#coll-strip-block .section-label > span', '[data-block=schedule] .week-title > span', '[data-block=menu] .week-title'];
  const links = ['#coll-strip-count', '[data-block=schedule] .portal-section-link'];
  const differences = [];
  for (const [reference, ...peers] of [labels, links]) {
    const ref = styles(reference);
    for (const selector of peers) {
      const style = styles(selector);
      for (const prop of props) {
        if (style[prop] !== ref[prop]) differences.push({selector, prop, expected:ref[prop], actual:style[prop]});
      }
    }
  }
  return differences;
};
