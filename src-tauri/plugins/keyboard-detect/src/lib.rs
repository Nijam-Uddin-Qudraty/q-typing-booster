//! Keyboard detection (ARCHITECTURE §6). On Android the Kotlin plugin answers
//! `status` and `bluetooth`. Desktop apps always have a keyboard, so nothing runs there.
use tauri::plugin::{Builder, TauriPlugin};
use tauri::Runtime;

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("keyboard-detect")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("com.qudraty.keyboarddetect", "KeyboardDetectPlugin")?;
            Ok(())
        })
        .build()
}
