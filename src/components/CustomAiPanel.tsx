import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useEdition } from '../desktop/edition';
import { ArrowLeft, Plus, Trash2, Check, Zap, Bot } from 'lucide-react';
import { useNooklingConfirmation } from './NooklingConfirmation';

type Profile = {id:string;name:string;protocol:string;endpoint:string;model:string;stream:boolean;header:string;prefix:string;template:string;responsePath:string;hasKey?:boolean};
type Store = {active:string;profiles:Profile[]};
const formats=[
  ['openai','OpenAI-compatible','https://api.openai.com/v1/chat/completions','gpt-4.1-mini'],
  ['responses','OpenAI Responses','https://api.openai.com/v1/responses','gpt-4.1-mini'],
  ['anthropic','Anthropic Claude','https://api.anthropic.com/v1/messages',''],
  ['gemini','Google Gemini','https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent','gemini-3.5-flash-lite'],
  ['ollama','Ollama (local)','http://127.0.0.1:11434/api/chat',''],
  ['json','Custom JSON API','https://example.com/chat',''],
] as const;
const templates = [
  ['DeepSeek','https://api.deepseek.com/chat/completions','deepseek-chat'],
  ['OpenRouter','https://openrouter.ai/api/v1/chat/completions',''],
  ['Groq','https://api.groq.com/openai/v1/chat/completions',''],
  ['LM Studio','http://127.0.0.1:1234/v1/chat/completions',''],
  ['Other compatible API','',''],
] as const;
const fresh=():Profile=>({id:crypto.randomUUID(),name:'',protocol:'openai',endpoint:formats[0][2],model:formats[0][3],stream:true,header:'',prefix:'',template:'{"model":"{{model}}","messages":"{{messages}}"}',responsePath:'/answer'});
const errorText=(e:unknown)=>typeof e==='string'?e:e instanceof Error?e.message:'Could not update AI settings.';
export function CustomAiPanel({back}:{back:()=>void}){
  const edition=useEdition();
  const customAllowed=edition.permissions.includes("customAi");
  const [store,setStore]=useState<Store>({active:'builtin',profiles:[]});
  const [localReady,setLocalReady]=useState<boolean|null>(null);
  const [draft,setDraft]=useState<Profile|null>(null);
  const [apiKey,setApiKey]=useState('');const [clearKey,setClearKey]=useState(false);
  const [status,setStatus]=useState('');const [busy,setBusy]=useState(false);const [advanced,setAdvanced]=useState(false);
  const { confirm, confirmation } = useNooklingConfirmation();
  useEffect(()=>{void invoke<Store>('get_ai_profiles').then(setStore).catch(e=>setStatus(errorText(e)));void invoke<{modelReady:boolean;runtimeReady:boolean}>('local_model_status').then(s=>setLocalReady(s.modelReady&&s.runtimeReady)).catch(()=>setLocalReady(false))},[]);
  const edit=(p:Profile)=>{setDraft({...p});setApiKey('');setClearKey(false);setStatus('');setAdvanced(Boolean(p.header)||p.protocol==='json')};
  const patch=(p:Partial<Profile>)=>setDraft(old=>old?{...old,...p}:old);
  const action=async(cmd:string,args:Record<string,unknown>,after?:()=>void)=>{setBusy(true);setStatus('');try{setStore(await invoke<Store>(cmd,args));after?.()}catch(e){setStatus(errorText(e))}finally{setBusy(false)}};
  const format=(protocol:string)=>{const f=formats.find(f=>f[0]===protocol)!;patch({protocol,endpoint:f[2],model:f[3],stream:protocol!=='json',header:'',prefix:''});setAdvanced(protocol==='json')};
  const choosePreset=(value:string)=>{const p=templates.find(t=>t[0]===value);if(p)patch({name:p[0],endpoint:p[1],model:p[2],protocol:'openai',stream:true})};
  const save=async()=>{if(!draft)return;setBusy(true);try{await invoke('save_ai_profile',{profile:draft,apiKey,clearKey});setStore(await invoke<Store>('select_ai_profile',{id:draft.id}));setDraft(null);setApiKey('');setStatus('Provider saved and selected. Use Test to verify connectivity.')}catch(e){setStatus(errorText(e))}finally{setBusy(false)}};
  const test=async(id:string)=>{setBusy(true);setStatus('Testing connection…');try{const answer=await invoke<string>('test_ai_profile',{id});setStatus('Connected: '+answer.slice(0,160))}catch(e){setStatus(errorText(e))}finally{setBusy(false)}};
  const remove=async(p:Profile)=>{
    if(!await confirm({title:'Delete AI provider?',message:`${p.name} and its saved API key will be removed from this device.${store.active===p.id?' Your companion will switch to Local Qwen.':''}`,confirmLabel:'Delete provider'}))return;
    await action('remove_ai_profile',{id:p.id},()=>setStatus(`${p.name} removed.`));
  };
  if(draft&&!customAllowed)return <div className="companion-settings"><button className="ai-back" onClick={()=>setDraft(null)}>Back</button><small>Custom AI is disabled for this license.</small></div>;
  return <div className="companion-settings custom-ai">
    <button className="ai-back" onClick={()=>draft?(setDraft(null),setApiKey(''),setStatus('')):back()}><ArrowLeft size={13}/> {draft?'Providers':'Settings'}</button>
    {!draft?<><div className="settings-heading"><Bot size={15}/> Custom AI</div><small>Choose which AI your avatar speaks with.</small>
      {customAllowed&&<><button className={'ai-provider '+(store.active==='local'&&localReady?'selected':'')} disabled={busy||localReady===null} onClick={()=>localReady?void action('select_ai_profile',{id:'local'}):void invoke('open_onboarding',{step:'local'}).catch(e=>setStatus(errorText(e)))}><span><b>Local Qwen</b><small>{localReady===false?'Download free local AI':localReady?'Private on this PC':'Checking local AI…'}</small></span>{store.active==='local'&&localReady&&<Check size={15}/>}</button><button className={'ai-provider '+(store.active==='chatgpt'?'selected':'')} disabled={busy} onClick={()=>void action('select_ai_profile',{id:'chatgpt'})}><span><b>ChatGPT</b><small>Sign in through Setup</small></span>{store.active==='chatgpt'&&<Check size={15}/>}</button><button className="settings-switch" onClick={()=>void invoke('open_onboarding')}>AI setup & connection tests</button></>}
      {edition.build==='developer'&&!edition.permissions.includes('builtinAi')&&<small>Built-in private engine is locked until a Developer license grants access.</small>}
      {edition.build==="developer"&&edition.permissions.includes("builtinAi")&&<button disabled={busy} className={'ai-provider '+(store.active==='builtin'?'selected':'')} onClick={()=>void action('select_ai_profile',{id:'builtin'})}><span><b>Built-in AI</b><small>Private engine / local Qwen fallback</small></span>{store.active==='builtin'&&<Check size={15}/>}</button>}
      {customAllowed&&store.profiles.map(p=><div className={'ai-provider-row '+(store.active===p.id?'selected':'')} key={p.id}>
        <button className="ai-provider" disabled={busy} onClick={()=>void action('select_ai_profile',{id:p.id})}><span><b>{p.name}</b><small>{p.model||p.protocol}</small></span>{store.active===p.id&&<Check size={15}/>}</button>
        <div className="ai-actions"><button disabled={busy} onClick={()=>edit(p)}>Edit</button><button disabled={busy} onClick={()=>void test(p.id)}><Zap size={12}/> Test</button><button title={'Delete '+p.name} aria-label={'Delete '+p.name} disabled={busy} onClick={()=>void remove(p)}><Trash2 size={12}/></button></div>
      </div>)}
      {customAllowed&&<button className="settings-save ai-add" disabled={busy} onClick={()=>edit(fresh())}><Plus size={14}/> Add AI provider</button>}
      <small>Keys are encrypted by Windows. Messages go only to the selected provider.</small>
    </>:<><div className="settings-heading">{draft.hasKey?'Edit AI':'Configure AI'}</div>
      <label>Provider name<input value={draft.name} maxLength={100} placeholder="My AI" onChange={e=>patch({name:e.target.value})}/></label>
      <label>API format<select value={draft.protocol} onChange={e=>format(e.target.value)}>{formats.map(f=><option key={f[0]} value={f[0]}>{f[1]}</option>)}</select></label>
      {draft.protocol==='openai'&&<label>Quick setup<select value="" onChange={e=>choosePreset(e.target.value)}><option value="">Choose preset (optional)</option>{templates.map(t=><option key={t[0]}>{t[0]}</option>)}</select></label>}
      <label>Full API endpoint<input value={draft.endpoint} placeholder="https://…/v1/chat/completions" onChange={e=>patch({endpoint:e.target.value})}/></label>
      <label>Model ID<input value={draft.model} placeholder="Exact model identifier" onChange={e=>patch({model:e.target.value})}/></label>
      <label>API key <input type="password" autoComplete="off" value={apiKey} placeholder={draft.hasKey?'Saved securely • leave blank to keep':'Optional for local models'} onChange={e=>{setApiKey(e.target.value);setClearKey(false)}}/></label>
      {draft.hasKey&&<label className="ai-check"><input type="checkbox" checked={clearKey} onChange={e=>{setClearKey(e.target.checked);if(e.target.checked)setApiKey('')}}/> Remove saved key</label>}
      {draft.protocol!=='json'&&<label className="ai-check"><input type="checkbox" checked={draft.stream} onChange={e=>{patch({stream:e.target.checked,...(draft.protocol==='gemini'?{endpoint:draft.endpoint.replace(e.target.checked?':generateContent':':streamGenerateContent',e.target.checked?':streamGenerateContent':':generateContent')}: {})})}}/> Stream replies for faster speech</label>}
      <button className="ai-back" onClick={()=>setAdvanced(!advanced)}>{advanced?'−':'+'} Advanced API options</button>
      {advanced&&<><label>Authentication header<input value={draft.header} placeholder="Default for API format" onChange={e=>patch({header:e.target.value})}/></label><label>Key prefix<input value={draft.prefix} placeholder="Bearer (with trailing space), or blank" onChange={e=>patch({prefix:e.target.value})}/></label>
      {draft.protocol==='json'&&<><label>JSON request body<textarea rows={4} value={draft.template} onChange={e=>patch({template:e.target.value})}/></label><small>Use quoted placeholders: {'{{messages}}, {{text}}, {{model}}, {{system}}'}. They are replaced safely.</small><label>Response JSON pointer<input placeholder="/answer" value={draft.responsePath} onChange={e=>patch({responsePath:e.target.value})}/></label></>}</>}
      <button disabled={busy||!draft.name.trim()||!draft.endpoint.trim()} className="settings-save" onClick={save}>Save provider</button>
      <small>Save first, then test or select your AI. External providers may charge for API usage.</small>
    </>}
    {status&&<small className="ai-status" role="status">{status}</small>}
    {confirmation}
  </div>
}

