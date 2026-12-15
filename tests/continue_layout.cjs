const test=require('node:test');
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
test('Continue stays content-sized with one caption and retains the keyboard action',()=>{
 const block=html.slice(html.indexOf('<div class="hblock" data-block="continue">'),html.indexOf('<!-- /continue -->'));
 assert.match(block,/id="continue-kicker"/);
 assert.match(block,/id="continue-card" role="button" tabindex="0" onclick="openContinue\(\)"/);
 assert.doesNotMatch(block,/▶|continue-play|class="section-label"/);
 assert.doesNotMatch(html,/\.continue-card\s*\{[^}]*min-height:\s*142px/);
 assert.doesNotMatch(html,/class="video-banner-play">▶/);
});
