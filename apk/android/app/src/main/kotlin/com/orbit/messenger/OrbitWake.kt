package com.orbit.messenger

import android.app.KeyguardManager
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import android.os.PowerManager

/** Diagnostic strings only. No caller identity, alarm content or message data. */
internal object OrbitWake {
    private fun prefs(c:Context)=c.getSharedPreferences("orbit-wake",Context.MODE_PRIVATE)
    fun delivery(c:Context,kind:String,channel:String,silent:Boolean){
        val manager=c.getSystemService(NotificationManager::class.java)
        val state=when {
            silent -> "Silent call setting"
            Build.VERSION.SDK_INT>=34 && !manager.canUseFullScreenIntent() -> "Full-screen access off"
            Build.VERSION.SDK_INT>=26 && (manager.getNotificationChannel(channel)?.importance?:0)<NotificationManager.IMPORTANCE_HIGH -> "Alert channel below High"
            manager.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL -> "Do Not Disturb active"
            c.getSystemService(PowerManager::class.java).isInteractive && !c.getSystemService(KeyguardManager::class.java).isKeyguardLocked -> "Phone unlocked, banner expected"
            else -> "Full screen requested, no launch recorded"
        }
        prefs(c).edit().putString(kind,state).apply()
    }
    fun opened(c:Context,kind:String,automatic:Boolean){
        if(automatic)prefs(c).edit().putString(kind,"Opened automatically").apply()
        else if(!result(c,kind).orEmpty().contains("Tapped"))prefs(c).edit().putString(kind,"Tapped · "+result(c,kind)).apply()
    }
    fun result(c:Context,kind:String)=prefs(c).getString(kind,"No recent alert")
}
