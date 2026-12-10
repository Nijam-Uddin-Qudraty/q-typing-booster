import Foundation
import SwiftRs
import Tauri
import UIKit
import WebKit

/// iOS room discovery with Bonjour (ARCHITECTURE §5.3). Raw multicast needs an Apple
/// entitlement, so the Rust mDNS code cannot run here. iPhones cannot make hotspots.
final class Bonjour: NSObject, NetServiceBrowserDelegate, NetServiceDelegate {
    private static let type = "_qtb._tcp."
    private var browser: NetServiceBrowser?
    private var services: [NetService] = []
    private var published: NetService?
    private(set) var found: [String: [String: Any]] = [:]

    func startBrowsing() {
        if browser != nil { return }
        let b = NetServiceBrowser()
        b.delegate = self
        b.searchForServices(ofType: Bonjour.type, inDomain: "local.")
        browser = b
    }

    func stopBrowsing() {
        browser?.stop()
        browser = nil
        services.forEach { $0.stop() }
        services.removeAll()
        found.removeAll()
    }

    func netServiceBrowser(_ browser: NetServiceBrowser, didFind service: NetService, moreComing: Bool) {
        service.delegate = self
        services.append(service)
        service.resolve(withTimeout: 5)
    }

    func netServiceBrowser(_ browser: NetServiceBrowser, didRemove service: NetService, moreComing: Bool) {
        found.removeValue(forKey: service.name)
        services.removeAll { $0 == service }
    }

    func netServiceDidResolveAddress(_ sender: NetService) {
        guard let ip = Bonjour.firstIPv4(sender.addresses ?? []) else { return }
        var txt: [String: String] = [:]
        if let data = sender.txtRecordData() {
            for (key, value) in NetService.dictionary(fromTXTRecord: data) {
                txt[key] = String(data: value, encoding: .utf8) ?? ""
            }
        }
        found[sender.name] = [
            "ip": ip,
            "port": sender.port,
            "room": txt["room"] ?? sender.name,
            "host": txt["host"] ?? "",
            "players": Int(txt["players"] ?? "") ?? 0,
            "max": Int(txt["max"] ?? "") ?? 0,
            "proto": Int(txt["proto"] ?? "") ?? 0,
        ]
    }

    private static func firstIPv4(_ addresses: [Data]) -> String? {
        for data in addresses {
            let ip: String? = data.withUnsafeBytes { (raw: UnsafeRawBufferPointer) -> String? in
                guard let base = raw.baseAddress, raw.count >= MemoryLayout<sockaddr>.size else { return nil }
                let sa = base.assumingMemoryBound(to: sockaddr.self)
                guard sa.pointee.sa_family == sa_family_t(AF_INET) else { return nil }
                var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
                guard getnameinfo(sa, socklen_t(raw.count), &host, socklen_t(host.count), nil, 0, NI_NUMERICHOST) == 0 else {
                    return nil
                }
                return String(cString: host)
            }
            if let ip = ip { return ip }
        }
        return nil
    }

    func publish(name: String, port: Int, txt: [String: String]) {
        unpublish()
        let service = NetService(domain: "local.", type: Bonjour.type, name: name, port: Int32(port))
        service.setTXTRecord(NetService.data(fromTXTRecord: txt.mapValues { Data($0.utf8) }))
        service.publish()
        published = service
    }

    func unpublish() {
        published?.stop()
        published = nil
    }
}

class PublishArgs: Decodable {
    let name: String
    let port: Int
    let txt: [String: String]?
}

class HotspotPlugin: Plugin {
    private let bonjour = Bonjour()

    /// Starts looking (once) and returns the rooms found so far.
    @objc public func browse(_ invoke: Invoke) throws {
        DispatchQueue.main.async {
            self.bonjour.startBrowsing()
            invoke.resolve(["rooms": Array(self.bonjour.found.values)])
        }
    }

    @objc public func unbrowse(_ invoke: Invoke) throws {
        DispatchQueue.main.async {
            self.bonjour.stopBrowsing()
            invoke.resolve()
        }
    }

    /// Announces a hosted room so other devices see it in their list.
    @objc public func publish(_ invoke: Invoke) throws {
        let args = try invoke.parseArgs(PublishArgs.self)
        DispatchQueue.main.async {
            self.bonjour.publish(name: args.name, port: args.port, txt: args.txt ?? [:])
            invoke.resolve()
        }
    }

    @objc public func unpublish(_ invoke: Invoke) throws {
        DispatchQueue.main.async {
            self.bonjour.unpublish()
            invoke.resolve()
        }
    }
}

@_cdecl("init_plugin_hotspot")
func initPlugin() -> Plugin {
    return HotspotPlugin()
}
