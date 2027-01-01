'use strict';
function read(k){try{return localStorage.getItem('drive1.'+access?.owner+'.'+k)}catch{return null}}
function save(k,v){try{localStorage.setItem('drive1.'+access?.owner+'.'+k,v)}catch{}}
let musicOn=read('music')!=='off',effects=read('fx')!=='off',ac,engine,humGain;
// One media element, one uninterrupted recording per ride. Neither the camera
// switch nor a slow animation frame changes the audio clock.
const song=new Audio(),playingCues=new Set();
song.preload='none';song.playsInline=true;
let musicRide=null,tailTimer,channel;
function yieldRadio(){
 if(mode==='run')pause();
 else hush()
}
try{
 channel=new BroadcastChannel('arcade-drive-playback');
 channel.onmessage=yieldRadio
}catch{}
window.addEventListener('storage',e=>{if(e.key==='drive1.'+access?.owner+'.playing')yieldRadio()});
function claimRadio(){
 try{if(channel)channel.postMessage('play');else save('playing',Date.now()+'-'+Math.random())}catch{}
}
function unlock(){
 try{
  if(navigator.audioSession)navigator.audioSession.type=effects||musicOn?'playback':'auto';
  if(!effects)return;
  if(!ac){
   ac=new (window.AudioContext||window.webkitAudioContext)();
   humGain=ac.createGain();humGain.gain.value=0;humGain.connect(ac.destination);
   engine=ac.createOscillator();engine.type='triangle';engine.connect(humGain);engine.frequency.value=56;engine.start()
  }
  if(ac.state!=='running')ac.resume().catch(()=>{})
 }catch{}
}
function stopCues(){
 if(humGain)humGain.gain.value=0;
 for(const osc of playingCues){osc.disconnect();try{osc.stop()}catch{}}
 playingCues.clear()
}
function noise(f,end,len,vol=.06,wave='sine',delay=0){
 if(!ac||ac.state!=='running'||!effects||document.hidden)return;
 const t=ac.currentTime+delay,osc=ac.createOscillator(),gain=ac.createGain();
 osc.type=wave;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+len);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(vol,t+.014);
 gain.gain.exponentialRampToValueAtTime(.0001,t+len);
 playingCues.add(osc);osc.onended=()=>{playingCues.delete(osc);gain.disconnect()};
 osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+len+.01)
}
function cue(k){
 window.ArcadeHaptics?.pulse(k);
 if(!effects)return;
 if(k==='hit'||k==='select')noise(147,50,.12,.034,'triangle');
 if(k==='hurt'||k==='loss'){noise(135,28,.44,.085,'sawtooth');noise(95,37,.32,.06,'square',.06)}
 if(k==='alarm'){noise(480,830,.32,.04);noise(850,396,.32,.025,'sine',.36)}
 if(k==='boost')noise(74,325,.58,.055,'triangle');
 if(k==='bonus'||k==='shield')noise(640,1290,.19,.04);
}
function soundUI(){
 for(let [key,on,label] of [['music',musicOn,'музыку'],['mute',effects,'эффекты']]){
  const el=$('#'+key);el.classList.toggle('off',!on);el.setAttribute('aria-pressed',String(on));el.setAttribute('aria-label',(on?'Выключить ':'Включить ')+label)
 }
}
function musicFile(n){
 const id=routes[n.route].id;
 return (n.free&&id==='bay'?'coast':id)+'.mp3'
}
function stopMusic(){
 clearTimeout(tailTimer);song.pause()
}
song.addEventListener('error',()=>{
 // Browsers can leave paused=false after a failed download. The next
 // deliberate resume may load the same source again, without a second player.
 if(song.error){stopMusic();musicRide=null}
});
function hush(){stopMusic();stopCues()}
function playRadio(fresh=false){
 if(fresh){hush();musicRide=null}
 if(mode!=='run'||document.hidden)return;
 claimRadio();unlock();
 if(!musicOn)return;
 try{
  if(musicRide!==g){
   const src=musicFile(g);
   song.pause();song.loop=g.free;
   if(song.getAttribute('src')!==src)song.src=src;
   else if(song.error)song.load();
   song.currentTime=g.free?0:g.age;
   musicRide=g
  }
  if(song.paused&&!song.ended)song.play()?.catch(()=>{})
 }catch{}
}
function endRadio(win){
 stopCues();
 if(win&&musicOn&&musicRide===g&&!song.paused){
  // Let the recorded closing chord decay. Cancel this timeout on every exit.
  tailTimer=setTimeout(stopMusic,5600)
 }else stopMusic()
}
function radioTick(){
 if(humGain){
  humGain.gain.value=effects?(g.turbo>0?.026:.009):0;
  engine.frequency.value=54+g.speed*.73+sin(clock*6)*1.8
 }
}
$('#music').onclick=()=>{
 musicOn=!musicOn;save('music',musicOn?'on':'off');soundUI();
 if(!musicOn){stopMusic();musicRide=null}
};
$('#mute').onclick=()=>{
 effects=!effects;save('fx',effects?'on':'off');soundUI();
 if(effects){unlock();cue('select')}else stopCues()
};
soundUI();
