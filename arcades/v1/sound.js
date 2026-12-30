'use strict';
// Preserve both settings, including preferences from the first edition.
let musicOff=read('musicOff')==null?silent:read('musicOff')==='true';
let buffer,loading,track,trackGain,trackOffset=0,trackStart=0,effects;
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||
 (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let player,mediaFailed=false,requestId=0;
function soundUI(){
 for(const [id,off,noun] of [['#music',musicOff,'музыку'],['#mute',silent,'эффекты']]){
  const el=$(id);
  el.classList.toggle('off',off);
  el.title=(off?'Включить ':'Выключить ')+noun;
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
function nativeTrack(){
 // iOS controls element volume at the device level. This mix is attenuated
 // in the file so that the music leaves room for effects.
 if(!player){
  player=new Audio();
  player.loop=true;player.preload='none';
  player.src='arcade-ios.mp3';
 }
 const id=++requestId;
 track=player;
 if(!trackOffset&&player.currentTime)player.currentTime=0;
 const failed=()=>{
  if(id!==requestId||track!==player)return;
  player.pause();track=null;mediaFailed=true;
  syncTrack();
 };
 try{player.play()?.catch(failed)}catch{failed()}
}
function musicError(){
 musicOff=true;soundUI();
 $('#music').title='Музыка не загрузилась. Нажми, чтобы повторить';
 $('#music').setAttribute('aria-label',$('#music').title);
 session(state==='run');
}
function syncTrack(){
 const active=state==='run'&&!document.hidden;
 session(active);
 if(musicOff||!active){
  if(track&&track===player){
   ++requestId;player.pause();trackOffset=player.currentTime;
  }else if(track&&ac){
   const now=ac.currentTime;
   trackOffset=(trackOffset+Math.max(0,now-trackStart))%buffer.duration;
   trackGain.gain.cancelScheduledValues(now);
   trackGain.gain.setTargetAtTime(0,now,.009);
   track.stop(now+.05);
  }
  track=null;return;
 }
 if(loading||track)return;
 if((ios||!ac)&&!mediaFailed){nativeTrack();return}
 if(!ac){musicError();return}
 if(!buffer){
  loading=true;
  fetch('invasion.mp3').then(r=>{
   if(!r.ok)throw Error('audio unavailable');
   return r.arrayBuffer();
  }).then(data=>ac.decodeAudioData(data)).then(decoded=>{
   buffer=decoded;loading=false;syncTrack()
  }).catch(()=>{loading=false;musicError()});
  return
 }
 const now=ac.currentTime;
 track=ac.createBufferSource();track.buffer=buffer;track.loop=true;
 trackGain=ac.createGain();trackGain.gain.value=0;
 trackGain.gain.linearRampToValueAtTime(.32,now+.07);
 track.connect(trackGain);trackGain.connect(ac.destination);
 trackStart=now;track.start(now,trackOffset%buffer.duration);
}
function recoverAudio(){
 if(state!=='run'||document.hidden||(silent&&musicOff))return;
 if(!ac||ac.state!=='running')wake();
 if(player&&track===player&&player.paused&&!musicOff)nativeTrack();
}
field.addEventListener('pointerdown',recoverAudio);
field.addEventListener('touchend',recoverAudio,{passive:true});
$('#music').onclick=()=>{
 musicOff=!musicOff;save('musicOff',musicOff);soundUI();
 if(!musicOff){mediaFailed=false;if(state==='run')wake()}
 syncTrack();
};
$('#mute').onclick=()=>{
 silent=!silent;save('silent',silent);save('musicOff',musicOff);
 soundUI();if(state==='run'&&!silent)wake();
 if(effects)effects.gain.value=silent?0:1;
 session(state==='run');if(state==='run')fx(520,880);
};
soundUI();
function fx(f,to,len=.09,vol=.035,type='square',delay=0){
 if(silent||!ac||ac.state!=='running')return;
 const osc=ac.createOscillator(),gain=ac.createGain(),start=ac.currentTime+delay;
 osc.type=type;osc.frequency.setValueAtTime(f,start);osc.frequency.exponentialRampToValueAtTime(to,start+len);
 gain.gain.setValueAtTime(vol,start);gain.gain.exponentialRampToValueAtTime(.0001,start+len);
 osc.connect(gain);gain.connect(effects);osc.start(start);osc.stop(start+len);
}
