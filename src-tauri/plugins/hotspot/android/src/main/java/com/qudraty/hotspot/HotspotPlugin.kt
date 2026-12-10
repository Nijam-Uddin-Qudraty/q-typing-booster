package com.qudraty.hotspot

import android.Manifest
import android.app.Activity
import android.content.Context
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import app.tauri.PermissionState
import app.tauri.annotation.Command
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

/** A private hotspot for nearby races, and the multicast lock mDNS needs (ARCHITECTURE §5.5). */
@TauriPlugin(
    permissions = [
        Permission(strings = [Manifest.permission.NEARBY_WIFI_DEVICES], alias = "nearby"),
        Permission(strings = [Manifest.permission.ACCESS_FINE_LOCATION], alias = "location"),
    ]
)
class HotspotPlugin(private val activity: Activity) : Plugin(activity) {
    private var reservation: WifiManager.LocalOnlyHotspotReservation? = null
    private var multicastLock: WifiManager.MulticastLock? = null

    private val wifi: WifiManager
        get() = activity.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager

    private val alias: String
        get() = if (Build.VERSION.SDK_INT >= 33) "nearby" else "location"

    @Command
    fun lock(invoke: Invoke) {
        if (multicastLock == null) {
            multicastLock = wifi.createMulticastLock("qtb").apply {
                setReferenceCounted(false)
                acquire()
            }
        }
        invoke.resolve(JSObject())
    }

    @Command
    fun unlock(invoke: Invoke) {
        multicastLock?.release()
        multicastLock = null
        invoke.resolve(JSObject())
    }

    @Command
    fun start(invoke: Invoke) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            invoke.reject("UNSUPPORTED")
            return
        }
        if (getPermissionState(alias) != PermissionState.GRANTED) {
            requestPermissionForAlias(alias, invoke, "afterPermission")
            return
        }
        startHotspot(invoke)
    }

    @PermissionCallback
    private fun afterPermission(invoke: Invoke) {
        if (getPermissionState(alias) == PermissionState.GRANTED) startHotspot(invoke) else invoke.reject("PERMISSION")
    }

    private fun startHotspot(invoke: Invoke) {
        reservation?.close()
        reservation = null
        try {
            wifi.startLocalOnlyHotspot(object : WifiManager.LocalOnlyHotspotCallback() {
                override fun onStarted(r: WifiManager.LocalOnlyHotspotReservation) {
                    reservation = r
                    val out = JSObject()
                    if (Build.VERSION.SDK_INT >= 30) {
                        val c = r.softApConfiguration
                        out.put("ssid", c.ssid ?: "")
                        out.put("password", c.passphrase ?: "")
                    } else {
                        @Suppress("DEPRECATION")
                        val c = r.wifiConfiguration
                        out.put("ssid", c?.SSID ?: "")
                        out.put("password", c?.preSharedKey ?: "")
                    }
                    invoke.resolve(out)
                }

                override fun onFailed(reason: Int) {
                    invoke.reject("FAILED_$reason")
                }
            }, Handler(Looper.getMainLooper()))
        } catch (e: SecurityException) {
            invoke.reject("PERMISSION")
        } catch (e: IllegalStateException) {
            invoke.reject("FAILED")
        }
    }

    @Command
    fun stop(invoke: Invoke) {
        reservation?.close()
        reservation = null
        invoke.resolve(JSObject())
    }
}
