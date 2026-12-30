'use strict';
// Each file is mixed for the phone's media channel. Reuse the same element
// across user actions and automatic scene changes, including in mobile Safari.
let musicOff=read('musicOff')==null?silent:read('musicOff')==='true';
let player,heldBattle,track,effects,battleTime=0,musicTime=0,soundSleeping=false;
let cue='',requestId=0,pendingAudio,blockedAudio=false,brokenAudio=false,startTime=0;
function soundUI(){
 for(const [id,off,noun] of [['#music',musicOff||blockedAudio||brokenAudio,'музыку'],['#mute',silent,'эффекты']]){
  const el=$(id);
  el.classList.toggle('off',off);
  el.title=id==='#music'&&brokenAudio?'Повторить загрузку музыки':(off?'Включить ':'Выключить ')+noun;
  el.setAttribute('aria-label',el.title);
 }
}
function session(active){
 // WebKit can route the default Web Audio session through the ringer.
 try{
  const s=navigator.audioSession;
  if(!s)return;
  const type=active&&!(silent&&musicOff)?'playback':'auto';
  if(s.type!==type)s.type=type;
 }catch{} // Safari versions without selectable session types.
}
function wake(){
 if(silent&&musicOff)return;
 session(true);
 try{
  if(!ac||ac.state==='closed'){
   ac=new (window.AudioContext||window.webkitAudioContext)();
   effects=ac.createGain();effects.connect(ac.destination);
   effects.gain.value=silent?0:1;
  }
  if(ac.state!=='running')ac.resume().catch(()=>{});
 }catch{} // The media player works independently of Web Audio.
}
function musicFor(s){
 switch(s){
  case 'menu':return 'menu';
  case 'pause':case 'bonus':return 'pause';
  case 'win':case 'passed':return 'victory';
  case 'lose':return 'defeat';
  case 'ended':return 'result';
  case 'run':return zone().track
 }
}
const sting=name=>name==='victory'||name==='defeat';
const isBattle=name=>worlds.some(w=>w.track===name);
function stopTrack(){
 ++requestId;
 pendingAudio?.abort();pendingAudio=null;
 if(!track)return;
 if(track===player){
  player.onended=player.onerror=player.onloadedmetadata=null;
  musicTime=player.currentTime||musicTime;
  player.pause()
 }else{
  musicTime=(musicTime+Math.max(0,ac.currentTime-startTime))%track.buffer.duration;
  track.onended=null;track.stop();track.disconnect()
 }
 track=null;
}
function releasePlayer(audio){
 if(!audio)return;
 audio.pause();audio.removeAttribute('src');audio.load()
}
function stopArcade(){
 soundSleeping=true;stopTrack();session(false);
 releasePlayer(player);releasePlayer(heldBattle);heldBattle=player=null;
 if(ac?.state==='running')ac.suspend().catch(()=>{})
}
function afterSting(id){
 if(id!==requestId||!sting(cue))return;
 stopTrack();cue='result';musicTime=0;syncTrack()
}
function musicFailure(id){
 if(id!==requestId)return;
 if(sting(cue)){afterSting(id);return}
 stopTrack();brokenAudio=true;soundUI()
}
// Fallback for an unavailable media decoder or automatic scene changes
// blocked by a webview after the user has unlocked Web Audio.
async function decodedTrack(url,id){
 const abort=pendingAudio=new AbortController();
 try{
  const res=await fetch(url,{signal:abort.signal});
  if(!res.ok)throw Error();
  const data=await res.arrayBuffer();
  if(id!==requestId)return;
  const decoded=await ac.decodeAudioData(data);
  if(id!==requestId)return;
  pendingAudio=null;
  if(ac.state!=='running'){
   blockedAudio=true;soundUI();return
  }
  track=ac.createBufferSource();track.buffer=decoded;
  track.loop=!sting(cue);track.connect(ac.destination);
  if(!track.loop)track.onended=()=>afterSting(id);
  startTime=ac.currentTime;track.start(startTime,musicTime%decoded.duration)
 }catch{musicFailure(id)}
}
function startTrack(){
 const id=++requestId,url='music/'+cue+'.mp3';
 const failed=err=>{
  if(id!==requestId)return;
  stopTrack();
  // Safari may finish resuming the context after rejecting media.play().
  if(ac&&ac.state!=='closed'){decodedTrack(url,requestId);return}
  if(err?.name==='NotAllowedError'){blockedAudio=true;soundUI();return}
  musicFailure(requestId)
 };
 try{
  if(!player){player=new Audio();player.preload='none'}
  track=player;
  player.loop=!sting(cue);
  player.onended=()=>{if(player.ended)afterSting(id)};
  player.onerror=()=>{if(player.error)failed(player.error)};
  const changed=player.getAttribute('src')!==url||!!player.error;
  if(changed)player.src=url;
  const seek=()=>{
   if(requestId!==id||!Number.isFinite(player.duration)||!player.duration)return;
   try{player.currentTime=musicTime%player.duration}catch{}
  };
  // The previous source can still report HAVE_ENOUGH_DATA until the next task.
  if(changed||!player.readyState)player.onloadedmetadata=seek;
  else if(Math.abs(player.currentTime-musicTime)>.04)seek();
  player.play()?.catch(failed)
 }catch(err){failed(err)}
}
let lastScene;
function syncTrack(){
 // A completed sting stays on the results loop until the scene really changes.
 const scene=musicFor(state);
 if(lastScene!==scene){
  lastScene=scene;stopTrack();
  if(isBattle(cue)){
   battleTime=musicTime;
   // Some mobile streams do not support seeking. Keep the actual paused
   // element only while the short intermission is on screen.
   if(scene==='pause'&&player&&!player.error&&player.currentTime>0){
    heldBattle=player;player=null
   }
  }else if(heldBattle){
   if(isBattle(scene)){releasePlayer(player);player=heldBattle}
   else releasePlayer(heldBattle);
   heldBattle=null
  }
  if(scene==='victory'||scene==='defeat'||scene==='result')battleTime=0;
  musicTime=isBattle(scene)?battleTime:0;
  cue=scene;blockedAudio=brokenAudio=false;soundUI()
 }
 const active=!document.hidden&&!soundSleeping;
 session(active);
 if(!cue||musicOff||!active){stopTrack();return}
 if(!track&&!pendingAudio&&!blockedAudio&&!brokenAudio)startTrack()
}
function recoverAudio(){
 if(document.hidden||soundSleeping||(silent&&musicOff))return;
 if(!ac||ac.state!=='running')wake();
 if(!musicOff){
  if(player&&track===player&&player.paused)stopTrack();
  blockedAudio=false;soundUI();syncTrack()
 }
}
field.addEventListener('pointerdown',recoverAudio);
field.addEventListener('touchend',recoverAudio,{passive:true});
$('#music').onclick=()=>{
 musicOff=!(musicOff||blockedAudio||brokenAudio);
 blockedAudio=brokenAudio=false;save('musicOff',musicOff);soundUI();
 if(!musicOff)wake();
 syncTrack()
};
$('#mute').onclick=()=>{
 silent=!silent;save('silent',silent);save('musicOff',musicOff);
 soundUI();if(!silent)wake();
 if(effects)effects.gain.value=silent?0:1;
 syncTrack();if(state==='run')fx(520,880)
};
soundUI();
function fx(f,to,len=.09,vol=.035,type='square',delay=0){
 if(silent||!ac||ac.state!=='running')return;
 const osc=ac.createOscillator(),gain=ac.createGain(),start=ac.currentTime+delay;
 osc.type=type;osc.frequency.setValueAtTime(f,start);osc.frequency.exponentialRampToValueAtTime(to,start+len);
 gain.gain.setValueAtTime(vol,start);gain.gain.exponentialRampToValueAtTime(.0001,start+len);
 osc.connect(gain);gain.connect(effects);osc.start(start);osc.stop(start+len);
}
