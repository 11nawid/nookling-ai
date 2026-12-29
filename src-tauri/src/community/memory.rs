use crate::ai::Message;
use serde_json::Value;
use tauri::AppHandle;
fn denied() -> Result<Value, String> { Err("Long-term memory is disabled in Community".into()) }
pub fn context(_: &AppHandle, _: &str, _: &str, history: Vec<Message>) -> Vec<Message> { history }
pub fn remember(_: &AppHandle, _: &str, _: &str, _: &str) {}
#[tauri::command]
pub fn memory_status(app: AppHandle) -> Result<Value,String> { let _ = app; denied() }
#[tauri::command]
pub fn set_memory_enabled(app: AppHandle, enabled: bool) -> Result<Value,String> { let _ = (app,enabled); denied() }
#[tauri::command]
pub fn clear_memory(app: AppHandle, character: Option<String>) -> Result<Value,String> { let _ = (app,character); denied() }
#[tauri::command]
pub fn memory_entries(app: AppHandle, character: String) -> Result<Value,String> { let _ = (app,character); denied() }
