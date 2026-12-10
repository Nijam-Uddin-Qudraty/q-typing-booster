// Small helpers for the web side: saving a file the user picked, opening system settings,
// and opening the download page when a new version is out.

/// Writes a results CSV or a backup (.qtb) to a path the user chose in the save dialog.
#[tauri::command]
pub fn save_text_file(path: String, contents: String) -> Result<(), String> {
    if !allowed_extension(&path) {
        return Err("Only .csv and .qtb files can be saved".into());
    }
    std::fs::write(&path, contents).map_err(|e| e.to_string())
}

fn allowed_extension(path: &str) -> bool {
    let lower = path.to_lowercase();
    lower.ends_with(".csv") || lower.ends_with(".qtb")
}

/// Opens a Windows settings page: "hotspot" (Mobile hotspot) or "network" (network status).
#[tauri::command]
pub fn open_system_settings(page: String) -> Result<(), String> {
    let uri = match page.as_str() {
        "hotspot" => "ms-settings:network-mobilehotspot",
        "network" => "ms-settings:network-status",
        _ => return Err("Unknown settings page".into()),
    };
    if !cfg!(windows) {
        return Err("Not supported on this system".into());
    }
    open_uri(uri)
}

/// The only web page the app opens: the newest release (ARCHITECTURE §8.5).
const DOWNLOAD_PAGE: &str = "https://github.com/Nijam-Uddin-Qudraty/q-typing-booster/releases/latest";

/// Opens the download page of the newest version in the normal web browser (desktop only).
#[tauri::command]
pub fn open_download_page() -> Result<(), String> {
    open_uri(DOWNLOAD_PAGE)
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn open_uri(uri: &str) -> Result<(), String> {
    let program = if cfg!(windows) {
        "explorer"
    } else if cfg!(target_os = "macos") {
        "open"
    } else {
        "xdg-open"
    };
    std::process::Command::new(program)
        .arg(uri)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[cfg(any(target_os = "android", target_os = "ios"))]
fn open_uri(_uri: &str) -> Result<(), String> {
    Err("Not supported on this system".into())
}

#[cfg(test)]
mod tests {
    use super::allowed_extension;

    #[test]
    fn only_csv_and_qtb_files() {
        assert!(allowed_extension(r"C:\Users\me\results.csv"));
        assert!(allowed_extension("/home/me/backup.QTB"));
        assert!(!allowed_extension(r"C:\Windows\system.ini"));
        assert!(!allowed_extension("notes.csv.exe"));
    }
}
