use std::sync::Mutex;
use sysinfo::{Components, System};
use tauri::{Manager, State};
use tauri_plugin_shell::process::CommandEvent;
use tauri_plugin_shell::ShellExt;

struct AppState {
    sys: Mutex<Option<System>>,
    components: Mutex<Option<Components>>,
    sidecar_data: Mutex<serde_json::Value>,
}

#[tauri::command]
fn get_system_stats(state: State<AppState>) -> serde_json::Value {
    let mut sys_guard = state.sys.lock().unwrap();
    let mut comp_guard = state.components.lock().unwrap();

    if sys_guard.is_none() {
        let mut sys = System::new_all().expect("System init failed");
        sys.refresh_all();
        *sys_guard = Some(sys);
    }
    if comp_guard.is_none() {
        let comps = Components::new_with_refreshed_list()
            .expect("Components init failed");
        *comp_guard = Some(comps);
    }

    let sys = sys_guard.as_mut().unwrap();
    let components = comp_guard.as_mut().unwrap();

    sys.refresh_cpu_usage();
    sys.refresh_memory();
    components.refresh(true);

    let cpu_usage = sys.global_cpu_usage();
    let total_mem = sys.total_memory() as f64;
    let used_mem = sys.used_memory() as f64;
    let ram_used = if total_mem > 0.0 { used_mem / total_mem * 100.0 } else { 0.0 };
    let ram_total_gb = total_mem / 1024.0 / 1024.0 / 1024.0;

    let sidecar = state.sidecar_data.lock().unwrap();
    let cpu_temp = sidecar.get("cpu_temp").and_then(|v| v.as_f64()).unwrap_or(0.0);

    serde_json::json!({
        "cpu_temp": cpu_temp,
        "cpu_usage": cpu_usage,
        "ram_usage": ram_used,
        "ram_total_gb": ram_total_gb,
    })
}

#[tauri::command]
fn get_hardware_stats(state: State<AppState>) -> serde_json::Value {
    state.sidecar_data.lock().unwrap().clone()
}

#[tauri::command]
fn save_hardware_txt(content: String) -> Result<String, String> {
    use std::fs;
    use std::path::PathBuf;

    let base_dir = dirs_next::document_dir()
        .or_else(|| std::env::current_exe().ok().and_then(|p| p.parent().map(|p| p.to_path_buf())))
        .unwrap_or_else(|| PathBuf::from("."));

    let path = base_dir.join("kitzuro-hardware.txt");
    fs::write(&path, content).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            app.manage(AppState {
                sys: Mutex::new(None),
                components: Mutex::new(None),
                sidecar_data: Mutex::new(serde_json::json!({
                    "cpu_temp": 0,
                    "gpu_temp": 0,
                    "gpu_load": 0,
                    "disk_temp": 0,
                    "cpu_name": "",
                    "gpu_name": "",
                    "motherboard_name": "",
                    "disks": []
                })),
            });

            // --- ЛОГИКА ЗАСТАВКИ (SPLASH) ---
            let app_handle_splash = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_secs(2)).await;
                if let Some(splash) = app_handle_splash.get_webview_window("splash") {
                    let _ = splash.close();
                }
                if let Some(main) = app_handle_splash.get_webview_window("main") {
                    let _ = main.show();
                    let _ = main.set_focus();
                }
            });
            // --- КОНЕЦ ЛОГИКИ ЗАСТАВКИ ---

            let sidecar = app.shell().sidecar("kitzuro-sidecar").unwrap();
            let (mut rx, mut child) = sidecar.spawn().expect("Failed to spawn sidecar");

            let app_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                loop {
                    let _ = child.write(b"\n");

                    if let Some(CommandEvent::Stdout(line)) = rx.recv().await {
                        let text = String::from_utf8_lossy(&line);
                        if let Ok(json) = serde_json::from_str::<serde_json::Value>(&text) {
                            let state = app_handle.state::<AppState>();
                            *state.sidecar_data.lock().unwrap() = json;
                        }
                    }

                    tokio::time::sleep(std::time::Duration::from_secs(2)).await;
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_system_stats,
            get_hardware_stats,
            save_hardware_txt
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}