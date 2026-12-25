use std::sync::Mutex;
use sysinfo::{Components, Networks, Pid, System};
use tauri::{Manager, State};
use tauri_plugin_shell::process::CommandEvent;
use tauri_plugin_shell::ShellExt;
use netstat2::{get_sockets_info, AddressFamilyFlags, ProtocolFlags, ProtocolSocketInfo};
use winreg::enums::*;
use winreg::RegKey;

struct AppState {
    sys: Mutex<Option<System>>,
    components: Mutex<Option<Components>>,
    sidecar_data: Mutex<serde_json::Value>,
    net_prev: Mutex<Option<(u64, u64, std::time::Instant)>>,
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
    let cpu_temp = sidecar
    .get("cpu_temp")
    .cloned()
    .unwrap_or(serde_json::Value::Null);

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

#[tauri::command]
fn relaunch_app_as_admin(app: tauri::AppHandle) -> Result<bool, String> {
    use std::process::Command;

    let exe_path = std::env::current_exe()
        .map_err(|e| format!("Не удалось определить путь приложения: {}", e))?;

    let exe = exe_path.to_string_lossy().replace('\'', "''");

    let working_dir = if cfg!(debug_assertions) {
        exe_path
            .parent()
            .and_then(|p| p.parent())
            .and_then(|p| p.parent())
            .map(|p| p.to_path_buf())
            .unwrap_or_else(|| std::env::current_dir().unwrap_or_default())
    } else {
        exe_path
            .parent()
            .map(|p| p.to_path_buf())
            .unwrap_or_default()
    };

    let dir = working_dir.to_string_lossy().replace('\'', "''");

    // PID старого экземпляра передаём новому через аргумент запуска.
    let parent_pid = std::process::id();

    let marker = std::env::temp_dir()
        .join(format!("kitzuro_admin_ready_{}.flag", parent_pid));

    // Удаляем возможный остаток от предыдущего запуска.
    let _ = std::fs::remove_file(&marker);

    let script = format!(
        r#"
        $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
        $principal = New-Object Security.Principal.WindowsPrincipal($identity)

        if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {{
            exit 2
        }}

        try {{
            Start-Process -FilePath '{0}' `
                -WorkingDirectory '{1}' `
                -ArgumentList '--kitzuro-parent-pid={2}' `
                -Verb RunAs `
                -ErrorAction Stop

            exit 0
        }}
        catch {{
            Write-Error $_
            exit 1
        }}
        "#,
        exe,
        dir,
        parent_pid
    );

    let output = Command::new("powershell.exe")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            &script,
        ])
        .output()
        .map_err(|e| format!("Не удалось запустить PowerShell: {}", e))?;

    match output.status.code() {
        Some(0) => {
            println!("[Kitzuro] Waiting for elevated interface...");

            let app_handle = app.clone();

            std::thread::spawn(move || {
                let start = std::time::Instant::now();
                let timeout = std::time::Duration::from_secs(30);

                while start.elapsed() < timeout {
                    if marker.exists() {
                        let _ = std::fs::remove_file(&marker);

                        println!("[Kitzuro] Elevated interface is ready.");

                        if cfg!(debug_assertions) {
                            // В dev не завершаем процесс:
                            // он нужен Tauri CLI для работы Vite.
                            if let Some(main) =
                                app_handle.get_webview_window("main")
                            {
                                let _ = main.hide();
                            }
                        } else {
                            // В собранной версии закрываем старый экземпляр.
                            app_handle.exit(0);
                        }

                        return;
                    }

                    std::thread::sleep(
                        std::time::Duration::from_millis(200)
                    );
                }

                eprintln!(
                    "[Kitzuro] Elevated interface did not become ready. \
                     Keeping the original instance open."
                );
            });

            Ok(true)
        }

        Some(2) => Ok(false),

        _ => {
            let error = String::from_utf8_lossy(&output.stderr);

            Err(if error.trim().is_empty() {
                "Не удалось получить права администратора. Возможно, запрос UAC был отменён.".into()
            } else {
                error.trim().to_string()
            })
        }
    }
}


#[tauri::command]
fn is_running_as_admin() -> bool {
    use std::process::Command;

    let output = Command::new("powershell.exe")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            "$identity = [Security.Principal.WindowsIdentity]::GetCurrent(); \
             $principal = New-Object Security.Principal.WindowsPrincipal($identity); \
             if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { exit 0 } else { exit 1 }"
        ])
        .output();

    match output {
        Ok(result) => result.status.success(),
        Err(error) => {
            eprintln!("[Kitzuro] Admin check failed: {}", error);
            false
        }
    }
}

#[tauri::command]
fn confirm_elevated_ready() -> Result<(), String> {
    // Обычный экземпляр не должен отправлять сигнал.
    if !is_running_as_admin() {
        return Ok(());
    }

    let parent_pid = std::env::args()
        .find_map(|arg| {
            arg.strip_prefix("--kitzuro-parent-pid=")
                .and_then(|value| value.parse::<u32>().ok())
        });

    let Some(parent_pid) = parent_pid else {
        return Ok(());
    };

    let marker = std::env::temp_dir()
        .join(format!("kitzuro_admin_ready_{}.flag", parent_pid));

    std::fs::write(marker, "ready")
        .map_err(|e| format!("Не удалось подтвердить запуск: {}", e))?;

    println!("[Kitzuro] Elevated interface ready signal sent.");

    Ok(())
}

#[tauri::command]
fn get_network_stats(state: State<AppState>) -> serde_json::Value {
    use std::net::{SocketAddr, TcpStream};
    use std::time::{Duration, Instant};

    let ping_ms: Option<u32> = {
        let addr: SocketAddr = "1.1.1.1:443".parse().unwrap();
        let start = Instant::now();
        match TcpStream::connect_timeout(&addr, Duration::from_millis(2000)) {
            Ok(_) => Some(start.elapsed().as_millis() as u32),
            Err(_) => None,
        }
    };

    let mut networks = Networks::new_with_refreshed_list()
        .expect("Failed to init Networks");
    networks.refresh(true);

    let mut total_rx: u64 = 0;
    let mut total_tx: u64 = 0;
    for (_name, data) in networks.iter() {
        total_rx += data.total_received();
        total_tx += data.total_transmitted();
    }

    let mut prev_guard = state.net_prev.lock().unwrap();
    let (down_mbps, up_mbps) = if let Some((prev_rx, prev_tx, prev_time)) = *prev_guard {
        let elapsed = prev_time.elapsed().as_secs_f64();
        if elapsed > 0.1 {
            let down = ((total_rx.saturating_sub(prev_rx)) as f64 * 8.0) / (elapsed * 1_000_000.0);
            let up = ((total_tx.saturating_sub(prev_tx)) as f64 * 8.0) / (elapsed * 1_000_000.0);
            (down, up)
        } else {
            (0.0, 0.0)
        }
    } else {
        (0.0, 0.0)
    };
    *prev_guard = Some((total_rx, total_tx, std::time::Instant::now()));

    serde_json::json!({
        "ping_ms": ping_ms,
        "down_mbps": down_mbps,
        "up_mbps": up_mbps,
    })
}

#[tauri::command]
fn get_network_processes() -> serde_json::Value {
    use std::collections::HashMap;

    let af_flags = AddressFamilyFlags::IPV4 | AddressFamilyFlags::IPV6;
    let proto_flags = ProtocolFlags::TCP | ProtocolFlags::UDP;

    let sockets = match get_sockets_info(af_flags, proto_flags) {
        Ok(s) => s,
        Err(_) => return serde_json::json!([]),
    };

    let mut pid_map: HashMap<u32, (u32, Vec<String>)> = HashMap::new();
    for si in sockets {
        let proto = match &si.protocol_socket_info {
            ProtocolSocketInfo::Tcp(_) => "TCP",
            ProtocolSocketInfo::Udp(_) => "UDP",
        };
        for pid in si.associated_pids {
            if pid == 0 {
                continue;
            }
            let entry = pid_map.entry(pid).or_insert((0, Vec::new()));
            entry.0 += 1;
            if !entry.1.contains(&proto.to_string()) {
                entry.1.push(proto.to_string());
            }
        }
    }

    let mut sys = System::new_all().expect("System init failed");
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);

    let mut result: Vec<serde_json::Value> = Vec::new();
    for (pid, (count, protos)) in pid_map {
        let name = sys
            .process(Pid::from_u32(pid))
            .map(|p| p.name().to_string_lossy().to_string())
            .unwrap_or_else(|| format!("PID {}", pid));

        if name.contains("System")
            || name.contains("Idle")
            || name.contains("Registry")
            || name.contains("Memory Compression")
        {
            continue;
        }

        result.push(serde_json::json!({
            "pid": pid,
            "name": name,
            "sockets": count,
            "protocols": protos,
        }));
    }

    result.sort_by(|a, b| {
        let ca = a.get("sockets").and_then(|v| v.as_u64()).unwrap_or(0);
        let cb = b.get("sockets").and_then(|v| v.as_u64()).unwrap_or(0);
        cb.cmp(&ca)
    });

    serde_json::json!(result)
}

#[tauri::command]
fn get_top_processes(state: State<AppState>) -> serde_json::Value {
    let mut sys_guard = state.sys.lock().unwrap();

    if sys_guard.is_none() {
        let mut sys = System::new_all().expect("System init failed");
        sys.refresh_all();
        *sys_guard = Some(sys);
    }

    let sys = sys_guard.as_mut().unwrap();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);

    let mut procs: Vec<(u32, String, f32, u64)> = Vec::new();
    for (pid, proc_) in sys.processes() {
        let name = proc_.name().to_string_lossy().to_string();
        let cpu = proc_.cpu_usage();
        let mem = proc_.memory();
        procs.push((pid.as_u32(), name, cpu, mem));
    }

    procs.sort_by(|a, b| b.2.partial_cmp(&a.2).unwrap_or(std::cmp::Ordering::Equal));
    procs.truncate(6);

    let result: Vec<serde_json::Value> = procs
        .into_iter()
        .map(|(pid, name, cpu, mem)| {
            serde_json::json!({
                "pid": pid,
                "name": name,
                "cpu": cpu,
                "mem_mb": (mem as f64) / 1024.0,
            })
        })
        .collect();

    serde_json::json!(result)
}

#[tauri::command]
fn kill_process(pid: u32) -> Result<(), String> {
    let mut sys = System::new_all().expect("System init failed");
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);

    let proc_ = sys.process(Pid::from_u32(pid)).ok_or("Процесс не найден")?;
    let name = proc_.name().to_string_lossy().to_string();

    if name.contains("System")
        || name.contains("Idle")
        || name.contains("Registry")
        || name.contains("Memory Compression")
        || name.contains("csrss")
        || name.contains("wininit")
        || name.contains("services")
        || name.contains("lsass")
        || name.contains("smss")
    {
        return Err("Системный процесс — нельзя завершить".into());
    }

    if !proc_.kill() {
    return Err("Не удалось завершить процесс".into());
}

Ok(())
}

#[tauri::command]
fn get_device_specs(state: State<AppState>) -> serde_json::Value {
    let device_name = System::host_name().unwrap_or("Unknown".to_string());


    let ram_gb = {
        let sys_guard = state.sys.lock().unwrap();
        if let Some(sys) = sys_guard.as_ref() {
            let total = sys.total_memory() as f64 / 1024.0 / 1024.0 / 1024.0;
            format!("{:.1} ГБ", total)
        } else {
            "—".into()
        }
    };

    let device_id = RegKey::predef(HKEY_LOCAL_MACHINE)
        .open_subkey("SOFTWARE\\Microsoft\\Cryptography")
        .and_then(|k| k.get_value::<String, _>("MachineGuid"))
        .unwrap_or_else(|_| "—".into());

    let product_id = RegKey::predef(HKEY_LOCAL_MACHINE)
        .open_subkey("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion")
        .and_then(|k| k.get_value::<String, _>("ProductId"))
        .unwrap_or_else(|_| "—".into());

    let system_type = if cfg!(target_pointer_width = "64") {
        "64-разрядная операционная система, процессор x64"
    } else {
        "32-разрядная операционная система"
    };

    let sidecar = state.sidecar_data.lock().unwrap();
    let cpu = sidecar
        .get("cpu_name")
        .and_then(|v| v.as_str())
        .unwrap_or("—")
        .to_string();

    serde_json::json!({
        "device_name": device_name,
        "cpu": cpu,
        "ram": ram_gb,
        "device_id": device_id,
        "product_id": product_id,
        "system_type": system_type,
    })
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
    "cpu_temp": null,
    "gpu_temp": null,
    "cpu_load": null,
    "gpu_load": null,
    "ram_load": null,
    "disk_temp": null,
    "cpu_name": "",
    "gpu_name": "",
    "motherboard_name": "",
    "disks": []
})),
                net_prev: Mutex::new(None),
            });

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

            
let sidecar = app
    .shell()
    .sidecar("kitzuro-sidecar")
    .map_err(|e| std::io::Error::other(e.to_string()))?;

let (mut rx, mut child) = sidecar
    .spawn()
    .map_err(|e| std::io::Error::other(e.to_string()))?;

let app_handle = app.handle().clone();

tauri::async_runtime::spawn(async move {
    let mut interval = tokio::time::interval(
        std::time::Duration::from_secs(2)
    );

    // Не отправляем запрос немедленно до запуска обработчика событий.
    interval.tick().await;

    loop {
        tokio::select! {
            _ = interval.tick() => {
                if let Err(error) = child.write(b"\n") {
                    eprintln!(
                        "[Kitzuro Sidecar] stdin write error: {}",
                        error
                    );
                    break;
                }
            }

            event = rx.recv() => {
                match event {
                    Some(CommandEvent::Stdout(line)) => {
                        let text = String::from_utf8_lossy(&line);

                        match serde_json::from_str::<serde_json::Value>(
                            text.trim()
                        ) {
                            Ok(json) => {
                                // Не заменяем последний снимок объектом ошибки.
                                if json.get("error").is_some() {
                                    eprintln!(
                                        "[Kitzuro Sidecar] {}",
                                        json
                                    );
                                    continue;
                                }

                                let state = app_handle.state::<AppState>();

                                if let Ok(mut data) =
                                    state.sidecar_data.lock()
                                {
                                    *data = json;
                                }
                            }

                            Err(error) => {
                                eprintln!(
                                    "[Kitzuro Sidecar] Invalid JSON: {} | {}",
                                    error,
                                    text
                                );
                            }
                        }
                    }

                    Some(CommandEvent::Stderr(line)) => {
                        let text = String::from_utf8_lossy(&line);

                        eprintln!(
                            "[Kitzuro Sidecar] {}",
                            text.trim()
                        );
                    }

                    Some(CommandEvent::Terminated(payload)) => {
                        eprintln!(
                            "[Kitzuro Sidecar] Process terminated: {:?}",
                            payload
                        );
                        break;
                    }

                    Some(_) => {
                        // Другие события пока не используются.
                    }

                    None => {
                        eprintln!(
                            "[Kitzuro Sidecar] Event channel closed."
                        );
                        break;
                    }
                }
            }
        }
    }

    eprintln!("[Kitzuro Sidecar] IPC loop stopped.");
});


            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
    get_system_stats,
    get_hardware_stats,
    save_hardware_txt,
    relaunch_app_as_admin,
    is_running_as_admin,
    confirm_elevated_ready,
    get_network_stats,
    get_network_processes,
    get_top_processes,
    kill_process,
    get_device_specs
])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}