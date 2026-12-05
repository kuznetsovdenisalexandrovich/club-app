const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('function clubHomeVisit('),html.indexOf('window.ClubIntroduction ='));
const c={};vm.createContext(c);vm.runInContext(code,c);
const storage=()=>{const data=new Map();return{getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,v),data}};
test('new member gets two visits, third and later normal; refresh within document does not count',()=>{const s=storage();for(let i=1;i<=5;i++){const memo=new Map();assert.equal(c.clubHomeVisit(s,'u',i===1,memo,false),Math.min(i,3));assert.equal(c.clubHomeVisit(s,'u',i===1,memo,true),Math.min(i,3));for(let j=0;j<5;j++)assert.equal(c.clubHomeVisit(s,'u',false,memo,true),Math.min(i,3));}});
test('preview or failed load does not consume visit',()=>{const s=storage();for(let i=0;i<5;i++)assert.equal(c.clubHomeVisit(s,'u',true,new Map(),false),1);assert.equal(s.data.size,0);});
test('existing member and other account do not inherit quiet mode',()=>{const s=storage();c.clubHomeVisit(s,'new',true,new Map(),true);assert.equal(c.clubHomeVisit(s,'old',false,new Map(),true),3);assert.equal(c.clubHomeVisit(s,'new',false,new Map(),true),2);});
test('missing/corrupt/unwritable storage falls back to normal home',()=>{for(const value of ['bad','-1','4','1.5']){const s=storage();s.setItem('u',value);assert.equal(c.clubHomeVisit(s,'u',true,new Map(),true),3);}assert.equal(c.clubHomeVisit({getItem(){throw Error()}},'u',true,new Map(),true),3);assert.equal(c.clubHomeVisit({getItem:()=>null,setItem(){throw Error()}},'u',true,new Map(),true),3);});
