use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{path::{Path,PathBuf}, process::{Child,Command,Stdio}, sync::{Mutex,OnceLock}, time::Duration};
use tauri::{AppHandle,Manager,ipc::Channel};

const MODEL:&str="Qwen3VL-2B-Instruct-Q8_0.gguf";
const PROJECT:&str=concat!(env!("CARGO_MANIFEST_DIR"),"/..");
#[derive(Serialize,Deserialize,Clone)]
#[serde(rename_all="camelCase")]
struct Paths { model:String, projector:String }
fn locations(app:&AppHandle)->Vec<PathBuf>{
 let mut v=vec![];
 if let Ok(p)=app.path().resource_dir(){v.push(p.join("runtime/llama"));v.push(p.join("llama"));}
 if let Ok(p)=std::env::current_exe(){if let Some(p)=p.parent(){v.push(p.join("runtime/llama"));}}
 if let Some(p)=std::env::var_os("NOOKLING_LLAMA_DIR"){v.push(p.into());}
 if cfg!(debug_assertions){v.push(PathBuf::from(PROJECT).join(".build-cache/llama"));}
 v
}
fn program(app:&AppHandle)->Option<PathBuf>{locations(app).into_iter().map(|p|p.join("llama-server.exe")).find(|p|p.is_file())}
fn config(app:&AppHandle)->Result<PathBuf,String>{Ok(crate::data_folder(app)?.join("local-model.json"))}
fn paths(app:&AppHandle)->Paths{
 if let Ok(p)=config(app){if let Ok(bytes)=std::fs::read(p){if let Ok(value)=serde_json::from_slice(&bytes){return value;}}}
 let downloads=std::env::var_os("USERPROFILE").map(PathBuf::from).unwrap_or_default().join("Downloads");
 let managed=crate::data_folder(app).ok().map(|p|p.join("models"));
 let folder=managed.filter(|p|p.join(MODEL).is_file()||!downloads.join(MODEL).is_file()).unwrap_or(downloads);
 Paths{model:folder.join(MODEL).to_string_lossy().into(),projector:folder.join(format!("mmproj-{MODEL}")).to_string_lossy().into()}
}
fn valid(p:&str)->bool{ let p=Path::new(p);p.is_file()&&p.extension().is_some_and(|x|x.eq_ignore_ascii_case("gguf")) }
#[tauri::command]
pub fn local_model_status(app:AppHandle)->Value{
 let p=paths(&app);let ram=memory_bytes();let disk=crate::data_folder(&app).ok().map(|p|disk_free(&p)).unwrap_or(0);json!({"ramBytes":ram,"diskFreeBytes":disk,"model":p.model,"projector":p.projector,"modelReady":valid(&p.model),"projectorReady":valid(&p.projector),"runtimeReady":program(&app).is_some()})
}
#[tauri::command]
pub fn configure_local_model(app:AppHandle,model:String,projector:String)->Result<Value,String>{
 if !valid(&model){return Err("Choose an existing GGUF model file.".into())}
 if !projector.is_empty()&&!valid(&projector){return Err("Choose an existing GGUF projector file, or leave blank for text-only models.".into())}
 let p=Paths{model,projector};let path=config(&app)?;std::fs::write(path,serde_json::to_vec(&p).map_err(|_|"Invalid model settings")?).map_err(|_|"Could not save local model")?;
 stop();Ok(local_model_status(app))
}
struct Server{child:Child,port:u16,model:String,projector:String}
impl Drop for Server{fn drop(&mut self){let _=self.child.kill();let _=self.child.wait();}}
static SERVER:OnceLock<Mutex<Option<Server>>>=OnceLock::new();
fn slot()->&'static Mutex<Option<Server>>{SERVER.get_or_init(||Mutex::new(None))}
pub fn stop(){if let Ok(mut s)=slot().lock(){s.take();}}
fn launch(app:&AppHandle)->Result<u16,String>{
 let p=paths(app);if !valid(&p.model){return Err("Local model missing. Open Setup and download Local Qwen, or choose a GGUF file in advanced settings.".into())}
 let exe=program(app).ok_or("Local AI runtime missing. Install the complete Nookling installer.")?;
 let mut guard=slot().lock().map_err(|_|"Local AI unavailable")?;
 if let Some(s)=guard.as_mut(){if s.model==p.model&&s.projector==p.projector&&matches!(s.child.try_wait(),Ok(None)){return Ok(s.port)}}
 guard.take();let port=std::net::TcpListener::bind("127.0.0.1:0").map_err(|_|"Could not allocate local AI port")?.local_addr().map_err(|_|"Could not allocate local AI port")?.port();
 let mut cmd=Command::new(&exe);cmd.current_dir(exe.parent().unwrap()).args(["--host","127.0.0.1","--port",&port.to_string(),"-m",&p.model,"-c","4096","-ngl","0","--parallel","1","--alias","nookling-local","--no-webui"]);
 if valid(&p.projector){cmd.args(["--mmproj",&p.projector]);}
 #[cfg(windows)]{use std::os::windows::process::CommandExt;cmd.creation_flags(0x08000000);}
 let child=cmd.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).spawn().map_err(|_|"Could not launch local AI")?;
 *guard=Some(Server{child,port,model:p.model,projector:p.projector});Ok(port)
}
pub async fn chat(app:&AppHandle,system:&str,history:&[crate::ai::Message],text:&str,events:Option<&Channel<Value>>)->Result<String,String>{
 let a=app.clone();let port=tauri::async_runtime::spawn_blocking(move||launch(&a)).await.map_err(|_|"Local AI launch interrupted")??;
 let base=format!("http://127.0.0.1:{port}");let client=reqwest::Client::builder().connect_timeout(Duration::from_secs(2)).timeout(Duration::from_secs(2)).build().map_err(|_|"Could not initialize local AI")?;
 let mut ready=false;for _ in 0..120{if client.get(format!("{base}/health")).send().await.is_ok_and(|r|r.status().is_success()){ready=true;break}if !slot().lock().ok().and_then(|mut s|s.as_mut().map(|s|matches!(s.child.try_wait(),Ok(None)))).unwrap_or(false){return Err("Local AI stopped before loading. Check model compatibility and available memory.".into())}tokio::time::sleep(Duration::from_millis(500)).await;}
 if !ready{return Err("Local AI model is taking too long to load. Try again after freeing memory.".into())}
 crate::custom_ai::local_reply(format!("{base}/v1/chat/completions"),system,history,text,events).await
}

#[cfg(windows)]
fn memory_bytes()->u64{use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx,MEMORYSTATUSEX};let mut m:MEMORYSTATUSEX=unsafe{std::mem::zeroed()};m.dwLength=std::mem::size_of::<MEMORYSTATUSEX>() as u32;if unsafe{GlobalMemoryStatusEx(&mut m)}!=0{m.ullTotalPhys}else{0}}
#[cfg(not(windows))]
fn memory_bytes()->u64{0}
use sha2::{Digest,Sha256};
use std::sync::atomic::{AtomicBool,Ordering};
const DOWNLOADS:[(&str,u64,&str);2]=[
 (MODEL,1834427424,"1e8db19207c8ce0733ddd78c2eff8a9e22c27c82f4443df94c25792ed8fe04f2"),
 ("mmproj-Qwen3VL-2B-Instruct-Q8_0.gguf",445053216,"f9a68fabba69c3b81e153367b2c7521030b0fa8bb0de400c9599c8e6725f9c82")];
const MODEL_REVISION:&str="52d6c8ffea26cc873ac5ad116f8631268d7eb503";
// The public Nookling mirror is pinned to an immutable, verified Hugging Face commit.
// The upstream official release remains a fallback with the same hashes.
const MODEL_MIRROR_BASE:&str="https://huggingface.co/afnawid/nookling-local-ai/resolve/8d5e72935983a4358c50cd9d0f7b6ce1372500bf";
static DOWNLOADING:AtomicBool=AtomicBool::new(false);
struct DownloadGuard;
impl Drop for DownloadGuard{fn drop(&mut self){DOWNLOADING.store(false,Ordering::Release);}}
#[tauri::command]
pub async fn download_local_model(app:AppHandle,events:Channel<Value>)->Result<Value,String>{
 use std::io::{Read,Write};
 if DOWNLOADING.swap(true,Ordering::AcqRel){return Err("A local model download is already running".into())}let _guard=DownloadGuard;
 let data=crate::data_folder(&app)?;let folder=data.join("models");std::fs::create_dir_all(&folder).map_err(|_|"Could not create model folder")?;
 let client=reqwest::Client::builder().connect_timeout(Duration::from_secs(15)).read_timeout(Duration::from_secs(60)).redirect(reqwest::redirect::Policy::limited(8)).build().map_err(|_|"Could not initialize model downloader")?;
 let total=DOWNLOADS.iter().map(|(_,n,_)|n).sum::<u64>();let mut downloaded=0u64;
 for (name,expected,hash) in DOWNLOADS{
  let file=folder.join(name);
  if file.is_file()&&file.metadata().map(|m|m.len()==expected).unwrap_or(false){let mut input=std::fs::File::open(&file).map_err(|_|"Could not verify existing model")?;let mut sha=Sha256::new();let mut b=vec![0u8;1024*1024];loop{let n=input.read(&mut b).map_err(|_|"Could not verify existing model")?;if n==0{break}sha.update(&b[..n]);}if sha.finalize().iter().map(|b|format!("{b:02x}")).collect::<String>()==hash{downloaded+=expected;let _=events.send(json!({"downloaded":downloaded,"total":total,"file":name}));continue}}
  let part=folder.join(format!("{name}.part"));
  let available=disk_free(&folder);if available>0&&available<expected{return Err(format!("Not enough free storage to download {name}. Free at least {:.2} GB and retry.",expected as f64/1_000_000_000.0))}
  let official=format!("https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF/resolve/{MODEL_REVISION}");
  let mut result=Err::<(),String>("No model download source is available".into());
  for base in [MODEL_MIRROR_BASE,official.as_str()].into_iter().filter(|base|!base.is_empty()){
   let _=events.send(json!({"downloaded":downloaded,"total":total,"file":name}));
   result=async{
    let url=format!("{base}/{name}");let mut response=client.get(url).send().await.map_err(|_|"Could not connect to the model download server")?;
    if !response.status().is_success()||response.url().scheme()!="https"{return Err("The model download was not available".into())}
    let mut output=std::fs::File::create(&part).map_err(|_|"Could not write model data. Check free storage.")?;let mut sha=Sha256::new();let mut size=0u64;let mut last=0u64;
    while let Some(chunk)=response.chunk().await.map_err(|_|"Model download connection interrupted")?{size+=chunk.len() as u64;if size>expected{return Err("Downloaded model exceeded the expected size".into())}output.write_all(&chunk).map_err(|_|"Not enough storage or write access for model")?;sha.update(&chunk);if size-last>=4*1024*1024{last=size;let _=events.send(json!({"downloaded":downloaded+size,"total":total,"file":name}));}}
    output.sync_all().map_err(|_|"Could not finish writing the model")?;drop(output);if size!=expected||sha.finalize().iter().map(|b|format!("{b:02x}")).collect::<String>()!=hash{return Err("Model checksum verification failed. Please retry.".into())}std::fs::rename(&part,&file).map_err(|_|"Could not finalize verified model".to_string())?;Ok::<(),String>(())
   }.await;
   if result.is_ok(){break}let _=std::fs::remove_file(&part);
  }
  result?;downloaded+=expected;let _=events.send(json!({"downloaded":downloaded,"total":total,"file":name}));
 }
 configure_local_model(app,folder.join(MODEL).to_string_lossy().into(),folder.join(DOWNLOADS[1].0).to_string_lossy().into())
}
#[cfg(windows)]
fn disk_free(path:&Path)->u64{use std::os::windows::ffi::OsStrExt;#[link(name="kernel32")]unsafe extern "system"{fn GetDiskFreeSpaceExW(path:*const u16,avail:*mut u64,total:*mut u64,free:*mut u64)->i32;}let wide:Vec<_>=path.as_os_str().encode_wide().chain(Some(0)).collect();let mut n=0;if unsafe{GetDiskFreeSpaceExW(wide.as_ptr(),&mut n,std::ptr::null_mut(),std::ptr::null_mut())}!=0{n}else{0}}
#[cfg(not(windows))]
fn disk_free(_: &Path)->u64{0}
