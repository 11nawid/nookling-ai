use serde::Serialize;

pub fn allowed(id: &str) -> bool { id == "customAi" }
pub fn builtin() -> bool { false }
fn free(id: &str) -> bool { matches!(id, "cobalt" | "sunflower" | "ginger" | "blonde") }
pub fn avatar_allowed(id: &str) -> bool { free(id) }
pub fn voice_allowed(id: &str) -> bool { free(id) }

#[derive(Serialize, Clone)]
pub struct Edition { pub(crate) build: &'static str, pub(crate) mode: &'static str, pub(crate) role: &'static str, pub(crate) permissions: Vec<&'static str> }

#[tauri::command]
pub fn get_edition() -> Edition { Edition { build: "community", mode: "community", role: "community", permissions: vec!["customAi"] } }

#[tauri::command]
pub fn set_edition(app: tauri::AppHandle, mode: String) -> Result<Edition, String> {
    let _ = (app, mode);
    Err("Developer edition switching is not allowed in Community".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn community_cannot_grant_privileges() {
        for id in ["cobalt", "sunflower", "ginger", "blonde"] { assert!(avatar_allowed(id)); assert!(voice_allowed(id)); }
        for id in ["crimson", "sleepy", "whimi", "deepface", "unknown"] { assert!(!avatar_allowed(id)); assert!(!voice_allowed(id)); }
        for id in ["memory", "voiceOverrides", "builtinAi", "diagnostics", "editionSwitch", "avatar:deepface", "voice:deepface"] { assert!(!allowed(id)); }
        assert!(allowed("customAi")); assert!(!builtin());
    }
}
