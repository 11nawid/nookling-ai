/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { ComposerWindow, BubbleWindow } from './components/CompanionWindows';
import { OptionsWindow } from './components/DesktopControls';
import { Onboarding } from './components/Onboarding';
import LivingPortrait from './components/LivingPortrait';
import { IS_DESKTOP } from './desktop/bridge';

import {actions,shortcutChord,type Hotkeys} from './desktop/shortcuts';
import {settings,subscribeSettings} from './desktop/graphics';
function useShortcutFallback() {
  useEffect(()=>{
    if(!IS_DESKTOP||new URLSearchParams(location.search).has('onboarding'))return;
    let keys:Hotkeys|null=null;
    void invoke<Hotkeys>('get_shortcuts').then(result=>keys=result);
    const stop=listen<Hotkeys>('avatar-shortcuts-changed',e=>{keys=e.payload});
    const keydown=(e:KeyboardEvent)=>{
      if(!keys||keys.global||e.repeat)return;
      if((e.target as HTMLElement)?.closest('[data-shortcut-record]'))return;
      const chord=shortcutChord(e);const action=actions.find(([id])=>chord&&keys?.[id]===chord);
      if(action){e.preventDefault();e.stopImmediatePropagation();void emit(action[2]);}
    };
    window.addEventListener('keydown',keydown,true);
    return()=>{window.removeEventListener('keydown',keydown,true);void stop.then(f=>f())};
  },[]);
}
export default function App() {
  useShortcutFallback();
  useEffect(()=>{
    const apply=()=>{const p=settings();document.documentElement.dataset.highContrast=String(p.highContrast);document.documentElement.dataset.largeText=String(p.largeText);document.documentElement.dataset.reducedMotion=String(p.reducedMotion);};
    apply();return subscribeSettings(apply);
  },[]);
  if (new URLSearchParams(location.search).has('onboarding')) return <Onboarding />;
  if (IS_DESKTOP && new URLSearchParams(location.search).has('options')) return <OptionsWindow />;
  if (IS_DESKTOP && new URLSearchParams(location.search).has('composer')) return <ComposerWindow />;
  if (IS_DESKTOP && new URLSearchParams(location.search).has('bubble')) return <BubbleWindow />;
  return (
    <main className="h-screen w-screen overflow-hidden" style={{ background: IS_DESKTOP ? 'transparent' : '#2f77ba' }}>
      <LivingPortrait />
    </main>
  );
}


