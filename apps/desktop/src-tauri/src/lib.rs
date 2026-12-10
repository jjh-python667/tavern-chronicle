use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{mpsc, Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{Manager, RunEvent};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

struct ServerState {
    url: Mutex<Result<String, String>>,
    lan_enabled: Mutex<bool>,
    child: Mutex<Option<Child>>,
}

#[tauri::command]
fn get_server_url(state: tauri::State<ServerState>) -> Result<String, String> {
    state.url.lock().unwrap().clone()
}

#[tauri::command]
fn get_lan_mode(state: tauri::State<ServerState>) -> bool {
    *state.lan_enabled.lock().unwrap()
}

#[tauri::command]
fn set_lan_mode(
    app: tauri::AppHandle,
    state: tauri::State<ServerState>,
    enabled: bool,
) -> Result<String, String> {
    {
        let mut guard = state.child.lock().unwrap();
        if let Some(mut old_child) = guard.take() {
            let _ = old_child.kill();
            let _ = old_child.wait();
        }
    }

    let spawn_res = if enabled {
        // Prefer deterministic 3456 port for LAN bookmarking, fallback to OS ephemeral port if busy
        spawn_local_server(&app, "0.0.0.0", "3456")
            .or_else(|_| spawn_local_server(&app, "0.0.0.0", "0"))
    } else {
        spawn_local_server(&app, "127.0.0.1", "0")
    };

    match spawn_res {
        Ok((new_url, new_child)) => {
            *state.url.lock().unwrap() = Ok(new_url.clone());
            *state.lan_enabled.lock().unwrap() = enabled;
            *state.child.lock().unwrap() = Some(new_child);
            Ok(new_url)
        }
        Err(err) => {
            if enabled {
                if let Ok((fallback_url, fallback_child)) = spawn_local_server(&app, "127.0.0.1", "0") {
                    *state.url.lock().unwrap() = Ok(fallback_url);
                    *state.lan_enabled.lock().unwrap() = false;
                    *state.child.lock().unwrap() = Some(fallback_child);
                    return Err(format!("切换局域网监听失败，已自动恢复单机模式: {}", err));
                }
            }
            *state.url.lock().unwrap() = Err(err.clone());
            *state.lan_enabled.lock().unwrap() = false;
            Err(err)
        }
    }
}

fn resolve_node_binary(app: &tauri::AppHandle) -> PathBuf {
    #[cfg(windows)]
    let bin_names = [
        "tavern-node.exe",
        "tavern-node-x86_64-pc-windows-msvc.exe",
        "node.exe",
    ];
    #[cfg(not(windows))]
    let bin_names = ["tavern-node", "node"];

    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            for name in bin_names {
                let cand = dir.join(name);
                if cand.exists() {
                    return cand;
                }
            }
        }
    }
    if let Ok(res_dir) = app.path().resource_dir() {
        for name in bin_names {
            let cand = res_dir.join("binaries").join(name);
            if cand.exists() {
                return cand;
            }
        }
    }
    PathBuf::from("node")
}

fn resolve_server_entry(app: &tauri::AppHandle) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir.join("server").join("server.mjs"));
        candidates.push(res_dir.join("resources").join("server").join("server.mjs"));
        candidates.push(res_dir.join("server").join("index.js"));
        candidates.push(res_dir.join("dist").join("index.js"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("resources").join("server").join("server.mjs"));
            candidates.push(dir.join("server").join("server.mjs"));
            candidates.push(dir.join("server").join("index.js"));
        }
    }
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    candidates.push(
        manifest_dir
            .join("..")
            .join("..")
            .join("server")
            .join("dist")
            .join("index.js"),
    );
    candidates.into_iter().find(|p| p.exists())
}

fn resolve_static_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir.join("web"));
        candidates.push(res_dir.join("resources").join("web"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("resources").join("web"));
            candidates.push(dir.join("web"));
        }
    }
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    candidates.push(manifest_dir.join("..").join("..").join("web").join("dist"));
    candidates
        .into_iter()
        .find(|p| p.join("index.html").exists())
}

fn spawn_local_server(
    app: &tauri::AppHandle,
    host: &str,
    port: &str,
) -> Result<(String, Child), String> {
    let entry = resolve_server_entry(app)
        .ok_or_else(|| "找不到后端入口 (server.mjs 或 apps/server/dist/index.js)".to_string())?;
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("tavern-chronicle"));
    let _ = std::fs::create_dir_all(&data_dir);

    let node_bin = resolve_node_binary(app);
    let mut cmd = Command::new(&node_bin);
    cmd.arg(&entry)
        .env("HOST", host)
        .env("PORT", port)
        .env("DATA_DIR", data_dir)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    if let Some(static_dir) = resolve_static_dir(app) {
        cmd.env("STATIC_DIR", static_dir);
    } else if host == "0.0.0.0" {
        return Err("未找到前端构建产物 apps/web/dist，局域网浏览器将无法打开页面；请先运行 pnpm build".to_string());
    }

    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("无法启动本地 Node 服务（请确认已安装 Node.js）: {}", e))?;

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "无法读取本地服务 stdout 管道".to_string())?;
    let stderr = child.stderr.take();

    let stderr_tail: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
    if let Some(err_pipe) = stderr {
        let stderr_buf = Arc::clone(&stderr_tail);
        std::thread::spawn(move || {
            let reader = BufReader::new(err_pipe);
            for line in reader.lines().map_while(Result::ok) {
                let mut guard = stderr_buf.lock().unwrap();
                if guard.len() >= 12 {
                    guard.remove(0);
                }
                guard.push(line);
            }
        });
    }

    let (tx, rx) = mpsc::channel::<String>();
    std::thread::spawn(move || {
        let reader = BufReader::new(stdout);
        let mut sent = false;
        for line in reader.lines().map_while(Result::ok) {
            if !sent {
                if let Some(rest) = line.strip_prefix("TAVERN_SERVER_READY ") {
                    if let Ok(val) = serde_json::from_str::<serde_json::Value>(rest) {
                        if let Some(url) = val.get("url").and_then(|u| u.as_str()) {
                            let _ = tx.send(url.to_string());
                            sent = true;
                        }
                    }
                }
            }
        }
    });

    let deadline = Instant::now() + Duration::from_secs(6);
    loop {
        if let Ok(url) = rx.recv_timeout(Duration::from_millis(80)) {
            return Ok((url, child));
        }
        if let Ok(Some(status)) = child.try_wait() {
            let tail = stderr_tail.lock().unwrap().join(" | ");
            return Err(format!("本地后端服务提前退出 ({}): {}", status, tail));
        }
        if Instant::now() >= deadline {
            let _ = child.kill();
            let _ = child.wait();
            let tail = stderr_tail.lock().unwrap().join(" | ");
            return Err(format!("本地后端服务启动超时（6s 未就绪）{}", tail));
        }
    }
}

pub fn run() {
    let app = tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_server_url,
            get_lan_mode,
            set_lan_mode
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            match spawn_local_server(&handle, "127.0.0.1", "0") {
                Ok((url, child)) => {
                    app.manage(ServerState {
                        url: Mutex::new(Ok(url)),
                        lan_enabled: Mutex::new(false),
                        child: Mutex::new(Some(child)),
                    });
                }
                Err(err) => {
                    eprintln!("[tavern-desktop] {}", err);
                    app.manage(ServerState {
                        url: Mutex::new(Err(err)),
                        lan_enabled: Mutex::new(false),
                        child: Mutex::new(None),
                    });
                }
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Tavern Chronicle Tauri application");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            if let Some(state) = app_handle.try_state::<ServerState>() {
                let mut guard = state.child.lock().unwrap();
                if let Some(mut child) = guard.take() {
                    let _ = child.kill();
                    let _ = child.wait();
                }
            }
        }
    });
}
