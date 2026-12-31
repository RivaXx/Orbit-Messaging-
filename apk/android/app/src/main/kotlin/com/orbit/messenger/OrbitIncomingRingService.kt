package com.orbit.messenger

import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.ServiceCompat

/** A non-sticky, 45-second ringing handoff, not an always-running background
 * connection. Microphone/WebRTC starts only after the user answers in Orbit. */
class OrbitIncomingRingService:Service() {
    companion object {
        @Volatile var ringingId:String?=null
            private set
    }
    private val handler=Handler(Looper.getMainLooper())
    private var id:String?=null
    private var sound:Ringtone?=null
    private var wake:PowerManager.WakeLock?=null
    private var alerts:OrbitNotifications?=null
    override fun onBind(intent:Intent?):IBinder?=null
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int {
        val call=OrbitIncomingPush.current(this)
        if(call==null||call.optBoolean("declining")||call.optBoolean("answering")||intent?.getStringExtra("id")!=call.optString("id")){stopSelf();return START_NOT_STICKY}
        if(id==call.getString("id"))return START_NOT_STICKY
        val remaining=(call.getLong("expires")-System.currentTimeMillis()).coerceAtMost(45000)
        val alerts=this.alerts?:OrbitNotifications(this).also{this.alerts=it}
        val silent=getSharedPreferences("orbit-fcm",MODE_PRIVATE).getBoolean("callSilent",false)
        val notice=alerts.incomingCall(call.getString("id"),if(call.optBoolean("preview"))call.getString("title")else "Orbit caller",call.getString("token"),silent,remaining,true)
        if(notice==null){stopSelf();return START_NOT_STICKY}
        try {
            ServiceCompat.startForeground(this,6174,notice,if(Build.VERSION.SDK_INT>=34)ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE else 0)
        }catch(_:RuntimeException){
            getSystemService(android.app.NotificationManager::class.java).cancel(6174)
            runCatching{alerts.incomingCall(call.getString("id"),if(call.optBoolean("preview"))call.getString("title")else "Orbit caller",call.getString("token"),silent,remaining)}
            stopSelf();return START_NOT_STICKY
        }
        sound?.stop();handler.removeCallbacksAndMessages(null);wake?.let{if(it.isHeld)it.release()}
        id=call.getString("id")
        ringingId=id
        val currentId=call.getString("id")
        notice.fullScreenIntent?.let{target->
            OrbitWake.guard(this,"call","orbit-incoming-ring-v3",target){
                val row=OrbitIncomingPush.current(this)
                ringingId==currentId&&row!=null&&row.optString("id")==currentId&&!row.optBoolean("declining")&&!row.optBoolean("answering")
            }
        }
        getSystemService(android.app.NotificationManager::class.java).cancel("orbit-call-$id",0)
        wake=getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"Orbit:incoming-call").apply{acquire(remaining+1000)}
        if(!silent&&getSystemService(AudioManager::class.java).ringerMode==AudioManager.RINGER_MODE_NORMAL)runCatching {
            sound=RingtoneManager.getRingtone(this,RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)).apply {
                audioAttributes=AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build()
                if(Build.VERSION.SDK_INT>=28)isLooping=true
                play()
            }
        }
        handler.postDelayed({id?.let{OrbitIncomingPush.end(this,it)};stopSelf()},remaining)
        return START_NOT_STICKY
    }
    override fun onTimeout(startId:Int){stopSelf()}
    override fun onTimeout(startId:Int,fgsType:Int){stopSelf()}
    override fun onDestroy(){if(ringingId==id)ringingId=null;handler.removeCallbacksAndMessages(null);sound?.stop();wake?.let{if(it.isHeld)it.release()};alerts?.close();super.onDestroy()}
}
