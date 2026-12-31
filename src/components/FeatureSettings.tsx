import {useEffect,useRef,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {ArrowLeft,Copy,RefreshCw,Trash2} from 'lucide-react';
import {CHARACTERS} from '../art/characters';
import {available,voiceAvailable,permitted,useEdition,refreshEdition,applyEdition,type EditionState} from '../desktop/edition';
import {VOICE_PREF,CHARACTER_VOICES,voiceOverrides,setCharacterVoice} from '../desktop/voicePreference';
import {SETTINGS_KEY,applySettings,useGraphicsSettings,updateSettings,type GraphicsMode} from '../desktop/graphics';
import {actions,shortcutChord,shortcutDefaults,type Hotkeys} from '../desktop/shortcuts';
import {telemetry,type Telemetry} from '../desktop/telemetry';
import {useNooklingConfirmation} from './NooklingConfirmation';

type Back=()=>void;
const err=(e:unknown)=>typeof e==='string'?e:e instanceof Error?e.message:String(e);
const BackButton=({back,title}:{back:Back;title:string})=><><button type="button" className="ai-back" onClick={back}><ArrowLeft size={14}/> Settings</button><div className="settings-heading">{title}</div></>;
const Status=({text}:{text:string})=>text?<small className="ai-status" role="status">{text}</small>:null;
type License={edition?:EditionState;active:boolean;build:string;role:string;deviceId:string;licenseId:string|null;expiresAt:number|null;leaseUntil:number|null;online:boolean;endpoint:string;message:string};
const date=(seconds:number|null)=>seconds?new Date(seconds*1000).toLocaleString():'Not activated';
export function LicensePanel({back}:{back:Back}){
 const {confirm,confirmation}=useNooklingConfirmation();
 const edition=useEdition();
 const [license,setLicense]=useState<License|null>(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[endpoint,setEndpoint]=useState(''),[code,setCode]=useState(''),[offline,setOffline]=useState(false),[token,setToken]=useState('');
 useEffect(()=>{void invoke<License>('license_status').then(l=>{setLicense(l);if(l.edition)applyEdition(l.edition);void refreshEdition().catch(console.warn)}).catch(e=>setStatus(err(e)))},[edition.role]);
 const action=async(cmd:string,args:Record<string,unknown>={})=>{setBusy(true);setStatus('');try{const l=await invoke<License>(cmd,args);setLicense(l);if(l.edition)applyEdition(l.edition);await refreshEdition();setCode('');setStatus(l.message)}catch(e){setStatus(err(e));void invoke<License>('license_status').then(l=>{setLicense(l);if(l.edition)applyEdition(l.edition);void refreshEdition().catch(console.warn)}).catch(()=>{})}finally{setBusy(false)}};
 return <div className="companion-settings feature-settings"><BackButton back={back} title="License activation"/>
 <div className="feature-status" data-active={license?.active}>{license?.active?`${license.role.toUpperCase()} activated`:license?.build==='developer'?'Local Developer preview':'Community access'}</div>
 <small>{license?.build==='developer'&&!license.active?'Local preview is available without a license. Activate a signed license to test its grants.':license?.message||'Checking your license...'}</small>
 {license?.licenseId&&<><small>License ID: {license.licenseId}</small><small>Access expires: {date(license.expiresAt)}</small><small>Offline access valid until: {date(license.leaseUntil)}</small>{license.online&&<button className="settings-save" disabled={busy} onClick={()=>void action('refresh_license')}><RefreshCw size={13}/> Check license now</button>}<button className="settings-danger" disabled={busy} onClick={async()=>{if(await confirm({title:'Remove local license?',message:'Pro access will be removed from this device. The seller must reset your device slot before activating on a new PC.',confirmLabel:'Remove license'}))void action('remove_license')}}>Remove local license</button></>}
 {!license?.active&&<><small>Enter the code supplied after payment. The app registers this device automatically; no device ID is needed.</small>{!license?.endpoint&&<label>License server address<input value={endpoint} onChange={e=>setEndpoint(e.target.value)} placeholder="https://seller.workers.dev" aria-label="License server address"/></label>}<label>Activation code<input value={code} maxLength={64} autoComplete="off" spellCheck={false} onChange={e=>setCode(e.target.value)} placeholder="Paste your activation code" aria-label="Activation code"/></label><button className="settings-save" disabled={busy||!license||!/^([a-fA-F0-9]{64})$/.test(code.trim())||(!license.endpoint&&!endpoint.trim())} onClick={()=>void action('redeem_license',{endpoint:license?.endpoint||endpoint,code:code.trim()})}>{busy?'Checking...':'Activate license'}</button></>}
 {license?.build==='developer'&&!license.active&&<><button className="settings-switch" onClick={()=>setOffline(!offline)}>Maintainer offline test license</button>{offline&&<><label>Device ID<input readOnly value={license.deviceId} onFocus={e=>e.currentTarget.select()}/></label><button className="settings-switch" onClick={()=>void navigator.clipboard.writeText(license.deviceId)}>Copy device ID</button><label>Signed test license<textarea value={token} onChange={e=>setToken(e.target.value)} rows={3}/></label><button className="settings-save" disabled={busy||!token} onClick={()=>void action('activate_license',{token})}>Install signed test license</button></>}</>}
 {confirmation}<Status text={status}/></div>
}
export function VoicePanel({back}:{back:Back}){
 const edition=useEdition();
 const [global,setGlobal]=useState(()=>localStorage.getItem(VOICE_PREF)||'character');
 const [character,setCharacter]=useState('cobalt'),[map,setMap]=useState(voiceOverrides),[status,setStatus]=useState('');
 const chars=CHARACTERS.filter(c=>available(c.id,edition.mode));
 const voices=CHARACTERS.filter(c=>voiceAvailable(c.id));
 const selectedCharacter=chars.some(c=>c.id===character)?character:"cobalt";
 const choice=(id:string)=>{try{setMap(setCharacterVoice(selectedCharacter,id));setStatus('Default voice saved for '+chars.find(c=>c.id===selectedCharacter)?.name+' on this device.')}catch(e){setStatus(err(e))}};
 return <div className="companion-settings feature-settings"><BackButton back={back} title="Voices"/>
 <label>Global voice fallback<select aria-label="Global voice fallback" value={global==='character'||voiceAvailable(global)?global:'character'} onChange={e=>{setGlobal(e.target.value);localStorage.setItem(VOICE_PREF,e.target.value)}}><option value="character">Match avatar</option>{voices.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 {permitted('voiceOverrides',edition)&&<><hr/><div className="settings-heading">Per-character default</div><small>Each avatar can remember a different default voice. Overrides take priority over the global fallback.</small>
 <label>Character<select value={selectedCharacter} onChange={e=>setCharacter(e.target.value)}>{chars.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
 <label>Default voice<select value={map[selectedCharacter]&&voiceAvailable(map[selectedCharacter])?map[selectedCharacter]:'character'} onChange={e=>choice(e.target.value)}><option value="character">Use global fallback</option>{voices.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
 <button className="settings-save" onClick={()=>choice('character')}>Reset override</button></>}
 <Status text={status}/></div>
}
type MemoryStatus={enabled:boolean;count:number};
type MemoryTurn={character:string;user:string;assistant:string;at:number};
export function MemoryPanel({back}:{back:Back}){
 const {confirm,confirmation}=useNooklingConfirmation();
 const edition=useEdition(),[state,setState]=useState<MemoryStatus>({enabled:false,count:0}),[id,setId]=useState('cobalt'),[turns,setTurns]=useState<MemoryTurn[]>([]),[status,setStatus]=useState('');
 const refresh=()=>{void invoke<MemoryStatus>('memory_status').then(setState).catch(e=>setStatus(err(e)));void invoke<MemoryTurn[]>('memory_entries',{character:id}).then(setTurns).catch(e=>setStatus(err(e)))};
 useEffect(()=>{if(permitted("memory",edition)&&available(id)){refresh()}else{setTurns([]);if(!available(id))setId("cobalt")}},[id,edition]);
 const toggle=async(enabled:boolean)=>{try{setState(await invoke('set_memory_enabled',{enabled}));setStatus(enabled?'Memory enabled':'Memory paused. Saved conversations are retained until you delete them.')}catch(e){setStatus(err(e))}};
 const clear=async(all:boolean)=>{if(!await confirm({title:all?'Clear all memory?':'Clear avatar memory?',message:all?'All saved conversations will be permanently erased from this device.':`Saved conversations for ${CHARACTERS.find(c=>c.id===id)?.name||'this avatar'} will be permanently erased.`,confirmLabel:'Clear memory'}))return;try{setState(await invoke('clear_memory',{character:all?null:id}));refresh();setStatus('Memory deleted')}catch(e){setStatus(err(e))}};
 if(!permitted('memory',edition))return <div className="companion-settings"><BackButton back={back} title="Long-term memory"/><small>Long-term memory is disabled for your license.</small></div>;
 return <div className="companion-settings feature-settings"><BackButton back={back} title="Long-term memory"/>
 <label className="feature-check"><input type="checkbox" checked={state.enabled} onChange={e=>void toggle(e.target.checked)}/> Remember conversations</label>
 <small>Opt-in. Up to 300 successful chat exchanges are encrypted by Windows on this device. Relevant prior turns may be sent to your selected AI provider. Read-aloud text is not saved here.</small>
 <div className="feature-status">{state.count} saved exchanges</div>
 <label>Inspect avatar<select value={id} onChange={e=>setId(e.target.value)}>{CHARACTERS.filter(c=>available(c.id,edition.mode)).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 <button className="settings-switch" onClick={refresh}><RefreshCw size={13}/> Refresh memory</button>
 <div className="memory-list">{turns.length?turns.map((t,i)=><div key={t.at+'-'+i}><small>{new Date(t.at*1000).toLocaleDateString()}</small><b>You</b><p>{t.user}</p><b>Avatar</b><p>{t.assistant}</p></div>):<small>No saved exchanges for this avatar.</small>}</div>
 <button className="settings-danger" onClick={()=>void clear(false)}><Trash2 size={13}/> Clear selected avatar</button><button className="settings-danger" onClick={()=>void clear(true)}>Clear all memory</button>{confirmation}<Status text={status}/>
 </div>
}
export function GraphicsPanel({back}:{back:Back}){
 const p=useGraphicsSettings();
 const toggles=[['reducedMotion','Reduce motion'],['highContrast','High-contrast controls'],['largeText','Larger interface text'],['trackPointer','Avatar follows mouse'],['clickThrough','Click through transparent areas']] as const;
 return <div className="companion-settings feature-settings"><BackButton back={back} title="Graphics & accessibility"/>
 <label>Graphics preset<select value={p.graphics} onChange={e=>updateSettings({graphics:e.target.value as GraphicsMode})}><option value="auto">Adaptive (recommended)</option><option value="battery">Battery saver</option><option value="balanced">Balanced</option><option value="quality">High quality</option></select></label>
 <small>Adaptive monitors renderer cost and adjusts frame cap and resolution. Battery mode limits active FPS and GPU resolution; higher quality can use more GPU.</small>
 {toggles.map(([k,label])=><label key={k} className="feature-check"><input type="checkbox" checked={p[k]} onChange={e=>updateSettings({[k]:e.target.checked})}/>{label}</label>)}
 <small>Changes apply immediately across windows. Windows reduced-motion preference is also respected.</small>
 </div>
}
export function ShortcutPanel({back}:{back:Back}){
 const [keys,setKeys]=useState<Hotkeys>(shortcutDefaults),[status,setStatus]=useState('');
 useEffect(()=>{void invoke<Hotkeys>('get_shortcuts').then(setKeys).catch(e=>setStatus(err(e)))},[]);
 const save=async()=>{try{const k=await invoke<Hotkeys>('save_shortcuts',{shortcuts:keys});setKeys(k);setStatus(k.global?'Global shortcuts saved.':'Saved â€” focused app fallback, or all shortcuts disabled.')}catch(e){setStatus(err(e))}};
 return <div className="companion-settings feature-settings"><BackButton back={back} title="Keyboard shortcuts"/>
 <small>Click a field and press a modifier with a letter, number, F-key or navigation key. Clear disables an action.</small>
 {actions.map(([id,label])=><label key={id}>{label}<div className="shortcut-row"><input data-shortcut-record readOnly value={keys[id]||''} placeholder="Disabled" aria-label={label} onKeyDown={e=>{e.preventDefault();e.stopPropagation();const c=shortcutChord(e);if(c)setKeys({...keys,[id]:c})}}/><button aria-label={'Clear '+label} onClick={()=>setKeys({...keys,[id]:''})}>Ã—</button></div></label>)}
 <button className="settings-save" onClick={()=>void save()}>Save shortcuts</button><button className="settings-switch" onClick={()=>{setKeys({...shortcutDefaults});setStatus('Press Save to apply defaults.')}}>Reset defaults</button><Status text={status}/>
 </div>
}
const keys=['avatar.character','avatar.size','avatar.companion.preferences',VOICE_PREF,CHARACTER_VOICES,SETTINGS_KEY];
type Restore={frontend:Record<string,string>};
function collect(){return Object.fromEntries(keys.flatMap(k=>{const val=localStorage.getItem(k);return val===null?[]:[[k,val]]}))}
function apply(result:Restore){for(const k of keys){const val=result.frontend[k];if(typeof val==='string'){localStorage.setItem(k,val);if(k===SETTINGS_KEY){try{applySettings(JSON.parse(val))}catch{}}}else {localStorage.removeItem(k);if(k===SETTINGS_KEY)applySettings({})}}}
export function BackupPanel({back}:{back:Back}){
 const {confirm,confirmation}=useNooklingConfirmation();
 const [files,setFiles]=useState<string[]>([]),[selected,setSelected]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);const input=useRef<HTMLInputElement>(null);
 const refresh=()=>void invoke<string[]>('list_backups').then(xs=>{setFiles(xs);setSelected(old=>xs.includes(old)?old:xs[0]||'')}).catch(e=>setStatus(err(e)));
 useEffect(refresh,[]);
 const backup=async()=>{setBusy(true);try{const file=await invoke<string>('create_backup',{frontend:collect()});setStatus('Saved '+file);refresh()}catch(e){setStatus(err(e))}finally{setBusy(false)}};
 const restore=async(cmd:string,args:Record<string,unknown>)=>{if(!await confirm({title:'Restore settings?',message:'Existing preferences, shortcuts, and provider profiles may be replaced. Nookling will save a backup of your current settings first.',confirmLabel:'Restore settings',tone:'normal'}))return;setBusy(true);try{
  await invoke('create_backup',{frontend:collect()});const result=await invoke<Restore>(cmd,args);apply(result);setStatus('Settings restored. API keys may need to be entered again.');refresh();
 }catch(e){setStatus(err(e))}finally{setBusy(false)}};
 return <div className="companion-settings feature-settings"><BackButton back={back} title="Backup & migration"/>
 <small>Versioned local JSON: avatar, voice defaults, graphics, accessibility, shortcuts and AI provider connection settings. License, API secrets and private conversation history are excluded.</small>
 <button className="settings-save" disabled={busy} onClick={()=>void backup()}>Create backup</button><button className="settings-switch" onClick={()=>void invoke('open_backup_folder').catch(e=>setStatus(err(e)))}>Open backup folder</button>
 <label>Saved backups<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select backup</option>{files.map(f=><option key={f} value={f}>{f}</option>)}</select></label>
 <button className="settings-save" disabled={busy||!selected} onClick={()=>void restore('restore_backup',{name:selected})}>Restore selected backup</button>
 <input ref={input} type="file" accept=".json,application/json" hidden onChange={async e=>{const f=e.target.files?.[0];if(f){if(f.size>1_000_000)setStatus('Backup is too large');else await restore('import_backup',{text:await f.text()})}e.target.value=''}}/>
 <button className="settings-switch" disabled={busy} onClick={()=>input.current?.click()}>Import backup from another PC</button>{confirmation}<Status text={status}/>
 </div>
}
const mb=(v:number|null|undefined)=>v==null?'Unavailable':(v/1048576).toFixed(1)+' MB';
export function DiagnosticsPanel({back}:{back:Back}){
 const [sample,setSample]=useState<Telemetry|null>(telemetry),[nativeBytes,setNativeBytes]=useState<number|null>(null);
 useEffect(()=>{const update=()=>{setSample(telemetry());void invoke<{workingSetBytes:number}>('developer_memory').then(v=>setNativeBytes(v.workingSetBytes)).catch(()=>setNativeBytes(null))};update();const timer=setInterval(update,1000);return()=>clearInterval(timer)},[]);
 const stale=sample&&Date.now()-sample.at>4000;
 const label=CHARACTERS.find(c=>c.id===sample?.character)?.name??'â€”';
 return <div className="companion-settings feature-settings"><BackButton back={back} title="Developer diagnostics"/>
 <div className="feature-status">{stale?'Avatar paused / last sample':'Live renderer sample'}</div>
 <dl className="diagnostic-grid"><dt>Rendered FPS</dt><dd>{sample?.fps??'â€”'}</dd><dt>CPU draw time</dt><dd>{sample?.frameMs??'â€”'} ms</dd><dt>GPU backend</dt><dd>{sample?.backend??'â€”'}</dd><dt>Avatar</dt><dd>{label}</dd><dt>Adaptive tier</dt><dd>{sample?.tier??'â€”'}</dd><dt>WebView JS heap</dt><dd>{mb(sample?.heapBytes)}</dd><dt>Native process working set</dt><dd>{mb(nativeBytes)}</dd><dt>Request â†’ speech audio</dt><dd>{sample?.voiceLatencyMs==null?'Speak to measure':sample.voiceLatencyMs+' ms'}</dd></dl>
 <small>FPS counts completed draw calls; native working set excludes separate WebView/GPU processes. Voice latency includes AI wait when streaming chat.</small>
 </div>
}
