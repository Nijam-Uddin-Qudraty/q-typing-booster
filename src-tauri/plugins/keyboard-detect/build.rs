// Commands are answered by the Kotlin plugin (ARCHITECTURE §6).
const COMMANDS: &[&str] = &["status", "bluetooth"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .ios_path("ios")
        .build();
}
