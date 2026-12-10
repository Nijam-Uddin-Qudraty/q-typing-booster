// Commands are answered by the Kotlin plugin (ARCHITECTURE §5.5).
// Android: start, stop, lock, unlock, hosting. iOS: browse, unbrowse, publish, unpublish (Bonjour).
const COMMANDS: &[&str] = &[
    "start", "stop", "lock", "unlock", "hosting", "browse", "unbrowse", "publish", "unpublish",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .ios_path("ios")
        .build();
}
