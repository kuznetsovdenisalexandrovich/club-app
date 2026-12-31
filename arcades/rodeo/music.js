'use strict';
// Preserve both settings, including preferences from the first edition.
let musicOff=read('musicOff')==null?silent:read('musicOff')==='true';
let effects;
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
function fx(f,to,len=.09,vol=.035,type='square',delay=0){
 if(silent||!ac||ac.state!=='running')return;
 const osc=ac.createOscillator(),gain=ac.createGain(),start=ac.currentTime+delay;
 osc.type=type;osc.frequency.setValueAtTime(f,start);osc.frequency.exponentialRampToValueAtTime(to,start+len);
 gain.gain.setValueAtTime(vol,start);gain.gain.exponentialRampToValueAtTime(.0001,start+len);
 osc.connect(gain);gain.connect(effects);osc.start(start);osc.stop(start+len);
}
const songs=[{src:'signal.mp3',offset:0},{src:'ride.mp3',offset:0}];
let activeSong;
function syncMusic(){
 const enabled=!document.hidden&&!['menu','pause','end'].includes(state);
 session(enabled);
 const wanted=enabled&&!musicOff?songs[+!main.classList.contains('frost')]:null;
 if(activeSong&&wanted!==activeSong){
  const old=activeSong;
  if(old.player){old.offset=old.player.currentTime;old.player.pause()}
  else{
   const t=ac.currentTime;
   old.offset=(old.offset+t-old.since)%old.data.duration;
   old.gain.gain.setTargetAtTime(0,t,.015);old.node.stop(t+.08)
  }
  activeSong=null
 }
 if(!wanted||activeSong)return;
 for(const song of songs){
  if(song.player||!ac||song.failed||song.loading||song.data)continue;
  song.loading=true;
  fetch(song.src).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
   .then(b=>ac.decodeAudioData(b)).then(data=>{song.data=data})
   .catch(()=>{song.failed=true}).finally(()=>{song.loading=false;syncMusic()})
 }
 if(wanted.data){
  activeSong=wanted;
  const n=wanted.node=ac.createBufferSource(),gain=wanted.gain=ac.createGain();
  n.buffer=wanted.data;n.loop=true;n.connect(gain);gain.connect(ac.destination);
  gain.gain.value=.78;wanted.since=ac.currentTime;n.start(0,wanted.offset)
 }else if(!ac||wanted.failed||wanted.player){
  const p=wanted.player??=new Audio(wanted.src);
  p.loop=true;activeSong=wanted;p.play().catch(()=>{if(activeSong===wanted)activeSong=null})
 }
}
$('#music').onclick=()=>{
 musicOff=!musicOff;save('musicOff',musicOff);soundUI();
 if(!musicOff)wake();syncMusic()
};
$('#mute').onclick=()=>{
 silent=!silent;save('silent',silent);save('musicOff',musicOff);soundUI();
 if(!silent)wake();if(effects)effects.gain.value=silent?0:1;
 syncMusic();fx(520,880)
};
for(const e of ['pointerdown','touchend'])main.addEventListener(e,()=>{
 if(!['pause','menu','end'].includes(state)){wake();syncMusic()}
},{passive:true});
soundUI();
