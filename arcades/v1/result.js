'use strict';
let sharing=false,shareData,shareFile,epoch=0;
const shareButton=$('#share');
function saveRecord(){

 record=Math.max(score,record,+read('best')||0);
 rating=Math.max(level,rating,+read('level')||0);
 save('level',rating);save('best',record)
}
function prepareResult(ready){
 const token=++epoch;
 shareData=shareFile=null;
 if(!ready)return;
 const won=state==='win'||state==='passed';
 const line=won?'Босс повержен':wave===4?'Битва с боссом':'Волна '+wave+' из 3';
 const title='Вторжение возражений';
 const text=title+' · Уровень '+level+' «'+zone().name+'». '+line+'. Мой счёт — '+score+'. А до какого уровня дойдёшь ты?';
 shareData={title,text,url:club.invite(level,score)};
 const out=document.createElement('canvas'),g=out.getContext('2d');
 out.width=900;out.height=1200;g.scale(2.5,2.5);g.imageSmoothingEnabled=false;
 g.drawImage(landscape(level,240),0,0,360,480);
 g.fillStyle='#0b0737ca';g.fillRect(0,0,360,298);
 g.fillStyle=cyan;g.fillRect(0,297,360,2);
 function label(s,y,size,color){
  g.font=size+'px Tiny';g.textAlign='center';g.fillStyle=ink;g.fillText(s,180,y+3,326);
  g.fillStyle=color;g.fillText(s,180,y,326)
 }
 label('БОЖЕНЬКА АРКАДА',36,16,cyan);
 label(title.toUpperCase(),76,24,'white');
 label('УРОВЕНЬ '+level,147,51,gold);
 label(zone().name,183,26,'#ffc6eb');
 label(line,226,19,'white');
 label(score+' ОЧКОВ',270,28,cyan);
 g.drawImage(images.buddy,150,322,60,60);
 g.fillStyle=ink;g.fillRect(0,432,360,48);
 label('А до какого уровня дойдёшь ты?',463,19,'white');
 if(out.toBlob)out.toBlob(data=>{
  if(token===epoch&&data&&typeof File==='function')shareFile=new File([data],'arcade-'+level+'.png',{type:'image/png'})
 });
}
shareButton.onclick=async()=>{
 if(sharing)return;
 if(state==='pause'){
  if(finish){mode(finish.win?('passed'):'lose');return}
  saveRecord();finalLine='Игра завершена';mode('ended');return
 }
 if(!shareData)return;
 eventStep('share');
 sharing=true;refreshActions();
 const data=shareData;
 try{
  const sent=club.nativeShare(data.text,data.url);
  if(sent){await sent;eventStep('shared','native');return}
  if(navigator.share){
   const fileOption={...data,files:[shareFile]};
   if(shareFile&&navigator.canShare?.(fileOption)){
    try{await navigator.share(fileOption);eventStep('shared','system');return}
    catch(e){if(e.name==='AbortError')return}
   }
   await navigator.share(data);eventStep('shared','system');return
  }
 }catch(e){if(e.name==='AbortError')return}
 finally{sharing=false;refreshActions()}
 const value=data.text+' '+data.url;
 try{
  await navigator.clipboard.writeText(value);eventStep('shared','copy');
  if(data===shareData)shareButton.textContent='Скопировано'
 }catch{if(data===shareData)window.prompt('Скопируй результат и ссылку',value)}
};
