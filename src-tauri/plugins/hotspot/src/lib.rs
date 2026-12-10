//! Hotspot help (ARCHITECTURE §5.5). On Android the Kotlin plugin starts a
//! LocalOnlyHotspot (no internet, no mobile data) and holds the multicast lock that
//! mDNS needs. Other platforms only open settings or show a guide.
use tauri::plugin::{Builder, TauriPlugin};
use tauri::Runtime;

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_hotspot);

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("hotspot")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("com.qudraty.hotspot", "HotspotPlugin")?;
            #[cfg(target_os = "ios")]
            _api.register_ios_plugin(init_plugin_hotspot)?;
            Ok(())
        })
        .build()
}
