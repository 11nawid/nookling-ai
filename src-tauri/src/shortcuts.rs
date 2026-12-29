use serde::{Deserialize,Serialize};
use std::{sync::{mpsc,Mutex,OnceLock},time::Duration,collections::HashSet};
use tauri::{AppHandle,Emitter,Manager};
use windows_sys::Win32::UI::{Input::KeyboardAndMouse::{RegisterHotKey,UnregisterHotKey,MOD_ALT,MOD_CONTROL,MOD_SHIFT,MOD_WIN,MOD_NOREPEAT},WindowsAndMessaging::{PeekMessageW,MSG,PM_REMOVE,WM_HOTKEY}};
use std::ptr::null_mut;
use windows_sys::Win32::Foundation::GetLastError;
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(default)]
pub struct Shortcuts{pub chat:String,pub settings:String,pub speak:String,pub stop:String,pub pause:String,pub visibility:String,pub next:String,pub global:bool}
impl Default for Shortcuts{fn default()->Self{Self{chat:"Ctrl+Alt+Space".into(),settings:"Ctrl+Alt+S".into(),speak:"Ctrl+Alt+R".into(),stop:"Ctrl+Alt+X".into(),pause:"Ctrl+Alt+P".into(),visibility:"Ctrl+Alt+V".into(),next:"Ctrl+Alt+N".into(),global:false}}}
const EVENTS:[&str;7]=["avatar-toggle-composer","avatar-open-settings","avatar-open-speak","avatar-stop","avatar-pause","avatar-toggle-visibility","avatar-next"];
impl Shortcuts{fn chords(&self)->[&str;7]{[&self.chat,&self.settings,&self.speak,&self.stop,&self.pause,&self.visibility,&self.next]}}
type Request=(Shortcuts,mpsc::Sender<Result<Shortcuts,String>>);
static REQUESTS:OnceLock<mpsc::Sender<Request>>=OnceLock::new();
static CURRENT:OnceLock<Mutex<Shortcuts>>=OnceLock::new();
fn current()->&'static Mutex<Shortcuts>{CURRENT.get_or_init(||Mutex::new(Shortcuts::default()))}
fn key_parts(s:&str)->Result<Option<(u32,u32)>,String>{
 if s.trim().is_empty(){return Ok(None)}
 let mut mods=MOD_NOREPEAT;let mut key=0;
 for p in s.split('+'){let token=p.trim().to_ascii_uppercase();match token.as_str(){
 "CTRL"=>mods|=MOD_CONTROL,"ALT"=>mods|=MOD_ALT,"SHIFT"=>mods|=MOD_SHIFT,"WIN"=>mods|=MOD_WIN,
 _=>{if key!=0{return Err("Use only one non-modifier key".into())}key=match token.as_str(){
 "SPACE"=>0x20,"ENTER"=>0x0d,"ESCAPE"=>0x1b,"TAB"=>0x09,"ARROWLEFT"=>0x25,"ARROWUP"=>0x26,"ARROWRIGHT"=>0x27,"ARROWDOWN"=>0x28,"HOME"=>0x24,"END"=>0x23,"PAGEUP"=>0x21,"PAGEDOWN"=>0x22,
 v if v.len()==1&&v.as_bytes()[0].is_ascii_alphanumeric()=>v.as_bytes()[0] as u32,
 v if v.starts_with('F')=>{let n=v[1..].parse::<u32>().map_err(|_|"Invalid function key")?;if !(1..=12).contains(&n){return Err("Use F1–F12".into())}0x6f+n},
 _=>return Err("Choose a modifier and a letter, number, function or navigation key".into())}}
 }}
 if key==0||mods==MOD_NOREPEAT{return Err("Choose at least one modifier and a key".into())}
 Ok(Some((mods,key)))
}
fn file(app:&AppHandle)->Option<std::path::PathBuf>{crate::data_folder(app).ok().map(|p|p.join("shortcuts.json"))}
fn unregister(){unsafe{for i in 1..=7{UnregisterHotKey(null_mut(),i);}}}
pub(crate) fn validate(s:&Shortcuts)->Result<(),String>{let mut used=HashSet::new();for chord in s.chords(){if let Some(pair)=key_parts(chord)?{if !used.insert(pair){return Err("Each shortcut must be different".into())}}}Ok(())}
fn register(s:&Shortcuts)->Result<bool,String>{
 validate(s)?;let mut registered=false;
 for(i,chord)in s.chords().iter().enumerate(){if let Some((m,k))=key_parts(chord)?{unsafe{if RegisterHotKey(null_mut(),(i+1)as i32,m,k)==0{let error=GetLastError();unregister();if error==5{return Ok(false)}return Err(format!("Windows could not register {chord} (error {error}). Choose another."));}}registered=true;}}
 Ok(registered)
}
pub fn start(app:AppHandle){
 let(tx,rx)=mpsc::channel::<Request>();let _=REQUESTS.set(tx);
 let mut saved=file(&app).and_then(|p|std::fs::read(p).ok()).and_then(|v|serde_json::from_slice::<Shortcuts>(&v).ok()).unwrap_or_default();
 std::thread::spawn(move||{
  saved.global=match register(&saved){Ok(v)=>v,Err(_)=>{saved=Shortcuts::default();register(&saved).unwrap_or(false)}};*current().lock().unwrap()=saved.clone();
  loop{unsafe{let mut msg:MSG=std::mem::zeroed();while PeekMessageW(&mut msg,null_mut(),WM_HOTKEY,WM_HOTKEY,PM_REMOVE)!=0{if let Some(event)=EVENTS.get(msg.wParam.saturating_sub(1)){let _=app.emit(*event,());}}}
   match rx.recv_timeout(Duration::from_millis(35)){
    Ok((mut next,reply))=>{
     let result=validate(&next).and_then(|_|{unregister();register(&next)});
     if let Ok(global)=result{next.global=global;saved=next.clone();*current().lock().unwrap()=next.clone();if let Some(p)=file(&app){if let Some(dir)=p.parent(){let _=std::fs::create_dir_all(dir);}let _=std::fs::write(p,serde_json::to_vec(&next).unwrap());}}
     else{unregister();let _=register(&saved);}
     let _=app.emit("avatar-shortcuts-changed",current().lock().unwrap().clone());let _=reply.send(result.map(|_|next));
    },Err(mpsc::RecvTimeoutError::Disconnected)=>break,_=>{}
   }
  }
 });
}
#[tauri::command]pub fn get_shortcuts()->Shortcuts{current().lock().unwrap().clone()}
#[tauri::command]pub async fn save_shortcuts(shortcuts:Shortcuts)->Result<Shortcuts,String>{
 validate(&shortcuts)?;tauri::async_runtime::spawn_blocking(move||{let(tx,rx)=mpsc::channel();REQUESTS.get().ok_or("Shortcut service not ready")?.send((shortcuts,tx)).map_err(|_|"Shortcut service unavailable")?;rx.recv_timeout(Duration::from_secs(2)).map_err(|_|"Shortcut update timed out".to_string())?}).await.map_err(|e|e.to_string())?
}
#[cfg(test)]mod tests{use super::*;#[test]fn reject_collision_and_malformed(){let mut s=Shortcuts::default();s.next=s.chat.clone();assert!(validate(&s).is_err());assert!(key_parts("Ctrl+A+B").is_err());assert!(key_parts("Ctrl+F10").is_ok());}}
