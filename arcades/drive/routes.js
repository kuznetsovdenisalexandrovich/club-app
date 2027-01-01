'use strict';
// Each panorama includes a strip of water below the far bank.
const routes=[
 {id:'bay',name:'Лазурная бухта',shore:.808,sky:'#30134a',water:'#cc6478',road:['#975370','#241735'],light:'#ff9954',edge:'#ffae6a',curve:1},
 {id:'city',name:'Ночной город',shore:.776,sky:'#080726',water:'#151442',road:['#3b295e','#0f0c25'],light:'#45f6ff',edge:'#f974ff',curve:1.04},
 {id:'rain',name:'После дождя',shore:.748,sky:'#405f82',water:'#426561',road:['#a6bbb4','#253142'],light:'#ffeb8c',edge:'#f8eabd',curve:.88},
 {id:'amalfi',name:'Побережье Амальфи',shore:.8,sky:'#097cd8',water:'#0394ab',road:['#9e99a0','#423c58'],light:'#ffe78b',edge:'#fff1d8',curve:1.22},
 {id:'vegas',name:'Лас-Вегас',shore:.75,sky:'#451659',water:'#611837',road:['#8e435f','#251126'],light:'#ffd470',edge:'#ff8854',curve:.93},
 {id:'moscow',name:'Ночная Москва',shore:.762,sky:'#010736',water:'#101849',road:['#374572','#0e122a'],light:'#ffc468',edge:'#ffdb9a',curve:.96}
];
function routeIndex(id){return routes.findIndex(r=>r.id===id)}
function following(n){return (n.route+1)%routes.length}
