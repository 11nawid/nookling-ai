use tauri::AppHandle;
#[tauri::command]
pub fn developer_memory(app: AppHandle) -> Result<serde_json::Value,String> {
    let _ = app; Err("Developer diagnostics only".into())
}
