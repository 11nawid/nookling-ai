use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{collections::HashMap, fs, path::PathBuf, sync::{Mutex, OnceLock}, time::Duration};
use tauri::{ipc::Channel, Manager, Emitter, AppHandle};
use tokio::sync::oneshot;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub protocol: String,
    pub endpoint: String,
    pub model: String,
    #[serde(default = "default_stream")]
    pub stream: bool,
    #[serde(default)]
    pub header: String,
    #[serde(default)]
    pub prefix: String,
    #[serde(default)]
    pub template: String,
    #[serde(default)]
    pub response_path: String,
}
fn default_stream() -> bool { true }

#[derive(Clone, Serialize, Deserialize)]
struct Stored { #[serde(flatten)] profile: Profile, secret: Vec<u8> }
#[derive(Clone, Serialize, Deserialize)]
struct Store { active: String, profiles: Vec<Stored> }
impl Default for Store { fn default() -> Self { Self { active: "local".into(), profiles: vec![] } } }

static STORAGE: Mutex<()> = Mutex::new(());
fn location(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = if let Some(path) = std::env::var_os("AVATAR_AI_CONFIG_DIR") { PathBuf::from(path) } else { crate::data_folder(app)? };
    fs::create_dir_all(&folder).map_err(|_| "Could not create settings directory")?;
    Ok(folder.join("ai-providers.json"))
}
fn load(app: &AppHandle) -> Result<Store, String> {
    match fs::read(location(app)?) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(|_| "AI profiles could not be read. Existing settings were not overwritten.".into()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Store::default()),
        Err(_) => Err("AI profiles could not be read".into()),
    }
}
fn save(app: &AppHandle, store: &Store) -> Result<(), String> {
    let path = location(app)?; let temp = path.with_extension("tmp");
    fs::write(&temp, serde_json::to_vec_pretty(store).map_err(|_| "Could not serialize AI profiles")?).map_err(|_| "Could not write AI profiles")?;
    fs::rename(temp, path).map_err(|_| "Could not replace AI profiles".into())
}
#[cfg(windows)]
pub(crate) fn protect(bytes: &[u8], decrypt: bool) -> Result<Vec<u8>, String> {
    use windows_sys::Win32::Security::Cryptography::{CryptProtectData, CryptUnprotectData, CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN};
    use windows_sys::Win32::Foundation::LocalFree;
    use std::ptr::{null, null_mut};
    if bytes.is_empty() { return Ok(vec![]); }
    let input = CRYPT_INTEGER_BLOB { cbData: bytes.len() as u32, pbData: bytes.as_ptr() as *mut u8 };
    let mut output = CRYPT_INTEGER_BLOB { cbData: 0, pbData: null_mut() };
    unsafe {
        let ok = if decrypt {
            CryptUnprotectData(&input, null_mut(), null(), null(), null(), CRYPTPROTECT_UI_FORBIDDEN, &mut output)
        } else {
            CryptProtectData(&input, null(), null(), null(), null(), CRYPTPROTECT_UI_FORBIDDEN, &mut output)
        };
        if ok == 0 { return Err("Windows could not protect or unlock the API key".into()); }
        let result = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
        LocalFree(output.pbData.cast());
        Ok(result)
    }
}
#[cfg(not(windows))]
pub(crate) fn protect(bytes: &[u8], _: bool) -> Result<Vec<u8>, String> {
    if bytes.is_empty() { Ok(vec![]) } else { Err("Secure credential storage is only available on Windows in this build".into()) }
}
fn url(p: &Profile) -> Result<reqwest::Url, String> {
    let value = p.endpoint.replace("{model}", &p.model);
    let u = reqwest::Url::parse(&value).map_err(|_| "Enter a valid full API endpoint")?;
    if !u.username().is_empty() || u.password().is_some() || u.fragment().is_some() { return Err("Do not include credentials or a fragment in the endpoint".into()); }
    let local = match u.host_str() { Some("localhost" | "127.0.0.1" | "[::1]") => true, Some(h) => h.parse::<std::net::IpAddr>().map(|ip| ip.is_loopback()).unwrap_or(false), _ => false };
    let lan=u.host_str().and_then(|h|h.parse::<std::net::Ipv4Addr>().ok()).is_some_and(|ip|ip.is_private());
    if u.scheme() != "https" && !(u.scheme() == "http" && (local||lan)) { return Err("Use HTTPS or HTTP for localhost/private LAN servers".into()); }
    if u.query_pairs().any(|(k,_)| matches!(k.to_lowercase().as_str(),"key"|"api_key"|"apikey"|"token"|"access_token")) { return Err("Enter credentials in the API key field, not the endpoint".into()); }
    Ok(u)
}
fn validate(p: &Profile) -> Result<(), String> {
    if p.id.is_empty() || matches!(p.id.as_str(),"builtin"|"local"|"chatgpt") || p.id.len()>100 || p.name.trim().is_empty() || p.name.len()>100 || p.model.len()>300 || p.endpoint.len()>2048 { return Err("Invalid provider name, model or endpoint".into()); }
    if !matches!(p.protocol.as_str(), "openai"|"responses"|"anthropic"|"gemini"|"ollama"|"json") { return Err("Unknown API protocol".into()); }
    if p.protocol!="json" && p.model.trim().is_empty() { return Err("Enter the model ID".into()); }
    url(p)?;
    if !p.header.is_empty() { reqwest::header::HeaderName::from_bytes(p.header.as_bytes()).map_err(|_| "Invalid authentication header")?; }
    if p.prefix.len()>100 || p.prefix.contains(['\r','\n']) { return Err("Invalid authentication prefix".into()); }
    if p.protocol=="json" { 
        if p.template.len()>12000 || !p.response_path.starts_with('/') { return Err("Custom JSON needs a body and JSON pointer such as /answer".into()); }
        serde_json::from_str::<Value>(&p.template).map_err(|_| "Request body must be valid JSON")?;
    }
    Ok(())
}
fn public(store: &Store) -> Value {
    json!({"active":if store.active=="builtin"&&!crate::edition::builtin(){"local"}else{&store.active},"profiles":store.profiles.iter().map(|p| {let mut v=serde_json::to_value(&p.profile).unwrap(); v["hasKey"]=json!(!p.secret.is_empty()); v}).collect::<Vec<_>>()})
}
#[tauri::command]
pub fn get_ai_profiles(app: AppHandle) -> Result<Value, String> {
    let _lock=STORAGE.lock().map_err(|_| "Settings busy")?; Ok(public(&load(&app)?))
}
#[tauri::command]
pub fn save_ai_profile(app: AppHandle, profile: Profile, api_key: String, clear_key: bool) -> Result<Value, String> {
    if !crate::edition::allowed("customAi"){return Err("Custom AI is disabled by this license".into())}
    validate(&profile)?;
    if api_key.len()>4096 { return Err("API key is too long".into()); }
    let _lock=STORAGE.lock().map_err(|_| "Settings busy")?; let mut store=load(&app)?;
    let previous=store.profiles.iter().position(|p|p.profile.id==profile.id);
    let secret=if clear_key {vec![]} else if !api_key.trim().is_empty() {protect(api_key.trim().as_bytes(),false)?} else if let Some(i)=previous {
        let old=&store.profiles[i];
        if !old.secret.is_empty() && url(&old.profile)?.origin()!=url(&profile)?.origin() { return Err("For a new endpoint host, enter its API key or remove the old one.".into()); }
        old.secret.clone()
    } else {vec![]};
    let entry=Stored{profile,secret};
    if let Some(i)=previous {store.profiles[i]=entry;} else {if store.profiles.len()>=40{return Err("Maximum 40 custom AI profiles".into());}store.profiles.push(entry);}
    save(&app,&store)?; let _=app.emit("avatar-ai-profile-changed",()); Ok(public(&store))
}
#[tauri::command]
pub fn select_ai_profile(app: AppHandle, id: String) -> Result<Value, String> {
    if id!="builtin"&&!crate::edition::allowed("customAi"){return Err("Custom AI is disabled by this license".into())}
    let _lock=STORAGE.lock().map_err(|_| "Settings busy")?; let mut store=load(&app)?;
    if id=="builtin"&&!crate::edition::builtin(){return Err("Built-in AI is Developer-only".into());}
    if !matches!(id.as_str(),"builtin"|"local"|"chatgpt")&&!store.profiles.iter().any(|p|p.profile.id==id) {return Err("Provider does not exist".into());}
    store.active=id; save(&app,&store)?; let _=app.emit("avatar-ai-profile-changed",()); Ok(public(&store))
}
#[tauri::command]
pub fn remove_ai_profile(app: AppHandle, id: String) -> Result<Value, String> {
    let _lock=STORAGE.lock().map_err(|_| "Settings busy")?; let mut store=load(&app)?;
    store.profiles.retain(|p|p.profile.id!=id); if store.active==id {store.active="local".into();}
    save(&app,&store)?; let _=app.emit("avatar-ai-profile-changed",()); Ok(public(&store))
}
fn selected(app: &AppHandle, id: Option<&str>) -> Result<Option<Stored>,String> {
    let _lock=STORAGE.lock().map_err(|_| "Settings busy")?; let store=load(app)?;
    let id=id.unwrap_or(&store.active);
    if matches!(id,"builtin"|"local"|"chatgpt"){return Ok(None);}
    store.profiles.into_iter().find(|p|p.profile.id==id).map(Some).ok_or("Selected provider no longer exists".into())
}
fn client() -> Result<&'static reqwest::Client,String> {
    static CLIENT: OnceLock<Result<reqwest::Client,String>> = OnceLock::new();
    CLIENT.get_or_init(|| reqwest::Client::builder().connect_timeout(Duration::from_secs(8)).timeout(Duration::from_secs(90)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Could not initialize HTTPS client".into())).as_ref().map_err(Clone::clone)
}
fn fill_template(v: Value, p:&Profile, messages:&Value, system:&str, text:&str) -> Value {
    match v {
        Value::String(s) => match s.as_str() {"{{messages}}"=>messages.clone(),"{{model}}"=>json!(p.model),"{{system}}"=>json!(system),"{{text}}"=>json!(text),_=>json!(s)},
        Value::Array(a) => Value::Array(a.into_iter().map(|v|fill_template(v,p,messages,system,text)).collect()),
        Value::Object(o) => Value::Object(o.into_iter().map(|(k,v)|(k,fill_template(v,p,messages,system,text))).collect()),
        v=>v
    }
}
fn make_body(p:&Profile,system:&str,history:&[crate::ai::Message],text:&str)->Result<Value,String>{
    let mut turns=history.iter().filter(|m|m.role=="user"||m.role=="assistant").rev().take(12).collect::<Vec<_>>();
    turns.reverse();
    let mut messages=vec![json!({"role":"system","content":system})];
    messages.extend(turns.iter().map(|m|json!({"role":m.role,"content":m.content})));
    messages.push(json!({"role":"user","content":text}));
    Ok(match p.protocol.as_str(){
        "anthropic"=>json!({"model":p.model,"system":system,"messages":&messages[1..],"max_tokens":512,"stream":p.stream}),
        "gemini"=>json!({"generationConfig":{"maxOutputTokens":1024,"temperature":0.7},"systemInstruction":{"parts":[{"text":system}]},"contents":messages[1..].iter().map(|m|json!({"role":if m["role"]=="assistant"{"model"}else{"user"},"parts":[{"text":m["content"]}]})).collect::<Vec<_>>()}),
        "responses"=>json!({"model":p.model,"instructions":system,"input":&messages[1..],"stream":p.stream,"store":false}),
        "json"=>fill_template(serde_json::from_str(&p.template).map_err(|_|"Invalid JSON template")?,p,&json!(messages),system,text),
        _=>json!({"model":p.model,"messages":messages,"stream":p.stream,"max_tokens":512}),
    })
}
fn collect_text(v:&Value)->String {
    if let Some(s)=v.as_str(){return s.to_string();}
    if let Some(arr)=v.as_array(){return arr.iter().filter(|v|v["type"]=="text"||v["type"]=="output_text").filter_map(|v|v["text"].as_str()).collect();}
    String::new()
}
fn extract(p:&Profile,v:&Value,stream:bool)->String{
    match p.protocol.as_str(){
        "openai"=>collect_text(if stream{&v["choices"][0]["delta"]["content"]}else{&v["choices"][0]["message"]["content"]}),
        "ollama"=>collect_text(&v["message"]["content"]),
        "anthropic"=>if stream {if v["type"]=="content_block_delta"&&v["delta"]["type"]=="text_delta"{collect_text(&v["delta"]["text"])}else{String::new()}}else{collect_text(&v["content"])},
        "gemini"=>v["candidates"][0]["content"]["parts"].as_array().map(|a|a.iter().filter(|x|x["thought"]!=true).filter_map(|x|x["text"].as_str()).collect()).unwrap_or_default(),
        "responses"=>if stream {if v["type"]=="response.output_text.delta"{collect_text(&v["delta"])}else{String::new()}}else{v["output"].as_array().map(|a|a.iter().filter(|x|x["type"]=="message").map(|x|collect_text(&x["content"])).collect()).unwrap_or_default()},
        "json"=>v.pointer(&p.response_path).map(collect_text).unwrap_or_default(),
        _=>String::new()
    }
}
async fn fetch_reply(entry: Stored, system:&str, history:&[crate::ai::Message], text:&str, events:Option<&Channel<Value>>)->Result<String,String>{
    let p=entry.profile; validate(&p)?;
    let key=String::from_utf8(protect(&entry.secret,true)?).map_err(|_|"API key is invalid")?;
    let mut endpoint=url(&p)?;
    if p.protocol=="gemini" {
        let path=endpoint.path().replace(":streamGenerateContent",":generateContent");
        endpoint.set_path(&if p.stream{path.replace(":generateContent",":streamGenerateContent")}else{path});
        let pairs:Vec<_>=endpoint.query_pairs().filter(|(k,_)|k!="alt").map(|(k,v)|(k.into_owned(),v.into_owned())).collect();
        endpoint.set_query(None);if !pairs.is_empty(){endpoint.query_pairs_mut().extend_pairs(pairs);}
        if p.stream{endpoint.query_pairs_mut().append_pair("alt","sse");}
    }
    if !key.is_empty()&&endpoint.scheme()=="http"&&!matches!(endpoint.host_str(),Some("localhost"|"127.0.0.1"|"[::1]")){return Err("Use HTTPS for a remote server that requires an API key.".into())}
    let mut req=client()?.post(endpoint).json(&make_body(&p,system,history,text)?);
    let (header,prefix)=if !p.header.is_empty(){(p.header.as_str(),p.prefix.as_str())}else{match p.protocol.as_str(){"anthropic"=>("x-api-key",""),"gemini"=>("x-goog-api-key",""),_=>("authorization","Bearer ")}};
    if !key.is_empty(){let mut val=reqwest::header::HeaderValue::from_str(&format!("{prefix}{key}")).map_err(|_|"Invalid API key or header")?;val.set_sensitive(true);req=req.header(header,val);}
    if p.protocol=="anthropic"{req=req.header("anthropic-version","2023-06-01");}
    let mut response=req.send().await.map_err(|e|if e.is_timeout(){"AI provider took too long to respond. Check your model, network and provider quota."}else{"Could not connect to the AI endpoint"})?;
    if !response.status().is_success(){return Err(format!("{} returned HTTP {}. Check endpoint, model, key, credits, and provider permissions.",p.name,response.status().as_u16()));}
    let ctype=response.headers().get("content-type").and_then(|v|v.to_str().ok()).unwrap_or("").to_lowercase();
    let streaming=p.protocol!="json"&&(ctype.contains("event-stream")||ctype.contains("ndjson")||(p.protocol=="ollama"&&p.stream));
    let mut full=String::new();let mut buffer=Vec::new();let mut total=0usize;
    let mut emit=|s:String|->Result<(),String>{if full.len()+s.len()>100_000{return Err("AI response is too long".into());}if !s.is_empty(){full.push_str(&s);if let Some(ch)=events{let _=ch.send(json!({"kind":"delta","text":s}));}}Ok(())};
    let parse=|line:&[u8]|->Result<Option<Value>,String>{
        let line=std::str::from_utf8(line).map_err(|_|"Invalid UTF-8 response")?.trim();
        let raw=if let Some(x)=line.strip_prefix("data:"){x.trim()}else if line.starts_with('{'){line}else{return Ok(None)};
        if raw=="[DONE]"||raw.is_empty(){return Ok(None);}
        serde_json::from_str(raw).map(Some).map_err(|_|"AI returned invalid stream data".into())
    };
    'response: while let Some(chunk)=response.chunk().await.map_err(|_|"AI response interrupted or timed out")?{
        total+=chunk.len();if total>4_000_000{return Err("AI response exceeded the size limit".into());}buffer.extend_from_slice(&chunk);
        if streaming {
            while let Some(i)=buffer.iter().position(|b|*b==b'\n'){
                let line:Vec<u8>=buffer.drain(..=i).collect();if std::str::from_utf8(&line).ok().is_some_and(|s|s.trim()=="data: [DONE]"){buffer.clear();break 'response;}if let Some(v)=parse(&line)?{if v.get("error").is_some()||v["type"]=="error"{return Err("AI provider reported a streaming error".into());}emit(extract(&p,&v,true))?;}
            }
        }
    }
    if streaming{if let Some(v)=parse(&buffer)?{emit(extract(&p,&v,true))?;}}else{
        let v:Value=serde_json::from_slice(&buffer).map_err(|_|"Provider did not return valid JSON")?;emit(extract(&p,&v,false))?;
    }
    if full.trim().is_empty(){Err("AI returned no text. Check the model or response format.".into())}else{Ok(full.trim().to_owned())}
}
static REQUESTS: OnceLock<Mutex<HashMap<u64,oneshot::Sender<()>>>>=OnceLock::new();
fn requests()->&'static Mutex<HashMap<u64,oneshot::Sender<()>>>{REQUESTS.get_or_init(||Mutex::new(HashMap::new()))}
pub fn cancel(id:u64){if let Some(tx)=requests().lock().unwrap().remove(&id){let _=tx.send(());}}
pub async fn chat(app:&AppHandle,character:&str,name:&str,text:&str,history:&[crate::ai::Message],id:u64,events:&Channel<Value>)->Result<Option<String>,String>{
    if !crate::edition::allowed("customAi"){return Ok(None)}
    let active={let _lock=STORAGE.lock().map_err(|_|"Settings busy")?;load(app)?.active};
    let active=if active=="builtin"&&!crate::edition::builtin(){"local".into()}else{active};
    let entry=selected(app,Some(&active))?;
    if active=="builtin"{return Ok(None)}
    let (tx,rx)=oneshot::channel();requests().lock().unwrap().insert(id,tx);
    let system=crate::ai::persona(character,name);
    let result=tokio::select!{r=async {
        match active.as_str(){"local"=>crate::local_ai::chat(app,&system,history,text,Some(events)).await,
        "chatgpt"=>crate::chatgpt::chat(app,system,history.to_vec(),text.into(),events.clone()).await,
        _=>fetch_reply(entry.ok_or("Select an AI provider")?,&system,history,text,Some(events)).await}
    }=>r,_=rx=>Err("Request cancelled".into())};
    requests().lock().unwrap().remove(&id);result.map(Some)
}
#[tauri::command]
pub async fn test_ai_profile(app:AppHandle,id:String)->Result<String,String>{
    if !crate::edition::allowed("customAi"){return Err("Custom AI is disabled by this license".into())}
    if id=="local"{return crate::local_ai::chat(&app,"Respond with exactly: Connected.",&[],"Say Connected.",None).await}
    let entry=selected(&app,Some(&id))?.ok_or("Select a custom AI profile")?;
    fetch_reply(entry,"Respond with exactly: Connected.",&[],"Say Connected.",None).await
}

#[cfg(test)]
mod tests{
    use super::*;
    fn sample(protocol:&str)->Profile{Profile{id:"one".into(),name:"Test".into(),protocol:protocol.into(),endpoint:"http://127.0.0.1:1234/v1/chat/completions".into(),model:"demo".into(),stream:true,header:String::new(),prefix:String::new(),template:"{\"prompt\":\"{{text}}\"}".into(),response_path:"/answer".into()}}
    #[test]fn formats(){let cases=[("openai",json!({"choices":[{"delta":{"content":"Hello"}}]})),("anthropic",json!({"type":"content_block_delta","delta":{"type":"text_delta","text":"Hello"}})),("gemini",json!({"candidates":[{"content":{"parts":[{"text":"ignored","thought":true},{"text":"Hello"}]}}]})),("ollama",json!({"message":{"content":"Hello"}})),("responses",json!({"type":"response.output_text.delta","delta":"Hello"})),("json",json!({"answer":"Hello"}))];for (protocol,v) in cases{assert_eq!(extract(&sample(protocol),&v,true),"Hello");}}
    #[test]fn settings_security(){let mut p=sample("openai");assert!(validate(&p).is_ok());p.endpoint="http://example.org".into();assert!(validate(&p).is_err());p.endpoint="https://example.org?api_key=secret".into();assert!(validate(&p).is_err());let secret=b"example-key";let encrypted=protect(secret,false).unwrap();assert!(!encrypted.windows(secret.len()).any(|x|x==secret));assert_eq!(protect(&encrypted,true).unwrap(),secret);}
    #[test]fn default_ai_is_local(){assert_eq!(Store::default().active,"local");}
    #[test]fn gemini_body_has_conversation_and_output_cap(){let p=sample("gemini");let h=[crate::ai::Message{role:"assistant".into(),content:"Hi".into()}];let body=make_body(&p,"persona",&h,"Hello").unwrap();assert_eq!(body["contents"][0]["role"],"model");assert_eq!(body["contents"][1]["parts"][0]["text"],"Hello");assert_eq!(body["generationConfig"]["maxOutputTokens"],1024);}
    #[tokio::test]
    async fn gemini_native_http_stream_and_json(){
        use std::io::{Read,Write};
        for stream in [true,false] {
            let listener=std::net::TcpListener::bind("127.0.0.1:0").unwrap();let port=listener.local_addr().unwrap().port();
            let server=std::thread::spawn(move||{
                let(mut connection,_)=listener.accept().unwrap();connection.set_read_timeout(Some(Duration::from_secs(5))).unwrap();
                let mut request=Vec::new();let mut buffer=[0u8;4096];let mut length=None;
                loop{let n=connection.read(&mut buffer).unwrap();assert!(n>0);request.extend_from_slice(&buffer[..n]);if let Some(pos)=request.windows(4).position(|s|s==b"\r\n\r\n"){let header=String::from_utf8_lossy(&request[..pos]).to_lowercase();let body_len=header.lines().find_map(|line|line.strip_prefix("content-length:").and_then(|v|v.trim().parse::<usize>().ok())).unwrap_or(0);length=Some(pos+4+body_len);if request.len()>=length.unwrap(){break}}}
                let req=String::from_utf8_lossy(&request);assert!(req.to_lowercase().contains("x-goog-api-key: test-only-key"));assert!(req.contains("systemInstruction"));assert!(req.contains("maxOutputTokens"));
                let payload=r#"{"candidates":[{"content":{"parts":[{"thought":true,"text":"hidden"},{"text":"Connected."}]}}]}"#;
                let (ctype,data)=if stream{assert!(req.starts_with("POST /v1beta/models/demo:streamGenerateContent?alt=sse "));("text/event-stream",format!("data: {payload}\n\ndata: [DONE]\n\n"))}else{assert!(req.starts_with("POST /v1beta/models/demo:generateContent "));("application/json",payload.into())};
                write!(connection,"HTTP/1.1 200 OK\r\nContent-Type: {ctype}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{data}",data.len()).unwrap();
            });
            let mut p=sample("gemini");p.endpoint=format!("http://127.0.0.1:{port}/v1beta/models/{{model}}:streamGenerateContent");p.stream=stream;
            let entry=Stored{profile:p,secret:protect(b"test-only-key",false).unwrap()};assert_eq!(fetch_reply(entry,"persona",&[],"Say hi",None).await.unwrap(),"Connected.");server.join().unwrap();
        }
    }
    #[test]fn custom_body(){let p=sample("json");assert_eq!(make_body(&p,"system",&[],"quote \"test\"").unwrap()["prompt"],"quote \"test\"");}
}

pub(crate) fn export_profiles(app:&AppHandle)->Result<Value,String>{
 let _g=STORAGE.lock().map_err(|_|"Settings busy")?;let s=load(app)?;
 Ok(json!({"active":s.active,"profiles":s.profiles.into_iter().map(|x|x.profile).collect::<Vec<_>>()}))
}
fn validated_backup_profiles(value:&Value)->Result<Vec<Profile>,String>{
 let profiles:Vec<Profile>=serde_json::from_value(value.get("profiles").cloned().ok_or("Missing profiles")?).map_err(|_|"Invalid profiles")?;
 if profiles.len()>40{return Err("Too many profiles".into())}
 let mut ids=std::collections::HashSet::new();for p in &profiles{validate(p)?;if !ids.insert(p.id.clone()){return Err("Duplicate profile".into())}}
 Ok(profiles)
}
pub(crate) fn validate_backup_profiles(value:&Value)->Result<(),String>{validated_backup_profiles(value).map(|_|())}
pub(crate) fn import_profiles(app:&AppHandle,value:&Value)->Result<(),String>{
 let profiles=validated_backup_profiles(value)?;
 let ids=profiles.iter().map(|p|p.id.clone()).collect::<std::collections::HashSet<_>>();
 let _g=STORAGE.lock().map_err(|_|"Settings busy")?;let old=load(app)?;
 let active=value.get("active").and_then(|x|x.as_str()).unwrap_or("builtin");
 let active=if matches!(active,"builtin"|"local"|"chatgpt")||ids.contains(active){active.into()}else{"local".into()};
 let profiles=profiles.into_iter().map(|profile|{
 let secret=old.profiles.iter().find(|p|p.profile.id==profile.id&&url(&p.profile).ok().map(|u|u.origin())==url(&profile).ok().map(|u|u.origin())).map(|x|x.secret.clone()).unwrap_or_default();
 Stored{profile,secret}
 }).collect();
 save(app,&Store{active,profiles})?;let _=app.emit("avatar-ai-profile-changed",());Ok(())
}

pub(crate) async fn local_reply(endpoint:String,system:&str,history:&[crate::ai::Message],text:&str,events:Option<&Channel<Value>>)->Result<String,String>{
 let p=Profile{id:"local-runtime".into(),name:"Local Qwen".into(),protocol:"openai".into(),endpoint,model:"nookling-local".into(),stream:true,header:String::new(),prefix:String::new(),template:String::new(),response_path:String::new()};
 fetch_reply(Stored{profile:p,secret:vec![]},system,history,text,events).await
}
