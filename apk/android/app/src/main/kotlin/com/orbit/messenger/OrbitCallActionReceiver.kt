package com.orbit.messenger

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** A capability authorizes only declining this one call for at most 45 seconds.
 * It cannot read messages, answer calls, or access the recipient's account. */
class OrbitCallActionReceiver:BroadcastReceiver(){
    override fun onReceive(context:Context,intent:Intent){
        val row=OrbitIncomingPush.current(context)?:return
        val path=intent.data?.pathSegments?:return
        if(intent.action!="com.orbit.messenger.CALL"||path.size!=2||path[0]!=row.optString("id")||path[1]!="decline"||intent.getStringExtra("orbit-call-token")!=row.optString("token"))return
        OrbitIncomingPush.end(context,row.getString("id"))
        val pending=goAsync()
        Thread {
            try {
                val proof=row.optString("declineToken");val expires=row.optLong("declineExpires")
                if(!proof.matches(Regex("[A-Za-z0-9_-]{43}"))||expires<=System.currentTimeMillis())return@Thread
                val body=JSONObject().put("id",row.getString("id")).put("account",row.getString("account")).put("expires",expires).put("proof",proof).toString().toByteArray()
                for(attempt in 0..1){
                    if(System.currentTimeMillis()>=expires)break
                    val connection=URL("https://dhtbiggamuwoqurguhib.supabase.co/functions/v1/orbit-message-push").openConnection() as HttpURLConnection
                    val accepted=try {
                        connection.requestMethod="POST";connection.connectTimeout=2000;connection.readTimeout=2000;connection.instanceFollowRedirects=false
                        connection.setRequestProperty("Content-Type","application/json");connection.setRequestProperty("x-orbit-call-action","decline")
                        connection.setRequestProperty("Authorization","Bearer "+context.getString(R.string.orbit_public_anon_key));connection.doOutput=true
                        connection.outputStream.use{it.write(body)};connection.responseCode in 200..299
                    }catch(_:Exception){false}finally{connection.disconnect()}
                    if(accepted)break
                }
            }finally{pending.finish()}
        }.start()
    }
}
