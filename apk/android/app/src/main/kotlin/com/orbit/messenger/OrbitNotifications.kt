package com.orbit.messenger

import android.Manifest
import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.graphics.drawable.IconCompat
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Color
import java.util.UUID
import androidx.core.content.ContextCompat
import org.json.JSONObject

internal class OrbitNotifications(private val activity: Context) {
    companion object {
        private val revisions=java.util.concurrent.ConcurrentHashMap<String,Long>()
        private val revision=java.util.concurrent.atomic.AtomicLong()
    }
    private val manager = activity.getSystemService(NotificationManager::class.java)
    private val prefs = activity.getSharedPreferences("orbit-notification-permission", Activity.MODE_PRIVATE)

    private var pendingAction: JSONObject? = null
    private val avatars=OrbitNotificationAvatars(activity)
    private val logo by lazy { android.graphics.BitmapFactory.decodeResource(activity.resources,R.mipmap.ic_launcher) }
    fun clearPrivateAvatars(){avatars.clear();revisions.clear()}
    fun close(){avatars.close()}

    private fun messageTap(room: String, account: String, action: String): PendingIntent {
        val key = "action-$room"
        val existing = runCatching { JSONObject(prefs.getString(key, "")!!) }.getOrNull()
        val token = if (existing?.optString("account") == account) existing.optString("token") else UUID.randomUUID().toString()
        val saved=prefs.all.filterKeys{it.startsWith("action-")}.toList().sortedBy{runCatching{JSONObject(it.second as String).optLong("at")}.getOrDefault(0)}
        if(saved.size>=50&&!prefs.contains(key))prefs.edit().remove(saved.first().first).apply()
        prefs.edit().putString(key, JSONObject().put("token",token).put("room",room).put("account",account).put("at",System.currentTimeMillis()).toString()).apply()
        val target=Intent(activity,OrbitActivity::class.java).setAction("com.orbit.messenger.MESSAGE")
            .setData(Uri.parse("orbit-message://notification/"+Uri.encode(room)+"/"+action)).putExtra("orbit-message-token",token)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(activity,0,target,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    fun capture(intent: Intent) {
        if(intent.action!="com.orbit.messenger.MESSAGE")return
        val uri=intent.data?:return
        if(uri.scheme!="orbit-message"||uri.host!="notification"||uri.pathSegments.size!=2)return
        val room=uri.pathSegments[0];val action=uri.pathSegments[1]
        if(action !in setOf("open","reply","read","mute","activity"))return
        val saved=runCatching{JSONObject(prefs.getString("action-$room","")!!)}.getOrNull()?:return
        if(saved.optString("token")!=intent.getStringExtra("orbit-message-token")||System.currentTimeMillis()-saved.optLong("at") !in 0..86400000)return
        pendingAction=JSONObject(saved.toString()).put("action",action)
    }
    fun takeAction(account:String):JSONObject? {
        val action=pendingAction?:return null
        pendingAction=null
        return if(action.optString("account")==account)action else null
    }
    private fun avatar(name:String):Bitmap {
        val image=Bitmap.createBitmap(96,96,Bitmap.Config.ARGB_8888);val canvas=Canvas(image)
        val paint=Paint(Paint.ANTI_ALIAS_FLAG);paint.color=Color.rgb(49,72,91);canvas.drawCircle(48f,48f,48f,paint)
        paint.color=Color.WHITE;paint.textSize=40f;paint.textAlign=Paint.Align.CENTER
        val initial=name.codePoints().findFirst().orElse(79);canvas.drawText(String(Character.toChars(initial)).uppercase(),48f,62f,paint);return image
    }

    fun enabled(): Boolean = NotificationManagerCompat.from(activity).areNotificationsEnabled() &&
        (Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)

    fun request(launcher: (String) -> Unit, done: (Boolean) -> Unit) {
        val foreground = activity as? Activity ?: return done(false)
        when {
            enabled() -> done(true)
            Build.VERSION.SDK_INT >= 33 && (!prefs.getBoolean("requested", false) || foreground.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) -> {
                prefs.edit().putBoolean("requested", true).apply()
                launcher(Manifest.permission.POST_NOTIFICATIONS)
            }
            else -> {
                val settings = if (Build.VERSION.SDK_INT >= 26) {
                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
                } else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${activity.packageName}"))
                activity.startActivity(settings)
                done(false)
            }
        }
    }

    fun show(args: JSONObject, unlocked: Boolean): Boolean {
        if (!enabled()) return false
        val kind = args.optString("kind")
        val suppliedTag = args.getString("tag")
        val room=args.optString("room").take(160);val account=args.optString("account").take(80)
        val conversation=kind=="message"&&room.matches(Regex("[a-zA-Z0-9_-]{1,160}"))&&account.isNotBlank()
        val tag = if(conversation)"orbit-room-$room" else suppliedTag
        require(kind in setOf("message", "call", "reminder", "test", "activity") && suppliedTag.length in 1..100)
        val silent = args.optBoolean("silent")
        val channel = if (silent) "orbit-silent-v1" else if (kind == "call") "orbit-calls-v1" else "orbit-messages-v1"
        if (Build.VERSION.SDK_INT >= 26) {
            val name = if (silent) "Silent Orbit alerts" else if (kind == "call") "Orbit calls" else "Orbit messages and reminders"
            val importance = if (silent) NotificationManager.IMPORTANCE_LOW else NotificationManager.IMPORTANCE_HIGH
            manager.createNotificationChannel(NotificationChannel(channel, name, importance))
            if (manager.getNotificationChannel(channel)?.importance == NotificationManager.IMPORTANCE_NONE) return false
        }
        val preview = unlocked && args.optBoolean("preview")
        val delivery=OrbitNotificationDelivery.presentation(activity,account,suppliedTag,preview)
        if(delivery==0 || delivery==2 && manager.activeNotifications.none { it.tag==tag }) return true
        val launch = Intent(activity, OrbitActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val sameConversationOwner=conversation && runCatching{JSONObject(prefs.getString("action-$room","")!!).optString("account")==account}.getOrDefault(false)
        val tap = if(kind=="activity")messageTap("activity",account,"activity") else if(room.matches(Regex("[a-zA-Z0-9_-]{1,160}"))&&account.isNotBlank())messageTap(room,account,"open") else PendingIntent.getActivity(activity, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val defaultText = if(kind=="activity")"New Orbit activity" else if (kind == "call") "Incoming Orbit call" else if (kind == "reminder") "An Orbit reminder is due" else "You have a new message."
        val builder = NotificationCompat.Builder(activity, channel).setSmallIcon(R.drawable.orbit_notification)
            .setContentTitle(if (preview || kind == "test") args.optString("title", "Orbit").take(80) else "Orbit Messenger")
            .setContentText(if (preview || kind == "test") args.optString("body", defaultText).take(160) else defaultText)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setAutoCancel(true).setOnlyAlertOnce(delivery==2).setSilent(silent||delivery==2)
            .setPriority(if (silent) NotificationCompat.PRIORITY_LOW else NotificationCompat.PRIORITY_HIGH).setContentIntent(tap)
        if (!silent && Build.VERSION.SDK_INT < 26) builder.setDefaults(NotificationCompat.DEFAULT_ALL)
        if (kind == "message") {
            val name=if(preview)args.optString("title","Orbit").take(80) else "Orbit Messenger"
            val photo=if(preview)args.optString("avatar")else ""
            val cached=avatars.cached(account,photo)
            val icon=cached?:avatar(name)
            val sender=Person.Builder().setName(name).setKey(if(preview)args.optString("sender",room) else "Orbit").setIcon(IconCompat.createWithBitmap(icon)).build()
            // Both the page and FCM can post. Recover only the still-visible,
            // same-account conversation, never a stale local copy after dismissal.
            val previous=if(conversation)manager.activeNotifications.firstOrNull{it.tag==tag}?.notification else null

            if(delivery==2 && previous?.extras?.getString("orbit.event")!=suppliedTag)return true
            val lines=mutableListOf<Triple<String,Long,Person>>()
            if(preview&&sameConversationOwner&&previous!=null&&previous.extras.getBoolean("orbit.detailed")){
                val prior=NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(previous)
                prior?.messages?.takeLast(5)?.forEach{lines.add(Triple(it.text.toString(),it.timestamp,it.person?:sender))}
            }
            builder.addExtras(android.os.Bundle().apply{putString("orbit.event",suppliedTag);putBoolean("orbit.detailed",preview)})
            builder.setColor(Color.rgb(38,132,179)).setShowWhen(true).setAutoCancel(true)
            if(preview)builder.addPerson(sender)
            val body=if(preview)args.optString("body",defaultText).take(500) else defaultText
            lines.add(Triple(body,System.currentTimeMillis(),sender));while(lines.size>6)lines.removeAt(0)

            val style=NotificationCompat.MessagingStyle(Person.Builder().setName("You").build()).setGroupConversation(preview&&args.optBoolean("group"))
            if(preview&&args.optBoolean("group"))style.setConversationTitle(args.optString("conversation","Group chat").take(80))
            for((text,at,author) in lines)style.addMessage(text,at,author)
            builder.setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setPublicVersion(NotificationCompat.Builder(activity,channel)
                    .setSmallIcon(R.drawable.orbit_notification).setCategory(NotificationCompat.CATEGORY_MESSAGE)
                    .setContentTitle("Orbit").setContentText(if(lines.size>1)"${lines.size} new messages" else "New message")
                    .setContentIntent(tap).build())
                .setLargeIcon(if(preview)icon else logo).setStyle(style).setNumber(lines.size)
            if(conversation)for((action,title)in listOf("reply" to "Reply","read" to "Mark as read","mute" to "Mute"))
                builder.addAction(NotificationCompat.Action.Builder(0,title,messageTap(room,account,action))
                    .setSemanticAction(when(action){
                        "reply" -> NotificationCompat.Action.SEMANTIC_ACTION_REPLY
                        "read" -> NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ
                        else -> NotificationCompat.Action.SEMANTIC_ACTION_MUTE
                    }).build())
            val version=revision.incrementAndGet();revisions[tag]=version
            while(revisions.size>32){val oldest=revisions.keys.firstOrNull()?:break;revisions.remove(oldest)}
            if(preview&&cached==null)avatars.request(account,photo){bitmap->
                val background=activity.getSharedPreferences("orbit-fcm",Context.MODE_PRIVATE)
                val mayPreview=if(activity is OrbitActivity)activity.notificationPreviewAllowed()else background.getBoolean("enabled",false)&&background.getBoolean("previews",false)&&background.getString("owner","")==account
                if(revisions[tag]!=version||!mayPreview||!enabled())return@request
                if(manager.activeNotifications.none{it.tag==tag&&it.notification.extras.getString("orbit.event")==suppliedTag})return@request
                for(i in lines.indices){val row=lines[i];if(row.third.key==sender.key)lines[i]=Triple(row.first,row.second,row.third.toBuilder().setIcon(IconCompat.createWithBitmap(bitmap)).build())}
                val updated=NotificationCompat.MessagingStyle(Person.Builder().setName("You").build()).setGroupConversation(args.optBoolean("group"))
                if(args.optBoolean("group"))updated.setConversationTitle(args.optString("conversation","Group chat").take(80))
                for((text,at,author)in lines)updated.addMessage(text,at,author)
                // An avatar arriving later is a visual update, never a second alert.
                runCatching{manager.notify(tag,0,builder.setStyle(updated).setLargeIcon(bitmap).setOnlyAlertOnce(true).setSilent(true).build())}
            }
        }
        if (kind == "activity") builder.setCategory(NotificationCompat.CATEGORY_SOCIAL).setLargeIcon(logo).setStyle(NotificationCompat.BigTextStyle().bigText(if(preview)args.optString("body").take(300)else defaultText))
        if (kind == "call") builder.setCategory(NotificationCompat.CATEGORY_CALL).setTimeoutAfter(45000)
        try { manager.notify(tag, 0, builder.build()) } catch (_: SecurityException) { return false }
        return true
    }

    fun clear(tag: String) {revisions.remove(tag);manager.cancel(tag, 0);if(tag.startsWith("orbit-room-"))prefs.edit().remove("action-"+tag.removePrefix("orbit-room-")).apply()}
    fun clearAll() {pendingAction=null;clearPrivateAvatars();avatars.clear(true);manager.activeNotifications.filter{it.tag?.startsWith("orbit-")==true}.forEach{manager.cancel(it.tag,it.id)};prefs.edit().apply{prefs.all.keys.filter{it.startsWith("action-")}.forEach{remove(it)}}.apply()}

    fun incomingCall(id: String, caller: String, token: String, silent: Boolean, remaining: Long, foreground: Boolean = false): android.app.Notification? {
        if (!enabled()) return null
        val channel = if (silent) "orbit-incoming-silent-v2" else if(foreground)"orbit-incoming-ring-v3" else "orbit-incoming-v2"
        if (Build.VERSION.SDK_INT >= 26) {
            val configured = NotificationChannel(channel, if (silent) "Silent incoming calls" else "Incoming calls", NotificationManager.IMPORTANCE_HIGH)
            if (silent || foreground) {
                configured.setSound(null, null)
                configured.enableVibration(!silent)
            } else {
                configured.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
                    AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build())
            }
            manager.createNotificationChannel(configured)
            if (manager.getNotificationChannel(channel)?.importance == NotificationManager.IMPORTANCE_NONE) return null
        }
        fun action(kind: String, number: Int): PendingIntent {
            val target = Intent(activity, if(kind=="decline")OrbitCallActionReceiver::class.java else OrbitIncomingCallActivity::class.java).setAction("com.orbit.messenger.CALL")
                .setData(Uri.parse("orbit-call://incoming/$id/$kind"))
                .putExtra("orbit-call-token", token).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            if(kind!="decline")target.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
            return if(kind=="decline")PendingIntent.getBroadcast(activity,number,target,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
                else PendingIntent.getActivity(activity, number, target, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        }
        val view = action("view", 1)
        val decline = action("decline", 2)
        val answer = action("answer", 3)
        val saved=OrbitIncomingPush.current(activity)?.takeIf{it.optString("id")==id&&it.optBoolean("preview")}
        val photo=saved?.optString("avatar").orEmpty();val owner=saved?.optString("account").orEmpty()
        val cached=avatars.cached(owner,photo)
        val person = Person.Builder().setName(caller).setImportant(true).apply{cached?.let{setIcon(IconCompat.createWithBitmap(it))}}.build()
        val canOpenFullScreen = !silent && (Build.VERSION.SDK_INT < 34 || manager.canUseFullScreenIntent())
        val base = NotificationCompat.Builder(activity, channel).setSmallIcon(R.drawable.orbit_notification)
            .setContentTitle(caller).setContentText("Incoming Orbit call").setContentIntent(view)
            .setCategory(NotificationCompat.CATEGORY_CALL).setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setOngoing(true).setTimeoutAfter(remaining)
        cached?.let{base.setLargeIcon(it)}
        if(foreground&&saved!=null&&cached==null)avatars.request(owner,photo){bitmap->
            val now=OrbitIncomingPush.current(activity)
            if(now==null||now.optString("id")!=id||!now.optBoolean("preview")||OrbitIncomingRingService.ringingId!=id)return@request
            val existing=manager.activeNotifications.firstOrNull{it.id==6174}?.notification?:return@request
            val who=person.toBuilder().setIcon(IconCompat.createWithBitmap(bitmap)).build()
            runCatching{manager.notify(6174,NotificationCompat.Builder(activity,existing).setStyle(NotificationCompat.CallStyle.forIncomingCall(who,decline,answer)).setLargeIcon(bitmap).setOnlyAlertOnce(true).setSilent(true).build())}
        }
        if (Build.VERSION.SDK_INT < 26 && !silent) base.setDefaults(NotificationCompat.DEFAULT_ALL)
        val tag = "orbit-call-$id"
        // Android requires a full-screen intent or foreground service for CallStyle.
        if (foreground || canOpenFullScreen || Build.VERSION.SDK_INT < 31) {
            try {
                // Only the primary service notification requests the locked screen.
                OrbitWake.delivery(activity,"call",channel,silent)
                if (canOpenFullScreen) base.setFullScreenIntent(action("ring",4), true)
                base.setStyle(NotificationCompat.CallStyle.forIncomingCall(person, decline, answer))
                if(foreground)return base.setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).build()
                manager.notify(tag, 0, base.build())
                return null
            } catch (_: IllegalArgumentException) {
                base.setStyle(null).setFullScreenIntent(null, false)
            }
        }
        base.addAction(android.R.drawable.ic_menu_close_clear_cancel, "Decline", decline)
            .addAction(android.R.drawable.sym_action_call, "Answer", answer)
        manager.notify(tag, 0, base.build())
        return null
    }
}

/** Persist bounded delivery identities across the WebView/FCM race and process death. */
internal object OrbitNotificationDelivery {
    @Synchronized fun claim(context: Context, account: String, event: String): Boolean = presentation(context,account,event,false)==1
    @Synchronized fun presentation(context: Context, account: String, event: String, detailed:Boolean):Int {
        if(account.isBlank() || event.startsWith("orbit-test-")) return 1
        val prefs=context.getSharedPreferences("orbit-notification-delivery",Context.MODE_PRIVATE)
        val raw=java.security.MessageDigest.getInstance("SHA-256").digest((account+":"+event).toByteArray())
        val key=raw.joinToString(""){"%02x".format(it)}
        val now=System.currentTimeMillis()
        if(now-prefs.getLong(key,0L) in 0..86_400_000L){if(detailed&&prefs.getLong(key+"-detail",0L)==0L){prefs.edit().putLong(key+"-detail",now).commit();return 2};return 0}
        val edit=prefs.edit()
        prefs.all.entries.sortedBy{it.value as? Long ?: 0L}.take((prefs.all.size-255).coerceAtLeast(0)).forEach{edit.remove(it.key)}
        if(detailed)edit.putLong(key+"-detail",now)else edit.remove(key+"-detail")
        edit.putLong(key,now).commit()
        return 1
    }
}
