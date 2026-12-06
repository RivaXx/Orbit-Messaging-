package com.orbit.messenger

import android.content.Context
import org.json.JSONObject
import java.util.UUID

/** Bounded call handoff survives an Activity/process restart. No session token. */
internal object OrbitIncomingPush {
    @Volatile var earlyNotificationId:String?=null
    private fun prefs(c:Context)=c.getSharedPreferences("orbit-incoming-push",Context.MODE_PRIVATE)
    @Synchronized fun stage(c:Context,id:String,account:String,binding:String,title:String,expires:Long,preview:Boolean,declineToken:String?=null,declineExpires:Long=0,avatar:String?=null):JSONObject? {
        val p=prefs(c)
        if(p.getLong("ended-$id",0)>System.currentTimeMillis())return null
        val prior=current(c)
        if(prior?.optString("id")==id&&(prior.optBoolean("declining")||prior.optBoolean("answering")))return null
        val token=if(prior?.optString("id")==id)prior.getString("token")else UUID.randomUUID().toString()
        val row=JSONObject().put("id",id).put("account",account).put("binding",binding).put("title",title.take(80))
            .put("expires",expires).put("preview",preview).put("token",token).put("avatar",if(preview)avatar.orEmpty().take(1800)else "")
        if(declineToken?.matches(Regex("[A-Za-z0-9_-]{43}"))==true&&declineExpires>System.currentTimeMillis()&&declineExpires<=System.currentTimeMillis()+90000)
            row.put("declineToken",declineToken).put("declineExpires",declineExpires)
        else if(prior?.optString("id")==id)row.put("declineToken",prior.optString("declineToken")).put("declineExpires",prior.optLong("declineExpires"))
        p.edit().putString("current",row.toString()).commit()
        return row
    }
    @Synchronized fun current(c:Context):JSONObject? {
        val row=runCatching{JSONObject(prefs(c).getString("current",null)?:return null)}.getOrNull()?:return null
        val push=c.getSharedPreferences("orbit-fcm",Context.MODE_PRIVATE)
        return row.takeIf{push.getBoolean("enabled",false)&&it.optString("account")==push.getString("owner","")&&it.optString("binding")==push.getString("binding","")&&it.optLong("expires")>System.currentTimeMillis()}
    }
    @Synchronized fun end(c:Context,id:String) {
        val p=prefs(c);val edit=p.edit()
        p.all.keys.filter{it.startsWith("ended-")&&p.getLong(it,0)<System.currentTimeMillis()}.forEach{edit.remove(it)}
        edit.putLong("ended-$id",System.currentTimeMillis()+120000)
        if(runCatching{JSONObject(p.getString("current","{}")!!).optString("id")}.getOrNull()==id){edit.remove("current");c.stopService(android.content.Intent(c,OrbitIncomingRingService::class.java));c.getSystemService(android.app.NotificationManager::class.java).cancel(6174)}
        if(earlyNotificationId==id)earlyNotificationId=null
        edit.commit()
        c.sendBroadcast(android.content.Intent("com.orbit.messenger.CALL_CLEARED").setPackage(c.packageName).putExtra("id",id))
    }
    @Synchronized fun silence(c:Context,id:String){
        val call=current(c)?.takeIf{it.optString("id")==id}?:return
        prefs(c).edit().putString("current",call.put("declining",true).toString()).commit()
        c.stopService(android.content.Intent(c,OrbitIncomingRingService::class.java))
        c.getSystemService(android.app.NotificationManager::class.java).apply{cancel(6174);cancel("orbit-call-$id",0)};if(earlyNotificationId==id)earlyNotificationId=null
    }
    @Synchronized fun answering(c:Context,id:String){
        val call=current(c)?.takeIf{it.optString("id")==id}?:return
        prefs(c).edit().putString("current",call.put("answering",true).toString()).commit()
        c.stopService(android.content.Intent(c,OrbitIncomingRingService::class.java))
        c.getSystemService(android.app.NotificationManager::class.java).apply{cancel(6174);cancel("orbit-call-$id",0)};if(earlyNotificationId==id)earlyNotificationId=null
    }
    fun clear(c:Context){earlyNotificationId=null;prefs(c).edit().clear().commit();c.stopService(android.content.Intent(c,OrbitIncomingRingService::class.java));c.getSystemService(android.app.NotificationManager::class.java).cancel(6174)}
}
