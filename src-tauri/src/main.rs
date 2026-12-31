#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod speech;
#[path="community/edition.rs"]
mod edition;
mod ai;
mod custom_ai;
mod local_ai;
mod updates;
mod chatgpt;
mod shortcuts;
#[path="community/licensing.rs"]
mod licensing;
#[path="community/memory.rs"]
mod memory;
mod backup;
#[path="community/diagnostics.rs"]
mod diagnostics;

use serde::{Deserialize, Serialize};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, PhysicalPosition, WebviewWindow, WindowEvent,
};

use std::sync::atomic::{AtomicBool, Ordering};
// Main and companion windows must never become visible during first-run setup.
static SETUP_ACTIVE: AtomicBool = AtomicBool::new(true);
static AVATAR_READY: AtomicBool = AtomicBool::new(false);
pub(crate) fn setup_active() -> bool { SETUP_ACTIVE.load(Ordering::SeqCst) }

pub(crate) fn data_folder(app:&tauri::AppHandle)->Result<std::path::PathBuf,String>{
 let folder=if let Some(p)=std::env::var_os("NOOKLING_DATA_DIR"){std::path::PathBuf::from(p)}else{app.path().app_data_dir().map_err(|e|e.to_string())?};
 std::fs::create_dir_all(&folder).map_err(|e|e.to_string())?;Ok(folder)
}
#[derive(Serialize)]
struct CursorState {
    x: f64,
    y: f64,
}

#[tauri::command]
fn desktop_cursor(window: WebviewWindow) -> Result<CursorState, String> {
    let cursor = window.cursor_position().map_err(|e| e.to_string())?;
    let origin = window.inner_position().map_err(|e| e.to_string())?;
    let scale = window.scale_factor().map_err(|e| e.to_string())?;
    Ok(CursorState {
        x: (cursor.x - origin.x as f64) / scale,
        y: (cursor.y - origin.y as f64) / scale,
    })
}

#[tauri::command]
fn desktop_passthrough(window: WebviewWindow, ignore: bool) -> Result<(), String> {
    window
        .set_ignore_cursor_events(ignore)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn desktop_ready(window: WebviewWindow) -> Result<(), String> {
    if window.label() != "main" { return Err("Unexpected avatar window".into()); }
    AVATAR_READY.store(true, Ordering::SeqCst);
    if setup_active() { return Ok(()); }
    window.show().map_err(|e| e.to_string())
}

#[tauri::command]
fn desktop_save_position(window: WebviewWindow) -> Result<(), String> {
    let position = window.outer_position().map_err(|e| e.to_string())?;
    let folder = window
        .app_handle()
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    let json = serde_json::to_vec(&SavedPosition {
        x: position.x,
        y: position.y,
    })
    .map_err(|e| e.to_string())?;
    std::fs::write(folder.join("position.json"), json).map_err(|e| e.to_string())
}

#[derive(Serialize, Deserialize)]
struct SavedPosition {
    x: i32,
    y: i32,
}

#[tauri::command]
fn open_options(app: tauri::AppHandle) -> Result<(), String> {
    if setup_active() { return Err("Finish setup first".into()); }
    fn open(app: &tauri::AppHandle) -> tauri::Result<()> {
        let (Some(avatar), Some(menu)) = (
            app.get_webview_window("main"),
            app.get_webview_window("options"),
        ) else {
            return Ok(());
        };
        let Some(monitor) = avatar.current_monitor()? else {
            return Ok(());
        };
        let area = monitor.work_area();
        let pos = avatar.outer_position()?;
        let size = avatar.outer_size()?;
        let scale = monitor.scale_factor();
        let gap = (8.0 * scale).round() as i32;
        let width = menu.outer_size()?.width as i32;
        let height = menu.outer_size()?.height as i32;
        let right = pos.x + size.width as i32 + gap;
        let end = area.position.x + area.size.width as i32;
        let x = if right + width <= end {
            right
        } else {
            pos.x - width - gap
        };
        let y = pos.y + size.height as i32 - height;
        menu.set_position(PhysicalPosition::new(
            x.clamp(area.position.x, (end - width).max(area.position.x)),
            y.clamp(
                area.position.y,
                (area.position.y + area.size.height as i32 - height).max(area.position.y),
            ),
        ))?;
        menu.set_ignore_cursor_events(false)?;
        menu.show()?;
        menu.set_focus()?;
        Ok(())
    }
    open(&app).map_err(|error| error.to_string())
}

fn place_window(window: &WebviewWindow) -> tauri::Result<()> {
    let file = window
        .app_handle()
        .path()
        .app_data_dir()
        .ok()
        .map(|p| p.join("position.json"));
    let saved = file
        .and_then(|p| std::fs::read(p).ok())
        .and_then(|bytes| serde_json::from_slice::<SavedPosition>(&bytes).ok());
    let monitors = window.available_monitors()?;
    let size = window.outer_size()?;
    if let Some(saved) = saved {
        for monitor in &monitors {
            let area = monitor.work_area();
            if saved.x + size.width as i32 > area.position.x
                && saved.y + size.height as i32 > area.position.y
                && saved.x < area.position.x + area.size.width as i32
                && saved.y < area.position.y + area.size.height as i32
            {
                let x = saved.x.clamp(
                    area.position.x,
                    (area.position.x + area.size.width as i32 - size.width as i32)
                        .max(area.position.x),
                );
                let y = saved.y.clamp(
                    area.position.y,
                    (area.position.y + area.size.height as i32 - size.height as i32)
                        .max(area.position.y),
                );
                window.set_position(PhysicalPosition::new(x, y))?;
                return Ok(());
            }
        }
    }
    if let Some(monitor) = window.primary_monitor()? {
        let area = monitor.work_area();
        window.set_position(PhysicalPosition::new(
            (area.position.x + area.size.width as i32 - size.width as i32 - 24)
                .max(area.position.x),
            (area.position.y + area.size.height as i32 - size.height as i32 - 12)
                .max(area.position.y),
        ))?;
    }
    Ok(())
}

fn restore(app: &tauri::AppHandle) {
    if setup_active() {
        if let Some(w) = app.get_webview_window("onboarding") { let _ = w.show(); let _ = w.set_focus(); }
        return;
    }
    if !AVATAR_READY.load(Ordering::SeqCst) { return; }
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_ignore_cursor_events(false);
        let _ = place_window(&window);
        let _ = window.show();
        let _ = window.emit("desktop-restored", ());
    }
}

fn anchor(app: &tauri::AppHandle, label: &str, opening: bool) -> tauri::Result<String> {
    let (Some(avatar),Some(panel))=(app.get_webview_window("main"),app.get_webview_window(label)) else {return Ok("right".into())};
    let Some(monitor)=avatar.current_monitor()? else {return Ok("right".into())};
    let area=monitor.work_area();
    let mut pos=avatar.outer_position()?;
    let size=avatar.outer_size()?;
    let scale=monitor.scale_factor();
    let gap=(7.0*scale).round() as i32;
    let panel_size=panel.outer_size()?;
    let (w,h)=(panel_size.width as i32,panel_size.height as i32);
    let (left,top)=(area.position.x,area.position.y);
    let (right,bottom)=(left+area.size.width as i32,top+area.size.height as i32);
    let (mut x, mut y, side)=if label=="composer" {
        if opening && pos.y+size.height as i32+gap+h>bottom {
            pos.y=(bottom-size.height as i32-gap-h).max(top);
            avatar.set_position(pos)?;
        }
        (pos.x+(size.width as i32-w)/2,pos.y+size.height as i32+gap,"below")
    } else {
        let r=pos.x+size.width as i32+gap;
        let l=pos.x-w-gap;
        if r+w<=right || l<left {(r,pos.y+(size.height as i32-h)/3,"right")}
        else {(l,pos.y+(size.height as i32-h)/3,"left")}
    };
    x=x.clamp(left,(right-w).max(left)); y=y.clamp(top,(bottom-h).max(top));
    panel.set_position(PhysicalPosition::new(x,y))?;
    Ok(side.into())
}
#[tauri::command]
fn toggle_composer(app: tauri::AppHandle, force_open: Option<bool>) -> Result<bool,String> {
    if setup_active() { return Err("Finish setup first".into()); }
    let panel=app.get_webview_window("composer").ok_or("Composer missing")?;
    if panel.is_visible().unwrap_or(false) && !force_open.unwrap_or(false) {panel.hide().map_err(|e|e.to_string())?;return Ok(false);}
    speech::preload();
    if let Some(main)=app.get_webview_window("main") {let _=main.show();let _=main.emit("desktop-restored",());}
    anchor(&app,"composer",true).map_err(|e|e.to_string())?;
    panel.show().map_err(|e|e.to_string())?; panel.set_focus().map_err(|e|e.to_string())?;
    let _=panel.emit("composer-focused",());
    Ok(true)
}
#[tauri::command]
fn show_bubble(app: tauri::AppHandle) -> Result<String,String> {
    if setup_active() { return Err("Finish setup first".into()); }
    let side=anchor(&app,"bubble",true).map_err(|e|e.to_string())?;
    let panel=app.get_webview_window("bubble").ok_or("Bubble missing")?;
    panel.show().map_err(|e|e.to_string())?;
    Ok(side)
}
#[tauri::command]
fn hide_companion_panels(app: tauri::AppHandle) {
    for label in ["composer","bubble","options"] {if let Some(w)=app.get_webview_window(label){let _=w.hide();}}
}
#[tauri::command]
fn hide_bubble(app: tauri::AppHandle) {
    if let Some(w)=app.get_webview_window("bubble"){let _=w.hide();}
}

#[tauri::command]
fn open_onboarding(app:tauri::AppHandle,step:Option<String>)->Result<(),String>{
    let w=app.get_webview_window("onboarding").ok_or("Setup window unavailable")?;
    SETUP_ACTIVE.store(true, Ordering::SeqCst);
    let _ = app.emit("avatar-stop", ());
    for label in ["main", "options", "composer", "bubble"] { if let Some(p)=app.get_webview_window(label) { let _=p.hide(); } }
    let _=w.center();
    let _=w.set_ignore_cursor_events(false);
    let _=w.emit("nookling-onboarding-opened", step.filter(|s|s=="local"));
    w.show().map_err(|_|"Could not open Setup")?;
    w.set_focus().map_err(|_|"Could not focus Setup".into())
}
#[tauri::command]
fn finish_onboarding(app:tauri::AppHandle)->Result<(),String>{
    std::fs::write(data_folder(&app)?.join("onboarding.done"),b"2").map_err(|_|"Could not save setup state")?;
    SETUP_ACTIVE.store(false, Ordering::SeqCst);
    if let Some(w)=app.get_webview_window("onboarding"){let _=w.hide();}
    restore(&app);
    Ok(())
}
#[tauri::command]
fn cancel_onboarding(app:tauri::AppHandle)->Result<(),String>{
    // Reopening setup on an already configured app may be cancelled, but never
    // write a completion marker on an unfinished first launch.
    if data_folder(&app)?.join("onboarding.done").is_file() {
        SETUP_ACTIVE.store(false, Ordering::SeqCst);
        if let Some(w)=app.get_webview_window("onboarding"){let _=w.hide();}
        restore(&app);
    } else { app.exit(0); }
    Ok(())
}
#[tauri::command]
fn onboarding_active()->bool{ setup_active() }
fn main() {
    if updates::forward_installed(){return;}
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _| { if args.iter().any(|arg|arg=="--setup") { let _=open_onboarding(app.clone(),None); } else { restore(app); } }))
        .invoke_handler(tauri::generate_handler![
            open_onboarding, finish_onboarding, cancel_onboarding, onboarding_active, edition::get_edition, edition::set_edition, licensing::license_status, licensing::activate_license, licensing::redeem_license, licensing::refresh_license, licensing::remove_license, memory::memory_status, memory::set_memory_enabled, memory::clear_memory, memory::memory_entries, backup::create_backup, backup::list_backups, backup::restore_backup, backup::import_backup, backup::open_backup_folder, diagnostics::developer_memory, desktop_cursor, toggle_composer, show_bubble, hide_bubble, hide_companion_panels, ai::avatar_chat, ai::cancel_avatar_chat, shortcuts::get_shortcuts, shortcuts::save_shortcuts,
            local_ai::local_model_status, local_ai::configure_local_model, local_ai::download_local_model, chatgpt::chatgpt_status, chatgpt::connect_chatgpt, custom_ai::get_ai_profiles, custom_ai::save_ai_profile, custom_ai::select_ai_profile, custom_ai::remove_ai_profile, custom_ai::test_ai_profile,
            open_options,
            desktop_passthrough,
            desktop_ready,
            desktop_save_position,
            speech::synthesize_speech,
            speech::cancel_speech, updates::update_status, updates::set_auto_updates, updates::check_updates, updates::apply_update
        ])
        .setup(|app| {
            licensing::initialize(app.handle());
            updates::initialize(app.handle());
            shortcuts::start(app.handle().clone());
            let window = app
                .get_webview_window("main")
                .ok_or("Avatar window is missing")?;
            place_window(&window)?;
            let needs_setup=std::env::var_os("NOOKLING_SKIP_ONBOARDING").is_none() && (std::env::args().any(|arg|arg=="--setup") || data_folder(app.handle()).map(|p|!p.join("onboarding.done").exists()).unwrap_or(true));
            SETUP_ACTIVE.store(needs_setup, Ordering::SeqCst);
            if needs_setup { open_onboarding(app.handle().clone(),None)?; }
            else if AVATAR_READY.load(Ordering::SeqCst) { restore(app.handle()); }
            let show = MenuItem::with_id(app, "show", "Show avatar", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Nookling AI", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;
            TrayIconBuilder::new()
                .icon(
                    app.default_window_icon()
                        .ok_or("Avatar icon is missing")?
                        .clone(),
                )
                .tooltip("Nookling AI · double-click to restore")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => restore(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if matches!(
                        event,
                        TrayIconEvent::DoubleClick {
                            button: MouseButton::Left,
                            ..
                        } | TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        }
                    ) {
                        restore(tray.app_handle());
                    }
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "main" {
                // Native dropdowns, browser sign-in and file dialogs may move focus.
                // Do not hide the options window until the user explicitly closes it.
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    if window.label()=="onboarding" && setup_active() { let _=cancel_onboarding(window.app_handle().clone()); }
                    else { let _ = window.hide(); }
                }
                return;
            }
            if let WindowEvent::Destroyed = event {
                window.app_handle().exit(0);
            }
            if matches!(event, WindowEvent::Moved(_) | WindowEvent::Resized(_)) { for label in ["composer","bubble"] { if let Some(w)=window.app_handle().get_webview_window(label) { if w.is_visible().unwrap_or(false) { let _=anchor(window.app_handle(),label,false); } } } }
            if let WindowEvent::CloseRequested { .. } = event {
                if let Some(webview) = window.app_handle().get_webview_window(window.label()) {
                    let _ = desktop_save_position(webview);
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("Could not start Nookling AI desktop")
        .run(|_, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                speech::shutdown();
                local_ai::stop();
            }
        });
}


