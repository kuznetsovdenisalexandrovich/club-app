'use strict';
const $=q=>document.querySelector(q),field=$('canvas'),deck=$('#deck'),pads=[...document.querySelectorAll('.pad')];
const localKey=k=>'wolf1.'+(k==='best'?access?.owner+'.':'')+k;
const read=k=>{try{return localStorage.getItem(localKey(k))}catch{return null}};
function save(k,v){try{localStorage.setItem(localKey(k),v)}catch{}}
let state='menu',ac,silent=read('silent')==='true',turned=false;
function theme(t){
 const dark=t==='dark';
 document.documentElement.classList.toggle('dark',dark);
 $('#theme').setAttribute('aria-pressed',String(dark));
 $('meta[name=theme-color]').content=dark?'#1c1e20':'#b1b8b8';
}
theme(read('theme')||parent.document.documentElement.dataset.theme||'light');
$('#theme').onclick=()=>{
 const next=document.documentElement.classList.contains('dark')?'light':'dark';
 save('theme',next);theme(next)
};
function fit(){
 const {clientWidth:w,clientHeight:h}=$('#space');
 turned=h>w;
 const k=Math.min(Math.max(w,h)/1054,Math.min(w,h)/548,1.38);
 deck.style.setProperty('--angle',turned?'90deg':'0deg');
 deck.style.setProperty('--scale',k);
}
fit();
window.addEventListener('resize',fit);
window.visualViewport?.addEventListener('resize',fit);
window.addEventListener('pageshow',fit);
$('#back').onclick=()=>club.back();
