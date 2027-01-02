import {Chess} from './chess.mjs'
export const titles={xo:'Крестики-нолики',draughts:'Шашки',chess:'Шахматы',fleet:'Морской бой'}
const range=n=>Array.from({length:n},(_,i)=>i),pick=a=>a[Math.floor(Math.random()*a.length)]
export function ensure(ok,msg='Так ходить нельзя'){if(!ok)throw new Error(msg)}
const inside=(r,c,n=8)=>r>=0&&c>=0&&r<n&&c<n
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
export function initial(game){
 const b={game,turn:0,win:null,steps:0,last:null}
 if(game==='xo')return {...b,cells:Array(9).fill(0)}
 if(game==='chess')return {...b,fen:new Chess().fen(),positions:{[position(new Chess().fen())]:1}}
 if(game==='draughts')return {...b,cells:range(64).map(i=>((i%8+(i>>3))%2)?i<24?-1:i>=40?1:0:0),chain:null,taken:[],quiet:0,positions:{}}
 ensure(game==='fleet')
 return {...b,ships:[null,null],shots:[[],[]],ready:[false,false]}
}
function won(b,w,reason){b.win=w;b.reason=reason}
function xo(b,to){
 ensure(b.cells[to]===0)
 const p=b.turn+1;b.cells[to]=p
 b.line=lines.find(l=>l.every(x=>b.cells[x]===p))||null
 if(b.line)won(b,b.turn,'Три в ряд')
 else if(!b.cells.includes(0))won(b,2,'Поле заполнено')
 b.turn^=1
}
const square=i=>'abcdefgh'[i%8]+(8-(i>>3))
const index=s=>'abcdefgh'.indexOf(s[0])+8*(8-Number(s[1]))
const position=fen=>fen.split(' ').slice(0,4).join(' ')
export function chessCells(b){return new Chess(b.fen).board().flat().map(x=>x?(x.color==='w'?x.type.toUpperCase():x.type):'')}
function chessMoves(b){
 return new Chess(b.fen).moves({verbose:true}).map(m=>({from:index(m.from),to:index(m.to),promotion:m.promotion,san:m.san,take:m.captured,piece:m.piece}))
}
function chess(b,m){
 ensure(Number.isInteger(m.from)&&m.from>=0&&m.from<64)
 const c=new Chess(b.fen)
 const legal=c.moves({square:square(m.from),verbose:true}).find(x=>index(x.to)===m.to&&(!x.promotion||x.promotion===m.promotion))
 ensure(legal)
 c.move(legal);b.san=legal.san;b.fen=c.fen()
 const k=position(b.fen); if(legal.piece==='p'||legal.captured)b.positions={}
 b.positions[k]=(b.positions[k]||0)+1
 b.check=c.isCheck()
 if(c.isCheckmate())won(b,b.turn,'Мат')
 else if(c.isStalemate())won(b,2,'Пат')
 else if(c.isInsufficientMaterial())won(b,2,'Недостаточно фигур')
 else if(b.positions[k]>=3)won(b,2,'Троекратное повторение')
 else if(c.isDrawByFiftyMoves())won(b,2,'Правило 50 ходов')
 b.turn^=1
}
function draughtMoves(b){
 const sign=b.turn?-1:1, moves=[],jumps=[]
 for(let i=0;i<64;i++){
  const p=b.cells[i];if(p*sign<1||(b.chain!==null&&i!==b.chain))continue
  const king=Math.abs(p)===2
  for(const dr of [-1,1])for(const dc of [-1,1]){
   let victim=null
   for(let d=1;d<=7;d++){
    const r=(i>>3)+d*dr,c=i%8+d*dc
    if(!inside(r,c))break
    const to=r*8+c,q=b.cells[to]
    if(q){
     if(victim!==null||q*sign>0||b.taken.includes(to))break
     victim=to;continue
    }
    if(victim!==null)jumps.push({from:i,to,take:victim})
    else if(b.chain===null&&(king||dr===-sign))moves.push({from:i,to})
    if(!king)break
   }
  }
 }
 return jumps.length?jumps:moves
}
function draughts(b,m){
 const move=draughtMoves(b).find(x=>x.from===m.from&&x.to===m.to)
 ensure(move)
 const {from,to,take}=move,p=b.cells[from]
 b.cells[from]=0
 b.cells[to]=((p===1&&to<8)||(p===-1&&to>=56))?p*2:p
 if(take!=null){
  b.taken.push(take);b.chain=to
  if(draughtMoves(b).length)return
  for(const i of b.taken)b.cells[i]=0
  b.chain=null;b.taken=[]
 }
 b.turn^=1
 b.quiet=take==null&&Math.abs(p)===2?b.quiet+1:0
 if(!b.quiet)b.positions={}
 const key=b.cells.join(',')+':'+b.turn
 b.positions[key]=(b.positions[key]||0)+1
 if(!draughtMoves(b).length)won(b,1-b.turn,'У соперника нет ходов')
 else if(b.positions[key]>=3||b.quiet>=30)won(b,2,'Повторение или 15 ходов дамками без взятия')
}
export const sizes=[4,3,3,2,2,2,1,1,1,1]
export function near(i){const r=i/10|0,c=i%10,a=[]
 for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++)if(inside(y,x,10))a.push(y*10+x)
 return a}
export function fits(ship,others){
 const taken=others.flat().flatMap(near),step=ship.length>1?ship[1]-ship[0]:1
 return [1,10].includes(step)&&ship.every((i,j)=>Number.isInteger(i)&&i>=0&&i<100&&i===ship[0]+step*j&&(step===10||Math.floor(i/10)===Math.floor(ship[0]/10))&&!taken.includes(i))
}
export function fleetValid(ships){
 return Array.isArray(ships)&&ships.length===10&&ships.every((s,i)=>Array.isArray(s)&&s.length===sizes[i]&&fits(s,ships.slice(0,i)))
}
export function deploy(){
 for(;;){
  const ships=[]
  for(const n of sizes){
   let placed=false
   for(let t=0;t<100;t++){
    const start=Math.floor(Math.random()*100), step=pick([1,10]),ship=range(n).map(j=>start+j*step)
    if(fits(ship,ships)){ships.push(ship);placed=true;break}
   }
   if(!placed)break
  }
  if(ships.length===10)return ships
 }
}
export function ready(b,side,ships){
 ensure(b.game==='fleet'&&!b.ready[side]&&fleetValid(ships),'Проверь расстановку')
 b.ships[side]=ships.map(s=>s.slice());b.ready[side]=true
}
function fire(b,to){
 ensure(b.ready.every(Boolean)&&to<100&&!b.shots[b.turn].includes(to))
 const target=b.ships[1-b.turn],shots=b.shots[b.turn];shots.push(to)
 const hit=target.find(ship=>ship.includes(to))
 b.hit=hit?(hit.every(i=>shots.includes(i))?'Потоплен':'Попадание'):'Мимо'
 if(target.every(s=>s.every(i=>shots.includes(i))))won(b,b.turn,'Весь флот потоплен')
 if(!hit)b.turn^=1
}
// Only hits and completed ships of the opponent leave the server.
export function view(b,side){
 if(b.game!=='fleet')return b
 const {ships,...rest}=b,j=1-side, shots=b.shots[side]
 return {...rest,own:ships[side]||[],hits:(ships[j]||[]).flat().filter(i=>shots.includes(i)),sunk:(ships[j]||[]).filter(s=>s.every(i=>shots.includes(i)))}
}
export function moves(b){
 if(b.win!==null)return []
 return b.game==='chess'?chessMoves(b):b.game==='draughts'?draughtMoves(b):range(b.game==='xo'?9:100).filter(i=>b.game==='xo'?!b.cells[i]:!b.shots[b.turn].includes(i)).map(to=>({to}))
}
export function play(b,who,m){
 ensure(b.win===null&&who===b.turn,'Сейчас ход соперника')
 ensure(m&&Number.isInteger(m.to)&&m.to>=0&&m.to<100)
 if(b.game==='xo')xo(b,m.to)
 if(b.game==='fleet')fire(b,m.to)
 if(b.game==='chess')chess(b,m)
 if(b.game==='draughts')draughts(b,m)
 b.last={to:m.to,from:['chess','draughts'].includes(b.game)?m.from:null,who};b.steps++
}
export function robot(state){
 const b=view(state,state.turn), list=moves(b),side=b.turn
 if(b.game==='xo'){
  for(const p of [side+1,2-side])for(const l of lines){
   if(l.filter(i=>b.cells[i]===p).length===2&&l.some(i=>b.cells[i]===0))return {to:l.find(i=>!b.cells[i])}
  }
  return !b.cells[4]?{to:4}:pick(list)
 }
 if(b.game==='fleet'){
  const lost=b.sunk.flat(),forbid=new Set(lost.flatMap(near))
  const hits=b.hits.filter(i=>!lost.includes(i))
  const options=list.filter(x=>!forbid.has(x.to))
  return pick(options.filter(x=>hits.some(i=>Math.abs(i-x.to)===10||(Math.abs(i-x.to)===1&&(i/10|0)===(x.to/10|0)))))||pick(options)||pick(list)
 }
 if(b.game==='draughts')return pick(list.filter(m=>side?m.to>=56:m.to<8))||pick(list)
 const value={p:1,b:3,n:3,r:5,q:9,k:0}
 function rate(m){
  if(m.san.includes('#'))return 1e4
  let score=Math.random()*.9+(value[m.take]||0)+(value[m.promotion]||0)+(m.san.includes('+')?.5:0)
  const c=new Chess(b.fen);c.move(m.san)
  if(c.isAttacked(square(m.to),c.turn()))score-=.78*value[m.piece]
  return score
 }
 return list.map(m=>[rate(m),m]).sort((a,b)=>b[0]-a[0])[0][1]
}
