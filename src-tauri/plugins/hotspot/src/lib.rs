//! Hotspot help (ARCHITECTURE §5.5). On Android the Kotlin plugin starts a
//! LocalOnlyHotspot (no internet, no mobile data) and holds the multicast lock that
//! mDNS needs. Other platforms only open settings or show a guide.
use tauri::plugin::{Builder, TauriPlugin};
use tauri::Runtime;

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("hotspot")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("com.qudraty.hotspot", "HotspotPlugin")?;
            Ok(())
        })
        .build()
}
