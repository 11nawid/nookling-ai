//! Local clear speech with phoneme timings in one persistent worker.
use serde_json::{json, Value};
use std::{
    collections::HashSet,
    io::{BufRead, BufReader, Write},
    path::PathBuf,
    process::{Child, ChildStdin, Command, Stdio},
    sync::{Mutex, OnceLock, mpsc},
    time::{Duration,Instant},
};
use tauri::ipc::Channel;

const PROJECT: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/..");
static WORKER: OnceLock<Mutex<Option<Worker>>> = OnceLock::new();
static CANCELLED: OnceLock<Mutex<HashSet<u32>>> = OnceLock::new();
fn cancelled() -> &'static Mutex<HashSet<u32>> {
    CANCELLED.get_or_init(|| Mutex::new(HashSet::new()))
}
fn worker() -> &'static Mutex<Option<Worker>> {
    WORKER.get_or_init(|| Mutex::new(None))
}

fn voice_for(character: &str) -> Option<&'static str> {
    Some(match character {
        "cobalt" => "cobalt",
        "sunflower" => "sunflower",
        "ginger" => "ginger",
        "blonde" => "blonde",
        _ => return None,
    })
}

struct Worker {
    child: Child,
    input: ChildStdin,
    output: mpsc::Receiver<String>,
}
impl Drop for Worker {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
impl Worker {
    fn alive(&mut self) -> bool {matches!(self.child.try_wait(),Ok(None))}
    fn start() -> Result<Self, String> {
        let mut roots = Vec::new();
        if let Some(path) = std::env::var_os("AVATAR_VOICE_RUNTIME") {
            roots.push(PathBuf::from(path));
        }
        if let Ok(exe) = std::env::current_exe() {
            if let Some(parent) = exe.parent() {
                roots.push(parent.join("runtime/voice"));
                roots.push(parent.join(".voice-runtime"));
            }
        }
        let root = roots.into_iter().find(|p| p.join("voice-worker.exe").is_file() || p.join("venv/Scripts/python.exe").is_file())
            .ok_or("Character voice runtime missing. Install the complete Nookling installer.")?;
        let mut command = if root.join("voice-worker.exe").is_file() {
            Command::new(root.join("voice-worker.exe"))
        } else {
            let script=root.join("voice-worker.py");
            if !script.is_file(){return Err("Voice worker missing from runtime".into())}
            let mut cmd=Command::new(root.join("venv/Scripts/python.exe"));cmd.arg("-u").arg(script);cmd
        };
        command.arg(&root).current_dir(&root)
            .env("NOOKLING_VOICE_CACHE",std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(std::env::temp_dir).join("Nookling AI/voice-cache"))
            .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000);
        }
        let mut child = command
            .spawn()
            .map_err(|e| format!("Could not start local voices: {e}"))?;
        let input = child.stdin.take().ok_or("Voice worker input unavailable")?;
        let stdout=child.stdout.take().ok_or("Voice worker output unavailable")?;
        let (sender,output)=mpsc::channel();
        std::thread::spawn(move||for line in BufReader::new(stdout).lines().map_while(Result::ok){if sender.send(line).is_err(){break}});
        let mut result = Self {
            child,
            input,
            output,
        };
        let status = result.receive()?;
        if status["kind"] != "ready" {
            return Err(status["message"]
                .as_str()
                .unwrap_or("Voice worker could not initialize")
                .to_string());
        }
        Ok(result)
    }
    fn receive(&mut self) -> Result<Value, String> {
        let line=self.output.recv_timeout(Duration::from_secs(30)).map_err(|_|"Character voice worker stopped or timed out. Try again.")?;
        serde_json::from_str(&line).map_err(|e| format!("Invalid voice worker response: {e}"))
    }
    fn speak(
        &mut self,
        text: &str,
        voice: &str,
        request_id: u32,
        channel: Channel<Value>,
    ) -> Result<(), String> {
        if cancelled()
            .lock()
            .map(|mut requests| requests.remove(&request_id))
            .unwrap_or(false)
        {
            return Ok(());
        }
        writeln!(
            self.input,
            "{}",
            json!({ "text": text, "voice": voice, "id": request_id })
        )
        .and_then(|_| self.input.flush())
        .map_err(|e| e.to_string())?;
        let mut cancel_sent = false;
        let deadline=Instant::now()+Duration::from_secs(60);
        loop {
            if Instant::now()>deadline{return Err("Character voice timed out".into())}
            let message = self.receive()?;
            match message["kind"].as_str() {
                Some("audio") => {
                    if !cancel_sent
                        && cancelled()
                            .lock()
                            .map(|mut requests| requests.remove(&request_id))
                            .unwrap_or(false)
                    {
                        writeln!(self.input, "{}", json!({ "cancel": request_id }))
                            .and_then(|_| self.input.flush())
                            .map_err(|e| e.to_string())?;
                        cancel_sent = true;
                    }
                    if !cancel_sent {
                        let _ = channel.send(message);
                    }
                }
                Some("done") => {
                    let _ = channel.send(message);
                    return Ok(());
                }
                Some("cancelled") => return Ok(()),
                Some("error") => {
                    return Err(message["message"]
                        .as_str()
                        .unwrap_or("Voice synthesis failed")
                        .into())
                }
                _ => return Err("Unexpected response from voice worker".into()),
            }
        }
    }
}

#[tauri::command]
pub fn cancel_speech(request_id: u32) {
    if let Ok(mut requests) = cancelled().lock() {
        if requests.len() > 128 {
            requests.clear();
        }
        requests.insert(request_id);
    }
}

pub fn preload() {
    tauri::async_runtime::spawn_blocking(|| {
        if let Ok(mut slot) = worker().lock() {
            if slot.as_mut().map(|w| !w.alive()).unwrap_or(true) {
                slot.take();
                match Worker::start() {
                    Ok(child) => *slot = Some(child),
                    Err(error) => eprintln!("Voice initialization: {error}"),
                }
            }
        }
    });
}
pub fn shutdown() {
    if let Ok(mut slot) = worker().try_lock() {
        slot.take();
    }
}

#[tauri::command]
pub async fn synthesize_speech(
    text: String,
    character: String,
    request_id: u32,
    on_event: Channel<Value>,
) -> Result<(), String> {
    if text.trim().is_empty() || text.chars().count() > 500 {
        return Err("Enter between 1 and 500 characters.".into());
    }
    if !crate::edition::voice_allowed(&character) {return Err("Voice not available in this edition".into());}
    let voice = voice_for(&character).ok_or("Unknown avatar voice")?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut slot = worker().lock().map_err(|_| "Voice worker unavailable")?;
        if slot.as_mut().map(|w| !w.alive()).unwrap_or(true) {
            slot.take();
            *slot = Some(Worker::start()?);
        }
        let result = slot
            .as_mut()
            .unwrap()
            .speak(&text, voice, request_id, on_event);
        if let Ok(mut requests) = cancelled().lock() {
            requests.remove(&request_id);
        }
        if result.is_err() {
            slot.take();
        }
        result
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn edition_voice_profiles_are_distinct() {
        let free = ["cobalt", "sunflower", "ginger", "blonde"];
        let voices: std::collections::HashSet<_> = free.iter().map(|id| voice_for(id).unwrap()).collect();
        assert_eq!(voices.len(), 4);
        for id in ["crimson", "sleepy", "whimi", "deepface"] {
            assert_eq!(voice_for(id), None);
        }
        assert_eq!(voice_for("unknown"), None);
    }
}
