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
  data.put("account",other);require(!(Boolean)receive.invoke(state,context,data),"Other account accepted");data.put("account",account);
  data.put("binding",UUID.randomUUID().toString());require(!(Boolean)receive.invoke(state,context,data),"Old binding accepted");data.put("binding",binding);
  data.put("expires","1");require(!(Boolean)receive.invoke(state,context,data),"Expired push accepted");data.put("expires",String.valueOf(System.currentTimeMillis()+60000));
  data.put("room","muted-room");require(!(Boolean)receive.invoke(state,context,data),"Muted room alerted");data.put("room","fcm-test-room");
  require((Boolean)receive.invoke(state,context,data),"Valid data push rejected");
  SystemClock.sleep(300);long post=0;for(var row:manager.getActiveNotifications())if("orbit-room-fcm-test-room".equals(row.getTag()))post=row.getPostTime();require(post>0,"Native receiver did not post");
  require((Boolean)receive.invoke(state,context,data),"Duplicate was not acknowledged");SystemClock.sleep(200);for(var row:manager.getActiveNotifications())if("orbit-room-fcm-test-room".equals(row.getTag()))require(post==row.getPostTime(),"Duplicate alerted twice");
  push.getMethod("setForeground",boolean.class).invoke(state,true);push.getMethod("setWebHeartbeat",long.class).invoke(state,SystemClock.elapsedRealtime());data.put("tag","orbit-message-"+UUID.randomUUID());require((Boolean)receive.invoke(state,context,data),"Stale foreground heartbeat dropped an undelivered push");push.getMethod("setForeground",boolean.class).invoke(state,false);
  JSONObject health=(JSONObject)push.getMethod("diagnostics",Context.class).invoke(state,context);require(health.getLong("lastReceivedAt")>0&&health.getBoolean("notifications"),"Notification diagnostics missing receiver state");
  disable.invoke(state,context);require(!(Boolean)receive.invoke(state,context,data),"Signed-out installation accepted push");
  String stale=(String)begin.invoke(state,context,account);begin.invoke(state,context,other);
  try{prepare.invoke(state,context,account,"synthetic-token-12345678901234567890",stale);throw new AssertionError("Old account registration overwrote new account");}catch(InvocationTargetException expected){require(expected.getCause() instanceof IllegalStateException,"Unexpected registration error");}
  disable.invoke(state,context);
  if("local".equals(arguments.getString("mode"))){result.putString("stream","PASS FCM local: native message posting, stale foreground heartbeat, diagnostics, deduplication, account binding, expiry, mute and logout guards.\n");finish(Activity.RESULT_OK,result);return;}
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
}
