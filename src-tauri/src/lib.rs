// The Rust side is the "pipe" (ARCHITECTURE.md). Phase 0 only opens the window;
// the local race server, discovery and keyboard checks arrive in later phases.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running Q Typing Booster");
}
