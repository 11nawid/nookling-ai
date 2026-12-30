import {useEffect,useState} from 'react';

import {Channel,invoke,isTauri} from '@tauri-apps/api/core';

import {ArrowRight,ArrowLeft,ShieldCheck,HardDrive,KeyRound,Server,MessageCircle,Check,LoaderCircle, X, Sparkles} from 'lucide-react';

import './onboarding.css';

type Step='choose'|'local'|'key'|'server'|'chatgpt'|'done';

type Local={ramBytes:number;diskFreeBytes:number;model:string;projector:string;modelReady:boolean;projectorReady:boolean;runtimeReady:boolean};

const providers=[{name:'Google Gemini',protocol:'gemini',endpoint:'https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent',model:'gemini-3.5-flash-lite'},{name:'OpenAI',protocol:'openai',endpoint:'https://api.openai.com/v1/chat/completions',model:'gpt-4.1-mini'},{name:'OpenRouter',protocol:'openai',endpoint:'https://openrouter.ai/api/v1/chat/completions',model:''},{name:'DeepSeek',protocol:'openai',endpoint:'https://api.deepseek.com/chat/completions',model:'deepseek-chat'}];

const error=(e:unknown)=>e instanceof Error?e.message:String(e);

export function Onboarding(){

 const [step,setStep]=useState<Step>('choose'),[local,setLocal]=useState<Local|null>(null),[provider,setProvider]=useState(0),[key,setKey]=useState(''),[model,setModel]=useState(providers[0].model),[server,setServer]=useState('http://127.0.0.1:11434/v1'),[serverModel,setServerModel]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[connected,setConnected]=useState(false),[progress,setProgress]=useState(0);

 const refresh=()=>invoke<Local>('local_model_status').then(setLocal).catch(e=>setMessage(error(e)));

 useEffect(()=>{if(isTauri())void refresh()},[]);

 const go=(next:Step)=>{setStep(next);setMessage('');setConnected(false)};

 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(error(e))}finally{setBusy(false)}};

 const select=async(id:string)=>{await invoke('select_ai_profile',{id});go('done')};

 const finish=()=>void invoke('finish_onboarding').catch(e=>setMessage(error(e)));

 const download=()=>run(async()=>{setProgress(0);const events=new Channel<{downloaded:number;total:number;file:string}>();events.onmessage=e=>{setProgress(Math.round(e.downloaded/e.total*100));setMessage(`Downloading verified Qwen model: ${Math.round(e.downloaded/e.total*100)}%`)};const status=await invoke<Local>('download_local_model',{events});setLocal(status);setMessage('Verified model files saved. Test local AI to continue.');});
 const configure=()=>run(async()=>{if(!local)return;setLocal(await invoke<Local>('configure_local_model',{model:local.model,projector:local.projector}));setMessage('Loading your local model and testing a real reply…');await invoke('test_ai_profile',{id:'local'});setConnected(true);setMessage('Local AI replied successfully.');});

 const save=()=>run(async()=>{const p=providers[provider];const isServer=step==='server';const id=crypto.randomUUID();let endpoint=isServer?server.trim():p.endpoint;if(isServer&&!endpoint.replace(/\/$/,'').endsWith('/chat/completions'))endpoint=endpoint.replace(/\/$/,'')+'/chat/completions';await invoke('save_ai_profile',{profile:{id,name:isServer?'My server':p.name,protocol:isServer?'openai':p.protocol,endpoint,model:isServer?serverModel.trim():model.trim(),stream:true,header:'',prefix:'',template:'',responsePath:''},apiKey:key,clearKey:false});setMessage('Checking a real reply from your provider…');await invoke('test_ai_profile',{id});setKey('');await select(id);});

 const connect=()=>run(async()=>{const status=await invoke<{installed:boolean;signedIn:boolean}>('chatgpt_status');if(!status.installed)throw Error('Connector is not installed. Use the complete installer.');if(!status.signedIn){setMessage('Complete the secure sign-in in your browser.');await invoke('connect_chatgpt');}setConnected(true);setMessage('ChatGPT is connected.');});

 const headings:Record<Step,[string,string]>={choose:['Let’s meet your AI.','Choose how your companion thinks. You can change it any time.'],local:['Private on your PC','Use your own Qwen model files. Conversations stay on this computer.'],key:['Connect an API key','Choose a provider and its model. We’ll verify it with a real request.'],server:['Your own AI server','Use an OpenAI-compatible endpoint, such as Ollama or llama.cpp.'],chatgpt:['Connect ChatGPT','Sign in securely using the official OpenAI Codex connector.'],done:['You’re ready.','Your companion is ready to meet you. Right-click it to open settings.']};

 return <main className="nook-setup"><div className="setup-noise"/><aside className="setup-rail"><img src="/favicon.ico" alt="Nookling"/><div className="setup-rail-line"/>{['choose','local','key','server','chatgpt','done'].map((s,i)=><span key={s} className={'setup-tick '+(step===s?'active':'')} title={`${i+1} ${s}`}/>)}<div className="setup-rail-line"/><span className="setup-rail-caption">NOOKLING</span></aside><section className="setup-content"><header className="setup-top"><span><Sparkles size={15}/> NOOKLING AI / SETUP</span><button aria-label="Close setup" onClick={finish} disabled={busy}><X size={19}/></button></header><div className="setup-heading"><h1>{headings[step][0]}</h1><p>{headings[step][1]}</p></div>

 {step==='choose'&&<div className="setup-options"><button className="setup-primary-choice" onClick={()=>go('local')}><HardDrive size={31}/><span className="setup-recommended">Default · offline</span><div><h2>Local Qwen</h2><p>Personal, private and on your PC.</p><span className="setup-choice-link">Set up local AI <ArrowRight size={17}/></span></div></button><div className="setup-other-choices">{([[MessageCircle,'ChatGPT','Use your own ChatGPT account.','chatgpt'],[KeyRound,'API provider','Google, OpenAI, OpenRouter and more.','key'],[Server,'Your server','Connect an OpenAI-compatible server.','server']] as const).map(([Icon,title,desc,next])=><button key={next} onClick={()=>go(next)}><Icon size={24}/><div><h2>{title}</h2><p>{desc}</p></div><ArrowRight size={17}/></button>)}</div></div>}

 {step==='local'&&<div className="setup-glass"><div className="setup-check"><HardDrive size={23}/><div><b>System memory</b><small>8 GB or more recommended</small></div><span>{local?.ramBytes?`${Math.round(local.ramBytes/1073741824)} GB RAM`:'Checking…'}</span></div><div className="setup-check"><ShieldCheck size={23}/><div><b>Local runtime</b><small>{local?.runtimeReady?'Installed and ready':'Full installer required'}</small></div><span>{local?.runtimeReady?'Ready':'Missing'}</span></div><label>GGUF language model<input value={local?.model||''} onChange={e=>setLocal({...local!,model:e.target.value,modelReady:false})} placeholder="C:\\Models\\Qwen3VL-2B-Instruct-Q8_0.gguf"/></label><label>Vision projector (optional)<input value={local?.projector||''} onChange={e=>setLocal({...local!,projector:e.target.value,projectorReady:false})} placeholder="C:\\Models\\mmproj-Qwen3VL-2B-Instruct-Q8_0.gguf"/></label><small>Use matching GGUF files. {local?.diskFreeBytes?`${(local.diskFreeBytes/1073741824).toFixed(1)} GB storage free. `:''} The model download is 2.3 GB.</small>{!local?.modelReady&&<button className="setup-secondary" disabled={busy||!local?.runtimeReady} onClick={download}><HardDrive size={16}/> Download official Qwen model</button>}{progress>0&&progress<100&&<progress value={progress} max={100} style={{width:'100%'}}/>}<button className="setup-secondary" disabled={busy||!local?.model||!local?.runtimeReady} onClick={configure}>{busy?<LoaderCircle className="setup-spin" size={16}/>:<Check size={16}/>} Test local AI</button></div>}

 {step==='key'&&<div className="setup-glass"><div className="setup-provider-list">{providers.map((p,i)=><button key={p.name} className={i===provider?'selected':''} onClick={()=>{setProvider(i);setModel(p.model);setKey('')}}>{p.name}</button>)}</div><label>API key<input type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)} placeholder="Paste your provider key"/></label><label>Model ID<input value={model} onChange={e=>setModel(e.target.value)} placeholder="Exact model identifier"/></label><small className="setup-safe"><ShieldCheck size={17}/> Your API key is encrypted by Windows. Requests go only to your selected provider.</small></div>}

 {step==='server'&&<div className="setup-glass"><label>Server URL<input value={server} onChange={e=>setServer(e.target.value)} placeholder="http://127.0.0.1:11434/v1"/></label><label>Model ID<input value={serverModel} onChange={e=>setServerModel(e.target.value)} placeholder="Name of your server model"/></label><label>Key (optional)<input type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)} placeholder="Only if your server requires it"/></label><small className="setup-safe"><ShieldCheck size={17}/> Use HTTPS for remote servers. Voice synthesis stays on this computer.</small></div>}

 {step==='chatgpt'&&<div className="setup-glass"><div className="setup-check"><MessageCircle size={24}/><div><b>Official Codex connector</b><small>Runs locally using your account</small></div><span>{connected?'Ready':'Check'}</span></div><div className="setup-check"><KeyRound size={22}/><div><b>Secure browser sign-in</b><small>No ChatGPT password is entered in Nookling.</small></div><span>{connected?'Connected':busy?'Waiting':'Not connected'}</span></div><button className="setup-secondary" disabled={busy} onClick={connect}>{busy?<LoaderCircle className="setup-spin" size={16}/>:<MessageCircle size={16}/>} Connect ChatGPT</button><small>Usage is subject to your ChatGPT/Codex plan and availability.</small></div>}

 {step==='done'&&<div className="setup-ready"><img src="/assets/previews/cobalt.png" alt="Cobalt avatar preview"/><div><h2>Say hello to Cobalt.</h2><p>Double-click to chat. Right-click to switch characters or settings.</p></div></div>}

 <div className="setup-message" role="status">{busy&&<LoaderCircle size={17} className="setup-spin"/>}{message}</div><footer>{step!=='choose'&&step!=='done'?<button className="setup-back" disabled={busy} onClick={()=>go('choose')}><ArrowLeft size={18}/> Back</button>:<button className="setup-back" disabled={busy} onClick={finish}>Set up later</button>}{step==='choose'?<button className="setup-next" onClick={()=>go('local')}>Set up local AI <ArrowRight size={18}/></button>:step==='local'?<button className="setup-next" disabled={busy||!connected} onClick={()=>void run(()=>select('local'))}>Continue <ArrowRight size={18}/></button>:step==='chatgpt'?<button className="setup-next" disabled={busy||!connected} onClick={()=>void run(()=>select('chatgpt'))}>Use ChatGPT <ArrowRight size={18}/></button>:step==='done'?<button className="setup-next" onClick={finish}>Meet my Nookling <ArrowRight size={18}/></button>:<button className="setup-next" disabled={busy||(step==='key'?(!key.trim()||!model.trim()):(!server.trim()||!serverModel.trim()))} onClick={save}>Connect & verify <ArrowRight size={18}/></button>}</footer></section></main>

}

