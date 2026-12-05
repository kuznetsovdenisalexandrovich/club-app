const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const root=path.join(__dirname,'..'),dir=path.join(root,'diagnostics/railway-film-pilot');
test('isolated pilot is not imported by the application or its player',()=>{
 for(const name of ['index.html','film-player.js','player-diagnostics.js','client-diagnostics.js'])assert(!fs.readFileSync(path.join(root,name),'utf8').includes('railway-film-pilot'));
 const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
 assert(!/telegram-web-app|client-diagnostics|player-diagnostics|APP_RESCUE/.test(html));
 assert(html.includes('name="referrer" content="no-referrer"'));assert(html.includes('Content-Security-Policy'));
});
test('fixture only exposes temporary neutral public film with two matching renditions',()=>{
 const fixture=JSON.parse(fs.readFileSync(path.join(dir,'fixture.json')));assert.equal(fixture.publicFilmOnly,true);assert(Number.isFinite(Date.parse(fixture.expiresAt)));
 const counts=[];
 for(const q of ['360','720']){
  const lines=fs.readFileSync(path.join(dir,q+'.m3u8'),'utf8').split('\n');assert(lines.includes('#EXT-X-ENDLIST'));
  const urls=lines.filter(x=>x&&!x.startsWith('#'));counts.push(urls.length);
  for(const item of urls){const u=new URL(item);assert.equal(u.protocol,'https:');assert(u.hostname==='t3.storageapi.dev'||u.hostname.endsWith('.t3.storageapi.dev'));
   assert(new RegExp('/named-video/381a0049ef314025b287c649e2374670/hls-[a-f0-9]{16}/'+q+'/segment-[0-9]{5}\\.ts$').test(u.pathname));
   for(const k of u.searchParams.keys())assert(['X-Amz-Algorithm','X-Amz-Credential','X-Amz-Date','X-Amz-Expires','X-Amz-SignedHeaders','X-Amz-Signature'].includes(k));
   assert(Number(u.searchParams.get('X-Amz-Expires'))<=86400);
  }
 }
 assert(counts[0]>1);assert.equal(counts[0],counts[1]);
});
