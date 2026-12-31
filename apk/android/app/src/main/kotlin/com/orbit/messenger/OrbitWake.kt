package com.orbit.messenger

import android.app.KeyguardManager
import android.app.PendingIntent
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import android.os.PowerManager

/** Diagnostic strings only. No caller identity, alarm content or message data. */
internal object OrbitWake {
    private fun prefs(c:Context)=c.getSharedPreferences("orbit-wake",Context.MODE_PRIVATE)
    fun backupEnabled(c:Context)=prefs(c).getBoolean("backup",false)
    fun enableBackup(c:Context,enabled:Boolean)=prefs(c).edit().putBoolean("backup",enabled).apply()
    private fun locked(c:Context)=!c.getSystemService(PowerManager::class.java).isInteractive ||
        c.getSystemService(KeyguardManager::class.java).isKeyguardLocked

    // A notification and its ring service can both start while SystemUI is still
    // deciding how to present the alert. Only retry a still-ringing, unseen alert.
    // Never create overlay windows, unlock the phone or interrupt an unlocked user.
    fun guard(c:Context,kind:String,channel:String,target:PendingIntent,active:()->Boolean){
        if(!backupEnabled(c)||!locked(c))return
        val app=c.applicationContext
        Handler(Looper.getMainLooper()).postDelayed({
            val manager=app.getSystemService(NotificationManager::class.java)
            if(!backupEnabled(app)||!Settings.canDrawOverlays(app)||!locked(app)||
                !manager.areNotificationsEnabled()||
                manager.currentInterruptionFilter!=NotificationManager.INTERRUPTION_FILTER_ALL||
                (Build.VERSION.SDK_INT>=34&&!manager.canUseFullScreenIntent())||
                (Build.VERSION.SDK_INT>=26&&(manager.getNotificationChannel(channel)?.importance?:0)<NotificationManager.IMPORTANCE_HIGH)||
                result(app,kind)!="Full screen requested, no launch recorded"|| !active())return@postDelayed
            val notice=manager.activeNotifications.firstOrNull { it.id==(if(kind=="alarm")201 else 6174) }?.notification
            if(notice?.fullScreenIntent!=target)return@postDelayed
            prefs(app).edit().putString(kind,"Backup requested, no visible screen yet").apply()
            runCatching {
                val options=android.app.ActivityOptions.makeBasic()
                if(Build.VERSION.SDK_INT>=34)options.setPendingIntentBackgroundActivityStartMode(android.app.ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED)
                target.send(app,0,null,null,null,null,options.toBundle())
            }.onFailure { prefs(app).edit().putString(kind,"Backup blocked by Android").apply() }
        },1200L)
    }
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
        if(automatic){
            val label=if(result(c,kind)?.startsWith("Backup")==true)"Backup opened automatically" else "Opened automatically"
            prefs(c).edit().putString(kind,label).apply()
        }
        else if(!result(c,kind).orEmpty().contains("Tapped"))prefs(c).edit().putString(kind,"Tapped · "+result(c,kind)).apply()
    }
    fun result(c:Context,kind:String)=prefs(c).getString(kind,"No recent alert")
}
