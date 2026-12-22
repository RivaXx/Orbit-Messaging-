package com.orbit.messenger

import android.app.*
import android.content.*
import android.os.Build
import androidx.core.app.NotificationCompat

/** The microphone belongs to the unlocked task. Removing the task also ends the session. */
class OrbitMicService : Service() {
    companion object {
        private const val CHANNEL="orbit_assistant"
        private const val ID=428601
        private var stop: (() -> Unit)?=null
        private var instance:OrbitMicService?=null
        fun begin(c:Context, cancel:()->Unit) {
            val manager=c.getSystemService(NotificationManager::class.java)
            check(manager.areNotificationsEnabled()){"Allow notifications for minimized listening."}
            if(Build.VERSION.SDK_INT>=26){
                manager.createNotificationChannel(NotificationChannel(CHANNEL,"Hands-free voice",NotificationManager.IMPORTANCE_LOW))
                check(manager.getNotificationChannel(CHANNEL).importance!=NotificationManager.IMPORTANCE_NONE){"Enable Hands-free voice notifications."}
            }
            stop=cancel
            androidx.core.content.ContextCompat.startForegroundService(c,Intent(c,OrbitMicService::class.java))
        }
        fun end(c:Context){stop=null;c.stopService(Intent(c,OrbitMicService::class.java))}
        fun pending(value:Boolean){instance?.display(value)}
    }
    override fun onBind(intent:Intent?)=null
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int{
        instance=this
        if(intent?.action=="stop"||stop==null){ stop?.invoke();stopSelf() }
        else try{display(false)}catch(_:Exception){stop?.invoke();stopSelf()}
        return START_NOT_STICKY
    }
    private fun display(waiting:Boolean){
        val open=PendingIntent.getActivity(this,ID,Intent(this,OrbitActivity::class.java).setAction("orbit.review").addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE)
        val cancel=PendingIntent.getService(this,ID,Intent(this,OrbitMicService::class.java).setAction("stop"),PendingIntent.FLAG_IMMUTABLE)
        val n=NotificationCompat.Builder(this,CHANNEL).setSmallIcon(R.drawable.orbit_notification)
            .setContentTitle("Orbit microphone active")
            .setContentText(if(waiting)"Tap to review your voice request" else "Say “Orbit” followed by a command")
            .setOnlyAlertOnce(true).setOngoing(true).setSilent(true).setContentIntent(open)
            .addAction(0,"Stop listening",cancel).build()
        startForeground(ID,n)
    }
    override fun onDestroy(){
        if(instance===this){instance=null;stopForeground(STOP_FOREGROUND_REMOVE)}
        super.onDestroy()
    }
}