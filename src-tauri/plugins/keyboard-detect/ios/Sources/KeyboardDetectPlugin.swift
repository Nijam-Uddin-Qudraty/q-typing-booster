import GameController
import SwiftRs
import Tauri
import UIKit
import WebKit

/// Is a physical keyboard connected? (ARCHITECTURE §6: GameController, iOS 14+.)
/// iOS cannot tell USB from Bluetooth, so `connection` is always "unknown".
class KeyboardDetectPlugin: Plugin {
    @objc public func status(_ invoke: Invoke) throws {
        var physical = "none"
        var name = ""
        if #available(iOS 14.0, *) {
            if let keyboard = GCKeyboard.coalesced {
                physical = "connected"
                name = keyboard.vendorName ?? ""
            }
        }
        invoke.resolve(["physical": physical, "name": name, "connection": "unknown", "otgSupported": false])
    }

    /// iOS apps cannot open Bluetooth settings directly, so this opens the app's settings page.
    @objc public func bluetooth(_ invoke: Invoke) throws {
        DispatchQueue.main.async {
            if let url = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(url)
            }
        }
        invoke.resolve()
    }
}

@_cdecl("init_plugin_keyboard_detect")
func initPlugin() -> Plugin {
    return KeyboardDetectPlugin()
}
