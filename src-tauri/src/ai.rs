use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::ipc::Channel;

#[tauri::command]
pub fn cancel_avatar_chat(request_id: u64) { crate::custom_ai::cancel(request_id); }

#[derive(Clone, Serialize, Deserialize)]
pub struct Message { pub role: String, pub content: String }

pub fn persona(character: &str, name: &str) -> String {
    let style=match character {"sunflower"=>"warm and upbeat","ginger"=>"playful and quick-witted","blonde"=>"sweet and considerate",_=>"curious, witty and thoughtful"};
    format!("You are {name}, the user's animated AI desktop companion. Your personality is {style}. Speak naturally like a friend, not customer support. Answer accurately in one or two short conversational sentences unless more detail is requested. Use plain speakable words, no markdown or stage directions. Do not pretend to be human or know private information. Adapt to the user's language.")
}

#[tauri::command]
pub async fn avatar_chat(app: tauri::AppHandle, character: String, name: String, text: String, history: Vec<Message>, request_id: u64, events: Channel<Value>) -> Result<String, String> {
    if !crate::edition::avatar_allowed(&character) {return Err("Avatar not available in this edition".into());}
    let history=crate::memory::context(&app,&character,&text,history);
    if let Some(answer)=crate::custom_ai::chat(&app,&character,&name,&text,&history,request_id,&events).await? {crate::memory::remember(&app,&character,&text,&answer);return Ok(answer);}
    Err("Set up a custom AI provider in Settings first.".into())
}
