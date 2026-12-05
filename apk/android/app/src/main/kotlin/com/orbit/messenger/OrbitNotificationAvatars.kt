package com.orbit.messenger

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Handler
import android.os.Looper
import android.net.Uri
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.ArrayBlockingQueue

/** Small, account-scoped memory cache. Never downloads chat attachments or follows redirects. */
internal class OrbitNotificationAvatars {
    private data class Entry(val bitmap:Bitmap,val at:Long)
    private val cache=linkedMapOf<String,Entry>()
    private val pending=mutableMapOf<String,MutableList<(Bitmap)->Unit>>()
    private val main=Handler(Looper.getMainLooper())
    private val worker=ThreadPoolExecutor(1,1,15,TimeUnit.SECONDS,ArrayBlockingQueue<Runnable>(32),ThreadPoolExecutor.AbortPolicy())
    init {worker.allowCoreThreadTimeOut(true)}
    @Volatile private var epoch=0
    fun allowed(value:String):Boolean=runCatching {
        val uri=Uri.parse(value)
        uri.scheme=="https"&&uri.port==-1&&uri.userInfo==null&&value.length<=4096&&(
            uri.host=="dhtbiggamuwoqurguhib.supabase.co"&&(uri.path.orEmpty().startsWith("/storage/v1/object/public/")||uri.path.orEmpty().startsWith("/storage/v1/object/sign/"))&&uri.path.orEmpty().contains("/avatars/")||
            uri.host=="orbit-messaging.vercel.app"&&uri.path.orEmpty().startsWith("/assets/")&&uri.path.orEmpty().matches(Regex(".*\\.(png|webp|jpe?g)"))||
            uri.host in setOf("lh3.googleusercontent.com","lh4.googleusercontent.com","lh5.googleusercontent.com","lh6.googleusercontent.com")&&uri.path.orEmpty().startsWith("/a"))
    }.getOrDefault(false)
    @Synchronized fun cached(account:String,url:String):Bitmap? {
        val key=account+":"+url;val entry=cache.remove(key)?:return null
        if(System.currentTimeMillis()-entry.at>900000)return null
        cache[key]=entry;return entry.bitmap
    }
    @Synchronized fun request(account:String,url:String,ready:(Bitmap)->Unit){
        if(!allowed(url))return
        cached(account,url)?.let{main.post{ready(it)};return}
        val key=account+":"+url;pending[key]?.let{if(it.size>=8)it.removeAt(0);it.add(ready);return}
        if(pending.size>=32)return
        pending[key]=mutableListOf(ready);val generation=epoch
        try{worker.execute {
            val bitmap=if(generation==epoch)runCatching{download(url)}.getOrNull()else null
            main.post {
                synchronized(this){if(generation!=epoch)return@post;val callbacks=pending.remove(key)?:return@post
                    if(bitmap!=null){cache[key]=Entry(bitmap,System.currentTimeMillis());while(cache.size>32)cache.remove(cache.keys.first());callbacks.forEach{it(bitmap)}}}
            }
        }}catch(_:java.util.concurrent.RejectedExecutionException){pending.remove(key)}
    }
    private fun download(url:String):Bitmap {
        val connection=URL(url).openConnection() as HttpURLConnection
        try{
            connection.instanceFollowRedirects=false;connection.connectTimeout=2500;connection.readTimeout=2500
            check(connection.responseCode==200);check(connection.contentLengthLong<=524288)
            check(connection.contentType?.substringBefore(';') in setOf("image/png","image/jpeg","image/webp","image/gif"))
            val bytes=connection.inputStream.use{input->val out=java.io.ByteArrayOutputStream();val buffer=ByteArray(8192);while(true){val size=input.read(buffer);if(size<0)break;check(out.size()+size<=524288);out.write(buffer,0,size)};out.toByteArray()}
            val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true};BitmapFactory.decodeByteArray(bytes,0,bytes.size,bounds)
            check(bounds.outWidth in 1..8192&&bounds.outHeight in 1..8192)
            val options=BitmapFactory.Options();while(bounds.outWidth/options.inSampleSize.coerceAtLeast(1)>192||bounds.outHeight/options.inSampleSize.coerceAtLeast(1)>192)options.inSampleSize=options.inSampleSize.coerceAtLeast(1)*2
            val decoded=BitmapFactory.decodeByteArray(bytes,0,bytes.size,options)?:error("Avatar unavailable")
            return Bitmap.createScaledBitmap(decoded,96,96,true).also{if(it!==decoded)decoded.recycle()}
        }finally{connection.disconnect()}
    }
    @Synchronized fun clear(){epoch++;cache.clear();pending.clear();worker.queue.clear()}
    fun close(){clear();worker.shutdownNow()}
}
