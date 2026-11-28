const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
test('literal image references in shipped pages, scripts and catalogues exist',()=>{
 const files=cp.execFileSync('git',['ls-files'],{cwd:root,encoding:'utf8'}).trim().split('\n');const missing=[];
 for(const file of files){
  if(!/\.(html|js|css|json)$/.test(file)||/^(tests|vendor)\//.test(file))continue;
  const body=fs.readFileSync(path.join(root,file),'utf8');
  // HTML paths resolve relative to that page; imported JS/JSON image values use the main document.
  const base=file.endsWith('.html')?path.dirname(path.join(root,file)):root;
  for(const m of body.matchAll(/(?:images|game-covers|reviews|magazine)\/[a-zA-Z0-9_.\/% -]+\.(?:png|jpe?g|gif|webp|svg|avif)\b/g)){
   if(!fs.existsSync(path.join(base,decodeURIComponent(m[0]))))missing.push(file+': '+m[0]);
  }
 }
 assert.deepEqual(missing,[]);
});
