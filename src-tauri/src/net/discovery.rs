// Finding rooms (ARCHITECTURE §5.3): mDNS `_qtb._tcp.local.` plus a UDP beacon on port 7421.
// The host announces; joiners browse. Entries are merged by IP and port.
use std::collections::HashMap;
use std::net::{IpAddr, Ipv4Addr, UdpSocket};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};

use mdns_sd::{ServiceDaemon, ServiceEvent, ServiceInfo};
use serde::{Deserialize, Serialize};

use super::addr::LocalAddr;
use super::{RoomInfo, PROTOCOL};

pub const SERVICE: &str = "_qtb._tcp.local.";
pub const BEACON_PORT: u16 = 7421;
const BEACON_TTL: Duration = Duration::from_secs(5);

// ---------- host side ----------

pub struct Announcer {
    stop: Arc<AtomicBool>,
    mdns: Option<ServiceDaemon>,
    fullname: Option<String>,
    port: u16,
    ips: Vec<IpAddr>,
    instance: String,
    host: String,
    last: Option<RoomInfo>,
}

impl Announcer {
    pub fn start(info: Arc<RwLock<RoomInfo>>, port: u16, addrs: &[LocalAddr]) -> Self {
        let ips: Vec<IpAddr> = addrs.iter().filter_map(|a| a.ip.parse().ok()).collect();
        let broadcasts: Vec<Ipv4Addr> = addrs.iter().filter_map(|a| a.broadcast).collect();
        let suffix = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.subsec_nanos() % 1_000_000)
            .unwrap_or(0);
        let current = info.read().map(|g| (*g).clone()).unwrap_or_default();
        let stop = Arc::new(AtomicBool::new(false));
        let mut me = Self {
            stop: stop.clone(),
            mdns: ServiceDaemon::new().ok(),
            fullname: None,
            port,
            ips,
            instance: format!("qtb-{suffix}"),
            host: format!("qtb-{suffix}.local."),
            last: None,
        };
        me.refresh(&current);
        std::thread::spawn(move || beacon_loop(info, port, broadcasts, stop));
        me
    }

    /// Re-announces when the room name or player count changes.
    pub fn refresh(&mut self, info: &RoomInfo) {
        if self.last.as_ref() == Some(info) {
            return;
        }
        self.last = Some(info.clone());
        let Some(daemon) = &self.mdns else { return };
        if self.ips.is_empty() {
            return;
        }
        let props = [
            ("room", info.room_name.clone()),
            ("host", info.host_name.clone()),
            ("players", info.players.to_string()),
            ("max", info.max_players.to_string()),
            ("proto", PROTOCOL.to_string()),
        ];
        if let Ok(service) =
            ServiceInfo::new(SERVICE, &self.instance, &self.host, &self.ips[..], self.port, &props[..])
        {
            self.fullname = Some(service.get_fullname().to_string());
            let _ = daemon.register(service);
        }
    }

    pub fn stop(&mut self) {
        self.stop.store(true, Ordering::Relaxed);
        if let Some(daemon) = self.mdns.take() {
            if let Some(name) = &self.fullname {
                let _ = daemon.unregister(name);
            }
            let _ = daemon.shutdown();
        }
    }
}

fn beacon_message(info: &RoomInfo, port: u16) -> String {
    serde_json::json!({
        "app": "qtb",
        "proto": PROTOCOL,
        "room": info.room_name,
        "host": info.host_name,
        "players": info.players,
        "max": info.max_players,
        "port": port,
    })
    .to_string()
}

fn beacon_loop(info: Arc<RwLock<RoomInfo>>, port: u16, broadcasts: Vec<Ipv4Addr>, stop: Arc<AtomicBool>) {
    let Ok(sock) = UdpSocket::bind(("0.0.0.0", 0)) else { return };
    let _ = sock.set_broadcast(true);
    while !stop.load(Ordering::Relaxed) {
        let current = info.read().map(|g| (*g).clone()).unwrap_or_default();
        let msg = beacon_message(&current, port);
        let _ = sock.send_to(msg.as_bytes(), (Ipv4Addr::BROADCAST, BEACON_PORT));
        for b in &broadcasts {
            let _ = sock.send_to(msg.as_bytes(), (*b, BEACON_PORT));
        }
        std::thread::sleep(Duration::from_secs(1));
    }
}

// ---------- joiner side ----------

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FoundRoom {
    pub ip: String,
    pub port: u16,
    pub room: String,
    pub host: String,
    pub players: u32,
    pub max: u32,
    pub proto: u32,
}

struct Seen {
    room: FoundRoom,
    /// Set for mDNS entries: they stay until mDNS says the room is gone.
    mdns_name: Option<String>,
    at: Instant,
}

#[derive(Default)]
struct Browse {
    started: bool,
    stop: Option<Arc<AtomicBool>>,
    daemon: Option<ServiceDaemon>,
    rooms: HashMap<String, Seen>,
}

#[derive(Default)]
pub struct Discovery(Arc<Mutex<Browse>>);

#[derive(Deserialize)]
struct Beacon {
    app: String,
    #[serde(default)]
    proto: u32,
    #[serde(default)]
    room: String,
    #[serde(default)]
    host: String,
    #[serde(default)]
    players: u32,
    #[serde(default)]
    max: u32,
    port: u16,
}

/// Reads a UDP beacon. Anything that is not from Q Typing Booster is ignored.
pub fn parse_beacon(bytes: &[u8], from: IpAddr) -> Option<FoundRoom> {
    let b: Beacon = serde_json::from_slice(bytes).ok()?;
    if b.app != "qtb" || b.port == 0 {
        return None;
    }
    let IpAddr::V4(ip) = from else { return None };
    Some(FoundRoom {
        ip: ip.to_string(),
        port: b.port,
        room: b.room.chars().take(40).collect(),
        host: b.host.chars().take(20).collect(),
        players: b.players,
        max: b.max,
        proto: b.proto,
    })
}

fn key(room: &FoundRoom) -> String {
    format!("{}:{}", room.ip, room.port)
}

fn start_browsing(shared: &Arc<Mutex<Browse>>) {
    let stop = Arc::new(AtomicBool::new(false));
    let daemon = ServiceDaemon::new().ok();

    if let Some(d) = &daemon {
        if let Ok(rx) = d.browse(SERVICE) {
            let rooms = shared.clone();
            std::thread::spawn(move || {
                while let Ok(event) = rx.recv() {
                    match event {
                        ServiceEvent::ServiceResolved(svc) => {
                            let prop = |k: &str| svc.get_property_val_str(k).unwrap_or("").to_string();
                            let num = |k: &str| prop(k).parse::<u32>().unwrap_or(0);
                            let Ok(mut b) = rooms.lock() else { break };
                            for ip in svc.get_addresses_v4() {
                                let room = FoundRoom {
                                    ip: ip.to_string(),
                                    port: svc.get_port(),
                                    room: prop("room").chars().take(40).collect(),
                                    host: prop("host").chars().take(20).collect(),
                                    players: num("players"),
                                    max: num("max"),
                                    proto: num("proto"),
                                };
                                let seen = Seen {
                                    mdns_name: Some(svc.get_fullname().to_string()),
                                    room,
                                    at: Instant::now(),
                                };
                                b.rooms.insert(key(&seen.room), seen);
                            }
                        }
                        ServiceEvent::ServiceRemoved(_, fullname) => {
                            if let Ok(mut b) = rooms.lock() {
                                b.rooms.retain(|_, s| s.mdns_name.as_deref() != Some(fullname.as_str()));
                            }
                        }
                        _ => {}
                    }
                }
            });
        }
    }

    let rooms = shared.clone();
    let stop_udp = stop.clone();
    std::thread::spawn(move || {
        let Ok(sock) = UdpSocket::bind(("0.0.0.0", BEACON_PORT)) else { return };
        let _ = sock.set_read_timeout(Some(Duration::from_secs(1)));
        let mut buf = [0u8; 2048];
        while !stop_udp.load(Ordering::Relaxed) {
            if let Ok((n, from)) = sock.recv_from(&mut buf) {
                if let Some(room) = parse_beacon(&buf[..n], from.ip()) {
                    if let Ok(mut b) = rooms.lock() {
                        let k = key(&room);
                        let mdns_name = b.rooms.get(&k).and_then(|s| s.mdns_name.clone());
                        b.rooms.insert(k, Seen { room, mdns_name, at: Instant::now() });
                    }
                }
            }
        }
    });

    if let Ok(mut b) = shared.lock() {
        b.started = true;
        b.stop = Some(stop);
        b.daemon = daemon;
    }
}

/// Rooms found on the network. The first call starts looking.
#[tauri::command]
pub fn discovery_list(state: tauri::State<'_, Discovery>) -> Vec<FoundRoom> {
    let started = state.0.lock().map(|b| b.started).unwrap_or(true);
    if !started {
        start_browsing(&state.0);
    }
    let Ok(mut b) = state.0.lock() else { return Vec::new() };
    let now = Instant::now();
    b.rooms
        .retain(|_, s| s.mdns_name.is_some() || now.duration_since(s.at) < BEACON_TTL);
    let mut list: Vec<FoundRoom> = b.rooms.values().map(|s| s.room.clone()).collect();
    list.sort_by(|a, b| a.room.cmp(&b.room).then(a.ip.cmp(&b.ip)));
    list
}

#[tauri::command]
pub fn discovery_stop(state: tauri::State<'_, Discovery>) {
    let Ok(mut b) = state.0.lock() else { return };
    if let Some(stop) = b.stop.take() {
        stop.store(true, Ordering::Relaxed);
    }
    if let Some(d) = b.daemon.take() {
        let _ = d.shutdown();
    }
    b.started = false;
    b.rooms.clear();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_a_beacon_and_ignores_other_apps() {
        let from: IpAddr = "192.168.1.25".parse().unwrap();
        let info = RoomInfo {
            room_name: "Class 5".into(),
            host_name: "Mina".into(),
            players: 3,
            max_players: 8,
            state: "lobby".into(),
            app_version: "0.4.0".into(),
        };
        let msg = beacon_message(&info, 7420);
        let room = parse_beacon(msg.as_bytes(), from).unwrap();
        assert_eq!(room.ip, "192.168.1.25");
        assert_eq!(room.port, 7420);
        assert_eq!(room.room, "Class 5");
        assert_eq!(room.players, 3);
        assert_eq!(room.proto, PROTOCOL);
        assert!(parse_beacon(br#"{"app":"other","port":7420}"#, from).is_none());
        assert!(parse_beacon(b"not json", from).is_none());
    }
}
