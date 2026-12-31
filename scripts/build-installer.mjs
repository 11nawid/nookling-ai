import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
const root=process.cwd(), mode=process.argv[2]||'community';
if(!['community'].includes(mode))throw Error('Unknown edition');
const pack=mode==='community'?'community':'paid',base=path.resolve('.build-cache'),voice=path.join(base,`voice-pack-${pack}`);
const stage=path.join(base,'installer-stage',mode),runtime=path.join(stage,'runtime');
function file(src,dst){if(!fs.existsSync(src))throw Error('Missing build resource '+src);fs.mkdirSync(path.dirname(dst),{recursive:true});if(fs.existsSync(dst)){if(fs.statSync(dst).size===fs.statSync(src).size&&fs.statSync(dst).mtimeMs===fs.statSync(src).mtimeMs)return;fs.unlinkSync(dst);}try{fs.linkSync(src,dst)}catch{fs.copyFileSync(src,dst)}}
function tree(src,dst){for(const e of fs.readdirSync(src,{withFileTypes:true})){const a=path.join(src,e.name),b=path.join(dst,e.name);if(e.isDirectory())tree(a,b);else if(e.isFile())file(a,b)}}
tree(path.join(voice,'voice-worker'),path.join(runtime,'voice'));tree(path.join(voice,'kokoro'),path.join(runtime,'voice/kokoro'));
for(const e of fs.readdirSync(path.join(base,'llama'))){if(e.endsWith('.dll')||e==='llama-server.exe'||e.startsWith('LICENSE'))file(path.join(base,'llama',e),path.join(runtime,'llama',e));}
tree(path.join(base,'codex/bin'),path.join(runtime,'codex'));
const notice=mode==='community'?(fs.existsSync('THIRD_PARTY_NOTICES.community.md')?'THIRD_PARTY_NOTICES.community.md':'THIRD_PARTY_NOTICES.md'):'THIRD_PARTY_NOTICES.md';file(path.resolve(notice),path.join(stage,'THIRD_PARTY_NOTICES.md'));

const name='Nookling AI '+mode[0].toUpperCase()+mode.slice(1);
const env={...process.env,VITE_NOOKLING_EDITION:mode};
if(mode==='community')delete env.NOOKLING_LICENSE_ENDPOINT;
if(env.NOOKLING_LICENSE_ENDPOINT){const u=new URL(env.NOOKLING_LICENSE_ENDPOINT);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('Invalid license endpoint');}
const override=JSON.stringify({productName:name,identifier:'com.nookling.ai.'+mode});
const args=['build','--no-bundle','--config',override];
const result=spawnSync(process.execPath,[path.join(root,'node_modules/@tauri-apps/cli/tauri.js'),...args],{cwd:root,env,stdio:'inherit'});if(result.status!==0)throw Error('Native app build failed');
const target=path.resolve(env.CARGO_TARGET_DIR||'src-tauri/target','release');const entry=`${name}.exe`;fs.copyFileSync(path.join(target,'avatar-ai.exe'),path.join(stage,entry));
const launcher=path.join(base,'nookling-single-exe.exe');const compiled=spawnSync('rustc',['--edition=2021','-O','scripts/single-exe-launcher.rs','-o',launcher],{stdio:'inherit'});if(compiled.status!==0)throw Error('Native installer launcher compilation failed');
const output=path.resolve('releases','installers');fs.mkdirSync(output,{recursive:true});const dest=path.join(output,`${name} Setup.exe`),part=dest+'.part';fs.copyFileSync(launcher,part);const offset=fs.statSync(part).size;
const files=[];function list(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())list(p);else if(e.isFile())files.push({p,relative:path.relative(stage,p).replaceAll('\\','/'),size:fs.statSync(p).size});}}list(stage);files.sort((a,b)=>a.relative.localeCompare(b.relative));
const version=JSON.parse(fs.readFileSync('package.json','utf8')).version;const id=createHash('sha256').update(fs.readFileSync(path.join(stage,entry))).digest('hex').slice(0,12);const number=n=>{const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(n));return b};const str=s=>{const b=Buffer.from(s,'utf8');return Buffer.concat([number(b.length),b])};
fs.appendFileSync(part,Buffer.concat([str(mode),str(`v${version}-${id}`),str(entry),number(files.length)]));
for(const f of files){fs.appendFileSync(part,Buffer.concat([str(f.relative),number(f.size)]));await pipeline(fs.createReadStream(f.p),fs.createWriteStream(part,{flags:'a'}));}
fs.appendFileSync(part,Buffer.concat([number(offset),Buffer.from('NOOKLING_EXE_V1!')]));
if(fs.existsSync(dest))fs.unlinkSync(dest);fs.renameSync(part,dest);const verified=spawnSync(dest,['--verify'],{stdio:'inherit'});if(verified.status!==0)throw Error('Installer payload verification failed');console.log('Installer:',dest,Math.round(fs.statSync(dest).size/1e6)+' MB');
// Keep each entry synchronized with the verified installer, including one-edition builds.
const checksums=path.resolve('releases','INSTALLER-CHECKSUMS.txt');
const entries=new Map((fs.existsSync(checksums)?fs.readFileSync(checksums,'utf8'):'').split(/\r?\n/).flatMap(line=>{const match=line.match(/^([a-f0-9]{64})  (Nookling AI (?:Community|Pro|Developer) Setup\.exe)$/i);return match?[[match[2],match[1].toLowerCase()]]:[]}));
const sha=createHash('sha256');for await(const chunk of fs.createReadStream(dest))sha.update(chunk);entries.set(path.basename(dest),sha.digest('hex'));
fs.writeFileSync(checksums,[...entries].filter(([name])=>fs.existsSync(path.join(output,name))).sort(([a],[b])=>a.localeCompare(b)).map(([name,hash])=>`${hash}  ${name}`).join('\n')+'\n');

