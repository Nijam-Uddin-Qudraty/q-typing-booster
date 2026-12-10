// The local race server (ARCHITECTURE §5.1). It serves the web app to browsers, answers
// /api/info and relays WebSocket text frames to the RoomHost running in the WebView.
pub mod addr;
pub mod discovery;

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::State;
use axum::http::{header, StatusCode, Uri};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tokio::sync::{mpsc, oneshot};

pub const PROTOCOL: u32 = 1;
pub const FIRST_PORT: u16 = 7420;
pub const LAST_PORT: u16 = 7430;
pub const MAX_CONNECTIONS: usize = 41;
pub const MAX_MESSAGE_BYTES: usize = 64 * 1024;
pub const MAX_MESSAGES_PER_SECOND: u32 = 50;

/// What /api/info, mDNS and the UDP beacon tell other devices about the room.
#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RoomInfo {
    pub room_name: String,
    pub host_name: String,
    pub players: u32,
    pub max_players: u32,
    pub state: String,
    pub app_version: String,
}

enum Out {
    Text(String),
    Close,
}

type Conns = Arc<Mutex<HashMap<String, mpsc::UnboundedSender<Out>>>>;

#[derive(Clone)]
struct Ctx {
    app: AppHandle,
    conns: Conns,
    info: Arc<RwLock<RoomInfo>>,
    next_id: Arc<AtomicU64>,
}

struct Running {
    conns: Conns,
    info: Arc<RwLock<RoomInfo>>,
    shutdown: Option<oneshot::Sender<()>>,
    announcer: discovery::Announcer,
}

#[derive(Default)]
pub struct NetState(Mutex<Option<Running>>);

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ConnEvent {
    conn_id: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct MsgEvent {
    conn_id: String,
    text: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Started {
    port: u16,
    addresses: Vec<addr::LocalAddr>,
}

/// At most `max` messages per second; extra messages are dropped.
pub struct RateLimiter {
    max: u32,
    window_start: Instant,
    count: u32,
}

impl RateLimiter {
    pub fn new(max: u32, now: Instant) -> Self {
        Self { max, window_start: now, count: 0 }
    }

    pub fn allow(&mut self, now: Instant) -> bool {
        if now.duration_since(self.window_start) >= Duration::from_secs(1) {
            self.window_start = now;
            self.count = 0;
        }
        self.count += 1;
        self.count <= self.max
    }
}

fn stop_running(state: &NetState) {
    let running = state.0.lock().ok().and_then(|mut g| g.take());
    if let Some(mut r) = running {
        if let Some(tx) = r.shutdown.take() {
            let _ = tx.send(());
        }
        // Dropping the senders ends every socket task.
        if let Ok(mut c) = r.conns.lock() {
            c.clear();
        }
        r.announcer.stop();
    }
}

/// Opens the room: binds port 7420 (or 7421–7430), starts announcing it and returns the addresses.
#[tauri::command]
pub async fn net_start(
    app: AppHandle,
    state: tauri::State<'_, NetState>,
    info: RoomInfo,
) -> Result<Started, String> {
    stop_running(&state);
    let mut bound = None;
    for port in FIRST_PORT..=LAST_PORT {
        if let Ok(listener) = tokio::net::TcpListener::bind(("0.0.0.0", port)).await {
            bound = Some((listener, port));
            break;
        }
    }
    let (listener, port) = bound.ok_or_else(|| "PORT_BUSY".to_string())?;
    let conns: Conns = Arc::default();
    let info = Arc::new(RwLock::new(info));
    let ctx = Ctx {
        app,
        conns: conns.clone(),
        info: info.clone(),
        next_id: Arc::new(AtomicU64::new(0)),
    };
    let router = Router::new()
        .route("/api/info", get(api_info))
        .route("/ws", get(ws_upgrade))
        .fallback(static_file)
        .with_state(ctx);
    let (tx, rx) = oneshot::channel::<()>();
    tauri::async_runtime::spawn(async move {
        let _ = axum::serve(listener, router)
            .with_graceful_shutdown(async {
                let _ = rx.await;
            })
            .await;
    });
    let addresses = addr::local_addresses();
    let announcer = discovery::Announcer::start(info.clone(), port, &addresses);
    if let Ok(mut g) = state.0.lock() {
        *g = Some(Running {
            conns,
            info,
            shutdown: Some(tx),
            announcer,
        });
    }
    Ok(Started { port, addresses })
}

#[tauri::command]
pub fn net_stop(state: tauri::State<'_, NetState>) {
    stop_running(&state);
}

fn send_out(state: &NetState, conn_id: Option<&str>, out: impl Fn() -> Out) {
    let Ok(g) = state.0.lock() else { return };
    let Some(r) = g.as_ref() else { return };
    let Ok(conns) = r.conns.lock() else { return };
    match conn_id {
        Some(id) => {
            if let Some(tx) = conns.get(id) {
                let _ = tx.send(out());
            }
        }
        None => {
            for tx in conns.values() {
                let _ = tx.send(out());
            }
        }
    }
}

#[tauri::command]
pub fn net_send(state: tauri::State<'_, NetState>, conn_id: String, text: String) {
    send_out(&state, Some(&conn_id), || Out::Text(text.clone()));
}

#[tauri::command]
pub fn net_broadcast(state: tauri::State<'_, NetState>, text: String) {
    send_out(&state, None, || Out::Text(text.clone()));
}

#[tauri::command]
pub fn net_close(state: tauri::State<'_, NetState>, conn_id: String) {
    send_out(&state, Some(&conn_id), || Out::Close);
}

#[tauri::command]
pub fn net_update_info(state: tauri::State<'_, NetState>, info: RoomInfo) {
    let Ok(mut g) = state.0.lock() else { return };
    let Some(r) = g.as_mut() else { return };
    if let Ok(mut i) = r.info.write() {
        *i = info.clone();
    }
    r.announcer.refresh(&info);
}

#[tauri::command]
pub fn net_addresses() -> Vec<addr::LocalAddr> {
    addr::local_addresses()
}

async fn api_info(State(ctx): State<Ctx>) -> Response {
    let info: RoomInfo = ctx.info.read().map(|g| (*g).clone()).unwrap_or_default();
    let body = serde_json::json!({
        "app": "qtb",
        "protocol": PROTOCOL,
        "appVersion": info.app_version,
        "roomName": info.room_name,
        "hostName": info.host_name,
        "players": info.players,
        "maxPlayers": info.max_players,
        "state": info.state,
    });
    (
        [
            (header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
            (header::CACHE_CONTROL, "no-store"),
        ],
        Json(body),
    )
        .into_response()
}

/// Serves the bundled web app, so browsers can join at http://<ip>:7420.
async fn static_file(State(ctx): State<Ctx>, uri: Uri) -> Response {
    let mut path = uri.path().to_string();
    if path.ends_with('/') {
        path.push_str("index.html");
    }
    match ctx.app.asset_resolver().get(path) {
        Some(asset) => {
            let mime = asset.mime_type().to_string();
            ([(header::CONTENT_TYPE, mime)], asset.bytes).into_response()
        }
        None => (StatusCode::NOT_FOUND, "Not found").into_response(),
    }
}

async fn ws_upgrade(State(ctx): State<Ctx>, ws: WebSocketUpgrade) -> Response {
    let open = ctx.conns.lock().map(|c| c.len()).unwrap_or(0);
    if open >= MAX_CONNECTIONS {
        return (StatusCode::SERVICE_UNAVAILABLE, "The room is full").into_response();
    }
    ws.max_message_size(MAX_MESSAGE_BYTES)
        .max_frame_size(MAX_MESSAGE_BYTES)
        .on_upgrade(move |socket| handle_socket(ctx, socket))
}

async fn handle_socket(ctx: Ctx, mut socket: WebSocket) {
    let id = format!("c{}", ctx.next_id.fetch_add(1, Ordering::Relaxed) + 1);
    let (tx, mut rx) = mpsc::unbounded_channel::<Out>();
    if let Ok(mut c) = ctx.conns.lock() {
        c.insert(id.clone(), tx);
    }
    let _ = ctx.app.emit("net://open", ConnEvent { conn_id: id.clone() });
    let mut limiter = RateLimiter::new(MAX_MESSAGES_PER_SECOND, Instant::now());
    loop {
        tokio::select! {
            incoming = socket.recv() => match incoming {
                Some(Ok(Message::Text(text))) => {
                    if limiter.allow(Instant::now()) {
                        let event = MsgEvent { conn_id: id.clone(), text: text.as_str().to_owned() };
                        let _ = ctx.app.emit("net://msg", event);
                    }
                }
                Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                Some(Ok(_)) => {}
            },
            outgoing = rx.recv() => match outgoing {
                Some(Out::Text(text)) => {
                    if socket.send(Message::Text(text.into())).await.is_err() {
                        break;
                    }
                }
                Some(Out::Close) | None => {
                    let _ = socket.send(Message::Close(None)).await;
                    break;
                }
            },
        }
    }
    if let Ok(mut c) = ctx.conns.lock() {
        c.remove(&id);
    }
    let _ = ctx.app.emit("net://close", ConnEvent { conn_id: id });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rate_limiter_drops_extra_messages_then_recovers() {
        let start = Instant::now();
        let mut l = RateLimiter::new(MAX_MESSAGES_PER_SECOND, start);
        for _ in 0..50 {
            assert!(l.allow(start));
        }
        assert!(!l.allow(start + Duration::from_millis(500)));
        assert!(l.allow(start + Duration::from_millis(1000)));
    }

    #[test]
    fn room_info_uses_camel_case_names() {
        let info = RoomInfo {
            room_name: "Class 5".into(),
            host_name: "Mina".into(),
            players: 3,
            max_players: 8,
            state: "lobby".into(),
            app_version: "0.4.0".into(),
        };
        let json = serde_json::to_string(&info).unwrap();
        assert!(json.contains("\"roomName\":\"Class 5\""));
        assert!(json.contains("\"maxPlayers\":8"));
        let back: RoomInfo = serde_json::from_str(&json).unwrap();
        assert_eq!(back, info);
    }
}
