import { CSSProperties, useEffect, useRef, useState } from 'react';
import { CHARACTERS, CharacterId } from '../art/characters';
import { EXPRESSION_META, Expression } from '../art/math';
import { desktopWindow, hideAvatar, resizeAvatar } from '../desktop/bridge';
import { Minus, X, ChevronLeft, ChevronRight, Check, UsersRound, Smile, Pause, Play, Scaling, LogOut, MessageCircle, Flower2, Waves, Leaf, Heart, Sun, Flame, Sparkles, Settings, Volume2, Square } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { LogicalSize } from '@tauri-apps/api/window';
import { listen } from '@tauri-apps/api/event';
import { waterColors } from '../art/water';
import { WaterPointer } from './WaterPointer';
import CharacterPreview from './CharacterPreview';
import { useCompanion, SettingsPanel } from './CompanionWindows';
import { available, useEdition, refreshEdition } from '../desktop/edition';

interface Props {
  characterId: CharacterId; expression: Expression; paused: boolean;
  isSpeaking: boolean; isLoading: boolean; error: string | null;
  onCharacter: (id: CharacterId) => void; onExpression: (id: Expression) => void;
  onPause: () => void; onSpeak: (text: string) => void | Promise<void>; onStop: () => void; onSpeakStream: (phrases: AsyncIterable<string>) => Promise<void>;
}
type Snapshot = Pick<Props, 'characterId' | 'expression' | 'paused' | 'isSpeaking' | 'isLoading' | 'error'>;
type Command = 'minimize' | 'close' | 'pause' | 'stop' | 'size' | 'character' | 'expression' | 'composer' | 'speak';
type Action = { command: Command; value?: string | number };
const channelName = 'avatar-options-v1';
const snapshotKey = 'avatar.options.snapshot';
export const palettes = {
  cobalt: ['#173957','#a4dfff',Waves], sunflower: ['#755324','#ffe78c',Sun],
  ginger: ['#853a25','#ffd1ac',Flame], blonde: ['#536f69','#fff096',Flower2],
  crimson: ['#67273f','#ffbfd1',Heart], sleepy: ['#355746','#cde8aa',Leaf],
  whimi: ['#325d69','#aef6ec',Sparkles], deepface: ['#3c3a39','#e6d8c9',Sparkles],
} as const;
export const theme = (id: CharacterId) => ({ '--water': waterColors[id], '--character-ink':palettes[id][0], '--character-light':palettes[id][1] }) as CSSProperties;

export default function DesktopControls(props: Props) {
  const channel = useRef<BroadcastChannel | null>(null);
  const live = useRef(props); live.current = props;
  const companion = useCompanion(props);
  const companionRef = useRef(companion); companionRef.current = companion;
  const [error, setError] = useState('');
  const snapshot = (): Snapshot => {
    const { characterId, expression, paused, isSpeaking, isLoading, error } = live.current;
    return { characterId, expression, paused, isSpeaking, isLoading, error };
  };
  useEffect(() => {
    const port = new BroadcastChannel(channelName); channel.current = port;
    const open = (settings = false) => {
      const state = snapshot();
      localStorage.setItem(snapshotKey, JSON.stringify(state));
      port.postMessage({ open: state, settings });
      void invoke('open_options').catch(e => setError(String(e)));
    };
    const context = (event: MouseEvent) => { event.preventDefault(); open(); };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) { event.preventDefault(); open(); }
    };
    const toggle = () => void companionRef.current.toggle();
    const events = [listen('avatar-toggle-composer', toggle), listen('avatar-open-settings', () => open(true)),
      listen('avatar-open-speak',()=>void companionRef.current.toggle('read',true)),
      listen('avatar-stop',()=>companionRef.current.stop()),
      listen('avatar-pause',()=>live.current.onPause()),
      listen('avatar-next',()=>{const ids=CHARACTERS.filter(c=>available(c.id)).map(c=>c.id);live.current.onCharacter(ids[(ids.indexOf(live.current.characterId)+1)%ids.length])}),
      listen('avatar-toggle-visibility',()=>void desktopWindow().isVisible().then(async visible=>{if(visible){companionRef.current.stop();await hideAvatar()}else{await desktopWindow().show();window.dispatchEvent(new Event('avatar-wake'))}}))
    ];
    window.addEventListener('avatar-composer', toggle);
    port.onmessage = ({ data }: MessageEvent<Action>) => {
      const p = live.current;
      switch (data.command) {
        case 'character': p.onCharacter(data.value as CharacterId); break;
        case 'expression': p.onExpression(data.value as Expression); break;
        case 'size': void resizeAvatar(Number(data.value)).catch(e => setError(String(e))); break;
        case 'composer': void companionRef.current.toggle('chat',true); break;
        case 'speak': void companionRef.current.toggle('read',true); break;
        case 'pause': p.onPause(); break;
        case 'stop': companionRef.current.stop(); break;
        case 'minimize': companionRef.current.stop(); void invoke('hide_companion_panels'); void hideAvatar(); break;
        case 'close': p.onStop(); void desktopWindow().close(); break;
      }
    };
    window.addEventListener('contextmenu', context);
    window.addEventListener('keydown', key);
    return () => { port.close(); events.forEach(p => void p.then(unlisten => unlisten())); window.removeEventListener('avatar-composer', toggle); window.removeEventListener('contextmenu', context); window.removeEventListener('keydown', key); };
  }, []);
  useEffect(() => {
    const state = snapshot();
    localStorage.setItem(snapshotKey, JSON.stringify(state));
    channel.current?.postMessage({ state });
  }, [props.characterId, props.expression, props.paused, props.isSpeaking, props.isLoading, props.error]);
  return <div style={theme(props.characterId)}>
    <WaterPointer paused={props.paused} />
    {error && <button className="desktop-error-toast" data-desktop-ui onClick={() => setError('')}>{error}</button>}
  </div>;
}

export function OptionsWindow() {
  const edition=useEdition();
  const [props, setProps] = useState<Snapshot>(() => {
    try { const state = JSON.parse(localStorage.getItem(snapshotKey) || 'null'); if (state && waterColors[state.characterId as CharacterId]) return state; } catch {}
    return { characterId: 'cobalt', expression: 'wonder', paused: false, isSpeaking: false, isLoading: false, error: null };
  });
  const [panel, setPanel] = useState<'menu' | 'characters' | 'expressions' | 'size' | 'settings'>('menu');
  const panelRef = useRef<HTMLElement>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const dismiss = () => { void desktopWindow().hide(); };
  function send(command: Command, value?: string | number) { channel.current?.postMessage({ command, value }); dismiss(); }
  useEffect(() => {
    const port = new BroadcastChannel(channelName); channel.current = port;
    port.onmessage = ({data}) => {
      if (data.open) { void refreshEdition().catch(console.warn);setProps(data.open); setPanel(data.settings ? 'settings' : 'menu'); }
      if (data.state) setProps(data.state);
    };
    const key = (e: KeyboardEvent) => {
      // Escape belongs to an open settings confirmation, not the options window.
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) dismiss();
    };
    const context = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('input')) e.preventDefault(); };
    window.addEventListener('keydown', key); window.addEventListener('contextmenu', context);
    return () => { port.close(); window.removeEventListener('keydown', key); window.removeEventListener('contextmenu', context); };
  }, []);
  useEffect(() => {
    void refreshEdition().catch(console.warn);
    panelRef.current?.querySelector<HTMLElement>('.desktop-menu button, [aria-pressed], header button')?.focus({preventScroll:true});
    if (panel==='settings') void desktopWindow().setSize(new LogicalSize(340,510)).then(()=>invoke('open_options')).catch(console.warn);
    else void desktopWindow().setSize(new LogicalSize(230,390)).catch(console.warn);
  }, [panel]);
  const Motif = palettes[props.characterId][2];
  return <div className="options-surface" style={theme(props.characterId)} data-paused={props.paused}>
    <WaterPointer paused={props.paused}/>
    <section data-desktop-ui ref={panelRef} className="desktop-panel" aria-label={panel === 'menu' ? 'Avatar options' : panel}>
      <header>
        <Motif className="character-sigil" aria-hidden="true"/><i className="tide-lines" aria-hidden="true"/>
        {panel === 'menu' ? <div className="portrait-badge"><CharacterPreview id={props.characterId}/></div> : <button aria-label="Back" onClick={() => setPanel('menu')}><ChevronLeft size={16}/></button>}
        <span>{panel === 'menu' ? CHARACTERS.find(c => c.id === props.characterId)?.name : ({characters:'Characters',expressions:'Expressions',size:'Avatar size',settings:'Settings'}[panel])}</span>
        {panel === 'menu' && <small className="mood-tag">{props.expression}</small>}
        <button aria-label="Close options" onClick={dismiss}><X size={15}/></button>
      </header>
      {panel === 'menu' && <div className="desktop-menu">
        <button onClick={() => send('composer')}><MessageCircle size={16}/>Chat<ChevronRight size={14}/></button>
        <button onClick={() => send('speak')}><Volume2 size={16}/>Speak<ChevronRight size={14}/></button>
        {(props.isSpeaking || props.isLoading) && <button onClick={() => send('stop')}><Square size={16}/>Stop speaking</button>}
        <button onClick={() => {void refreshEdition().catch(console.warn);setPanel('characters')}}><UsersRound size={16}/>Characters<ChevronRight size={14}/></button>
        <button onClick={() => setPanel('expressions')}><Smile size={16}/>Expressions<ChevronRight size={14}/></button>
        <button onClick={() => send('pause')}>{props.paused ? <Play size={16}/> : <Pause size={16}/>} {props.paused ? 'Resume animations' : 'Pause animations'}{props.paused && <Check size={14}/>}</button>
        <button onClick={() => setPanel('size')}><Scaling size={16}/>Size<ChevronRight size={14}/></button>
        <button onClick={() => setPanel('settings')}><Settings size={16}/>Settings<ChevronRight size={14}/></button>
        <hr/><button onClick={() => send('minimize')}><Minus size={16}/>Minimize</button>
        <button onClick={() => send('close')}><LogOut size={16}/>Close</button>
      </div>}
      {panel === 'characters' && <div className="desktop-characters">{CHARACTERS.filter(c=>available(c.id,edition.mode)).map(c => <button key={c.id} aria-pressed={props.characterId===c.id} onClick={() => send('character',c.id)}><CharacterPreview id={c.id}/><span>{c.name}</span></button>)}</div>}
      {panel === 'expressions' && <div className="desktop-expressions">{EXPRESSION_META.map(item => <button key={item.id} aria-pressed={props.expression===item.id} onClick={() => send('expression',item.id)}>{item.label}</button>)}</div>}
      {panel === 'size' && <div className="desktop-menu">{['Small','Medium','Large'].map((label,i) => <button key={label} onClick={() => send('size',[.75,1,1.25][i])}>{label}</button>)}</div>}
      {panel === 'settings' && <SettingsPanel/>}
    </section>
  </div>;
}
