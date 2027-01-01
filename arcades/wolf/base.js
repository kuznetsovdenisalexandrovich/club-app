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
 const box=$('#space').getBoundingClientRect();
 const {width:w,height:h}=box;
 if(!w||!h)return;
 turned=h>w;
 const length=Math.max(w,h),breadth=Math.min(w,h);
 const k=Math.min(length/1030,breadth/524);
 // On long phones spread the two button banks. Only decorative trim may
 // extend under the system bars, never the LCD or its touch targets.
 const trim=turned?Math.min(box.left,innerWidth-box.right):Math.min(box.top,innerHeight-box.bottom);
 const display=Math.min((length-290*k)/740,(breadth+2*Math.max(0,trim))/524,breadth/460);
 deck.style.setProperty('--deck-width',length/k+'px');
 deck.style.setProperty('--display-scale',display/k);
 deck.style.setProperty('--angle',turned?'90deg':'0deg');
 deck.style.setProperty('--scale',k);
}
fit();
window.addEventListener('arcadeinsets',fit);
window.addEventListener('resize',fit);
window.visualViewport?.addEventListener('resize',fit);
window.addEventListener('pageshow',fit);
$('#back').onclick=()=>club.back();
