'use strict';
const $=q=>document.querySelector(q),field=$('#scene'),main=$('main');
const localKey=k=>k==='record'?'rodeo1.'+access?.owner+'.best':'rodeo1.'+k;
const read=k=>{try{return localStorage.getItem(localKey(k))}catch{return null}};
function save(k,v){try{localStorage.setItem(localKey(k),v)}catch{}}
let state='menu',ac,silent=read('silent')==='true',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function theme(light){
 document.documentElement.classList.toggle('light',light);
 $('#theme').setAttribute('aria-pressed',String(light));
}
theme((read('theme')||parent.document.documentElement.dataset.theme)==='light');
$('#theme').onclick=()=>{const l=!document.documentElement.classList.contains('light');theme(l);save('theme',l)};
const pulse=cue=>window.ArcadeHaptics?.pulse(cue);
