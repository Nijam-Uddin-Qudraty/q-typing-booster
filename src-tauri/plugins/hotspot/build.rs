// Commands are answered by the Kotlin plugin (ARCHITECTURE §5.5).
const COMMANDS: &[&str] = &["start", "stop", "lock", "unlock"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS).android_path("android").build();
}
