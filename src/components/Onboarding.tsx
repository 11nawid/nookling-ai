import {useEffect,useRef,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {Channel,invoke,isTauri} from '@tauri-apps/api/core';
import {ArrowRight,ArrowLeft,ShieldCheck,HardDrive,KeyRound,Server,MessageCircle,Check,LoaderCircle,X,Volume2,MousePointer2,Keyboard,Monitor,ScanFace,Settings2} from 'lucide-react';
import {OnboardingLightArtwork} from './OnboardingLightArtwork';
import {CHARACTERS,getCharacterMeta,type CharacterId} from '../art/characters';
import {useEdition,available,voiceAvailable,changeEdition,type Edition} from '../desktop/edition';
import {SpeechLipSyncController} from '../art/speech';
import {VOICE_PREF} from '../desktop/voicePreference';
import {useGraphicsSettings,updateSettings,type GraphicsMode} from '../desktop/graphics';
import {shortcutDefaults,shortcutChord,type Hotkeys} from '../desktop/shortcuts';
import './onboarding.css';

type Step='welcome'|'edition'|'character'|'voice'|'graphics'|'shortcuts'|'choose'|'local'|'key'|'server'|'chatgpt'|'done';
type License={active:boolean;endpoint:string;message:string;role:string};
type Local={ramBytes:number;diskFreeBytes:number;model:string;projector:string;modelReady:boolean;projectorReady:boolean;runtimeReady:boolean};
const providers=[{name:'Google Gemini',protocol:'gemini',endpoint:'https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent',model:'gemini-3.5-flash-lite'},{name:'OpenAI',protocol:'openai',endpoint:'https://api.openai.com/v1/chat/completions',model:'gpt-4.1-mini'},{name:'OpenRouter',protocol:'openai',endpoint:'https://openrouter.ai/api/v1/chat/completions',model:''},{name:'DeepSeek',protocol:'openai',endpoint:'https://api.deepseek.com/chat/completions',model:'deepseek-chat'}];
const error=(e:unknown)=>e instanceof Error?e.message:String(e);
const headings:Record<Step,string>={welcome:'Welcome to Nookling',edition:'Choose your edition',character:'Choose your companion',voice:'Meet their voice',graphics:'Make it comfortable',shortcuts:'Your shortcuts',choose:'Choose your AI',local:'Private on your PC',key:'Connect an API key',server:'Your own AI server',chatgpt:'Connect ChatGPT',done:"You're ready."};

export function Onboarding(){
 const [step,setStep]=useState<Step>('welcome'),[local,setLocal]=useState<Local|null>(null),[provider,setProvider]=useState(0),[key,setKey]=useState(''),[model,setModel]=useState(providers[0].model),[server,setServer]=useState('http://127.0.0.1:11434/v1'),[serverModel,setServerModel]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[connected,setConnected]=useState(false),[progress,setProgress]=useState(0);
 const edition=useEdition();const graphics=useGraphicsSettings();
 const [character,setCharacter]=useState<CharacterId>(()=>(localStorage.getItem('avatar.character') as CharacterId)||'cobalt');
 const [voice,setVoice]=useState(()=>localStorage.getItem(VOICE_PREF)||'character'),[voiceBusy,setVoiceBusy]=useState(false),[voiceTested,setVoiceTested]=useState(false);
 const [keys,setKeys]=useState<Hotkeys>(shortcutDefaults),[license,setLicense]=useState<License|null>(null),[code,setCode]=useState(''),[licenseServer,setLicenseServer]=useState(''),[chosenAi,setChosenAi]=useState('Local Qwen');
 const speech=useRef<SpeechLipSyncController|null>(null);const sampleGeneration=useRef(0);
 const chars=CHARACTERS.filter(c=>available(c.id,edition.mode));const selected=chars.find(c=>c.id===character)||chars[0]||getCharacterMeta('cobalt');
 const selectedVoice=voice==='character'||!voiceAvailable(voice)?selected.id:voice;
 const stopVoice=()=>{sampleGeneration.current++;speech.current?.stop();setVoiceBusy(false)};
 const sample=async()=>{if(voiceBusy){stopVoice();return}const generation=++sampleGeneration.current;setVoiceBusy(true);setVoiceTested(false);setMessage('Preparing voice…');try{speech.current||=new SpeechLipSyncController();await speech.current.speak({text:`Hi, I'm ${selected.name}. It's nice to meet you!`,emotion:'happy',voice:selectedVoice,engine:'native',onStart:()=>setMessage('Playing voice…')});if(generation===sampleGeneration.current){setVoiceTested(true);setMessage('Voice test complete.')}}catch(e){if(generation===sampleGeneration.current)setMessage(error(e))}finally{if(generation===sampleGeneration.current)setVoiceBusy(false)}};
 const refreshLicense=()=>void invoke<License>('license_status').then(setLicense).catch(e=>setMessage(error(e)));
 const refresh=()=>invoke<Local>('local_model_status').then(setLocal).catch(e=>setMessage(error(e)));
 useEffect(()=>{if(!isTauri())return;void refresh();void invoke<Hotkeys>('get_shortcuts').then(setKeys).catch(()=>{});refreshLicense();const listener=listen('nookling-onboarding-opened',()=>{setStep('welcome');setMessage('');setBusy(false);setConnected(false);setCharacter((localStorage.getItem('avatar.character') as CharacterId)||'cobalt');setVoice(localStorage.getItem(VOICE_PREF)||'character');void refresh();refreshLicense();});return()=>{speech.current?.stop();void listener.then(unlisten=>unlisten())}},[]);
 useEffect(()=>{if(!chars.some(c=>c.id===character))setCharacter('cobalt');if(voice!=='character'&&!voiceAvailable(voice))setVoice('character')},[edition]);
 const go=(next:Step)=>{stopVoice();setStep(next);setMessage('');setConnected(false);setKey('');};
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(error(e))}finally{setBusy(false)}};
 const select=async(id:string)=>{await invoke('select_ai_profile',{id});setChosenAi(id==='local'?'Local Qwen':id==='chatgpt'?'ChatGPT':id==='builtin'?'Built-in AI':step==='server'?'Your server':providers[provider].name);go('done')};
 const finish=()=>void run(async()=>{localStorage.setItem('avatar.character',selected.id);localStorage.setItem(VOICE_PREF,voiceAvailable(voice)?voice:'character');await invoke('finish_onboarding');});
 const cancel=()=>{stopVoice();void invoke('cancel_onboarding').catch(e=>setMessage(error(e)))};
 const activate=()=>run(async()=>{const result=await invoke<License>('redeem_license',{endpoint:license?.endpoint||licenseServer,code:code.trim()});setLicense(result);setCode('');setMessage(result.message)});
 const forward=()=>{switch(step){case 'welcome':go(edition.build==='community'?'character':'edition');break;case 'edition':go('character');break;case 'character':localStorage.setItem('avatar.character',selected.id);go('voice');break;case 'voice':localStorage.setItem(VOICE_PREF,voiceAvailable(voice)?voice:'character');go('graphics');break;case 'graphics':go('shortcuts');break;case 'shortcuts':void run(async()=>{setKeys(await invoke<Hotkeys>('save_shortcuts',{shortcuts:keys}));go('choose')});break;default:break}};
 const back=()=>{const previous:Partial<Record<Step,Step>>={edition:'welcome',character:edition.build==='community'?'welcome':'edition',voice:'character',graphics:'voice',shortcuts:'graphics',choose:'shortcuts',local:'choose',key:'choose',server:'choose',chatgpt:'choose',done:'choose'};go(previous[step]||'welcome')};
 const download=()=>run(async()=>{setProgress(0);const events=new Channel<{downloaded:number;total:number;file:string}>();events.onmessage=e=>{setProgress(Math.round(e.downloaded/e.total*100));setMessage(`Downloading Qwen · ${Math.round(e.downloaded/e.total*100)}%`)};const status=await invoke<Local>('download_local_model',{events});setLocal(status);setMessage('Model ready. Test to continue.');});
 const configure=()=>run(async()=>{if(!local)return;setLocal(await invoke<Local>('configure_local_model',{model:local.model,projector:local.projector}));setMessage('Loading local model…');await invoke('test_ai_profile',{id:'local'});setConnected(true);setMessage('Local AI replied successfully.');});
 const save=()=>run(async()=>{const p=providers[provider];const isServer=step==='server';const id=crypto.randomUUID();let endpoint=isServer?server.trim():p.endpoint;if(isServer&&!endpoint.replace(/\/$/,'').endsWith('/chat/completions'))endpoint=endpoint.replace(/\/$/,'')+'/chat/completions';await invoke('save_ai_profile',{profile:{id,name:isServer?'My server':p.name,protocol:isServer?'openai':p.protocol,endpoint,model:isServer?serverModel.trim():model.trim(),stream:true,header:'',prefix:'',template:'',responsePath:''},apiKey:key,clearKey:false});setMessage('Verifying connection…');await invoke('test_ai_profile',{id});await select(id);});
 const connect=()=>run(async()=>{const status=await invoke<{installed:boolean;signedIn:boolean}>('chatgpt_status');if(!status.installed)throw Error('Connector is not installed. Use the complete installer.');if(!status.signedIn){setMessage('Sign in in your browser…');await invoke('connect_chatgpt');}setConnected(true);setMessage('ChatGPT connected.');});
 const current=({welcome:0,edition:4,character:8,voice:12,graphics:16,shortcuts:20,choose:24,local:27,key:27,server:27,chatgpt:27,done:30})[step];
 const regular=['welcome','edition','character','voice','graphics','shortcuts'].includes(step);
 return <main className="nook-setup">
   <OnboardingLightArtwork/><div className="setup-shade" aria-hidden="true"/>
   <aside className="setup-rail" aria-hidden="true">{Array.from({length:31},(_,i)=><i key={i} className={`${i%5===0?'major':''} ${i===current?'active':''}`}/>)}</aside>
   <button className="setup-close" aria-label="Close setup" onClick={cancel} disabled={busy}><X size={19}/></button>
   <section className="setup-content">
    <div className="setup-heading"><h1>{headings[step]}</h1></div>
    <div className={'setup-body setup-body-'+step} key={step}>
     {step==='welcome'&&<div className="setup-welcome"><div className="setup-illustration"><img src="/assets/previews/cobalt.png" alt=""/><img src="/assets/previews/sunflower.png" alt=""/><img src="/assets/previews/ginger.png" alt=""/></div><div className="setup-welcome-copy"><h2>A little friend for your desktop.</h2><p>Pick a character, test a voice, and connect your AI.</p><div className="setup-stats"><span><Check size={16}/> Installed</span><span><ShieldCheck size={16}/> Local speech</span></div></div></div>}
     {step==='edition'&&<div className="setup-glass">
      {edition.build==='developer'?<><label>Preview mode<select aria-label="Setup preview mode" value={edition.mode} disabled={busy||!edition.permissions.includes('editionSwitch')} onChange={e=>void run(()=>changeEdition(e.target.value as Edition))}><option value="developer">Developer</option><option value="community">Community</option><option value="pro">Pro</option><option value="tester">Tester</option></select></label><small>Private Developer preview. No customer activation required.</small></>:<><div className="setup-check"><ShieldCheck size={24}/><b>{license?.active?'Pro activated':'Activate Pro'}</b><span>{edition.role}</span></div>{!license?.active&&<>{!license?.endpoint&&<label>License server<input value={licenseServer} onChange={e=>setLicenseServer(e.target.value)} placeholder="https://..." disabled={busy}/></label>}<label>Activation code<input value={code} onChange={e=>setCode(e.target.value)} maxLength={64} autoComplete="off" placeholder="Paste activation code" disabled={busy}/></label><button className="setup-secondary" disabled={busy||!license||! /^[a-fA-F0-9]{64}$/.test(code.trim())||(!license.endpoint&&!licenseServer)} onClick={activate}>Activate license</button><small>Continue in Community mode without a code.</small></>}</>}
     </div>}
     {step==='character'&&<div className="setup-character-grid">{chars.map(c=><button className="setup-character" key={c.id} aria-pressed={c.id===selected.id} onClick={()=>{setCharacter(c.id);setVoiceTested(false)}}><img src={c.thumbnail} alt=""/><span>{c.name}</span>{c.id===selected.id&&<Check size={17}/>}</button>)}</div>}
     {step==='voice'&&<div className="setup-glass setup-voice"><img src={selected.thumbnail} alt=""/><div><label>Voice<select aria-label="Choose voice" value={voice==='character'||voiceAvailable(voice)?voice:'character'} onChange={e=>{stopVoice();setVoice(e.target.value);setVoiceTested(false);setMessage('')}}><option value="character">Match {selected.name}</option>{CHARACTERS.filter(c=>voiceAvailable(c.id)).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><button className="setup-secondary" onClick={()=>void sample()}>{voiceBusy?<LoaderCircle size={18} className="setup-spin"/>:voiceTested?<Check size={18}/>:<Volume2 size={18}/>} {voiceBusy?'Stop sample':'Test voice'}</button><small>Uses Nookling's built-in character voice.</small></div></div>}
     {step==='graphics'&&<div className="setup-glass"><label>Graphics preset<select aria-label="Graphics preset" value={graphics.graphics} onChange={e=>updateSettings({graphics:e.target.value as GraphicsMode})}><option value="auto">Adaptive (recommended)</option><option value="battery">Battery saver</option><option value="balanced">Balanced</option><option value="quality">High quality</option></select></label><div className="setup-toggle-grid">{([['trackPointer','Follow cursor'],['clickThrough','Click-through'],['reducedMotion','Reduce motion'],['largeText','Larger text'],['highContrast','High contrast']] as const).map(([id,title])=><label className="setup-toggle" key={id}><span>{title}</span><input type="checkbox" checked={graphics[id]} onChange={e=>updateSettings({[id]:e.target.checked})}/></label>)}</div></div>}
     {step==='shortcuts'&&<div className="setup-glass"><div className="setup-shortcut-hint"><Keyboard size={18}/> Click a shortcut and press your preferred keys.</div>{([['chat','Chat'],['settings','Settings'],['visibility','Show / hide avatar']] as const).map(([id,title])=><label className="setup-shortcut" key={id}><span>{title}</span><input data-shortcut-record readOnly aria-label={title+' shortcut'} value={keys[id]} placeholder="Disabled" onKeyDown={e=>{e.preventDefault();e.stopPropagation();const c=shortcutChord(e);if(c)setKeys(k=>({...k,[id]:c}))}}/><button aria-label={'Clear '+title+' shortcut'} onClick={()=>setKeys(k=>({...k,[id]:''}))}><X size={16}/></button></label>)}<button className="setup-secondary" onClick={()=>setKeys({...shortcutDefaults})}>Reset defaults</button></div>}
     {step==='choose'&&<div className="setup-options">
      <button aria-label="Set up local AI" className="setup-choice setup-primary-choice" onClick={()=>go('local')}><HardDrive size={25}/><div><h2>Local Qwen</h2><p>Offline · Default</p></div><ArrowRight size={18}/></button>
      {([[MessageCircle,'ChatGPT','Your account','chatgpt'],[KeyRound,'API provider','Gemini, OpenAI and more','key'],[Server,'Your server','OpenAI-compatible','server']] as const).map(([Icon,title,desc,next])=><button className="setup-choice" key={next} onClick={()=>go(next)}><Icon size={25}/><div><h2>{title}</h2><p>{desc}</p></div><ArrowRight size={18}/></button>)}
      {edition.permissions.includes('builtinAi')&&<button className="setup-choice" onClick={()=>void run(()=>select('builtin'))}><ScanFace size={25}/><div><h2>Built-in AI</h2><p>Developer only</p></div><ArrowRight size={18}/></button>}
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
     {step==='done'&&<div className="setup-ready"><img src={selected.thumbnail} alt={selected.name}/><div><h2>Meet {selected.name}.</h2><p>{chosenAi}<br/>Double-click to chat.<br/>Right-click for settings.</p></div></div>}
    </div>
    {message&&<div className="setup-message" role="status">{busy&&<LoaderCircle size={17} className="setup-spin"/>}{message}</div>}
    <footer>
      {step==='welcome'?<span/>:<button className="setup-back" disabled={busy} onClick={back}><ArrowLeft size={18}/> Back</button>}
      {regular?<button className="setup-next" disabled={busy} onClick={forward}>{step==='welcome'?'Get started':'Continue'} <ArrowRight size={18}/></button>:step==='choose'?<button className="setup-back" disabled={busy} onClick={()=>{setChosenAi('AI setup later');go('done')}}>Set up AI later</button>:step==='local'?<button className="setup-next" disabled={busy||!connected} onClick={()=>void run(()=>select('local'))}>Continue <ArrowRight size={18}/></button>:step==='chatgpt'?<button className="setup-next" disabled={busy||!connected} onClick={()=>void run(()=>select('chatgpt'))}>Use ChatGPT <ArrowRight size={18}/></button>:step==='done'?<button className="setup-next" disabled={busy} onClick={finish}>Meet my Nookling <ArrowRight size={18}/></button>:<button className="setup-next" disabled={busy||(step==='key'?(!key.trim()||!model.trim()):(!server.trim()||!serverModel.trim()))} onClick={save}>Connect & verify <ArrowRight size={18}/></button>}
    </footer>
   </section>
 </main>
}
