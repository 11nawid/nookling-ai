import {useEffect,useState} from 'react';
import {Channel,invoke,isTauri} from '@tauri-apps/api/core';
import {ArrowRight,ArrowLeft,ShieldCheck,HardDrive,KeyRound,Server,MessageCircle,Check,LoaderCircle,X} from 'lucide-react';
import {OnboardingLightArtwork} from './OnboardingLightArtwork';
import './onboarding.css';

type Step='choose'|'local'|'key'|'server'|'chatgpt'|'done';
type Local={ramBytes:number;diskFreeBytes:number;model:string;projector:string;modelReady:boolean;projectorReady:boolean;runtimeReady:boolean};
const providers=[{name:'Google Gemini',protocol:'gemini',endpoint:'https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent',model:'gemini-3.5-flash-lite'},{name:'OpenAI',protocol:'openai',endpoint:'https://api.openai.com/v1/chat/completions',model:'gpt-4.1-mini'},{name:'OpenRouter',protocol:'openai',endpoint:'https://openrouter.ai/api/v1/chat/completions',model:''},{name:'DeepSeek',protocol:'openai',endpoint:'https://api.deepseek.com/chat/completions',model:'deepseek-chat'}];
const error=(e:unknown)=>e instanceof Error?e.message:String(e);
const headings:Record<Step,string>={choose:'Choose your AI',local:'Private on your PC',key:'Connect an API key',server:'Your own AI server',chatgpt:'Connect ChatGPT',done:"You're ready."};

export function Onboarding(){
 const [step,setStep]=useState<Step>('choose'),[local,setLocal]=useState<Local|null>(null),[provider,setProvider]=useState(0),[key,setKey]=useState(''),[model,setModel]=useState(providers[0].model),[server,setServer]=useState('http://127.0.0.1:11434/v1'),[serverModel,setServerModel]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[connected,setConnected]=useState(false),[progress,setProgress]=useState(0);
 const refresh=()=>invoke<Local>('local_model_status').then(setLocal).catch(e=>setMessage(error(e)));
 useEffect(()=>{if(isTauri())void refresh()},[]);
 const go=(next:Step)=>{setStep(next);setMessage('');setConnected(false);setKey('')};
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(error(e))}finally{setBusy(false)}};
 const select=async(id:string)=>{await invoke('select_ai_profile',{id});go('done')};
 const finish=()=>void invoke('finish_onboarding').catch(e=>setMessage(error(e)));
 const download=()=>run(async()=>{setProgress(0);const events=new Channel<{downloaded:number;total:number;file:string}>();events.onmessage=e=>{setProgress(Math.round(e.downloaded/e.total*100));setMessage(`Downloading Qwen · ${Math.round(e.downloaded/e.total*100)}%`)};const status=await invoke<Local>('download_local_model',{events});setLocal(status);setMessage('Model ready. Test to continue.');});
 const configure=()=>run(async()=>{if(!local)return;setLocal(await invoke<Local>('configure_local_model',{model:local.model,projector:local.projector}));setMessage('Loading local model…');await invoke('test_ai_profile',{id:'local'});setConnected(true);setMessage('Local AI replied successfully.');});
 const save=()=>run(async()=>{const p=providers[provider];const isServer=step==='server';const id=crypto.randomUUID();let endpoint=isServer?server.trim():p.endpoint;if(isServer&&!endpoint.replace(/\/$/,'').endsWith('/chat/completions'))endpoint=endpoint.replace(/\/$/,'')+'/chat/completions';await invoke('save_ai_profile',{profile:{id,name:isServer?'My server':p.name,protocol:isServer?'openai':p.protocol,endpoint,model:isServer?serverModel.trim():model.trim(),stream:true,header:'',prefix:'',template:'',responsePath:''},apiKey:key,clearKey:false});setMessage('Verifying connection…');await invoke('test_ai_profile',{id});await select(id);});
 const connect=()=>run(async()=>{const status=await invoke<{installed:boolean;signedIn:boolean}>('chatgpt_status');if(!status.installed)throw Error('Connector is not installed. Use the complete installer.');if(!status.signedIn){setMessage('Sign in in your browser…');await invoke('connect_chatgpt');}setConnected(true);setMessage('ChatGPT connected.');});
 const current=step==='choose'?0:step==='done'?30:15;
 return <main className="nook-setup">
   <OnboardingLightArtwork/><div className="setup-shade" aria-hidden="true"/>
   <aside className="setup-rail" aria-hidden="true">{Array.from({length:31},(_,i)=><i key={i} className={`${i%5===0?'major':''} ${i===current?'active':''}`}/>)}</aside>
   <button className="setup-close" aria-label="Close setup" onClick={finish} disabled={busy}><X size={19}/></button>
   <section className="setup-content">
    <div className="setup-heading"><h1>{headings[step]}</h1></div>
    <div className={'setup-body setup-body-'+step} key={step}>
     {step==='choose'&&<div className="setup-options">
      <button aria-label="Set up local AI" className="setup-choice setup-primary-choice" onClick={()=>go('local')}><HardDrive size={25}/><div><h2>Local Qwen</h2><p>Offline · Default</p></div><ArrowRight size={18}/></button>
      {([[MessageCircle,'ChatGPT','Your account','chatgpt'],[KeyRound,'API provider','Gemini, OpenAI and more','key'],[Server,'Your server','OpenAI-compatible','server']] as const).map(([Icon,title,desc,next])=><button className="setup-choice" key={next} onClick={()=>go(next)}><Icon size={25}/><div><h2>{title}</h2><p>{desc}</p></div><ArrowRight size={18}/></button>)}
     </div>}
     {step==='local'&&<div className="setup-glass">
      <div className="setup-stats"><span><HardDrive size={16}/>{local?.ramBytes?`${Math.round(local.ramBytes/1073741824)} GB RAM`:'Checking RAM'}</span><span><ShieldCheck size={16}/>{local?.runtimeReady?'Runtime ready':'Runtime missing'}</span>{!!local?.diskFreeBytes&&<span>{(local.diskFreeBytes/1073741824).toFixed(1)} GB free</span>}</div>
      <label>GGUF model<input value={local?.model||''} onChange={e=>{setLocal({...local!,model:e.target.value,modelReady:false});setConnected(false)}} placeholder="Choose a .gguf path" disabled={busy}/></label>
      <label>Vision projector (optional)<input value={local?.projector||''} onChange={e=>{setLocal({...local!,projector:e.target.value,projectorReady:false});setConnected(false)}} placeholder="Choose a matching mmproj path" disabled={busy}/></label>
      <div className="setup-inline-actions">{!local?.modelReady&&<button className="setup-secondary" disabled={busy||!local?.runtimeReady} onClick={download}><HardDrive size={16}/> Download Qwen · 2.3 GB</button>}
      <button className="setup-secondary" disabled={busy||!local?.model||!local?.runtimeReady} onClick={configure}>{busy?<LoaderCircle className="setup-spin" size={16}/>:<Check size={16}/>} Test local AI</button></div>
      {progress>0&&progress<100&&<progress value={progress} max={100} aria-label="Model download progress"/>}
     </div>}
     {step==='key'&&<div className="setup-glass">
      <div className="setup-provider-list">{providers.map((p,i)=><button key={p.name} aria-pressed={i===provider} className={i===provider?'selected':''} disabled={busy} onClick={()=>{setProvider(i);setModel(p.model);setKey('')}}>{p.name}</button>)}</div>
      <label>API key<input type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)} placeholder="Paste your provider key" disabled={busy}/></label>
      <label>Model ID<input value={model} onChange={e=>setModel(e.target.value)} placeholder="Exact model identifier" disabled={busy}/></label>
      <small className="setup-safe"><ShieldCheck size={17}/> Encrypted on this PC.</small>
     </div>}
     {step==='server'&&<div className="setup-glass">
      <label>Server URL<input value={server} onChange={e=>setServer(e.target.value)} placeholder="http://127.0.0.1:11434/v1" disabled={busy}/></label>
      <label>Model ID<input value={serverModel} onChange={e=>setServerModel(e.target.value)} placeholder="Name of your server model" disabled={busy}/></label>
      <label>Key (optional)<input type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)} placeholder="Only if required" disabled={busy}/></label>
      <small className="setup-safe"><ShieldCheck size={17}/> Use HTTPS for remote servers.</small>
     </div>}
     {step==='chatgpt'&&<div className="setup-glass setup-chatgpt"><div className="setup-check"><MessageCircle size={24}/><b>Official Codex connector</b></div><div className="setup-check"><KeyRound size={22}/><b>Browser sign-in</b><span>{connected?'Connected':busy?'Waiting':'Not connected'}</span></div><button className="setup-secondary" disabled={busy||connected} onClick={connect}>{busy?<LoaderCircle className="setup-spin" size={16}/>:<MessageCircle size={16}/>} Connect ChatGPT</button><small>Uses your ChatGPT/Codex plan.</small></div>}
     {step==='done'&&<div className="setup-ready"><img src="/assets/previews/cobalt.png" alt="Cobalt avatar preview"/><div><h2>Meet Cobalt.</h2><p>Double-click to chat.<br/>Right-click for settings.</p></div></div>}
    </div>
    {message&&<div className="setup-message" role="status">{busy&&<LoaderCircle size={17} className="setup-spin"/>}{message}</div>}
    <footer>
     {step!=='choose'&&step!=='done'?<button className="setup-back" disabled={busy} onClick={()=>go('choose')}><ArrowLeft size={18}/> Back</button>:step==='choose'?<button className="setup-back" disabled={busy} onClick={finish}>Set up later</button>:<span/>}
     {step==='local'?<button className="setup-next" disabled={busy||!connected} onClick={()=>void run(()=>select('local'))}>Continue <ArrowRight size={18}/></button>:step==='chatgpt'?<button className="setup-next" disabled={busy||!connected} onClick={()=>void run(()=>select('chatgpt'))}>Use ChatGPT <ArrowRight size={18}/></button>:step==='done'?<button className="setup-next" onClick={finish}>Meet my Nookling <ArrowRight size={18}/></button>:step!=='choose'?<button className="setup-next" disabled={busy||(step==='key'?(!key.trim()||!model.trim()):(!server.trim()||!serverModel.trim()))} onClick={save}>Connect & verify <ArrowRight size={18}/></button>:null}
    </footer>
   </section>
 </main>
}
