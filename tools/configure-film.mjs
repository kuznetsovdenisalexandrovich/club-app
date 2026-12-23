// Run only in a release checkout, with a verified public-film service URL.
import {readFileSync,writeFileSync} from 'node:fs';
const [arg,flag,...extra]=process.argv.slice(2);
if(!arg || extra.length || (flag && flag!=='--check') ||
   (arg!=='off'&&!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.up\.railway\.app$/.test(arg))){
 throw Error('Expected https://<service>.up.railway.app or off [--check]');
}
const files=['player-diagnostics.js','index.html'].map(name=>new URL('../'+name,import.meta.url));
const texts=files.map(file=>readFileSync(file,'utf8'));
const tags=texts.map(text=>text.match(/const filmOrigin='[^']*';/g)||[]);
if(tags.some(t=>t.length!==1)||tags[0][0]!==tags[1][0])throw Error('Film origins are missing or inconsistent');
const target="const filmOrigin='"+(arg==='off'?'':arg)+"';";
if(flag==='--check'){
 if(tags[0][0]!==target)throw Error('Unexpected public film origin');
}else{
 texts.forEach((text,i)=>writeFileSync(files[i],text.replace(tags[0][0],target)));
}
