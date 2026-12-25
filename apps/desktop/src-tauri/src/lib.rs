// Self-contained Tauri v2 Windows desktop app for Nexus (by P K Pranav).
// Automatically starts the bundled Next.js standalone server + embedded PGlite PostgreSQL
// inside the app process lifecycle — zero terminal or Node.js installation required.

use std::fs::File;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, TrayIconBuilder, TrayIconEvent},
    Manager, RunEvent,
};

struct EmbeddedServer {
    child: Option<Child>,
}

/// Strips Windows extended-length verbatim path prefixes (`\\?\` / `\\?\UNC\`).
/// Tauri's `resource_dir()` returns `\\?\C:\...` on Windows, which makes Node.js v24's
/// `fs.realpathSync` crash with `EISDIR: illegal operation on a directory, lstat 'C:'`.
fn strip_verbatim_prefix(path: &Path) -> PathBuf {
    let s = path.to_string_lossy();
    if let Some(rest) = s.strip_prefix(r"\\?\UNC\") {
        PathBuf::from(format!(r"\\{rest}"))
    } else if let Some(rest) = s.strip_prefix(r"\\?\") {
        PathBuf::from(rest)
    } else {
        path.to_path_buf()
    }
}

fn find_free_port(preferred: u16) -> u16 {
    for p in preferred..(preferred + 25) {
        if TcpListener::bind(("127.0.0.1", p)).is_ok() {
            return p;
        }
    }
    preferred
}

fn probe_nexus_health(port: u16) -> bool {
    let Ok(addr) = format!("127.0.0.1:{port}").parse() else {
        return false;
    };
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(350)) else {
        return false;
    };
    let _ = stream.set_read_timeout(Some(Duration::from_millis(600)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(350)));
    let req = format!(
        "GET /api/health HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n"
    );
    if stream.write_all(req.as_bytes()).is_err() {
        return false;
    }
    let mut buf = String::new();
    let _ = stream.read_to_string(&mut buf);
    buf.contains("200") && buf.contains("nexus-web")
}

fn locate_bundle_paths(app: &tauri::AppHandle) -> Option<(PathBuf, PathBuf, PathBuf)> {
    let raw_res_dir = app.path().resource_dir().ok()?;
    let res_dir = strip_verbatim_prefix(&raw_res_dir);
    let candidates = [res_dir.join("resources"), res_dir];
    for base in candidates {
        let node_bin = strip_verbatim_prefix(&base.join("node.exe"));
        let server_dir = strip_verbatim_prefix(&base.join("server"));
        let entry = strip_verbatim_prefix(&server_dir.join("apps").join("web").join("server.js"));
        if node_bin.exists() && entry.exists() {
            return Some((node_bin, server_dir, entry));
        }
        let flat_entry = strip_verbatim_prefix(&server_dir.join("server.js"));
        if node_bin.exists() && flat_entry.exists() {
            return Some((node_bin, server_dir, flat_entry));
        }
    }
    None
}

fn app_data_root(app: &tauri::AppHandle) -> PathBuf {
    let raw = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from(".nexus-data"))
        .join("data");
    strip_verbatim_prefix(&raw)
}

fn spawn_embedded_server(app: &tauri::AppHandle) -> (Option<Child>, u16, Option<String>) {
    // Reuse an already-running Nexus server on port 3000 so extensions and desktop share state
    if probe_nexus_health(3000) {
        return (None, 3000, None);
    }

    let Some((node_bin, server_dir, entry_js)) = locate_bundle_paths(app) else {
        return (
            None,
            3000,
            Some("Embedded server files were not found inside the application bundle.".to_string()),
        );
    };

    let port = if TcpListener::bind(("127.0.0.1", 3000)).is_ok() {
        3000
    } else {
        find_free_port(3001)
    };

    let data_dir = app_data_root(app);
    let _ = std::fs::create_dir_all(&data_dir);
    let migrations_dir = strip_verbatim_prefix(&server_dir.join("database").join("migrations"));
    let log_path = data_dir.join("server.log");

    if let Ok(mut hdr) = File::create(&log_path) {
        let _ = writeln!(
            hdr,
            "[nexus-desktop] starting node={} entry={} cwd={} port={} data_dir={} migrations_dir={}",
            node_bin.display(),
            entry_js.display(),
            server_dir.display(),
            port,
            data_dir.display(),
            migrations_dir.display(),
        );
    }

    let stdout_cfg = File::options()
        .append(true)
        .create(true)
        .open(&log_path)
        .map(Stdio::from)
        .unwrap_or_else(|_| Stdio::null());
    let stderr_cfg = File::options()
        .append(true)
        .create(true)
        .open(&log_path)
        .map(Stdio::from)
        .unwrap_or_else(|_| Stdio::null());

    let mut cmd = Command::new(&node_bin);
    cmd.arg(&entry_js)
        .current_dir(&server_dir)
        .env("NODE_ENV", "production")
        .env("HOSTNAME", "127.0.0.1")
        .env("PORT", port.to_string())
        .env("NEXUS_DATA_DIR", data_dir.to_string_lossy().to_string())
        .env(
            "NEXUS_MIGRATIONS_DIR",
            migrations_dir.to_string_lossy().to_string(),
        )
        .stdin(Stdio::null())
        .stdout(stdout_cfg)
        .stderr(stderr_cfg);

    // Prevent console window flash on Windows
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW

    match cmd.spawn() {
        Ok(child) => (Some(child), port, None),
        Err(err) => (
            None,
            port,
            Some(format!("Failed to start embedded runtime: {err}")),
        ),
    }
}

fn push_ui_status(app: &tauri::AppHandle, msg: &str, is_error: bool) {
    if let Some(win) = app.get_webview_window("main") {
        let json_msg = serde_json::to_string(msg).unwrap_or_else(|_| "\"\"".to_string());
        let _ = win.eval(&format!(
            "window.__NEXUS_SET_STATUS__ && window.__NEXUS_SET_STATUS__({json_msg}, {is_error});"
        ));
    }
}

fn navigate_when_ready(
    app: tauri::AppHandle,
    port: u16,
    initial_error: Option<String>,
    log_path: PathBuf,
) {
    std::thread::spawn(move || {
        if let Some(err) = initial_error {
            std::thread::sleep(Duration::from_millis(300));
            push_ui_status(&app, &err, true);
            return;
        }

        let target_url = format!("http://127.0.0.1:{port}");
        let start = Instant::now();
        while start.elapsed() < Duration::from_secs(60) {
            if probe_nexus_health(port) {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.eval(&format!("window.location.replace('{target_url}');"));
                }
                return;
            }
            // Detect early process exit so we don't spin for 60 seconds
            if let Some(state) = app.try_state::<Mutex<EmbeddedServer>>() {
                if let Ok(mut guard) = state.lock() {
                    if let Some(child) = guard.child.as_mut() {
                        if let Ok(Some(status)) = child.try_wait() {
                            push_ui_status(
                                &app,
                                &format!(
                                    "Embedded server exited early ({status}). Log: {}",
                                    log_path.display()
                                ),
                                true,
                            );
                            return;
                        }
                    }
                }
            }
            std::thread::sleep(Duration::from_millis(300));
        }

        push_ui_status(
            &app,
            &format!(
                "Timed out waiting for embedded server on port {port}. Check log: {}",
                log_path.display()
            ),
            true,
        );
    });
}

fn stop_embedded_server(app: &tauri::AppHandle) {
    if let Some(state) = app.try_state::<Mutex<EmbeddedServer>>() {
        if let Ok(mut guard) = state.lock() {
            if let Some(mut child) = guard.child.take() {
                let _ = child.kill();
                let _ = child.wait();
            }
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.unminimize();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let log_path = app_data_root(app.handle()).join("server.log");
            let (child, port, initial_error) = spawn_embedded_server(app.handle());
            app.manage(Mutex::new(EmbeddedServer { child }));

            let show_item = MenuItem::with_id(app, "show", "Open Nexus", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Nexus")
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        ..
                    } = event
                    {
                        if let Some(win) = tray.app_handle().get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                })
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "quit" => {
                        stop_embedded_server(app);
                        app.exit(0);
                    }
                    "show" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                    _ => {}
                });

            if let Some(icon) = app.default_window_icon() {
                builder = builder.icon(icon.clone());
            }
            let _tray = builder.build(app)?;

            navigate_when_ready(app.handle().clone(), port, initial_error, log_path);

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("failed to build Nexus desktop application");

    app.run(|handle, event| {
        if matches!(event, RunEvent::ExitRequested { .. } | RunEvent::Exit) {
            stop_embedded_server(handle);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::strip_verbatim_prefix;
    use std::path::Path;

    #[test]
    fn strips_windows_verbatim_prefixes() {
        assert_eq!(
            strip_verbatim_prefix(Path::new(r"\\?\C:\Users\P K PRANAV\AppData\Local\Nexus")),
            Path::new(r"C:\Users\P K PRANAV\AppData\Local\Nexus")
        );
        assert_eq!(
            strip_verbatim_prefix(Path::new(r"\\?\UNC\server\share\nexus")),
            Path::new(r"\\server\share\nexus")
        );
        assert_eq!(
            strip_verbatim_prefix(Path::new(r"C:\Users\Normal\Nexus")),
            Path::new(r"C:\Users\Normal\Nexus")
        );
    }
}
