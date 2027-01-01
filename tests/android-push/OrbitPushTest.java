package com.orbit.smoke;
import android.app.*;
import android.content.*;
import android.os.*;
import org.json.*;
import java.lang.reflect.*;
import java.io.*;
import java.util.*;

/** Disposable Google APIs emulator only. No real account, conversation or message. */
public class OrbitPushTest extends Instrumentation {
 private Bundle arguments;
 @Override public void onCreate(Bundle data){arguments=data;super.onCreate(data);start();}
 private void require(boolean value,String message){if(!value)throw new AssertionError(message);}
 @Override public void onStart(){Bundle result=new Bundle();try{
  Context context=getTargetContext();ClassLoader loader=context.getClassLoader();
  getUiAutomation().executeShellCommand("pm grant com.orbit.messenger android.permission.POST_NOTIFICATIONS").close();
  Class<?> push=loader.loadClass("com.orbit.messenger.OrbitPush");Field instance=push.getDeclaredField("INSTANCE");instance.setAccessible(true);Object state=instance.get(null);
  Method begin=push.getMethod("begin",Context.class,String.class),prepare=push.getMethod("prepare",Context.class,String.class,String.class,String.class),activate=push.getMethod("activate",Context.class,JSONObject.class),receive=push.getMethod("receive",Context.class,Map.class),disable=push.getMethod("disable",Context.class);
  begin.setAccessible(true);prepare.setAccessible(true);activate.setAccessible(true);receive.setAccessible(true);disable.setAccessible(true);
  NotificationManager manager=context.getSystemService(NotificationManager.class);
  File fixtureFile=new File(context.getExternalFilesDir(null),"orbit-fcm-test.json");
  if("verify".equals(arguments.getString("mode"))){
   Notification found=null;for(int i=0;i<80&&found==null;i++){for(var row:manager.getActiveNotifications())if("orbit-room-fcm-test-room".equals(row.getTag()))found=row.getNotification();if(found==null)SystemClock.sleep(250);}
   require(found!=null,"FCM notification did not arrive after process kill");
   require(Notification.CATEGORY_MESSAGE.equals(found.category),"MessagingStyle category missing");
   require(found.getSmallIcon()!=null&&found.getLargeIcon()!=null,"Orbit notification branding missing");
   require(!found.extras.toString().contains("PRIVATE_TEST_TEXT"),"Untrusted preview leaked");
   require(found.contentIntent!=null&&found.actions.length==3,"Open/reply/read/mute routing missing");
   disable.invoke(state,context);fixtureFile.delete();result.putString("stream","PASS FCM: Google delivered to a killed app process; branded MessagingStyle notification and three guarded actions exist; private payload text is ignored.\n");finish(Activity.RESULT_OK,result);return;
  }
  String account="cccccccc-cccc-4ccc-8ccc-cccccccccccc",other="dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  String binding=(String)begin.invoke(state,context,account);
  JSONObject config=(JSONObject)prepare.invoke(state,context,account,"synthetic-token-12345678901234567890",binding);
  activate.invoke(state,context,config.put("muted",new JSONArray().put("muted-room")));
  Map<String,String> data=new HashMap<>();data.put("account",account);data.put("binding",binding);data.put("kind","message");data.put("tag","orbit-message-"+UUID.randomUUID());data.put("room","fcm-test-room");data.put("expires",String.valueOf(System.currentTimeMillis()+60000));data.put("body","PRIVATE_TEST_TEXT");
  if("updates".equals(arguments.getString("mode"))){
   var scheduler=context.getSystemService(android.app.job.JobScheduler.class);
   var job=scheduler.getPendingJob(190);
   require(job!=null&&job.isPersisted()&&job.getIntervalMillis()==3600000L,"No hourly job after upgrade");
   var feed=loader.loadClass("com.orbit.messenger.OrbitReleaseFeed");
   var instanceFeed=feed.getField("INSTANCE").get(null);
   var notify=feed.getMethod("notify",Context.class,JSONObject.class);
   var release=new JSONObject().put("versionCode",99999).put("versionName","test");
   notify.invoke(instanceFeed,context,release);SystemClock.sleep(700);
   long at=0;
   for(var n:manager.getActiveNotifications())if(n.getId()==190)at=n.getPostTime();
   require(at>0,"No update card");
   notify.invoke(instanceFeed,context,release);SystemClock.sleep(500);
   for(var n:manager.getActiveNotifications())if(n.getId()==190)require(n.getPostTime()==at,"Duplicate update posted");
   manager.cancel(190);context.getSharedPreferences("orbit-updates",0).edit().remove("notified").commit();
   result.putString("stream","PASS FCM harness: persisted hourly update job after replacement and single alert per release.\n");finish(Activity.RESULT_OK,result);return;
  }
  var lock=context.getSystemService(KeyguardManager.class);
  boolean secure=lock.isDeviceSecure();
  if("retention".equals(arguments.getString("mode"))){
   var wc=loader.loadClass("com.orbit.messenger.OrbitWake");
   var wake=wc.getField("INSTANCE").get(null);
   var wp=context.getSharedPreferences("orbit-wake",0);
   var observe=wc.getMethod("observe",Context.class);
   var granted=manager.canUseFullScreenIntent();
   wp.edit().putLong("observedBuild",299L).putBoolean("observedGrant",true).commit();
   String outcome=(String)observe.invoke(wake,context);
   require(outcome.equals(granted?"Still allowed after update":"Allowed before update, off on first check after update"),"Update state: "+outcome);
   require(outcome.equals(observe.invoke(wake,context)),"Repeated resume lost status");
   require(manager.canUseFullScreenIntent()==granted,"Special access changed");
   var tc=loader.loadClass("com.orbit.messenger.OrbitClock");
   var clock=tc.getField("INSTANCE").get(null);
   var args=new JSONObject().put("time","07:35").put("days",new JSONArray("[0,6]")).put("label","Weekend");
   var alarm=(Intent)tc.getMethod("systemAlarm",JSONObject.class).invoke(clock,args);
   require(android.provider.AlarmClock.ACTION_SET_ALARM.equals(alarm.getAction()),"Missing Clock handoff");
   require(alarm.getIntExtra(android.provider.AlarmClock.EXTRA_HOUR,-1)==7&&alarm.getIntExtra(android.provider.AlarmClock.EXTRA_MINUTES,-1)==35,"Wrong alarm time");
   require(alarm.getIntegerArrayListExtra(android.provider.AlarmClock.EXTRA_DAYS).equals(Arrays.asList(1,7)),"Day conversion");
   require(!alarm.getBooleanExtra(android.provider.AlarmClock.EXTRA_SKIP_UI,true),"Confirmation missing");
   result.putString("stream","PASS FCM upgrade check: "+outcome+"; phone Clock intent time, days, confirmation.\n");finish(Activity.RESULT_OK,result);return;
  }
  if("cold-alarm".equals(arguments.getString("mode"))){
   var tc=loader.loadClass("com.orbit.messenger.OrbitClock");
   var clock=tc.getField("INSTANCE").get(null);
   require((Boolean)tc.getMethod("test",Context.class).invoke(clock,context),"Clock self-test not scheduled");
   result.putString("stream","PASS FCM cold test scheduled.\n");finish(Activity.RESULT_OK,result);return;
  }
  if("backup".equals(arguments.getString("mode"))){
   require(secure&&lock.isDeviceLocked(),"Use a PIN-locked emulator");
   require(android.provider.Settings.canDrawOverlays(context),"Enable the optional backup on this emulator");
   // Simulate SystemUI leaving a valid ringing alert present without launching it.
   // The target is a real alarm activity. No screen is opened by the harness.
   var wc=loader.loadClass("com.orbit.messenger.OrbitWake");
   var instanceWake=wc.getField("INSTANCE").get(null);
   var tc=loader.loadClass("com.orbit.messenger.OrbitClock");
   var clock=tc.getField("INSTANCE").get(null);
   var cp=context.getSharedPreferences("orbit-native-clock-v2",0);
   var wp=context.getSharedPreferences("orbit-wake",0);
   String channel="orbit-clock-v2",testId="diagnostic.alarm";
   cp.edit().putString("ring",testId).putString("ringLabel","Backup test").commit();
   var notice=(Notification)tc.getMethod("notification",Context.class,String.class,String.class,boolean.class).invoke(clock,context,testId,"Backup test",false);
   var fs=notice.fullScreenIntent;require(fs!=null,"Full screen access required");
   // Seed a normal notification first and silently update it with the pending intent.
   var seed=Notification.Builder.recoverBuilder(context,notice).setFullScreenIntent(null,false).setOnlyAlertOnce(true).build();
   manager.notify(201,seed);SystemClock.sleep(1000);
   var update=Notification.Builder.recoverBuilder(context,notice).setFullScreenIntent(fs,true).setOnlyAlertOnce(true).build();
   manager.notify(201,update);SystemClock.sleep(1600);
   var f=loader.loadClass("kotlin.jvm.functions.Function0");
   var guard=wc.getMethod("guard",Context.class,String.class,String.class,PendingIntent.class,f);
   var active=Proxy.newProxyInstance(loader,new Class<?>[]{f},(o,m,a)->true);
   try{
    require(!screenText(getUiAutomation().getRootInActiveWindow()).contains("Stop alarm"),"Primary launch wasn't suppressed");
    wp.edit().putBoolean("backup",false).commit();
    guard.invoke(instanceWake,context,"alarm",channel,fs,active);
    SystemClock.sleep(1600);
    require(!screenText(getUiAutomation().getRootInActiveWindow()).contains("Stop alarm"),"Backup must be opt-in");
    wp.edit().putBoolean("backup",true).commit();
    guard.invoke(instanceWake,context,"alarm",channel,fs,Proxy.newProxyInstance(loader,new Class<?>[]{f},(o,m,a)->false));
    SystemClock.sleep(1700);
    require(!screenText(getUiAutomation().getRootInActiveWindow()).contains("Stop alarm"),"Cancelled alarm resurfaced");
    guard.invoke(instanceWake,context,"alarm",channel,fs,active);
    boolean visible=false;
    for(int i=0;i<45&&!visible;i++){SystemClock.sleep(250);visible=screenText(getUiAutomation().getRootInActiveWindow()).contains("Stop alarm");}
    require(visible&&lock.isDeviceLocked()&&wp.getString("alarm","").startsWith("Backup opened"),"Backup did not show over lock: "+wp.getString("alarm",""));
    result.putString("stream","PASS FCM backup: suppressed initial launch, opt-out, cancellation, visible over PIN lock.\n");
   }finally{
    wp.edit().putBoolean("backup",false).commit();
    cp.edit().remove("ring").commit();manager.cancel(201);
   }
   finish(Activity.RESULT_OK,result);return;
  }
  if("alarm-screen".equals(arguments.getString("mode"))||"lock-test".equals(arguments.getString("mode"))){
   boolean diagnostic="lock-test".equals(arguments.getString("mode"));
   Class<?> type=loader.loadClass("com.orbit.messenger.OrbitClock");
   Object clock=type.getField("INSTANCE").get(null);
   require(context.getSystemService(AlarmManager.class).canScheduleExactAlarms(),"Exact alarm access missing");
   var alarm=new JSONObject().put("id","sleep-test").put("enabled",true).put("time","12:15").put("days",new JSONArray()).put("label","Sleep regression");
   context.getSharedPreferences("orbit-native-clock-v2",Context.MODE_PRIVATE).edit().putString("alarms",new JSONArray().put(alarm).toString()).commit();
   Method schedule=type.getDeclaredMethod("schedule",Context.class,String.class,long.class,boolean.class);schedule.setAccessible(true);
   var prefsClock=context.getSharedPreferences("orbit-native-clock-v2",0);
   String before=prefsClock.getString("alarms","");
   if(diagnostic)prefsClock.edit().putString("ring","old-process").commit();
   long due=System.currentTimeMillis()+(diagnostic?15000:6000);
   if(diagnostic)require((Boolean)type.getMethod("test",Context.class).invoke(clock,context),"Test alarm failed");
   else schedule.invoke(clock,context,"sleep-test",due,false);
   getUiAutomation().executeShellCommand("input keyevent 223").close();SystemClock.sleep(1800);
   require(!context.getSystemService(PowerManager.class).isInteractive(),"Display never went to sleep");
   boolean shown=false;for(int i=0;i<90&&!shown;i++){SystemClock.sleep(250);shown=screenText(getUiAutomation().getRootInActiveWindow()).contains("Stop alarm");}
   long lag=System.currentTimeMillis()-due;
   require(!secure||lock.isDeviceLocked(),"Phone unlocked by alarm");
   if(diagnostic)require(before.equals(prefsClock.getString("alarms","")),"Diagnostic changed saved alarms");
   var stop=new Intent("stop").setData(android.net.Uri.parse("orbit-clock://alarm/"+(diagnostic?"diagnostic.alarm":"sleep-test")));
   type.getMethod("receive",Context.class,Intent.class).invoke(clock,context,stop);
   require(shown,"No full-screen alarm");
   require("Opened automatically".equals(context.getSharedPreferences("orbit-wake",0).getString("alarm","")),"Alarm was not opened by automatic intent");
   result.putString("stream","PASS FCM test harness: alarm opened without tap, observed "+lag+" ms after due time, PIN protected: "+secure+".\n");finish(Activity.RESULT_OK,result);return;
  }
  if("call-screen".equals(arguments.getString("mode"))||"blocked".equals(arguments.getString("mode"))){
   // This account is synthetic and has no web login. Keep the chat page behind
   // the PIN gate, so the fixture's intentional unauthenticated web bootstrap
   // cannot sign out/clear its independently prepared native FCM registration.
   Class<?> vaultType=loader.loadClass("com.orbit.messenger.DeviceVault");var ctor=vaultType.getDeclaredConstructor(Context.class);ctor.setAccessible(true);Object vault=ctor.newInstance(context);Method setPin=vaultType.getMethod("setPin",String.class);setPin.setAccessible(true);setPin.invoke(vault,"483629");
   activate.invoke(state,context,config.put("previews",true));String id=UUID.randomUUID().toString();data.put("kind","call");data.put("tag","orbit-call-"+id);data.put("caller","Alex");data.put("expires",String.valueOf(System.currentTimeMillis()+45000));
   getUiAutomation().executeShellCommand("input keyevent 223").close();SystemClock.sleep(1800);require(!context.getSystemService(PowerManager.class).isInteractive(),"Display never slept");
   long started=SystemClock.elapsedRealtime();
   require((Boolean)receive.invoke(state,context,data),"Sleeping-screen call rejected");
   Notification notice=null;for(int i=0;i<60&&notice==null;i++){SystemClock.sleep(100);for(var row:manager.getActiveNotifications())if(row.getId()==6174)notice=row.getNotification();}
   require(notice!=null&&Notification.CATEGORY_CALL.equals(notice.category),"Incoming foreground call notification missing");
   if("blocked".equals(arguments.getString("mode"))){
    require(notice.fullScreenIntent==null,"Denied special access should not open a full-screen activity");
    require("Full-screen access off".equals(context.getSharedPreferences("orbit-wake",0).getString("call","")),"Denied access undiagnosed");
    require(notice.contentIntent!=null,"Fallback notification should remain actionable");
    data.put("kind","call_stop");receive.invoke(state,context,data);disable.invoke(state,context);
    result.putString("stream","PASS FCM blocked: special access denial is diagnosed with a tappable fallback.\n");finish(Activity.RESULT_OK,result);return;
   }
   boolean shown=false;for(int i=0;i<80&&!shown;i++){SystemClock.sleep(250);shown=screenText(getUiAutomation().getRootInActiveWindow()).contains("Answer Orbit call");}
   if(!shown){
    System.out.println("Call screen tree: "+screenText(getUiAutomation().getRootInActiveWindow()));
    System.out.println("Push state: "+context.getSharedPreferences("orbit-fcm",Context.MODE_PRIVATE).getBoolean("enabled",false));
    var bitmap=getUiAutomation().takeScreenshot();if(bitmap!=null)try(var out=new FileOutputStream(new File(context.getExternalFilesDir(null),"orbit-call-screen.png"))){bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out);}
   }
   require(shown,"Cold-start full-screen native call UI did not appear");
   require(!secure||lock.isDeviceLocked(),"Incoming screen unlocked phone");
   require("Opened automatically".equals(context.getSharedPreferences("orbit-wake",0).getString("call","")),"Call was not opened by automatic intent");
   System.out.println("Native incoming screen after push (ms): "+(SystemClock.elapsedRealtime()-started));
   var successImage=getUiAutomation().takeScreenshot();if(successImage!=null)try(var out=new FileOutputStream(new File(context.getExternalFilesDir(null),"orbit-native-call-screen.png"))){successImage.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out);}
   data.put("kind","call_stop");receive.invoke(state,context,data);
   boolean closed=false;for(int i=0;i<30&&!closed;i++){SystemClock.sleep(100);closed=!screenText(getUiAutomation().getRootInActiveWindow()).contains("Answer Orbit call");}
   require(closed,"Cancelled call screen remains visible");disable.invoke(state,context);
   result.putString("stream","PASS FCM full-screen: sleeping screen, cold Activity launch, native answer/decline UI and immediate remote cancellation.\n");finish(Activity.RESULT_OK,result);return;
  }
  data.put("account",other);require(!(Boolean)receive.invoke(state,context,data),"Other account accepted");data.put("account",account);
  data.put("binding",UUID.randomUUID().toString());require(!(Boolean)receive.invoke(state,context,data),"Old binding accepted");data.put("binding",binding);
  data.put("expires","1");require(!(Boolean)receive.invoke(state,context,data),"Expired push accepted");data.put("expires",String.valueOf(System.currentTimeMillis()+60000));
  data.put("room","muted-room");require(!(Boolean)receive.invoke(state,context,data),"Muted room alerted");data.put("room","fcm-test-room");
  require((Boolean)receive.invoke(state,context,data),"Valid data push rejected");
  SystemClock.sleep(300);long post=0;for(var row:manager.getActiveNotifications())if("orbit-room-fcm-test-room".equals(row.getTag()))post=row.getPostTime();require(post>0,"Native receiver did not post");
  require((Boolean)receive.invoke(state,context,data),"Duplicate was not acknowledged");SystemClock.sleep(200);for(var row:manager.getActiveNotifications())if("orbit-room-fcm-test-room".equals(row.getTag()))require(post==row.getPostTime(),"Duplicate alerted twice");
  push.getMethod("setForeground",boolean.class).invoke(state,true);push.getMethod("setWebHeartbeat",long.class).invoke(state,SystemClock.elapsedRealtime());data.put("tag","orbit-message-"+UUID.randomUUID());require((Boolean)receive.invoke(state,context,data),"Stale foreground heartbeat dropped an undelivered push");push.getMethod("setForeground",boolean.class).invoke(state,false);
  JSONObject health=(JSONObject)push.getMethod("diagnostics",Context.class).invoke(state,context);require(health.getLong("lastReceivedAt")>0&&health.getBoolean("notifications"),"Notification diagnostics missing receiver state");
  activate.invoke(state,context,config.put("previews",true));
  String messageId=UUID.randomUUID().toString();data.put("tag","orbit-message-"+messageId);
  data.put("preview",preview(config,messageId,"fcm-test-room","Alex","PRIVATE_ENCRYPTED_PREVIEW"));
  if("avatar".equals(arguments.getString("mode")))data.put("avatar","https://orbit-messaging.vercel.app/assets/brand/orbit.png");
  require((Boolean)receive.invoke(state,context,data),"Encrypted preview push rejected");SystemClock.sleep(100);
  Notification detail=null;for(var row:manager.getActiveNotifications())if("orbit-room-fcm-test-room".equals(row.getTag()))detail=row.getNotification();
  require(detail!=null&&detail.extras.toString().contains("PRIVATE_ENCRYPTED_PREVIEW"),"Device could not decrypt its background preview");
  require(context.getSharedPreferences("orbit-fcm",Context.MODE_PRIVATE).getString("lastPreviewResult","").contains("Specific message preview decrypted"),"Preview success diagnostic missing");
  if("cards".equals(arguments.getString("mode"))){
   for(String body:new String[]{"Photo","Sticker","See you soon"}){
    String event=UUID.randomUUID().toString();data.put("tag","orbit-message-"+event);
    data.put("preview",preview(config,event,"fcm-test-room","Alex",body));
    require((Boolean)receive.invoke(state,context,data),"Card rejected");SystemClock.sleep(600);
   }
   Notification card=null;for(var n:manager.getActiveNotifications())if("orbit-room-fcm-test-room".equals(n.getTag()))card=n.getNotification();
   require(card!=null&&card.actions.length==3&&card.getLargeIcon()!=null,"Message actions or avatar missing");
   require(card.getShortcutId()==null,"No unregistered notification shortcut IDs");
   require(card.fullScreenIntent==null&&card.publicVersion!=null&&card.visibility==Notification.VISIBILITY_PRIVATE,"Lock screen privacy");
   require("4 new messages".equals(card.publicVersion.extras.getCharSequence(Notification.EXTRA_TEXT)),"Redacted card missing");
   require(!secure||lock.isDeviceLocked(),"Phone must stay locked throughout message test");
   var messages=card.extras.getParcelableArray(Notification.EXTRA_MESSAGES);
   require(messages!=null&&messages.length==4,"Expected four unread snippets, got "+(messages==null?0:messages.length));
   require("Orbit test group".equals(card.extras.getString(Notification.EXTRA_CONVERSATION_TITLE)),"Group label missing");
   String[] expected={"PRIVATE_ENCRYPTED_PREVIEW","Photo","Sticker","See you soon"};
   for(int i=0;i<messages.length;i++){
    String text=String.valueOf(((Bundle)messages[i]).getCharSequence("text"));
    require(expected[i].equals(text),"Wrong message at "+i+": "+text);
   }
   manager.cancel("orbit-room-fcm-test-room",0);SystemClock.sleep(500);
   String event=UUID.randomUUID().toString();data.put("tag","orbit-message-"+event);
   data.put("preview",preview(config,event,"fcm-test-room","Alex","After dismissal"));
   require((Boolean)receive.invoke(state,context,data),"Second card rejected");SystemClock.sleep(500);
   boolean reset=false;for(var n:manager.getActiveNotifications())if("orbit-room-fcm-test-room".equals(n.getTag()))reset=n.getNotification().extras.getParcelableArray(Notification.EXTRA_MESSAGES).length==1;
   require(reset,"Dismissed messages returned");disable.invoke(state,context);
   result.putString("stream","PASS FCM cards: text, media, 4 unread, 3 actions and reset on dismissal.\n");finish(Activity.RESULT_OK,result);return;
  }
  if("avatar".equals(arguments.getString("mode"))){
   boolean photo=false;
   for(int attempt=0;attempt<90&&!photo;attempt++){SystemClock.sleep(100);for(var row:manager.getActiveNotifications())if("orbit-room-fcm-test-room".equals(row.getTag())){
    var messages=row.getNotification().extras.getParcelableArray("android.messages");if(messages==null||messages.length==0)continue;
    var person=(Person)((Bundle)messages[messages.length-1]).getParcelable("sender_person");if(person==null||person.getIcon()==null)continue;
    var image=person.getIcon().loadDrawable(context);photo=image instanceof android.graphics.drawable.BitmapDrawable&&((android.graphics.drawable.BitmapDrawable)image).getBitmap().getWidth()==192;
   }}
   require(photo,"Downloaded sender photo did not replace notification initial");
   Class<?> cacheType=loader.loadClass("com.orbit.messenger.OrbitNotificationAvatars");var constructor=cacheType.getDeclaredConstructor(Context.class);constructor.setAccessible(true);Object cache=constructor.newInstance(context);Method cached=cacheType.getMethod("cached",String.class,String.class);cached.setAccessible(true);
   require(cached.invoke(cache,account,data.get("avatar"))!=null,"Avatar was lost when cache instance was recreated");require(cached.invoke(cache,other,data.get("avatar"))==null,"Avatar cache crossed accounts");
   for(int i=0;i<40;i++)require(cached.invoke(cache,account,data.get("avatar")+"?rotated="+i)!=null,"Stable avatar path lost its disk cache");
   Field entries=cacheType.getDeclaredField("cache");entries.setAccessible(true);require(((Map<?,?>)entries.get(cache)).size()<=32,"Rotating photo links bypassed the memory-cache bound");
   var close=cacheType.getMethod("close");close.setAccessible(true);close.invoke(cache);disable.invoke(state,context);
   result.putString("stream","PASS FCM avatar: actual HTTPS download replaces MessagingStyle sender icon; cold cache reuse and account isolation.\n");finish(Activity.RESULT_OK,result);return;
  }
  data.put("tag","orbit-message-"+UUID.randomUUID());require((Boolean)receive.invoke(state,context,data),"Tampered context fallback failed");SystemClock.sleep(100);
  for(var row:manager.getActiveNotifications())if("orbit-room-fcm-test-room".equals(row.getTag()))require(!row.getNotification().extras.toString().contains("PRIVATE_ENCRYPTED_PREVIEW"),"Wrong message context revealed preview");
  require(context.getSharedPreferences("orbit-fcm",Context.MODE_PRIVATE).getString("lastPreviewResult","").contains("failed authentication"),"Preview failure diagnostic missing");
  data.remove("preview");data.put("tag","orbit-message-"+UUID.randomUUID());receive.invoke(state,context,data);
  require(context.getSharedPreferences("orbit-fcm",Context.MODE_PRIVATE).getString("lastPreviewResult","").contains("Sender supplied no device preview"),"Missing sender preview was not distinguished from a decryption failure");
  data.remove("preview");String callId=UUID.randomUUID().toString();data.put("tag","orbit-call-"+callId);data.put("kind","call");data.put("caller","Alex");
  require((Boolean)receive.invoke(state,context,data),"Headless incoming call rejected");
  Notification call=null;for(int i=0;i<40&&call==null;i++){SystemClock.sleep(100);for(var row:manager.getActiveNotifications())if(row.getId()==6174||("orbit-call-"+callId).equals(row.getTag()))call=row.getNotification();}
  require(call!=null&&Notification.CATEGORY_CALL.equals(call.category),"Headless receiver did not post a call notification");
  require(call.actions!=null&&call.actions.length>=2,"Native answer/decline actions missing");
  Class<?> handoff=loader.loadClass("com.orbit.messenger.OrbitIncomingPush");Field h=handoff.getDeclaredField("INSTANCE");h.setAccessible(true);Method current=handoff.getMethod("current",Context.class);current.setAccessible(true);
  JSONObject saved=(JSONObject)current.invoke(h.get(null),context);require(saved!=null&&saved.getString("id").equals(callId),"Cold-start call handoff was not persisted");
  data.put("kind","call_stop");require((Boolean)receive.invoke(state,context,data),"Call cancellation rejected");SystemClock.sleep(200);
  require(current.invoke(h.get(null),context)==null,"Ended call remains actionable");
  data.put("kind","call");require(!(Boolean)receive.invoke(state,context,data),"Out-of-order ringing resurrected an ended call");
  String declinedId=UUID.randomUUID().toString();data.put("tag","orbit-call-"+declinedId);data.put("expires",String.valueOf(System.currentTimeMillis()+45000));
  require((Boolean)receive.invoke(state,context,data),"Second call rejected");Notification second=null;
  for(int i=0;i<50&&second==null;i++){SystemClock.sleep(100);for(var row:manager.getActiveNotifications())if(row.getId()==6174)second=row.getNotification();}
  require(second!=null,"Second call notification missing");PendingIntent decline=null;
  for(var action:second.actions)if(action.title.toString().toLowerCase(Locale.ROOT).contains("decline"))decline=action.actionIntent;
  require(decline!=null,"Native decline action missing");decline.send();boolean declined=false;
  for(int i=0;i<30&&!declined;i++){SystemClock.sleep(100);declined=current.invoke(h.get(null),context)==null;}
  require(declined,"Closed-app decline did not clear the ringing handoff");
  data.put("kind","message");data.put("tag","orbit-message-"+UUID.randomUUID());
  disable.invoke(state,context);require(!(Boolean)receive.invoke(state,context,data),"Signed-out installation accepted push");
  String stale=(String)begin.invoke(state,context,account);begin.invoke(state,context,other);
  try{prepare.invoke(state,context,account,"synthetic-token-12345678901234567890",stale);throw new AssertionError("Old account registration overwrote new account");}catch(InvocationTargetException expected){require(expected.getCause() instanceof IllegalStateException,"Unexpected registration error");}
  disable.invoke(state,context);
  if("local".equals(arguments.getString("mode"))){result.putString("stream","PASS FCM local: device-encrypted preview, tampered-context rejection, headless call/answer/decline, persistent call handoff, cancellation and out-of-order rejection; stale heartbeat, deduplication, account binding, expiry, mute and logout guards.\n");finish(Activity.RESULT_OK,result);return;}
  // Get a real Google token only for this disposable emulator, never a user device.
  Class<?> firebase=loader.loadClass("com.google.firebase.messaging.FirebaseMessaging"),taskType=loader.loadClass("com.google.android.gms.tasks.Task");
  Object client=firebase.getMethod("getInstance").invoke(null),task=firebase.getMethod("getToken").invoke(client);
  Method complete=taskType.getMethod("isComplete"),successful=taskType.getMethod("isSuccessful"),get=taskType.getMethod("getResult");
  long until=SystemClock.elapsedRealtime()+120000;while(!(Boolean)complete.invoke(task)&&SystemClock.elapsedRealtime()<until)SystemClock.sleep(250);
  if(!(Boolean)complete.invoke(task)||!(Boolean)successful.invoke(task)){
   Object error=taskType.getMethod("getException").invoke(task);String network;
   try{var connection=(javax.net.ssl.HttpsURLConnection)new java.net.URL("https://firebaseinstallations.googleapis.com/").openConnection();connection.setConnectTimeout(5000);connection.setReadTimeout(5000);network="HTTPS "+connection.getResponseCode();connection.disconnect();}catch(Exception probe){network=probe.toString();}
   throw new AssertionError("Google Play services token failed: "+error+"; network probe: "+network);
  }
  String token=(String)get.invoke(task);binding=(String)begin.invoke(state,context,account);config=(JSONObject)prepare.invoke(state,context,account,token,binding);activate.invoke(state,context,config);
  JSONObject fixture=new JSONObject().put("token",token).put("account",account).put("binding",binding);
  try(FileOutputStream out=new FileOutputStream(fixtureFile)){out.write(fixture.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));}
  result.putString("stream","PASS FCM preparation: account/nonce/expiry/mute/logout guards, duplicate suppression and account-switch race; real emulator token saved privately for killed-process delivery test.\n");finish(Activity.RESULT_OK,result);
 }catch(Throwable error){result.putString("stream",android.util.Log.getStackTraceString(error));finish(Activity.RESULT_CANCELED,result);}}
 private String preview(JSONObject config,String message,String room,String title,String body)throws Exception{
  byte[] secret=new byte[32],iv=new byte[12];new java.security.SecureRandom().nextBytes(secret);new java.security.SecureRandom().nextBytes(iv);
  var pub=java.security.KeyFactory.getInstance("RSA").generatePublic(new java.security.spec.X509EncodedKeySpec(android.util.Base64.decode(config.getString("previewPublicKey"),0)));
  var rsa=javax.crypto.Cipher.getInstance("RSA/ECB/OAEPPadding");rsa.init(javax.crypto.Cipher.ENCRYPT_MODE,pub,new javax.crypto.spec.OAEPParameterSpec("SHA-256","MGF1",java.security.spec.MGF1ParameterSpec.SHA256,javax.crypto.spec.PSource.PSpecified.DEFAULT));
  var aes=javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");aes.init(javax.crypto.Cipher.ENCRYPT_MODE,new javax.crypto.spec.SecretKeySpec(secret,"AES"),new javax.crypto.spec.GCMParameterSpec(128,iv));
  aes.updateAAD(("orbit-notification-v1|"+message+"|"+room+"|"+config.getString("account")+"|"+config.getString("installation")+"|"+config.getString("binding")).getBytes(java.nio.charset.StandardCharsets.UTF_8));
  return new JSONObject().put("v",1).put("u",config.getString("account")).put("i",config.getString("installation")).put("b",config.getString("binding"))
   .put("k",android.util.Base64.encodeToString(rsa.doFinal(secret),2)).put("n",android.util.Base64.encodeToString(iv,2))
   .put("c",android.util.Base64.encodeToString(aes.doFinal(new JSONObject().put("title",title).put("body",body).put("sender","sender").put("conversation","Orbit test group").toString().getBytes(java.nio.charset.StandardCharsets.UTF_8)),2)).toString();
 }
 private String screenText(android.view.accessibility.AccessibilityNodeInfo node){
  if(node==null)return "";StringBuilder text=new StringBuilder();if(node.getText()!=null)text.append(node.getText());if(node.getContentDescription()!=null)text.append(node.getContentDescription());
  for(int i=0;i<node.getChildCount();i++)text.append(screenText(node.getChild(i)));return text.toString();
 }
}
