import {useEffect,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {listen} from '@tauri-apps/api/event';
import {ArrowLeft,Download,RefreshCw,ShieldCheck,Check,LoaderCircle} from 'lucide-react';
import {useNooklingConfirmation} from './NooklingConfirmation';

export type UpdateState={edition:string;version:string;auto:boolean;phase:string;availableVersion:string|null;downloaded:number;total:number;message:string;managed:boolean};
export function UpdatePanel({back}:{back:()=>void}){
 const [state,setState]=useState<UpdateState|null>(null),[error,setError]=useState('');
 const {confirm,confirmation}=useNooklingConfirmation();
 useEffect(()=>{const refresh=()=>void invoke<UpdateState>('update_status').then(setState).catch(e=>setError(String(e)));refresh();const subscription=listen<UpdateState>('nookling-update',event=>setState(event.payload));const interval=setInterval(refresh,2000);return()=>{clearInterval(interval);void subscription.then(unlisten=>unlisten());}},[]);
 const update=async()=>{setError('');try{setState(await invoke<UpdateState>('check_updates'))}catch(e){setError(String(e));}};
 const apply=async()=>{if(!await confirm({title:'Restart Nookling?',message:'Your verified update is ready. Nookling will restart and keep your license, models and settings.',confirmLabel:'Restart & update',tone:'normal'}))return;try{await invoke('apply_update',{automatic:false});}catch(e){setError(String(e));}};
 const busy=state?.phase==='checking'||state?.phase==='downloading'||state?.phase==='installing';
 return <div className="companion-settings nookling-updates"><button className="ai-back" onClick={back}><ArrowLeft size={14}/> Settings</button><div className="settings-heading"><ShieldCheck size={16}/> Updates</div>
 <div className="update-version"><div><b>Nookling {state?.edition==='pro'?'Pro':state?.edition==='developer'?'Developer':'Community'}</b><small>Version {state?.version||'…'}</small></div>{state?.phase==='current'&&<Check size={19}/>}</div>
 <label className="settings-toggle"><span>Automatic updates<small>Download in the background and restart when idle.</small></span><input type="checkbox" checked={state?.auto??true} disabled={!state||busy} onChange={e=>void invoke<UpdateState>('set_auto_updates',{enabled:e.target.checked}).then(setState).catch(e=>setError(String(e)))}/></label>
 <small>{state?.edition==='community'?'Community updates are free and do not require a license.':'Only your installed edition is eligible. Private updates require a valid online license.'}</small>
 {state?.phase==='downloading'&&<div className="update-download"><progress aria-label="Update download progress" value={state.downloaded} max={state.total||1}/><small>{Math.round(state.downloaded/Math.max(1,state.total)*100)}% · {(state.downloaded/1e6).toFixed(0)} / {(state.total/1e6).toFixed(0)} MB</small></div>}
 {state?.availableVersion&&state.phase==='ready'&&<div className="update-ready"><Download size={16}/> Version {state.availableVersion} is verified and ready.</div>}
 <small role="status">{error||state?.message||'Checking update status…'}</small>
 {state?.phase==='ready'?<button className="settings-save" onClick={()=>void apply()}>Restart & update</button>:<button className="settings-save" disabled={busy||!state} onClick={()=>void update()}>{busy?<LoaderCircle size={14} className="setup-spin"/>:<RefreshCw size={14}/>} {busy?'Updating…':'Check for updates'}</button>}
 {confirmation}</div>;
}
