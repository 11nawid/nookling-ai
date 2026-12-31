import { useEffect, useRef, useState } from 'react';
import { Channel, invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { ArrowUp, X, Keyboard } from 'lucide-react';
import { CharacterId, getCharacterMeta } from '../art/characters';
import { Expression } from '../art/math';
import { interpretMessage } from '../desktop/companionMind';
import { desktopWindow } from '../desktop/bridge';
import { theme } from './DesktopControls';
import { SpeechPhrases } from '../art/speechPhrases';
import { CustomAiPanel } from './CustomAiPanel';
import { changeEdition, useEdition, available, subscribeEdition, type Edition } from '../desktop/edition';
import { VoicePanel,LicensePanel,MemoryPanel,GraphicsPanel,ShortcutPanel,BackupPanel,DiagnosticsPanel } from './FeatureSettings';
import { CHARACTERS } from '../art/characters';
import {UpdatePanel,type UpdateState} from './UpdatePanel';

type Message = {role:'user'|'assistant';content:string};
type Mode = 'chat'|'read';
type Reply = {id:number; text:string; loading:boolean; visible:boolean; side:'right'|'left'; error?:boolean; closing?:boolean};
type State = {mode:Mode;character:CharacterId; busy:boolean; speaking:boolean; voiceLoading:boolean; error:string|null; reply:Reply|null};
type Live = {characterId:CharacterId; isSpeaking:boolean; isLoading:boolean; error:string|null; onSpeak:(s:string)=>void|Promise<void>; onSpeakStream:(phrases:AsyncIterable<string>)=>Promise<void>; onStop:()=>void; onExpression:(e:Expression)=>void};
type Prefs = { seconds:number };
const defaults:Prefs = {seconds:12};
const PREF = 'avatar.companion.preferences', KEY = 'avatar.companion.state', CHANNEL = 'avatar-companion-v2';
const getPrefs=():Prefs=>{try{return {...defaults,...JSON.parse(localStorage.getItem(PREF)||'{}')}}catch{return defaults}};
const fallback:State={mode:'chat',character:'cobalt',busy:false,speaking:false,voiceLoading:false,error:null,reply:null};
const getState=():State=>{try{return {...fallback,...JSON.parse(localStorage.getItem(KEY)||'null')}}catch{return fallback}};

export function useCompanion(props:Live) {
  const live=useRef(props); live.current=props;
  const state=useRef<State>({...fallback,character:props.characterId});
  const port=useRef<BroadcastChannel|null>(null);
  const sequences=useRef(0);
  const activePhrases=useRef<SpeechPhrases|null>(null);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const histories=useRef<Partial<Record<CharacterId,Message[]>>>({});
  const publish=()=>{localStorage.setItem(KEY,JSON.stringify(state.current));port.current?.postMessage({state:state.current})};
    const hide=()=>{
    clearTimeout(timer.current);
    const reply=state.current.reply;
    if(!reply?.visible){void invoke('hide_bubble');return;}
    state.current.reply={...reply,closing:true};publish();
    setTimeout(()=>{
      if(state.current.reply?.id!==reply.id||!state.current.reply.closing)return;
      state.current.reply={...state.current.reply,visible:false};publish();void invoke('hide_bubble');
    },190);
  };
  const toggle=async(mode:Mode='chat',forceOpen=false)=>{state.current.mode=mode;publish();try{await invoke('toggle_composer',{forceOpen})}catch(e){console.warn(e)}};
  const stop=()=>{
    void invoke('cancel_avatar_chat',{requestId:sequences.current}); ++sequences.current;
    activePhrases.current?.cancel(); activePhrases.current=null;
    live.current.onStop(); state.current.busy=false; hide(); publish();
  };
  useEffect(()=>subscribeEdition(()=>{stop();histories.current={};}),[]);
  // Never restart while a reply is generating, speaking or being displayed.
  // Native code also checks composer/settings/setup window visibility.
  useEffect(()=>{let applying=false,idleSince=Date.now();const poll=async()=>{if(state.current.busy||state.current.speaking||state.current.reply?.visible){idleSince=Date.now();return}if(applying||Date.now()-idleSince<30_000)return;try{const u=await invoke<UpdateState>('update_status');if(u.auto&&u.managed&&u.phase==='ready'){applying=true;await invoke('apply_update',{automatic:true});}}catch{/* retry after the next idle interval */}finally{applying=false;}};const interval=setInterval(()=>void poll(),6000);return()=>clearInterval(interval)},[]);
  const start=async(text:string,mode:Mode)=>{
    text=text.trim().slice(0,mode==='read'?500:1000);
    if(!text||state.current.busy)return;
    clearTimeout(timer.current); live.current.onStop();
    const id=++sequences.current, character=live.current.characterId;
    const phrases=new SpeechPhrases(); activePhrases.current=phrases;
    state.current.busy=true;
    state.current.reply={id,text:mode==='read'?text:'',loading:mode==='chat',visible:true,side:'right'};
    if(mode==='chat')live.current.onExpression(interpretMessage(text).expression);
    publish();
    let speechFailure: unknown;
    // Begin the audio pipeline immediately; it waits for a complete, speakable phrase.
    const speech=live.current.onSpeakStream(phrases).catch(error=>{speechFailure=error;});
    try{
      // Showing the nonessential bubble must not delay or prevent audio or AI.
      void invoke<'left'|'right'>('show_bubble').then(side=>{
        if(sequences.current===id&&state.current.reply?.id===id){state.current.reply={...state.current.reply,side};publish();}
      }).catch(console.warn);
      let answer=text;
      if(mode==='chat'){
        let streamed='';
        const events=new Channel<{kind:string;text:string}>();
        events.onmessage=event=>{
          if(id!==sequences.current||event.kind!=='delta'||!state.current.reply?.loading)return;
          streamed+=event.text; phrases.push(event.text);
          state.current.reply={...state.current.reply,text:streamed};publish();
          
        };
        answer=await invoke<string>('avatar_chat',{character,name:getCharacterMeta(character).name,text,history:histories.current[character]||[],requestId:id,events});
        if(id!==sequences.current)return;
        // The final answer is authoritative; only speak the not-yet-streamed suffix.
        const final=answer.trim(); const prior=streamed.trimStart();
        if(final.startsWith(prior))phrases.push(final.slice(prior.length));
        else if(!prior)phrases.push(final);
        answer=final.replace(/^\s*\*\*(.*?)\*\*\s*$/,'$1');
        histories.current[character]=[...(histories.current[character]||[]),{role:'user',content:text},{role:'assistant',content:answer}].slice(-12) as Message[];
      }else phrases.push(answer);
      if(id!==sequences.current)return;
      state.current.reply={...state.current.reply!,text:answer,loading:false};publish();
      live.current.onExpression(interpretMessage(answer).expression);
      phrases.finish(); await speech;
      if(speechFailure&&id===sequences.current){state.current.reply={...state.current.reply!,error:true};publish();}
    }catch(e){
      phrases.cancel(); if(id!==sequences.current)return; live.current.onStop(); await speech;
      if(id!==sequences.current)return;
      state.current.reply={...state.current.reply!,text:typeof e==='string'?e:'My connection is unavailable right now. Try again.',loading:false,error:true};publish();
    }finally{
      if(id===sequences.current){
        activePhrases.current=null;state.current.busy=false;publish();
        timer.current=setTimeout(hide,getPrefs().seconds*1000);
      }
    }
  };
  useEffect(()=>{
    const channel=new BroadcastChannel(CHANNEL); port.current=channel;publish();
    const profileChanged=listen('avatar-ai-profile-changed',()=>{histories.current={};if(state.current.busy)stop()});
    channel.onmessage=({data})=>{
      if(data?.submit)void start(String(data.submit),data.mode==='read'?'read':'chat');
      if(data?.closeBubble)hide();
      if(data?.stop)stop();
      if(data?.request)publish();
    };
    return()=>{channel.close();clearTimeout(timer.current);activePhrases.current?.cancel();void profileChanged.then(unlisten=>unlisten())};
  },[]);
  useEffect(()=>{
    if(state.current.character!==props.characterId){
      stop(); void invoke('hide_bubble'); state.current.character=props.characterId;state.current.reply=null;
    }
    state.current.speaking=props.isSpeaking; state.current.voiceLoading=props.isLoading;state.current.error=props.error;publish();
  },[props.characterId,props.isSpeaking,props.isLoading,props.error]);
  return {toggle,hide,stop};
}
function useWindowState(){
  const [state,setState]=useState<State>(getState);
  const channel=useRef<BroadcastChannel|null>(null);
  useEffect(()=>{
    const p=new BroadcastChannel(CHANNEL);channel.current=p;
    p.onmessage=({data})=>{if(data.state)setState(data.state)};
    p.postMessage({request:true});
    return()=>p.close();
  },[]);
  return {state,send:(value:object)=>channel.current?.postMessage(value)};
}
export function ComposerWindow(){
  const {state,send}=useWindowState();
  const [text,setText]=useState('');
  const mode=state.mode;
  const input=useRef<HTMLInputElement>(null);
  const close=()=>void desktopWindow().hide();
  useEffect(()=>{
    const stop=listen('composer-focused',()=>input.current?.focus());
    const onFocus=()=>input.current?.focus();
    window.addEventListener('focus',onFocus);input.current?.focus();
    return()=>{void stop.then(f=>f());window.removeEventListener('focus',onFocus)};
  },[]);
  const submit=()=>{if(!text.trim()||state.busy||mode==='read'&&text.length>500)return;send({submit:text,mode});setText('')};
  return <div className="companion-surface" style={theme(state.character)}>
    <form className="companion-composer" onSubmit={e=>{e.preventDefault();submit()}}>
      <input ref={input} value={text} onChange={e=>setText(e.target.value)} maxLength={mode==='read'?500:1000} placeholder={mode==='chat'?'Message…':'Say something…'} aria-label="Message your avatar" onKeyDown={e=>{if(e.key==='Escape')close()}}/>
      <button className="composer-send" title={mode==='chat'?'Send message':'Speak aloud'} aria-label={mode==='chat'?'Send message':'Speak aloud'} disabled={!text.trim()||state.busy||(mode==='read'&&text.length>500)}><ArrowUp size={17}/></button>
      <button type="button" className="companion-icon" title="Hide input" aria-label="Hide input" onClick={close}><X size={14}/></button>
    </form>
  </div>
}
export function BubbleWindow(){
  const {state,send}=useWindowState(); const reply=state.reply;
  const close=()=>{send({closeBubble:true})};
  const textRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(textRef.current)textRef.current.scrollTop=textRef.current.scrollHeight},[reply?.text]);
  if(!reply?.visible)return null;
  return <div className={'companion-surface bubble-surface bubble-'+reply.side} style={theme(state.character)}>
    <section className={'companion-bubble'+(reply.closing?' bubble-closing':'')} key={reply.id} aria-live="polite">
      <button className="companion-icon bubble-close" aria-label="Close reply" title="Close reply" onClick={close}><X size={14}/></button>
      <div ref={textRef} title={state.error||undefined} className={'bubble-text'+(reply.error?' bubble-error':'')}>{reply.text?<>{reply.text.replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/\*\*|__|`/g,'')}{reply.loading&&<span className="nookling-stream-caret" aria-hidden="true"/>}</>:<span className="typing-dots"><i/><i/><i/></span>}</div>
    </section>
  </div>
}
type SettingsPage='main'|'ai'|'voice'|'license'|'memory'|'graphics'|'shortcuts'|'backup'|'diagnostics'|'updates';
export function SettingsPanel(){
 const edition=useEdition();
 const [page,setPage]=useState<SettingsPage>('main');
 const [prefs,setPrefs]=useState(getPrefs);const [status,setStatus]=useState('');
 const back=()=>setPage('main');
 if(page==='ai')return <CustomAiPanel back={back}/>;
 if(page==='voice')return <VoicePanel back={back}/>;
 if(page==='license')return <LicensePanel back={back}/>;
 if(page==='memory')return <MemoryPanel back={back}/>;
 if(page==='graphics')return <GraphicsPanel back={back}/>;
 if(page==='shortcuts')return <ShortcutPanel back={back}/>;
 if(page==='backup')return <BackupPanel back={back}/>;
 if(page==='updates')return <UpdatePanel back={back}/>;
 if(page==='diagnostics'&&edition.permissions.includes('diagnostics'))return <DiagnosticsPanel back={back}/>;
 const entry=(id:SettingsPage,label:string)=> <button className="settings-switch ai-settings-entry" onClick={()=>setPage(id)}>{label}<span>›</span></button>;
 return <div className="companion-settings">
 <div className="settings-heading">Nookling AI · {edition.build === 'developer' ? 'Developer' : edition.build==='pro'?'Pro':'Community'}</div>
 {edition.build!=='community'&&entry('license',edition.build==='developer'?'Manage license':edition.role==='community'?'Activate license':'Manage license')}
 {edition.build==='developer'&&<><label>Preview edition<select disabled={!edition.permissions.includes('editionSwitch')} value={edition.mode} onChange={e=>void changeEdition(e.target.value as Edition).catch(e=>setStatus(String(e)))}><option value="developer">Developer</option><option value="community">Community</option><option value="pro">Pro</option><option value="tester">Tester</option></select></label><small>{edition.permissions.includes('editionSwitch')?'Private Developer preview. Customer editions retain activation requirements.':'Activate a Developer license with preview access to switch modes.'}</small></>}
 {entry('voice','Voices')}{(edition.permissions.includes('customAi')||edition.permissions.includes('builtinAi'))&&entry('ai','Custom AI')}
 {edition.permissions.includes('memory')&&entry('memory','Long-term memory')}
 <button className="settings-switch ai-settings-entry" onClick={()=>void invoke('open_onboarding').catch(e=>setStatus(String(e)))}>Setup wizard<span>›</span></button>{entry('graphics','Graphics & accessibility')}{entry('shortcuts','Keyboard shortcuts')}{entry('backup','Backup & migration')}{entry('updates','Updates')}
 {edition.permissions.includes('diagnostics')&&entry('diagnostics','Developer diagnostics')}
 <label className="settings-duration">Hide reply after<select value={prefs.seconds} onChange={e=>{const next={...prefs,seconds:Number(e.target.value)};setPrefs(next);localStorage.setItem(PREF,JSON.stringify(next))}}><option value="6">6s</option><option value="12">12s</option><option value="20">20s</option><option value="40">40s</option></select></label>
 {status&&<small role="status">{status}</small>}
 </div>;
}
