//! A single-file, per-user Nookling installer. The verified build appends an
//! explicit file table and payload; no shell commands, downloads or ZIP UI.
use std::{env,fs::{self,File,OpenOptions},io::{self,BufReader,Read,Seek,SeekFrom,Write},path::{Component,Path,PathBuf},process::Command};
const MAGIC:&[u8;16]=b"NOOKLING_EXE_V1!";
fn number(r:&mut impl Read)->io::Result<u64>{let mut b=[0;8];r.read_exact(&mut b)?;Ok(u64::from_le_bytes(b))}
fn string(r:&mut impl Read)->io::Result<String>{let n=number(r)?;if n==0||n>4096{return Err(io::Error::other("Invalid installer string"))}let mut b=vec![0;n as usize];r.read_exact(&mut b)?;String::from_utf8(b).map_err(|_|io::Error::other("Invalid installer string"))}
fn safe_relative(s:&str)->io::Result<PathBuf>{let p=Path::new(s);if s.contains(':')||p.is_absolute()||p.components().any(|c|!matches!(c,Component::Normal(_))){return Err(io::Error::other("Invalid payload path"))}Ok(p.into())}
fn run()->io::Result<()> {
 let me=env::current_exe()?;let mut input=BufReader::new(File::open(me)?);let length=input.get_ref().metadata()?.len();if length<24{return Err(io::Error::other("Incomplete installer"))}
 input.seek(SeekFrom::End(-24))?;let offset=number(&mut input)?;let mut magic=[0;16];input.read_exact(&mut magic)?;if &magic!=MAGIC||offset>=length-24{return Err(io::Error::other("Invalid installer payload"))}
 input.seek(SeekFrom::Start(offset))?;let edition=string(&mut input)?;if !matches!(edition.as_str(),"community"|"pro"|"developer"){return Err(io::Error::other("Invalid edition"))}let build=string(&mut input)?;let executable=safe_relative(&string(&mut input)?)?;let count=number(&mut input)?;if count==0||count>100000{return Err(io::Error::other("Invalid installer file count"))}
 let args:Vec<_>=env::args_os().collect();let extract=args.get(1).is_some_and(|a|a=="--extract-only");let verify=args.get(1).is_some_and(|a|a=="--verify");
 let destination=if extract{PathBuf::from(args.get(2).ok_or_else(||io::Error::other("Choose an extraction directory"))?)}else{let base=env::var_os("LOCALAPPDATA").ok_or_else(||io::Error::other("Local application folder unavailable"))?;PathBuf::from(base).join("Nookling AI").join(&edition).join(safe_relative(&build)?)};
 if !verify&&!extract&&destination.join(".nookling-complete").is_file()&&destination.join(&executable).is_file(){Command::new(destination.join(executable)).current_dir(destination).spawn()?;return Ok(())}
 if !verify {if destination.exists(){return Err(io::Error::other("Install folder already exists. Choose a new folder or remove the incomplete installation manually."))}fs::create_dir_all(&destination)?;}
 println!("Nookling AI {edition} — {}",if verify{"checking installer"}else{"installing companion"});
 let mut copied=0;for i in 0..count{let file=safe_relative(&string(&mut input)?)?;let size=number(&mut input)?;let pos=input.stream_position()?;if size>length-24-pos{return Err(io::Error::other("Incomplete payload file"))}
  if verify{input.seek(SeekFrom::Current(size.try_into().map_err(|_|io::Error::other("File too large"))?))?;}else{let target=destination.join(file);if let Some(parent)=target.parent(){fs::create_dir_all(parent)?;}let mut out=OpenOptions::new().write(true).create_new(true).open(target)?;let n=io::copy(&mut input.by_ref().take(size),&mut out)?;if n!=size{return Err(io::Error::other("Incomplete payload file"))}out.flush()?;}
  copied+=size;if i%40==0||i+1==count{println!("  {}/{} files, {} MB",i+1,count,copied/1_000_000);}
 }
 if input.stream_position()?!=length-24{return Err(io::Error::other("Unexpected installer payload length"))}
 if verify{println!("Installer verified: {count} files");return Ok(())}
 if !destination.join(&executable).is_file(){return Err(io::Error::other("App executable missing"))}fs::write(destination.join(".nookling-complete"),build)?;
 if !extract{println!("Opening Nookling setup…");Command::new(destination.join(executable)).current_dir(destination).spawn()?;}else{println!("Extracted successfully.");}Ok(())
}
fn main(){if let Err(e)=run(){eprintln!("Nookling installer: {e}");std::process::exit(1);}}
