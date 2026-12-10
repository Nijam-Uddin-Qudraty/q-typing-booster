//! Keyboard detection (ARCHITECTURE §6). On Android the Kotlin plugin answers
//! `status` and `bluetooth`. Desktop apps always have a keyboard, so nothing runs there.
use tauri::plugin::{Builder, TauriPlugin};
use tauri::Runtime;

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_keyboard_detect);

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("keyboard-detect")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("com.qudraty.keyboarddetect", "KeyboardDetectPlugin")?;
            #[cfg(target_os = "ios")]
            _api.register_ios_plugin(init_plugin_keyboard_detect)?;
            Ok(())
        })
        .build()
}
