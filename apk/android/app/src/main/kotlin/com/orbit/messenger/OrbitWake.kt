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
    fun allowed(c:Context) = Build.VERSION.SDK_INT<34 || c.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()

    // Remember observations, never substitute a saved grant for the Android check.
    @Synchronized fun observe(c:Context):String {
        val store=prefs(c)
        val info=c.packageManager.getPackageInfo(c.packageName,0)
        @Suppress("DEPRECATION")
        val build=if(Build.VERSION.SDK_INT>=28)info.longVersionCode else info.versionCode.toLong()
        val enabled=allowed(c)
        val oldBuild=store.getLong("observedBuild",-1L)
        val previous=store.getBoolean("observedGrant",false)
        if(oldBuild!=build||previous!=enabled){
            val detail=when {
                oldBuild<0 -> if(enabled)"Full screen allowed on first check" else "Full screen off on first check"
                build==oldBuild -> if(enabled)"Full screen enabled in Android" else "Full screen turned off since last check"
                enabled && previous -> "Still allowed after update"
                previous -> "Allowed before update, off on first check after update"
                enabled -> "Allowed after update"
                else -> "Off before and after update"
            }
            store.edit().putLong("observedBuild",build).putBoolean("observedGrant",enabled).putString("change",detail).apply()
        }
        return store.getString("change","").orEmpty()
    }

    fun prepareWindow(a:android.app.Activity) {
        @Suppress("DEPRECATION")
        a.window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
            android.view.WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
            android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if(Build.VERSION.SDK_INT>=27){a.setShowWhenLocked(true);a.setTurnScreenOn(true)}
    }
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
        val handler=Handler(Looper.getMainLooper())
        fun attempt(recheck:Boolean){
            handler.postDelayed({
            val manager=app.getSystemService(NotificationManager::class.java)
            if(!backupEnabled(app)||!Settings.canDrawOverlays(app)||!locked(app)||
                !manager.areNotificationsEnabled()||
                manager.currentInterruptionFilter!=NotificationManager.INTERRUPTION_FILTER_ALL||
                (Build.VERSION.SDK_INT>=34&&!manager.canUseFullScreenIntent())||
                (Build.VERSION.SDK_INT>=26&&(manager.getNotificationChannel(channel)?.importance?:0)<NotificationManager.IMPORTANCE_HIGH)||
                result(app,kind)!="Full screen requested, no launch recorded"|| !active())return@postDelayed
            val notice=manager.activeNotifications.firstOrNull { it.id==(if(kind=="alarm")201 else 6174) }?.notification
            if(notice==null && !recheck){attempt(true);return@postDelayed}
            if(notice?.fullScreenIntent!=target)return@postDelayed
            prefs(app).edit().putString(kind,"Backup requested, no visible screen yet").apply()
            runCatching {
                if(kind=="alarm"){
                    // Use our dedicated Activity directly when the user explicitly
                    // enabled backup and the OS allows background windows. Avoid
                    // resending the same system PendingIntent that failed to surface.
                    val id=OrbitClock.activeId(app)?:return@postDelayed
                    if(OrbitClock.open(app,id,true)!=target)return@postDelayed
                    app.startActivity(OrbitClock.screen(app,id,true))
                    return@runCatching
                }
                val options=android.app.ActivityOptions.makeBasic()
                if(Build.VERSION.SDK_INT>=34)options.setPendingIntentBackgroundActivityStartMode(android.app.ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED)
                target.send(app,0,null,null,null,null,options.toBundle())
            }.onFailure { prefs(app).edit().putString(kind,"Backup blocked by Android").apply() }
            },if(recheck)900L else if(kind=="alarm")850L else 1200L)
        }
        attempt(false)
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
        prefs(c).edit().putString(kind,state).putBoolean(kind+"Locked",locked(c))
            .putLong(kind+"At",android.os.SystemClock.elapsedRealtime()).apply()
    }
    fun opened(c:Context,kind:String,automatic:Boolean){
        if(automatic){
            val store=prefs(c)
            val elapsed=android.os.SystemClock.elapsedRealtime()-store.getLong(kind+"At",0L)
            val label=when {
                store.getBoolean(kind+"Locked",false)&&!locked(c) -> "Screen appeared after unlock"
                result(c,kind)?.startsWith("Backup")==true -> "Backup opened automatically"
                else -> "Opened automatically"
            }
            if(elapsed in 0..180000L)store.edit().putLong(kind+"Delay",elapsed).apply()
            prefs(c).edit().putString(kind,label).apply()
        }
        else if(!result(c,kind).orEmpty().contains("Tapped"))prefs(c).edit().putString(kind,"Tapped · "+result(c,kind)).apply()
    }
    fun result(c:Context,kind:String)=prefs(c).getString(kind,"No recent alert")
}
