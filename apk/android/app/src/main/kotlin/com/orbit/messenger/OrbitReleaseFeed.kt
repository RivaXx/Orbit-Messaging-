package com.orbit.messenger

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

internal object OrbitReleaseFeed {
    private const val reminderJob = 191
    private fun prefs(context: Context) = context.getSharedPreferences("orbit-updates", Context.MODE_PRIVATE)

    @Suppress("DEPRECATION")
    fun pending(context: Context): JSONObject? {
        val saved = prefs(context).getString("pending", null) ?: return null
        val data = runCatching { JSONObject(saved) }.getOrNull()
        val info = context.packageManager.getPackageInfo(context.packageName, 0)
        val installed = if (android.os.Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()
        if (data == null || data.optLong("versionCode") <= installed ||
            !File(context.filesDir, "orbit-update/orbit-update.apk").isFile) {
            clearPending(context)
            return null
        }
        return data
    }

    fun clearPending(context: Context) {
        prefs(context).edit().remove("pending").apply()
        File(context.filesDir, "orbit-update/orbit-update.apk").delete()
        context.getSystemService(NotificationManager::class.java).cancel(reminderJob)
        context.getSystemService(JobScheduler::class.java).cancel(reminderJob)
    }

    fun savePending(context: Context, data: JSONObject) {
        check(prefs(context).edit().putString("pending", data.toString()).commit())
        runCatching {
            remind(context)
            context.getSystemService(JobScheduler::class.java).schedule(
                JobInfo.Builder(reminderJob, ComponentName(context, OrbitUpdateJob::class.java))
                    .setMinimumLatency(3 * 60 * 60 * 1000L).setPersisted(true).build())
        }
    }

    fun remind(context: Context) {
        val release = pending(context) ?: return
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return
        val manager = context.getSystemService(NotificationManager::class.java)
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel("orbit-updates-v1", "App updates", NotificationManager.IMPORTANCE_DEFAULT))
        }
        val intent = Intent(context, OrbitActivity::class.java)
            .setAction("com.orbit.messenger.SHOW_UPDATE")
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val tap = PendingIntent.getActivity(context, reminderJob, intent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        manager.cancel(190)
        try {
            manager.notify(reminderJob, NotificationCompat.Builder(context, "orbit-updates-v1")
                .setSmallIcon(R.drawable.orbit_notification)
                .setContentTitle("Install Orbit " + release.getString("versionName"))
                .setContentText("Your update is downloaded and ready to install.")
                .setContentIntent(tap).setAutoCancel(true).build())
        } catch (_: SecurityException) { }
    }

    fun read(): JSONObject {
        for (address in listOf("https://orbit-messaging.vercel.app/orbit-update.json", "https://raw.githubusercontent.com/RivaXx/Orbit-Messaging-/main/orbit-update.json")) {
            val connection = URL(address).openConnection() as HttpURLConnection
            try {
                connection.connectTimeout = 6000; connection.readTimeout = 8000
                connection.instanceFollowRedirects = false
                connection.setRequestProperty("Cache-Control", "no-cache")
                check(connection.responseCode == 200)
                val bytes = connection.inputStream.use { input ->
                    val output=java.io.ByteArrayOutputStream();val chunk=ByteArray(4096)
                    while(true){val count=input.read(chunk);if(count<0)break;output.write(chunk,0,count);check(output.size()<=65536)}
                    output.toByteArray()
                }
                check(bytes.size <= 65536)
                val release = JSONObject(String(bytes, Charsets.UTF_8))
                val name = release.getString("versionName")
                check(name.matches(Regex("[0-9]+\\.[0-9]+\\.[0-9]+")) && release.getLong("versionCode") > 0)
                check(release.getString("sha256").matches(Regex("[0-9a-fA-F]{64}")))
                check(release.getString("downloadUrl") == "https://github.com/RivaXx/Orbit-Messaging-/releases/download/v$name/Orbit-Messenger-v$name.apk")
                return release
            } catch (_: Exception) { /* Try the independent release feed. */ }
            finally { connection.disconnect() }
        }
        error("Orbit could not reach either update service. Try another connection or open the release downloads.")
    }
    @Suppress("DEPRECATION")
    @Synchronized fun notify(context: Context, release: JSONObject) {
        val installed = context.packageManager.getPackageInfo(context.packageName,0).let { if(android.os.Build.VERSION.SDK_INT>=28)it.longVersionCode else it.versionCode.toLong() }
        val code = release.getLong("versionCode")
        val prefs = context.getSharedPreferences("orbit-updates", Context.MODE_PRIVATE)
        if (code <= installed || prefs.getLong("notified",0) >= code || pending(context)?.optLong("versionCode")==code || !NotificationManagerCompat.from(context).areNotificationsEnabled()) return
        val manager = context.getSystemService(NotificationManager::class.java)
        if(android.os.Build.VERSION.SDK_INT>=26)manager.createNotificationChannel(NotificationChannel("orbit-updates-v1","App updates",NotificationManager.IMPORTANCE_DEFAULT))
        if(android.os.Build.VERSION.SDK_INT>=26 && manager.getNotificationChannel("orbit-updates-v1")?.importance==NotificationManager.IMPORTANCE_NONE)return
        val intent = Intent(context,OrbitActivity::class.java).setAction("com.orbit.messenger.SHOW_UPDATE").addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val tap = PendingIntent.getActivity(context,190,intent,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        try {
            manager.notify(190,NotificationCompat.Builder(context,"orbit-updates-v1").setSmallIcon(R.drawable.orbit_notification)
                .setContentTitle("Orbit ${release.getString("versionName")} is ready")
                .setContentText("Open Orbit to review and install the update.").setContentIntent(tap).setAutoCancel(true).build())
            prefs.edit().putLong("notified",code).apply()
        } catch (_: SecurityException) { }
    }
    fun schedule(context: Context) {
        val scheduler=context.getSystemService(JobScheduler::class.java)
        val interval=60*60*1000L
        // Replacing a periodic job restarts its clock. Leave a healthy job alone.
        val job=if(android.os.Build.VERSION.SDK_INT>=24)scheduler.getPendingJob(190)else scheduler.allPendingJobs.find{it.id==190}
        if(job?.intervalMillis==interval && job.isPersisted)return
        scheduler.schedule(JobInfo.Builder(190,ComponentName(context,OrbitUpdateJob::class.java))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(interval).setPersisted(true).build())
    }
}
class OrbitUpdateReceiver:android.content.BroadcastReceiver(){
    override fun onReceive(context:Context,intent:Intent){
        if(intent.action!=Intent.ACTION_MY_PACKAGE_REPLACED && intent.action!=Intent.ACTION_BOOT_COMPLETED)return
        if(intent.action==Intent.ACTION_MY_PACKAGE_REPLACED){
            OrbitWake.observe(context)
            context.getSystemService(NotificationManager::class.java).cancel(190)
            OrbitReleaseFeed.pending(context)
        }
        OrbitReleaseFeed.schedule(context)
    }
}
class OrbitUpdateJob : JobService() {
    private val worker = Executors.newSingleThreadExecutor()
    @Volatile private var stopped = false
    override fun onStartJob(params: JobParameters): Boolean {
        if (params.jobId == 191) {
            OrbitReleaseFeed.remind(this)
            return false
        }
        stopped=false
        worker.execute { val result=runCatching { OrbitReleaseFeed.read() }; if(!stopped){result.onSuccess{OrbitReleaseFeed.notify(this,it)};jobFinished(params,result.isFailure)} }
        return true
    }
    override fun onStopJob(params: JobParameters): Boolean { stopped=true; return true }
    override fun onDestroy() { stopped=true;worker.shutdownNow();super.onDestroy() }
}
