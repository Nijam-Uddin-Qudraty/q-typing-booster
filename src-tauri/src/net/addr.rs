// Choosing the address to show on the Join panel (ARCHITECTURE §5.2).
use std::net::Ipv4Addr;

use serde::Serialize;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LocalAddr {
    pub name: String,
    pub ip: String,
    /// "hotspot", "ethernet", "wifi" or "other".
    pub kind: &'static str,
    #[serde(skip)]
    pub broadcast: Option<Ipv4Addr>,
}

const VIRTUAL: [&str; 8] = [
    "vethernet",
    "virtualbox",
    "vmware",
    "wsl",
    "docker",
    "hyper-v",
    "vbox",
    "loopback",
];

/// 10/8, 172.16/12 and 192.168/16.
pub fn is_private(ip: Ipv4Addr) -> bool {
    let o = ip.octets();
    o[0] == 10 || (o[0] == 172 && (16..=31).contains(&o[1])) || (o[0] == 192 && o[1] == 168)
}

fn kind_of(name: &str, ip: Ipv4Addr) -> &'static str {
    let n = name.to_lowercase();
    let o = ip.octets();
    let hotspot_ip = o[0] == 192 && o[1] == 168 && (o[2] == 137 || o[2] == 43);
    if hotspot_ip || n.contains("ap0") || n.contains("swlan") || n.contains("local area connection*") {
        "hotspot"
    } else if n.contains("ethernet") || n.starts_with("eth") || n.starts_with("enp") || n.starts_with("eno") {
        "ethernet"
    } else if n.contains("wi-fi") || n.contains("wifi") || n.contains("wlan") || n.contains("wireless") || n.starts_with("wl") {
        "wifi"
    } else {
        "other"
    }
}

fn rank(kind: &str) -> u8 {
    match kind {
        "hotspot" => 0,
        "ethernet" => 1,
        "wifi" => 2,
        _ => 3,
    }
}

/// Keeps private, non-virtual IPv4 addresses, best first: hotspot, Ethernet, Wi-Fi, others.
pub fn choose(list: Vec<(String, Ipv4Addr, Option<Ipv4Addr>)>) -> Vec<LocalAddr> {
    let mut out: Vec<LocalAddr> = list
        .into_iter()
        .filter(|(name, ip, _)| {
            let n = name.to_lowercase();
            let o = ip.octets();
            !ip.is_loopback()
                && is_private(*ip)
                && !VIRTUAL.iter().any(|v| n.contains(v))
                && !(o[0] == 192 && o[1] == 168 && o[2] == 56)
        })
        .map(|(name, ip, broadcast)| LocalAddr {
            kind: kind_of(&name, ip),
            ip: ip.to_string(),
            name,
            broadcast,
        })
        .collect();
    out.sort_by_key(|a| rank(a.kind));
    out.dedup_by(|a, b| a.ip == b.ip);
    out
}

/// This device's usable addresses, best first.
pub fn local_addresses() -> Vec<LocalAddr> {
    let list = if_addrs::get_if_addrs()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|iface| {
            let name = iface.name.clone();
            match iface.addr {
                if_addrs::IfAddr::V4(v4) => Some((name, v4.ip, v4.broadcast)),
                _ => None,
            }
        })
        .collect();
    choose(list)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ip(s: &str) -> Ipv4Addr {
        s.parse().unwrap()
    }

    #[test]
    fn private_ranges() {
        assert!(is_private(ip("10.1.2.3")));
        assert!(is_private(ip("172.16.0.1")));
        assert!(is_private(ip("172.31.255.1")));
        assert!(!is_private(ip("172.32.0.1")));
        assert!(is_private(ip("192.168.1.25")));
        assert!(!is_private(ip("8.8.8.8")));
    }

    #[test]
    fn skips_virtual_and_public_and_prefers_hotspot_then_ethernet_then_wifi() {
        let list = vec![
            ("Wi-Fi".to_string(), ip("192.168.1.25"), None),
            ("vEthernet (WSL)".to_string(), ip("172.20.0.1"), None),
            ("VirtualBox Host-Only".to_string(), ip("192.168.56.1"), None),
            ("Ethernet".to_string(), ip("10.0.0.5"), None),
            ("Local Area Connection* 10".to_string(), ip("192.168.137.1"), None),
            ("Loopback Pseudo-Interface 1".to_string(), ip("127.0.0.1"), None),
            ("Public".to_string(), ip("203.0.113.9"), None),
        ];
        let out = choose(list);
        let ips: Vec<&str> = out.iter().map(|a| a.ip.as_str()).collect();
        assert_eq!(ips, vec!["192.168.137.1", "10.0.0.5", "192.168.1.25"]);
        assert_eq!(out[0].kind, "hotspot");
        assert_eq!(out[1].kind, "ethernet");
        assert_eq!(out[2].kind, "wifi");
    }

    #[test]
    fn skips_the_virtualbox_range_even_with_a_plain_name() {
        let out = choose(vec![("eth1".to_string(), ip("192.168.56.10"), None)]);
        assert!(out.is_empty());
    }
}
