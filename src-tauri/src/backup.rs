use serde::{Deserialize,Serialize};
use serde_json::{Value,json};
use std::{fs,path::PathBuf};
use tauri::{AppHandle,Manager};
#[derive(Serialize,Deserialize)]
struct Backup{version:u32,frontend:Value,shortcuts:crate::shortcuts::Shortcuts,profiles:Value}
fn folder(app:&AppHandle)->Result<PathBuf,String>{let d=crate::data_folder(app)?.join("settings-backups");fs::create_dir_all(&d).map_err(|e|e.to_string())?;Ok(d)}
fn valid_name(s:&str)->bool{s.starts_with("nookling-settings-")&&s.ends_with(".json")&&s.len()<100&&s.bytes().all(|x|x.is_ascii_alphanumeric()||matches!(x,b'-'|b'.'))}
fn sanitize(v:Value)->Result<Value,String>{
 let obj=v.as_object().ok_or("Invalid settings")?;
 let mut out=serde_json::Map::new();
 for(k,x)in obj{if matches!(k.as_str(),"avatar.character"|"avatar.size"|"avatar.companion.preferences"|"nookling.voice"|"nookling.character-voices"|"nookling.graphics-accessibility"){if let Some(s)=x.as_str(){if s.len()>12000{return Err("Settings entry too large".into())}out.insert(k.clone(),x.clone());}}}
 Ok(Value::Object(out))
}
#[tauri::command]pub fn create_backup(app:AppHandle,frontend:Value)->Result<String,String>{
 let b=Backup{version:1,frontend:sanitize(frontend)?,shortcuts:crate::shortcuts::get_shortcuts(),profiles:crate::custom_ai::export_profiles(&app)?};
 let at=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|e|e.to_string())?.as_millis();
 let name=format!("nookling-settings-{at}.json");let data=serde_json::to_vec_pretty(&b).map_err(|e|e.to_string())?;
 fs::write(folder(&app)?.join(&name),data).map_err(|e|e.to_string())?;Ok(name)
}
#[tauri::command]pub fn list_backups(app:AppHandle)->Result<Vec<String>,String>{
 let mut items=fs::read_dir(folder(&app)?).map_err(|e|e.to_string())?.filter_map(Result::ok).filter_map(|e|e.file_name().into_string().ok()).filter(|s|valid_name(s)).collect::<Vec<_>>();items.sort();items.reverse();Ok(items)
}
async fn apply(app:AppHandle,text:String)->Result<Value,String>{
 if text.len()>1_000_000{return Err("Backup too large".into())}
 let b:Backup=serde_json::from_str(&text).map_err(|_|"Invalid Nookling backup")?;
 if b.version!=1{return Err("Unsupported backup version".into())}
 let frontend=sanitize(b.frontend)?;
 crate::shortcuts::validate(&b.shortcuts)?;crate::custom_ai::validate_backup_profiles(&b.profiles)?;
 // Validate and restore keys first, then providers; no license or memory restored.
 let keys=crate::shortcuts::save_shortcuts(b.shortcuts).await?;
 crate::custom_ai::import_profiles(&app,&b.profiles)?;
 Ok(json!({"frontend":frontend,"shortcuts":keys}))
}
#[tauri::command]pub async fn restore_backup(app:AppHandle,name:String)->Result<Value,String>{if !valid_name(&name){return Err("Invalid backup name".into())}let text=fs::read_to_string(folder(&app)?.join(name)).map_err(|e|e.to_string())?;apply(app,text).await}
#[tauri::command]pub async fn import_backup(app:AppHandle,text:String)->Result<Value,String>{apply(app,text).await}
#[tauri::command]pub fn open_backup_folder(app:AppHandle)->Result<(),String>{std::process::Command::new("explorer.exe").arg(folder(&app)?).spawn().map_err(|e|e.to_string())?;Ok(())}
