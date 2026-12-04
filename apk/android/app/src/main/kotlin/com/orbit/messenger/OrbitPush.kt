package com.orbit.messenger

import android.content.Context
import org.json.JSONObject
import java.util.UUID

/** No Supabase session or server credential is stored here. Old account payloads
 * are rejected locally even if revoking a device on the server fails offline. */
internal object OrbitPush {
    @Volatile var foreground = false
    @Volatile var webHeartbeat = 0L
    private fun prefs(context: Context) = context.getSharedPreferences("orbit-fcm", Context.MODE_PRIVATE)
    private fun uuid(value: String) = value.matches(Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"))

    @Synchronized fun tokenChanged(context: Context, token: String) {
        prefs(context).edit().putString("token", token).commit()
    }

    @Synchronized fun begin(context: Context, account: String): String {
        require(uuid(account))
        val p = prefs(context)
        if (p.getString("owner", "") != account) {
            OrbitNotifications(context).also { it.clearAll(); it.close() }
            p.edit().putString("owner", account).putString("binding", UUID.randomUUID().toString())
                .putBoolean("enabled", false).remove("registeredToken").commit()
        }
        p.edit().putLong("revision",p.getLong("revision",0L)+1L).commit()
        return p.getString("binding", "")!!
    }

    @Synchronized fun prepare(context: Context, account: String, token: String, binding: String): JSONObject {
        require(token.length in 20..4096)
        val p = prefs(context)
        check(p.getString("owner", "") == account && p.getString("binding", "") == binding) { "Account changed during notification registration." }
        val installation = p.getString("installation", null) ?: UUID.randomUUID().toString()
        val proof = p.getString("proof", null) ?: UUID.randomUUID().toString()
        p.edit().putString("installation", installation).putString("proof", proof).putString("token", token).commit()
        return JSONObject().put("installation", installation).put("proof", proof)
            .put("binding", p.getString("binding", "")).put("revision",p.getLong("revision",0L)).put("token", token).put("account", account)
    }

    @Synchronized fun activate(context: Context, args: JSONObject): Boolean {
        val p = prefs(context)
        check(p.getString("owner", "") == args.optString("account") &&
            p.getString("binding", "") == args.optString("binding") &&
            p.getString("token", "") == args.optString("token") && p.getLong("revision",0L) == args.optLong("revision")) { "Notification registration changed. Try again." }
        p.edit().putBoolean("enabled", true).putString("registeredToken", args.getString("token"))
            .putBoolean("silent", args.optBoolean("silent"))
            .putBoolean("callSilent", args.optBoolean("callSilent"))
            .putString("muted", args.optJSONArray("muted")?.toString() ?: "[]")
            .putLong("registeredAt", System.currentTimeMillis()).commit()
        return true
    }

    @Synchronized fun disable(context: Context): JSONObject {
        val p = prefs(context)
        val previous = JSONObject().put("account", p.getString("owner", ""))
            .put("installation", p.getString("installation", "")).put("proof", p.getString("proof", "")).put("revision",p.getLong("revision",0L)+1L)
        p.edit().putLong("revision",previous.getLong("revision")).remove("owner").remove("binding").remove("registeredToken").putBoolean("enabled", false).commit()
        OrbitNotifications(context).also { it.clearAll(); it.close() }
        return previous
    }

    fun status(context: Context): JSONObject {
        val p = prefs(context)
        return JSONObject().put("supported", true).put("registered", p.getBoolean("enabled", false) &&
            p.getString("token", "") == p.getString("registeredToken", null))
    }

    fun diagnostics(context: Context): JSONObject {
        val p = prefs(context)
        val manager = context.getSystemService(android.app.NotificationManager::class.java)
        val power = context.getSystemService(android.os.PowerManager::class.java)
        val channel = if (android.os.Build.VERSION.SDK_INT >= 26) manager.getNotificationChannel("orbit-messages-v1") else null
        return status(context).put("notifications", androidx.core.app.NotificationManagerCompat.from(context).areNotificationsEnabled())
            .put("messageChannel", channel == null || channel.importance > 0)
            .put("messageSound", channel == null || channel.sound != null)
            .put("batteryUnrestricted", power.isIgnoringBatteryOptimizations(context.packageName))
            .put("backgroundRestricted", android.os.Build.VERSION.SDK_INT >= 28 && context.getSystemService(android.app.ActivityManager::class.java).isBackgroundRestricted)
            .put("fullScreenCalls", android.os.Build.VERSION.SDK_INT < 34 || manager.canUseFullScreenIntent())
            .put("registeredAt", p.getLong("registeredAt", 0L))
            .put("lastReceivedAt", p.getLong("lastReceivedAt", 0L))
            .put("lastPostedAt", p.getLong("lastPostedAt", 0L))
            .put("lastResult", p.getString("lastResult", "No push received on this installation yet"))
    }

    @Synchronized fun receive(context: Context, data: Map<String, String>): Boolean {
        val p = prefs(context)
        val account = data["account"].orEmpty()
        val now = System.currentTimeMillis()
        if (!p.getBoolean("enabled", false) || !uuid(account) || account != p.getString("owner", "") ||
            data["binding"].isNullOrBlank() || data["binding"] != p.getString("binding", "")) return false
        if (now - p.getLong("registeredAt", 0L) !in 0..3_888_000_000L) return false
        val expires = data["expires"]?.toLongOrNull() ?: return false
        if (expires <= now || expires > now + 86_400_000L) return false
        val tag = data["tag"].orEmpty()
        if (!tag.matches(Regex("orbit-(message|activity|call|note)-[a-zA-Z0-9_-]{1,80}"))) return false
        val room = data["room"].orEmpty()
        val muted = runCatching { org.json.JSONArray(p.getString("muted", "[]")) }.getOrDefault(org.json.JSONArray())
        if ((0 until muted.length()).any { muted.optString(it) == room }) return false
        // A page heartbeat proves liveness, not delivery. Never drop a push just
        // because a stale/connecting WebView still looks foreground. The shared
        // event delivery ledger suppresses duplicate native/page presentations.
        val kind = data["kind"] ?: return false
        if (kind !in setOf("message", "activity", "call", "call_stop", "reminder")) return false
        p.edit().putLong("lastReceivedAt", now).apply()
        val notifications = OrbitNotifications(context)
        try {
            if (kind == "call_stop") { notifications.clear(tag); return true }
            val args = JSONObject().put("kind", kind).put("tag", tag).put("account", account)
                .put("room", room).put("preview", false).put("silent", p.getBoolean(if(kind=="call")"callSilent" else "silent", false))
            // Encrypted message contents and personal previews never enter a
            // headless receiver. The branded alert opens Orbit's PIN gate.
            val posted = notifications.show(args, false)
            p.edit().putString("lastResult", if (posted) "Accepted by Android notification manager" else "Android notifications or channel blocked")
                .apply { if (posted) putLong("lastPostedAt", now) }.apply()
            return posted
        } finally { notifications.close() }
    }
}
