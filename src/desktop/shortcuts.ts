export type Hotkeys={chat:string;settings:string;speak:string;stop:string;pause:string;visibility:string;next:string;global:boolean};
export const shortcutDefaults:Hotkeys={chat:'Ctrl+Alt+Space',settings:'Ctrl+Alt+S',speak:'Ctrl+Alt+R',stop:'Ctrl+Alt+X',pause:'Ctrl+Alt+P',visibility:'Ctrl+Alt+V',next:'Ctrl+Alt+N',global:false};
export const actions=[['chat','Show / hide chat','avatar-toggle-composer'],['settings','Open settings','avatar-open-settings'],['speak','Speak text','avatar-open-speak'],['stop','Stop reply / speech','avatar-stop'],['pause','Pause / resume animation','avatar-pause'],['visibility','Show / hide avatar','avatar-toggle-visibility'],['next','Next character','avatar-next']] as const;
export function shortcutChord(e:Pick<KeyboardEvent,'key'|'ctrlKey'|'altKey'|'shiftKey'|'metaKey'>){
 const key=e.key===' '?'Space':e.key.length===1?e.key.toUpperCase():e.key;
 if(!/^(Space|[A-Z0-9]|F([1-9]|1[0-2])|Enter|Escape|Tab|Arrow(Left|Right|Up|Down)|Home|End|Page(Up|Down))$/.test(key)||!(e.ctrlKey||e.altKey||e.shiftKey||e.metaKey))return '';
 return [e.ctrlKey&&'Ctrl',e.altKey&&'Alt',e.shiftKey&&'Shift',e.metaKey&&'Win',key].filter(Boolean).join('+');
}
