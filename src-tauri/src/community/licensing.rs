use serde_json::{json, Value};
use tauri::AppHandle;

pub fn initialize(_: &AppHandle) {}
fn denied() -> Result<Value, String> { Err("Community does not support license activation".into()) }

#[tauri::command]
pub fn license_status(app: AppHandle) -> Value {
    let _ = app;
    json!({"edition":crate::edition::get_edition(),"build":"community","active":false,"role":"community","deviceId":"","licenseId":null,"expiresAt":null,"leaseUntil":null,"online":false,"endpoint":"","message":"Community is always free"})
}
#[tauri::command]
pub async fn activate_license(app: AppHandle, token: String) -> Result<Value, String> { let _ = (app, token); denied() }
#[tauri::command]
pub async fn redeem_license(app: AppHandle, endpoint: String, code: String) -> Result<Value, String> { let _ = (app, endpoint, code); denied() }
#[tauri::command]
pub async fn refresh_license(app: AppHandle) -> Result<Value, String> { let _ = app; denied() }
#[tauri::command]
pub async fn remove_license(app: AppHandle) -> Result<Value, String> { let _ = app; denied() }
