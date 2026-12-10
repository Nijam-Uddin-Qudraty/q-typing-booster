// The Rust side is the "pipe" (ARCHITECTURE.md): it opens the window, runs the local race
// server and finds rooms on the network. All game rules stay in TypeScript (RoomHost).

mod files;
mod net;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_keyboard_detect::init())
        .plugin(tauri_plugin_hotspot::init());
    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_barcode_scanner::init());
    builder
        .manage(net::NetState::default())
        .manage(net::discovery::Discovery::default())
        .invoke_handler(tauri::generate_handler![
            net::net_start,
            net::net_stop,
            net::net_send,
            net::net_broadcast,
            net::net_close,
            net::net_update_info,
            net::net_addresses,
            net::discovery::discovery_list,
            net::discovery::discovery_stop,
            files::save_text_file,
            files::open_system_settings,
            files::open_download_page,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Q Typing Booster");
}
