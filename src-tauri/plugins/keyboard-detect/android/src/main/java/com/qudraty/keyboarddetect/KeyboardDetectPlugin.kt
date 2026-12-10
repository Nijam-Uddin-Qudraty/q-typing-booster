package com.qudraty.keyboarddetect

import android.app.Activity
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.usb.UsbManager
import android.os.Build
import android.provider.Settings
import android.view.InputDevice
import android.view.KeyEvent
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

/** Is a physical keyboard connected? (ARCHITECTURE §6, SPEC §2.1) */
@TauriPlugin
class KeyboardDetectPlugin(private val activity: Activity) : Plugin(activity) {

    private fun isPhysicalKeyboard(d: InputDevice): Boolean {
        if (d.isVirtual) return false
        if ((d.sources and InputDevice.SOURCE_KEYBOARD) != InputDevice.SOURCE_KEYBOARD) return false
        if (d.keyboardType != InputDevice.KEYBOARD_TYPE_ALPHABETIC) return false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && !d.isExternal) return false
        // Some phones list built-in parts (fingerprint sensor, buttons) as an "external keyboard".
        // A real keyboard has letter keys and a space bar.
        return d.hasKeys(*LETTER_KEYS).all { it }
    }

    private fun bluetoothOn(): Boolean? = try {
        val manager = activity.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        manager?.adapter?.isEnabled
    } catch (e: SecurityException) {
        null
    }

    private fun connectionOf(d: InputDevice, bluetooth: Boolean?): String {
        val usb = activity.getSystemService(Context.USB_SERVICE) as? UsbManager
        val isUsb = usb?.deviceList?.values?.any { it.vendorId == d.vendorId && it.productId == d.productId } ?: false
        return when {
            isUsb -> "usb"
            bluetooth == true -> "bluetooth"
            else -> "unknown"
        }
    }

    @Command
    fun status(invoke: Invoke) {
        val result = JSObject()
        val keyboards = InputDevice.getDeviceIds().toList().mapNotNull { InputDevice.getDevice(it) }.filter { isPhysicalKeyboard(it) }
        val bluetooth = bluetoothOn()
        result.put("otgSupported", activity.packageManager.hasSystemFeature(PackageManager.FEATURE_USB_HOST))
        if (bluetooth != null) result.put("bluetoothOn", bluetooth)
        if (keyboards.isEmpty()) {
            result.put("physical", "none")
        } else {
            val k = keyboards.first()
            result.put("physical", "connected")
            result.put("name", k.name)
            result.put("connection", connectionOf(k, bluetooth))
        }
        invoke.resolve(result)
    }

    companion object {
        private val LETTER_KEYS = intArrayOf(
            KeyEvent.KEYCODE_Q, KeyEvent.KEYCODE_A, KeyEvent.KEYCODE_Z,
            KeyEvent.KEYCODE_P, KeyEvent.KEYCODE_L, KeyEvent.KEYCODE_SPACE,
        )
    }

    @Command
    fun bluetooth(invoke: Invoke) {
        try {
            activity.startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS))
            invoke.resolve(JSObject())
        } catch (e: Exception) {
            invoke.reject(e.message ?: "Could not open Bluetooth settings")
        }
    }
}
