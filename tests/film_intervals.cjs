const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
test('film sends continuous playback only, flushing on pause and page hide',()=>{
 let now=0;const batches=[],events={};
 const c={window:{addEventListener:(k,f)=>events[k]=f},document:{addEventListener:(k,f)=>events[k]=f},Date:{now:()=>now},telegramId:101,API_URL:'test',isInsideVk:()=>false,ivIdent:()=>({tg_init:'test'}),fetch:async(url,params)=>{assert(params.keepalive);batches.push(JSON.parse(params.body))}};
 vm.runInNewContext(html.slice(html.indexOf('const filmTrace='),html.indexOf('function filmHandlePlayback('))+';this.player=filmTrace;',c);
 const send=(method,time)=>{now+=1000;c.player.sample({method,time,duration:1890})};
 send('time',0);send('play');for(let i=0;i<16;i++)send('time',i);
 send('time',330);send('time',331);send('pause');send('time',500);
 send('play');send('time',70);send('time',71);events.pagehide();c.player.stop();
 assert.deepEqual(batches.map(b=>b.ref),['0-14','14-15,330-331','70-71']);
 assert(batches.every(b=>b.event==='film_intervals'&&b.tg_init==='test'));
});
