package com.orbit.messenger

import android.app.*
import android.app.AlarmManager
import android.content.*
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.*
import android.provider.Settings
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

internal object OrbitClock {
    fun systemAlarm(args:JSONObject):Intent {
        val time=args.getString("time")
        require(time.matches(Regex("([01][0-9]|2[0-3]):[0-5][0-9]")))
        val days=args.getJSONArray("days")
        require(days.length()<=7)
        val repeatDays=ArrayList<Int>()
        for(i in 0 until days.length()){
            val day=days.getInt(i)
            require(day in 0..6)
            repeatDays.add(day+Calendar.SUNDAY)
        }
        return Intent(android.provider.AlarmClock.ACTION_SET_ALARM).apply{
            putExtra(android.provider.AlarmClock.EXTRA_HOUR,time.take(2).toInt())
            putExtra(android.provider.AlarmClock.EXTRA_MINUTES,time.takeLast(2).toInt())
            putExtra(android.provider.AlarmClock.EXTRA_MESSAGE,args.optString("label").take(80).ifBlank{"Alarm"})
            if(repeatDays.isNotEmpty())putIntegerArrayListExtra(android.provider.AlarmClock.EXTRA_DAYS,repeatDays)
            putExtra(android.provider.AlarmClock.EXTRA_SKIP_UI,false)
        }
    }
    const val TEST_ID="diagnostic.alarm"
    fun test(c:Context):Boolean {
        if(!exact(c)||!c.getSystemService(NotificationManager::class.java).areNotificationsEnabled())return false
        schedule(c,TEST_ID,System.currentTimeMillis()+15000)
        return true
    }
    const val CHANNEL="orbit-clock-v2"
    private fun prefs(c:Context)=c.getSharedPreferences("orbit-native-clock-v2",Context.MODE_PRIVATE)
    private fun alarms(c:Context):List<JSONObject>{val a=JSONArray(prefs(c).getString("alarms","[]"));return (0 until a.length()).map{a.getJSONObject(it)}}
    private fun boot(c:Context)=Settings.Global.getInt(c.contentResolver,"boot_count",0)
    fun exact(c:Context)=Build.VERSION.SDK_INT<31||c.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()
    private fun token(c:Context,id:String,action:String="fire"):PendingIntent {
        val i=Intent(c,OrbitClockReceiver::class.java).setAction(action).setData(Uri.parse("orbit-clock://alarm/"+Uri.encode(id)))
        return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    fun activeId(c:Context)=prefs(c).getString("ring",null)
    fun screen(c:Context,id:String,automatic:Boolean)=Intent(c,OrbitClockRingActivity::class.java)
        .putExtra("automatic",automatic).setData(Uri.parse("orbit-clock://ring/"+Uri.encode(id)))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NO_ANIMATION)
    fun open(c:Context,id:String,automatic:Boolean=false):PendingIntent=PendingIntent.getActivity(c,if(automatic)201 else 0,
        screen(c,id,automatic),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    fun next(row:JSONObject,now:Long):Long? {
        if(!row.optBoolean("enabled"))return null
        if(row.optLong("snoozeAt")>now)return row.getLong("snoozeAt")
        val parts=row.optString("time").split(':');if(parts.size!=2)return null
        val days=row.optJSONArray("days");val allowed=days?.let{(0 until it.length()).map{n->it.getInt(n)}}
        for(offset in 0..8){val candidate=Calendar.getInstance().apply{timeInMillis=now;add(Calendar.DAY_OF_YEAR,offset);set(Calendar.HOUR_OF_DAY,parts[0].toInt());set(Calendar.MINUTE,parts[1].toInt());set(Calendar.SECOND,0);set(Calendar.MILLISECOND,0)}
            val day="${candidate.get(Calendar.YEAR)}-${candidate.get(Calendar.DAY_OF_YEAR)}"
            if(candidate.timeInMillis>now&&(allowed.isNullOrEmpty()||candidate.get(Calendar.DAY_OF_WEEK)-1 in allowed)&&row.optString("lastDay")!=day)return candidate.timeInMillis
        };return null
    }
    private fun schedule(c:Context,id:String,at:Long,elapsed:Boolean=false){
        val manager=c.getSystemService(AlarmManager::class.java);val pi=token(c,id);manager.cancel(pi)
        // Clock alarms and countdowns are explicitly requested, user-visible alarms.
        // AlarmClock avoids the allow-while-idle quota delaying consecutive short timers.
        val wallAt=if(elapsed)System.currentTimeMillis()+(at-SystemClock.elapsedRealtime()).coerceAtLeast(1)else at
        val view=PendingIntent.getActivity(c,0,Intent(c,OrbitActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        if(exact(c)){try{manager.setAlarmClock(AlarmManager.AlarmClockInfo(wallAt,view),pi);return}catch(_:SecurityException){}}
        manager.setAndAllowWhileIdle(if(elapsed)AlarmManager.ELAPSED_REALTIME_WAKEUP else AlarmManager.RTC_WAKEUP,at,pi)
    }
    @Synchronized fun sync(c:Context,input:JSONArray):JSONObject {
        require(input.length()<=64);val old=alarms(c).associateBy{it.getString("id")}
        val rows=(0 until input.length()).map{i->val row=JSONObject(input.getJSONObject(i).toString());val id=row.getString("id");require(id.matches(Regex("[a-zA-Z0-9_-]{1,80}")));require(row.getString("time").matches(Regex("([01][0-9]|2[0-3]):[0-5][0-9]")))
            row.put("caption",row.optString("caption").take(240))
            row.put("scene",sceneName(row.optString("scene")))
            row.put("label",row.optString("label","Alarm").take(80));val days=row.optJSONArray("days");if(days!=null)require((0 until days.length()).all{days.getInt(it) in 0..6});
            old[id]?.let{prior->if(prior.optString("time")==row.optString("time")&&prior.optString("days")==row.optString("days")){row.put("lastDay",prior.optString("lastDay"));if(prior.optLong("snoozeAt")>System.currentTimeMillis())row.put("snoozeAt",prior.getLong("snoozeAt"))}};row}
        val ids=rows.map{it.getString("id")}.toSet();old.keys.filter{it !in ids}.forEach{c.getSystemService(AlarmManager::class.java).cancel(token(c,it))}
        check(prefs(c).edit().putString("alarms",JSONArray(rows).toString()).commit());reschedule(c);return state(c)
    }
    private fun timer(c:Context)=JSONObject(prefs(c).getString("timer","{}")!!)
    private fun watch(c:Context)=JSONObject(prefs(c).getString("watch","{}")!!)
    private fun remaining(c:Context,t:JSONObject):Long=if(!t.optBoolean("running"))t.optLong("remaining") else if(t.optInt("boot")==boot(c))t.optLong("elapsedAt")-SystemClock.elapsedRealtime() else t.optLong("at")-System.currentTimeMillis()
    @Synchronized fun timerAction(c:Context,args:JSONObject):JSONObject {
        val t=timer(c);val action=args.optString("action");val manager=c.getSystemService(AlarmManager::class.java)
        when(action){
            "start"->{val duration=args.optLong("duration",300000);require(duration in 1000..86400000);val ms=if(t.optBoolean("paused"))t.optLong("remaining").coerceAtLeast(1)else duration;t.put("duration",if(t.optBoolean("paused"))t.optLong("duration",duration)else duration).put("remaining",ms).put("running",true).put("paused",false).put("finished",false).put("at",System.currentTimeMillis()+ms).put("elapsedAt",SystemClock.elapsedRealtime()+ms).put("boot",boot(c));schedule(c,"timer",t.getLong("elapsedAt"),true)}
            "pause"->{t.put("remaining",remaining(c,t).coerceAtLeast(0)).put("running",false).put("paused",true);manager.cancel(token(c,"timer"))}
            "reset"->{t.put("running",false).put("paused",false).put("finished",false).put("remaining",t.optLong("duration",300000));manager.cancel(token(c,"timer"));if(ringing(c,"timer"))receive(c,Intent().setAction("stop").setData(Uri.parse("orbit-clock://alarm/timer")))}
        }
        prefs(c).edit().putString("timer",t.toString()).commit();return state(c)
    }
    private fun elapsed(c:Context,w:JSONObject):Long=w.optLong("elapsed")+if(w.optBoolean("running")){if(w.optInt("boot")==boot(c))(SystemClock.elapsedRealtime()-w.optLong("startElapsed")).coerceAtLeast(0)else(System.currentTimeMillis()-w.optLong("startWall")).coerceAtLeast(0)}else 0
    @Synchronized fun stopwatch(c:Context,action:String):JSONObject {
        val w=watch(c);val ms=elapsed(c,w)
        when(action){
            "start"->{if(!w.optBoolean("running"))w.put("running",true).put("startElapsed",SystemClock.elapsedRealtime()).put("startWall",System.currentTimeMillis()).put("boot",boot(c))}
            "pause"->w.put("elapsed",ms).put("running",false)
            "reset"->{w.put("elapsed",0).put("running",false).put("laps",JSONArray())}
            "lap"->{val laps=w.optJSONArray("laps")?:JSONArray();if(w.optBoolean("running")&&laps.length()<100){laps.put(ms);w.put("laps",laps)}}
        };prefs(c).edit().putString("watch",w.toString()).commit();return state(c)
    }
    @Synchronized fun state(c:Context):JSONObject {
        val t=timer(c);t.put("remaining",remaining(c,t).coerceAtLeast(0));val w=watch(c);w.put("displayElapsed",elapsed(c,w))
        return JSONObject().put("configured",prefs(c).contains("alarms")).put("alarms",JSONArray(alarms(c))).put("timer",t).put("watch",w).put("exact",exact(c)).put("fullScreen", Build.VERSION.SDK_INT < 34 || c.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()).put("notifications",androidx.core.app.NotificationManagerCompat.from(c).areNotificationsEnabled())
    }
    @Synchronized fun reschedule(c:Context){val now=System.currentTimeMillis();for(row in alarms(c)){val id=row.getString("id");val at=next(row,now);if(at==null)c.getSystemService(AlarmManager::class.java).cancel(token(c,id))else schedule(c,id,at)};val t=timer(c);if(t.optBoolean("running")){val ms=remaining(c,t);if(ms>0)schedule(c,"timer",SystemClock.elapsedRealtime()+ms,true)else{t.put("running",false).put("finished",true).put("remaining",0);prefs(c).edit().putString("timer",t.toString()).commit()}}}
    @Synchronized fun receive(c:Context,intent:Intent){
        val id=intent.data?.lastPathSegment?:return reschedule(c)
        if(intent.action=="stop"||intent.action=="snooze"){
            if(prefs(c).getString("ring",null)!=id)return
            if(intent.action=="snooze"){if(id=="timer"){val t=timer(c);t.put("paused",true).put("duration",300000).put("remaining",300000);prefs(c).edit().putString("timer",t.toString()).commit();timerAction(c,JSONObject().put("action","start").put("duration",300000))}else{val rows=alarms(c);rows.find{it.optString("id")==id}?.put("snoozeAt",System.currentTimeMillis()+300000)?.put("enabled",true);prefs(c).edit().putString("alarms",JSONArray(rows).toString()).commit();reschedule(c)}}
            prefs(c).edit().remove("ring").remove("ringCaption").remove("ringScene").apply();c.stopService(Intent(c,OrbitClockRingService::class.java));c.getSystemService(NotificationManager::class.java).cancel(201);return
        }
        var fired:JSONObject?=null
        var label="Timer finished";var tone="orbit";var caption="";var scene="nova";var music="";var autoMusic=false
        if(id==TEST_ID){
            // A killed process may leave the saved ring ID behind. Only a live
            // ringing service or current alarm notification preempts this test.
            if(OrbitClockRingService.running() || c.getSystemService(NotificationManager::class.java).activeNotifications.any{it.id==201})return
            label="Lock screen test";caption="Orbit alarm test · stops in 20 seconds"
        }else if(id=="timer"){val t=timer(c);if(!t.optBoolean("running")||remaining(c,t)>1500)return;t.put("running",false).put("finished",true).put("remaining",0).put("paused",false);prefs(c).edit().putString("timer",t.toString()).commit()}
        else{val rows=alarms(c);val row=rows.find{it.getString("id")==id&&it.optBoolean("enabled")}?:return;autoMusic=row.optBoolean("autoMusic");music=OrbitMusic.link(row.optString("musicUrl"))?.toString().orEmpty();caption=row.optString("caption").take(240);scene=sceneName(row.optString("scene"));label=row.optString("label","Alarm");tone=row.optString("tone","orbit");val calendar=Calendar.getInstance();row.put("lastDay","${calendar.get(Calendar.YEAR)}-${calendar.get(Calendar.DAY_OF_YEAR)}").remove("snoozeAt");if(row.optJSONArray("days")?.length()==0)row.put("enabled",false);prefs(c).edit().putString("alarms",JSONArray(rows).toString()).apply();fired=row}
        prefs(c).edit().putString("ring",id).putString("ringLabel",label).putString("ringCaption",caption).putString("ringScene",scene).putString("ringMusic",music).putBoolean("ringAuto",autoMusic).apply()
        // A single immediate foreground notification prevents SystemUI merging
        // the initial full-screen request into a silent service update.
        val ring=Intent(c,OrbitClockRingService::class.java).putExtra("id",id).putExtra("label",label).putExtra("tone",tone)
        try{if(Build.VERSION.SDK_INT>=26)c.startForegroundService(ring)else c.startService(ring)}catch(_:Exception){
            runCatching {
                val manager=c.getSystemService(NotificationManager::class.java)
                manager.cancel(201)
                manager.notify(201,notification(c,id,label,true))
            }
        }
        // Other alarms are already scheduled, including any due this minute.
        fired?.let{next(it,System.currentTimeMillis())}?.let{schedule(c,id,it)}
    }
    fun notification(c:Context,id:String,label:String,fallback:Boolean=false):Notification {
        val manager=c.getSystemService(NotificationManager::class.java)
        val channel=if(fallback)"orbit-clock-fallback-v2" else CHANNEL
        if(Build.VERSION.SDK_INT>=26)manager.createNotificationChannel(NotificationChannel(channel,"Alarms and timers",NotificationManager.IMPORTANCE_HIGH).apply{setSound(if(fallback)android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_ALARM) else null,AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());enableVibration(true)})
        val builder=NotificationCompat.Builder(c,channel)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setSmallIcon(R.drawable.orbit_notification).setContentTitle(label).setContentText("Orbit Clock").setCategory(NotificationCompat.CATEGORY_ALARM).setPriority(NotificationCompat.PRIORITY_MAX).setOngoing(true).setContentIntent(open(c,id)).setTimeoutAfter(120000)
        if(id!=TEST_ID)builder.addAction(0,"Snooze 5 min",token(c,id,"snooze"))
        builder.addAction(0,"Stop",token(c,id,"stop"))
        builder.setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(NotificationCompat.Builder(c,channel).setSmallIcon(R.drawable.orbit_notification)
                .setContentTitle("Orbit Clock").setContentText(if(id=="timer")"Timer finished" else "Alarm ringing")
                .setCategory(NotificationCompat.CATEGORY_ALARM).setContentIntent(open(c,id)).build())
        OrbitWake.delivery(c,"alarm",channel,false)
        if(Build.VERSION.SDK_INT<34||manager.canUseFullScreenIntent())builder.setFullScreenIntent(open(c,id,true),true)
        return builder.build()
    }
    private fun sceneName(value:String) = if(value in listOf("dawn","tide","nova","aurora","dunes","voyage")) value else "dawn"
    fun scene(c:Context) = sceneName(prefs(c).getString("ringScene",null).orEmpty())
    fun autoplay(c:Context)=prefs(c).getBoolean("ringAuto",false)
    fun music(c:Context)=prefs(c).getString("ringMusic",null).orEmpty()
    fun caption(c:Context) = prefs(c).getString("ringCaption",null).orEmpty()
    fun ringing(c:Context,id:String)=prefs(c).getString("ring",null)==id
    fun label(c:Context)=prefs(c).getString("ringLabel","Orbit alarm")!!
}
class OrbitClockReceiver:BroadcastReceiver(){override fun onReceive(context:Context,intent:Intent){runCatching{OrbitClock.receive(context,intent)
        if(intent.action=="fire") Handler(Looper.getMainLooper()).postDelayed({runCatching{OrbitWidgets.refreshClock(context.applicationContext)}},2000)
        else OrbitWidgets.refreshClock(context)}}}
class OrbitClockRingService:Service(){
    companion object {
        private var active:OrbitClockRingService?=null
        fun running()=active!=null
        fun musicPlaying(id:String){
            val service=active?:return
            if(id!=service.ringId)return
            service.handler.removeCallbacks(service.restoreTone)
            service.handler.postDelayed(service.restoreTone,1600)
            runCatching{service.player?.setVolume(0f,0f)}
        }
    }
    private val restoreTone=Runnable{runCatching{player?.setVolume(1f,1f)}}

    private var player:MediaPlayer?=null;private var wake:PowerManager.WakeLock?=null;private val handler=Handler(Looper.getMainLooper());private var ringId=""
    override fun onBind(intent:Intent?)=null
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int {
        val id=intent?.getStringExtra("id")?:return START_NOT_STICKY;if(!OrbitClock.ringing(this,id)){stopSelf();return START_NOT_STICKY};ringId=id;active=this
        val label=intent.getStringExtra("label")?:"Orbit alarm"
        val alert=OrbitClock.notification(this,id,label)
        try{startForeground(201,alert)}catch(_:RuntimeException){
            runCatching { getSystemService(NotificationManager::class.java).notify(201,OrbitClock.notification(this,id,label,true)) }
            stopSelf();return START_NOT_STICKY
        }
        alert.fullScreenIntent?.let { target ->
            OrbitWake.guard(this,"alarm",OrbitClock.CHANNEL,target){active===this&&OrbitClock.ringing(this,id)}
        }
        player?.release();player=null
        if(wake?.isHeld==true)wake?.release();wake=getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"Orbit:alarm").apply{acquire(125000)}
        val selectedTone = intent.getStringExtra("tone") ?: "orbit"
        player = runCatching { OrbitAlarmTones.play(this, selectedTone, loop = true) }.getOrNull()
        handler.removeCallbacksAndMessages(null);handler.postDelayed({OrbitClock.receive(this,Intent().setAction("stop").setData(Uri.parse("orbit-clock://alarm/"+Uri.encode(id))))},if(id==OrbitClock.TEST_ID)20000L else 120000L)
        return START_NOT_STICKY
    }
    override fun onDestroy(){if(active===this)active=null;handler.removeCallbacksAndMessages(null);player?.release();if(wake?.isHeld==true)wake?.release();stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy()}
}
