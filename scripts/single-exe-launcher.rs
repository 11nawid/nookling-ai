//! A graphical single-file, per-user Nookling installer. The payload is
//! appended by build-installer.mjs. The GUI subsystem never opens a terminal.
#![windows_subsystem = "windows"]
use std::{env,fs::{self,File,OpenOptions},io::{self,BufReader,Read,Seek,SeekFrom,Write},path::{Component,Path,PathBuf},process::Command,time::Duration};
const MAGIC:&[u8;16]=b"NOOKLING_EXE_V1!";
#[derive(Clone,Default)]
struct Progress { edition:String, status:String, current:u64, total:u64, files:u64, count:u64, error:Option<String>, done:bool }
fn number(r:&mut impl Read)->io::Result<u64>{let mut b=[0;8];r.read_exact(&mut b)?;Ok(u64::from_le_bytes(b))}
fn string(r:&mut impl Read)->io::Result<String>{let n=number(r)?;if n==0||n>4096{return Err(io::Error::other("Invalid installer string"))}let mut b=vec![0;n as usize];r.read_exact(&mut b)?;String::from_utf8(b).map_err(|_|io::Error::other("Invalid installer string"))}
fn safe_relative(s:&str)->io::Result<PathBuf>{let p=Path::new(s);if s.contains(':')||p.is_absolute()||p.components().any(|c|!matches!(c,Component::Normal(_))){return Err(io::Error::other("Invalid payload path"))}Ok(p.into())}
fn release_version(build:&str)->Option<[u32;3]>{let text=build.strip_prefix('v')?.split('-').next()?;let mut p=text.split('.');let v=[p.next()?.parse().ok()?,p.next()?.parse().ok()?,p.next()?.parse().ok()?];if p.next().is_some(){None}else{Some(v)}}
fn point_to_current(destination:&Path)->io::Result<()>{let parent=destination.parent().ok_or_else(||io::Error::other("Missing install root"))?;let name=destination.file_name().and_then(|n|n.to_str()).ok_or_else(||io::Error::other("Invalid install directory"))?;let tmp=parent.join(format!("current-install-{}.tmp",std::process::id()));fs::write(&tmp,name)?;fs::rename(tmp,parent.join("current-install.txt"))}
#[cfg(windows)]fn wait_previous(pid:u32){#[link(name="kernel32")]extern "system"{fn OpenProcess(access:u32,inherit:i32,pid:u32)->isize;fn WaitForSingleObject(handle:isize,ms:u32)->u32;fn CloseHandle(handle:isize)->i32;}unsafe{let h=OpenProcess(0x00100000,0,pid);if h!=0{let _=WaitForSingleObject(h,20000);CloseHandle(h);}}}
#[cfg(not(windows))]fn wait_previous(_:u32){}
fn run(mut report: impl FnMut(Progress))->io::Result<()> {
 let me=env::current_exe()?;let mut input=BufReader::new(File::open(me)?);let length=input.get_ref().metadata()?.len();if length<24{return Err(io::Error::other("Incomplete installer"))}
 input.seek(SeekFrom::End(-24))?;let offset=number(&mut input)?;let mut magic=[0;16];input.read_exact(&mut magic)?;if &magic!=MAGIC||offset>=length-24{return Err(io::Error::other("Invalid installer payload"))}
 input.seek(SeekFrom::Start(offset))?;let edition=string(&mut input)?;if !matches!(edition.as_str(),"community"|"pro"|"developer"){return Err(io::Error::other("Invalid edition"))}let build=string(&mut input)?;let executable=safe_relative(&string(&mut input)?)?;let count=number(&mut input)?;if count==0||count>100000{return Err(io::Error::other("Invalid installer file count"))}
 let args:Vec<_>=env::args_os().collect();let extract=args.get(1).is_some_and(|a|a=="--extract-only"||a=="--extract-ui");let verify=args.get(1).is_some_and(|a|a=="--verify");let update=args.get(1).is_some_and(|a|a=="--update");let previous=if update{args.get(2).and_then(|x|x.to_string_lossy().parse::<u32>().ok()).ok_or_else(||io::Error::other("Invalid update process"))?}else{0};
 let mut destination=if extract{PathBuf::from(args.get(2).ok_or_else(||io::Error::other("Choose an extraction directory"))?)}else{let base=env::var_os("LOCALAPPDATA").ok_or_else(||io::Error::other("Local application folder unavailable"))?;PathBuf::from(base).join("Nookling AI").join(&edition).join(safe_relative(&build)?)};
 let total=length-24-offset;let mut p=Progress{edition:edition.clone(),status:"Preparing installation".into(),total,count,..Progress::default()};report(p.clone());
 if !verify&&!extract{if let Some(parent)=destination.parent(){if let Ok(current)=fs::read_to_string(parent.join("current-install.txt")){if let Ok(relative)=safe_relative(current.trim()){let newer=matches!((release_version(current.trim()),release_version(&build)),(Some(a),Some(b)) if a>b);let existing=parent.join(relative);if newer&&existing.join(".nookling-complete").is_file()&&existing.join(&executable).is_file(){destination=existing;}}}}}
 if !verify&&!extract&&destination.join(".nookling-complete").is_file()&&destination.join(&executable).is_file(){p.status="Opening Nookling".into();p.current=total;p.files=count;report(p);if update{wait_previous(previous);}point_to_current(&destination)?;std::thread::sleep(Duration::from_millis(400));Command::new(destination.join(&executable)).current_dir(&destination).spawn()?;return Ok(())}
 // Use a new work folder when a prior installation was interrupted. No existing
 // user files are overwritten; incomplete folders are never launched.
 if !verify&&!extract&&destination.exists(){destination=destination.with_file_name(format!("{build}-retry-{}",std::process::id()));}
 let work=if verify||extract{destination.clone()}else{destination.with_file_name(format!("{build}.installing-{}",std::process::id()))};
 if !verify {if work.exists(){return Err(io::Error::other("The extraction folder already exists. Choose a new folder."))}fs::create_dir_all(&work)?;}
 let mut buffer=vec![0u8;1024*1024];let mut last=0u64;
 for i in 0..count{let file=safe_relative(&string(&mut input)?)?;let size=number(&mut input)?;let pos=input.stream_position()?;if pos>length-24||size>length-24-pos{return Err(io::Error::other("Incomplete payload file"))}
  if verify{input.seek(SeekFrom::Current(size.try_into().map_err(|_|io::Error::other("File too large"))?))?;}else{let target=work.join(&file);if let Some(parent)=target.parent(){fs::create_dir_all(parent)?;}let mut out=OpenOptions::new().write(true).create_new(true).open(target)?;let mut remaining=size;while remaining>0{let n=remaining.min(buffer.len() as u64) as usize;input.read_exact(&mut buffer[..n])?;out.write_all(&buffer[..n])?;remaining-=n as u64;let current=pos+size-remaining-offset;if current-last>=4*1024*1024{last=current;p.current=current;p.files=i;p.status=if file.starts_with("runtime/voice"){"Installing character voices"}else if file.starts_with("runtime/llama"){"Installing local AI"}else if file.starts_with("runtime/codex"){"Installing ChatGPT connector"}else{"Installing Nookling"}.into();report(p.clone());}}out.flush()?;}
 }
 if input.stream_position()?!=length-24{return Err(io::Error::other("Unexpected installer payload length"))}
 if verify{return Ok(())}
 if !work.join(&executable).is_file(){return Err(io::Error::other("App executable missing"))}fs::write(work.join(".nookling-complete"),&build)?;
 if !extract{fs::rename(&work,&destination)?;if update{wait_previous(previous);}point_to_current(&destination)?;p.status=if update{"Opening updated Nookling"}else{"Opening setup"}.into();p.current=total;p.files=count;report(p);std::thread::sleep(Duration::from_millis(700));let mut command=Command::new(destination.join(&executable));if !update{command.arg("--setup");}command.current_dir(&destination).spawn()?;}else{p.status="Extraction complete".into();p.current=total;p.files=count;report(p);std::thread::sleep(Duration::from_millis(450));}Ok(())
}

#[cfg(windows)]
mod gui {
 use super::*;
 use std::{ptr::{null,null_mut},sync::{Mutex,OnceLock}};
 type Handle=isize;type Hwnd=isize;type Hdc=isize;
 #[repr(C)]#[derive(Clone,Copy,Default)]struct Rect{i:i32,t:i32,r:i32,b:i32}
 #[repr(C)]struct Point{x:i32,y:i32}
 #[repr(C)]struct Paint{dc:Hdc,erase:i32,rect:Rect,restore:i32,update:i32,reserved:[u8;32]}
 #[repr(C)]struct Message{hwnd:Hwnd,msg:u32,w:usize,l:isize,time:u32,pt:Point,private:u32}
 #[repr(C)]struct Class{style:u32,proc:Option<unsafe extern "system" fn(Hwnd,u32,usize,isize)->isize>,cls_extra:i32,wnd_extra:i32,instance:Handle,icon:Handle,cursor:Handle,background:Handle,menu:*const u16,name:*const u16}
 #[link(name="kernel32")]extern "system"{fn GetModuleHandleW(n:*const u16)->Handle;}
 #[link(name="user32")]extern "system"{
 fn RegisterClassW(c:*const Class)->u16;fn CreateWindowExW(ex:u32,class:*const u16,name:*const u16,style:u32,x:i32,y:i32,w:i32,h:i32,parent:Hwnd,menu:Handle,instance:Handle,param:*mut std::ffi::c_void)->Hwnd;
 fn ShowWindow(h:Hwnd,n:i32)->i32;fn UpdateWindow(h:Hwnd)->i32;fn GetMessageW(m:*mut Message,h:Hwnd,min:u32,max:u32)->i32;fn TranslateMessage(m:*const Message)->i32;fn DispatchMessageW(m:*const Message)->isize;fn DefWindowProcW(h:Hwnd,m:u32,w:usize,l:isize)->isize;fn GetClientRect(h:Hwnd,r:*mut Rect)->i32;fn BeginPaint(h:Hwnd,p:*mut Paint)->Hdc;fn EndPaint(h:Hwnd,p:*const Paint)->i32;fn InvalidateRect(h:Hwnd,r:*const Rect,erase:i32)->i32;fn PostMessageW(h:Hwnd,m:u32,w:usize,l:isize)->i32;fn DestroyWindow(h:Hwnd)->i32;fn PostQuitMessage(code:i32);fn FillRect(h:Hdc,r:*const Rect,b:Handle)->i32;fn DrawTextW(h:Hdc,text:*const u16,n:i32,r:*mut Rect,flags:u32)->i32;fn GetSystemMetrics(i:i32)->i32;fn LoadCursorW(h:Handle,n:*const u16)->Handle;fn MessageBoxW(h:Hwnd,text:*const u16,caption:*const u16,kind:u32)->i32;
 }
 #[link(name="gdi32")]extern "system"{
 fn CreateSolidBrush(c:u32)->Handle;fn DeleteObject(h:Handle)->i32;fn SelectObject(h:Hdc,o:Handle)->Handle;fn SetTextColor(h:Hdc,c:u32)->u32;fn SetBkMode(h:Hdc,m:i32)->i32;
 fn CreateFontW(height:i32,width:i32,esc:i32,orientation:i32,weight:i32,italic:u32,underline:u32,strike:u32,charset:u32,out:u32,clip:u32,quality:u32,pitch:u32,face:*const u16)->Handle;
 }
 static DATA:OnceLock<Mutex<Progress>>=OnceLock::new();
 fn state()->&'static Mutex<Progress>{DATA.get_or_init(||Mutex::new(Progress{status:"Preparing installation".into(),..Progress::default()}))}
 fn wide(s:&str)->Vec<u16>{s.encode_utf16().chain(Some(0)).collect()}
 fn rgb(r:u8,g:u8,b:u8)->u32{r as u32|(g as u32)<<8|(b as u32)<<16}
 unsafe fn fill(dc:Hdc,r:Rect,c:u32){let b=CreateSolidBrush(c);FillRect(dc,&r,b);DeleteObject(b);}
 unsafe fn text(dc:Hdc,s:&str,mut r:Rect,size:i32,bold:bool,c:u32,flags:u32){let f=CreateFontW(-size,0,0,0,if bold{600}else{400},0,0,0,1,0,0,5,0,wide("Segoe UI").as_ptr());let old=SelectObject(dc,f);SetTextColor(dc,c);SetBkMode(dc,1);let u=wide(s);DrawTextW(dc,u.as_ptr(),u.len() as i32-1,&mut r,flags);SelectObject(dc,old);DeleteObject(f);}
 const UPDATE:u32=0x8001;const COMPLETE:u32=0x8002;
 unsafe extern "system" fn procedure(h:Hwnd,m:u32,w:usize,l:isize)->isize{
  match m{
   0x000F=>{let mut ps:Paint=std::mem::zeroed();let dc=BeginPaint(h,&mut ps);let mut r=Rect::default();GetClientRect(h,&mut r);let width=r.r;let height=r.b;let p=state().lock().unwrap_or_else(|e|e.into_inner()).clone();
    // Midnight-blue gradient, matching the app's setup palette.
    for x in (0..width).step_by(6){let t=x as f64/width.max(1) as f64;let f=t.powf(3.);fill(dc,Rect{i:x,t:0,r:(x+6).min(width),b:height},rgb((11.+f*26.) as u8,(20.+f*44.) as u8,(33.+f*72.) as u8));}
    let left=52;let right=width-50;let center=Rect{i:left,t:37,r:right,b:94};text(dc,"Nookling AI",center,34,true,rgb(194,211,237),1|4|32);
    let label=if p.edition.is_empty(){String::new()}else{format!("{} edition",match p.edition.as_str(){"community"=>"Community","pro"=>"Pro",_=>"Developer"})};
    text(dc,&label,Rect{i:left,t:113,r:right,b:142},16,false,rgb(178,197,225),0|32);
    text(dc,if p.error.is_some(){"Installation couldn't finish"}else{"Installing Nookling"},Rect{i:left,t:150,r:right,b:198},34,true,rgb(243,247,255),32);
    for i in 0..25{let y=73+i*((height-135)/25).max(1);let length=if i%5==0{16}else{6};fill(dc,Rect{i:15,t:y,r:15+length,b:y+1},rgb(111,137,174));}
    let status=p.error.as_deref().unwrap_or(&p.status);text(dc,status,Rect{i:left,t:214,r:right,b:278},18,false,if p.error.is_some(){rgb(255,180,180)}else{rgb(211,226,248)},16);
    let percent=if p.total>0{(p.current.saturating_mul(100)/p.total).min(100)}else{0};let bar=Rect{i:left,t:295,r:right,b:304};fill(dc,bar,rgb(53,75,108));fill(dc,Rect{i:left,t:295,r:left+(right-left)*percent as i32/100,b:304},rgb(177,214,255));
    text(dc,&format!("{}%",percent),Rect{i:left,t:320,r:right,b:356},22,true,rgb(233,242,255),32);if p.total>0{text(dc,&format!("{} / {} MB",p.current/1_000_000,p.total/1_000_000),Rect{i:left,t:320,r:right,b:356},16,false,rgb(179,199,228),2|32);}
    text(dc,if p.error.is_some(){"Close this window and run setup again."}else{"Keep this window open until setup starts."},Rect{i:left,t:height-60,r:right,b:height-24},15,false,rgb(176,194,222),16);EndPaint(h,&ps);0}
   UPDATE=>{InvalidateRect(h,null(),0);0}
   COMPLETE=>{DestroyWindow(h);0}
   0x0010=>{if state().lock().unwrap_or_else(|e|e.into_inner()).error.is_some(){DestroyWindow(h);}else{MessageBoxW(h,wide("Installation is in progress. Please wait for setup to open.").as_ptr(),wide("Nookling AI").as_ptr(),0x40);}0}
   0x0002=>{PostQuitMessage(if state().lock().unwrap_or_else(|e|e.into_inner()).error.is_some(){1}else{0});0}
   _=>DefWindowProcW(h,m,w,l)
  }
 }
 pub fn start()->i32{unsafe{
  let instance=GetModuleHandleW(null());let name=wide("NooklingInstaller");let wc=Class{style:3,proc:Some(procedure),cls_extra:0,wnd_extra:0,instance,icon:0,cursor:LoadCursorW(0,32512usize as *const u16),background:0,menu:null(),name:name.as_ptr()};if RegisterClassW(&wc)==0{return 1}
  let (width,height)=(760,480);let x=(GetSystemMetrics(0)-width).max(0)/2;let y=(GetSystemMetrics(1)-height).max(0)/2;
  let h=CreateWindowExW(0,name.as_ptr(),wide("Nookling AI Setup").as_ptr(),0x00CA0000,x,y,width,height,0,0,instance,null_mut());if h==0{return 1}ShowWindow(h,5);UpdateWindow(h);
  std::thread::spawn(move||{let result=run(|p|{*state().lock().unwrap_or_else(|e|e.into_inner())=p;PostMessageW(h,UPDATE,0,0);});match result{Ok(())=>{state().lock().unwrap_or_else(|e|e.into_inner()).done=true;PostMessageW(h,COMPLETE,0,0);},Err(e)=>{let mut s=state().lock().unwrap_or_else(|e|e.into_inner());s.error=Some(e.to_string());PostMessageW(h,UPDATE,0,0);}}});
  let mut msg:Message=std::mem::zeroed();while GetMessageW(&mut msg,0,0,0)>0{TranslateMessage(&msg);DispatchMessageW(&msg);}msg.w as i32
 }}
}
fn main(){let cli=env::args_os().nth(1).is_some_and(|a|a=="--verify"||a=="--extract-only");if cli{if let Err(_)=run(|_|{}){std::process::exit(1)}}else{#[cfg(windows)] {std::process::exit(gui::start());}#[cfg(not(windows))]{if run(|_|{}).is_err(){std::process::exit(1)}}}}
