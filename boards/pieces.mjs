export const shapes={
 k:'M32 6V19M25 12H39 M32 21 C22 8 7 20 14 32 L22 44 H42 L50 32 C57 19 42 8 32 21Z M32 21V36 M21 40 Q32 35 43 40',
 q:'M12 19L19 43H45L52 19 40 31 43 14 34 29 32 10 29 29 21 14 24 31Z M19 38Q32 33 45 38',
 b:'M25 16Q32 4 39 16C53 34 42 32 40 40L42 45H22L24 40Q13 33 25 16Z M38 15L29 27 M24 36H40',
 n:'M17 47 Q12 34 29 26 L26 32 Q20 31 16 35 L10 29 22 13 22 6 30 11 Q34 8 41 9 L38 12 Q54 19 48 47Z M35 16Q44 19 44 31 M24 22L26 21 M10 29L15 29',
 r:'M16 45 L21 38 V25 L15 21 V10 H22V16H28V10H36V16H42V10H49 V21 L43 25V38L48 45Z M21 25H43 M21 38H43',
 p:'M19 46Q27 40 26 33L22 30H26C14 17 26 10 32 10 S50 17 38 30H42L38 33Q37 40 45 46Z'
}
const circle=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>'
export function glyph(k){
 return '<path d="'+shapes[k]+'"/>'+(k==='q'?[[12,18],[21,13],[32,9],[43,13],[52,18]].map(([x,y])=>circle(x,y,3)).join(''):k==='b'?circle(32,9,3):'')+
 '<path d="M17 44 H47 L48 49 Q54 51 53 56 H11 Q10 51 16 49Z M16 49H48"/>'
}
export function piece(v){
 const k=v.toLowerCase(),w=v!==k
 return '<svg class="man" aria-hidden="true" viewBox="0 0 64 64"><g stroke-linecap="round" stroke-linejoin="round" stroke-width="2.8" stroke="'+(w?'#4c3021':'#100e23')+'" fill="url(#'+(w?'porcelain':'ink')+')">'+glyph(k)+'</g></svg>'
}
export function symbol(v){return '<svg aria-hidden="true" class="xo" viewBox="0 0 84 84"><g fill="none" stroke-width="13" stroke-linecap="round" stroke="url(#'+(v===1?'aqua':'rose')+')">'+(v===1?'<path d="M19 19L65 65 M65 19L19 65"/>':'<circle cx="42" cy="42" r="28"/>')+'</g></svg>'}
export const crown='<svg class="crown" viewBox="0 0 60 60" aria-hidden="true"><path stroke="currentColor" fill="currentColor" stroke-width="3" stroke-linejoin="round" d="M14 37L10 19 22 27 30 14 38 27 50 19 46 37Z"/><path stroke="currentColor" stroke-width="4" d="M15 44H45"/></svg>'
export const defs='<svg width="0" height="0" class="defs" aria-hidden="true"><defs>'+Object.entries({ink:['#847996','#37314a','#1a1529'],porcelain:['#fffef1','#fff7db','#f6c780'],aqua:['#bbfeff','#40edff','#3197ff'],rose:['#ffdfb4','#ff8298','#fb3866']}).map(([id,c])=>'<linearGradient id="'+id+'" x2="0.35" y2="1"><stop stop-color="'+c[0]+'"/><stop offset=".5" stop-color="'+c[1]+'"/><stop offset="1" stop-color="'+c[2]+'"/></linearGradient>').join('')+'</defs></svg>'
