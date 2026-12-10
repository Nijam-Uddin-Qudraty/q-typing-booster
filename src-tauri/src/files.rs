// Small helpers for the web side: saving a file the user picked, and opening system settings.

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
    open_uri(uri)
}

#[cfg(windows)]
fn open_uri(uri: &str) -> Result<(), String> {
    std::process::Command::new("explorer")
        .arg(uri)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[cfg(not(windows))]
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
