package com.orbit.smoke;
import android.app.*;
import android.content.*;
import android.graphics.Rect;
import android.os.*;
import android.view.MotionEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.webkit.WebView;
import org.json.*;
import java.lang.reflect.*;
import java.util.concurrent.*;

/** Disposable emulator: synthetic PIN, alarms and notifications; never sends a chat message. */
public class OrbitReliabilityTest extends Instrumentation {
 private Class<?> clock;private Object instance;private Context context;
 @Override public void onCreate(Bundle data){super.onCreate(data);start();}
 @Override public void onStart(){Bundle result=new Bundle();try{
  context=getTargetContext();UiAutomation ui=getUiAutomation();
  ui.executeShellCommand("pm grant com.orbit.messenger android.permission.POST_NOTIFICATIONS").close();
  ui.executeShellCommand("appops set com.orbit.messenger SCHEDULE_EXACT_ALARM allow").close();SystemClock.sleep(300);
  ClassLoader loader=context.getClassLoader();Class<?> vaultType=loader.loadClass("com.orbit.messenger.DeviceVault");Object vault=vaultType.getConstructor(Context.class).newInstance(context);vaultType.getMethod("setPin",String.class).invoke(vault,"4836");
  Activity activity=startActivitySync(context.getPackageManager().getLaunchIntentForPackage(context.getPackageName()));
  Rect bounds=new Rect();waitNode(ui,"android.widget.EditText",null).getBoundsInScreen(bounds);tap(bounds);SystemClock.sleep(350);sendStringSync("4836");SystemClock.sleep(350);waitNode(ui,null,"Unlock").getBoundsInScreen(bounds);tap(bounds);
  Field field=activity.getClass().getDeclaredField("page");field.setAccessible(true);Field started=activity.getClass().getDeclaredField("pageStarted");started.setAccessible(true);for(int i=0;i<100&&(field.get(activity)==null||!started.getBoolean(activity));i++)SystemClock.sleep(200);require(started.getBoolean(activity),"PIN did not unlock");WebView view=(WebView)field.get(activity);SystemClock.sleep(3000);waitJs(view,"!!window.OrbitClockUI&&!!window.OrbitPicker");
  require("\"1.10.0\"".equals(js(view,"document.getElementById('orbit-current-version').textContent")),"Home version is stale");
  // Use the actual JS picker and native MethodChannel acceptance callback.
  js(view,"currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};currentRoom='self_'+currentUser.id;window.__pickerEvents=[];window.__pickerAction=OrbitPicker.action;OrbitPicker.action=(m)=>{__pickerEvents.push(m);return __pickerAction(m)};OrbitIntroduction?.finish();true");
  for(int i=0;i<3;i++){
   js(view,"OrbitPicker.open('emoji');true");waitNode(ui,null,"Close emoji picker").getBoundsInScreen(bounds);
   // Select one real emoji through the native accessibility tree.
   AccessibilityNodeInfo emoji=waitNode(ui,null,"grinning face");emoji.getBoundsInScreen(bounds);tap(bounds);SystemClock.sleep(250);
   waitNode(ui,null,"Close emoji picker").getBoundsInScreen(bounds);tap(bounds);SystemClock.sleep(400);
  }
  require("true".equals(js(view,"document.getElementById('msg-input').value.length>=6")),"Repeated native emoji insertion failed");
  clock=loader.loadClass("com.orbit.messenger.OrbitClock");instance=clock.getField("INSTANCE").get(null);
  call("sync",new Class[]{Context.class,JSONArray.class},context,new JSONArray());
  call("stopwatch",new Class[]{Context.class,String.class},context,"reset");call("stopwatch",new Class[]{Context.class,String.class},context,"start");SystemClock.sleep(180);call("stopwatch",new Class[]{Context.class,String.class},context,"lap");
  JSONObject state=(JSONObject)call("stopwatch",new Class[]{Context.class,String.class},context,"pause");long elapsed=state.getJSONObject("watch").getLong("displayElapsed");require(elapsed>=170,"Stopwatch did not use elapsed time");SystemClock.sleep(150);require(((JSONObject)call("state",new Class[]{Context.class},context)).getJSONObject("watch").getLong("displayElapsed")==elapsed,"Paused stopwatch drifted");require(state.getJSONObject("watch").getJSONArray("laps").length()==1,"Lap not persisted");
  JSONObject alarm=new JSONObject().put("id","test-200").put("time","23:59").put("enabled",true).put("days",new JSONArray()).put("label","Synthetic test");state=(JSONObject)call("sync",new Class[]{Context.class,JSONArray.class},context,new JSONArray().put(alarm));require(state.getBoolean("exact"),"Exact alarm permission not granted");require(context.getSystemService(AlarmManager.class).getNextAlarmClock()!=null,"No native next alarm");
  context.getSystemService(AlarmManager.class).cancelAll();call("reschedule",new Class[]{Context.class},context);require(context.getSystemService(AlarmManager.class).getNextAlarmClock()!=null,"Persisted alarm did not restore after cancellation");
  call("sync",new Class[]{Context.class,JSONArray.class},context,new JSONArray());require(context.getSystemService(AlarmManager.class).getNextAlarmClock()==null,"Deleted alarm stayed scheduled");
  call("timerAction",new Class[]{Context.class,JSONObject.class},context,new JSONObject().put("action","start").put("duration",5000));SystemClock.sleep(150);state=(JSONObject)call("timerAction",new Class[]{Context.class,JSONObject.class},context,new JSONObject().put("action","pause"));long remaining=state.getJSONObject("timer").getLong("remaining");SystemClock.sleep(150);require(((JSONObject)call("state",new Class[]{Context.class},context)).getJSONObject("timer").getLong("remaining")==remaining,"Paused timer drifted");call("timerAction",new Class[]{Context.class,JSONObject.class},context,new JSONObject().put("action","reset"));
  call("timerAction",new Class[]{Context.class,JSONObject.class},context,new JSONObject().put("action","start").put("duration",2500));ui.executeShellCommand("am start -a android.intent.action.MAIN -c android.intent.category.HOME").close();for(int i=0;i<60&&!context.getSharedPreferences("orbit-native-clock-v2",0).getString("ring","").equals("timer");i++)SystemClock.sleep(250);SystemClock.sleep(500);
  var manager=context.getSystemService(NotificationManager.class);var ring=waitClockNotification(manager);require(ring.actions.length==2,"Alarm lacks Snooze and Stop");require(context.getSharedPreferences("orbit-native-clock-v2",0).getString("ring","").equals("timer"),"Background timer did not ring");
  boolean audio=false;for(int i=0;i<40&&!audio;i++){audio=context.getSystemService(android.media.AudioManager.class).getActivePlaybackConfigurations().stream().anyMatch(config->config.getAudioAttributes().getUsage()==android.media.AudioAttributes.USAGE_ALARM);if(!audio)SystemClock.sleep(100);}require(audio,"Native alarm audio did not start");
  Activity ringing=startActivitySync(new Intent().setClassName(context.getPackageName(),"com.orbit.messenger.OrbitClockRingActivity").setData(android.net.Uri.parse("orbit-clock://ring/timer")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));SystemClock.sleep(300);runOnMainSync(()->{android.view.View button=findButton(ringing.getWindow().getDecorView());require(button!=null&&button.getHeight()/context.getResources().getDisplayMetrics().density>=48,"Alarm controls have undersized touch targets");});
  var screenshot=ui.takeScreenshot();if(screenshot!=null){try(var out=new java.io.FileOutputStream(new java.io.File(context.getExternalFilesDir(null),"orbit-alarm-200.png"))){screenshot.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out);}screenshot.recycle();}
  ring.actions[0].actionIntent.send();SystemClock.sleep(300);state=(JSONObject)call("state",new Class[]{Context.class},context);require(state.getJSONObject("timer").getBoolean("running")&&state.getJSONObject("timer").getLong("remaining")>290000,"Snooze did not reschedule 5 minutes");call("timerAction",new Class[]{Context.class,JSONObject.class},context,new JSONObject().put("action","reset"));
  call("timerAction",new Class[]{Context.class,JSONObject.class},context,new JSONObject().put("action","start").put("duration",2500));ring=waitClockNotification(manager);ring.actions[1].actionIntent.send();SystemClock.sleep(400);require(!context.getSharedPreferences("orbit-native-clock-v2",0).contains("ring"),"Stop action left the alarm ringing");
  Class<?> notifications=loader.loadClass("com.orbit.messenger.OrbitNotifications");Object alerts=notifications.getConstructor(Activity.class).newInstance(activity);
  JSONObject args=new JSONObject().put("kind","message").put("tag","orbit-synthetic-200").put("room","synthetic-200").put("account","test-account").put("title","Test sender").put("body","First private line").put("preview",true).put("group",true).put("conversation","Test group");
  notifications.getMethod("show",JSONObject.class,boolean.class).invoke(alerts,args,true);args.put("body","Second private line");notifications.getMethod("show",JSONObject.class,boolean.class).invoke(alerts,args,true);
  var message=waitMessage(manager,2,true);require(message.actions.length==3,"Reply/read/mute missing");require(message.getLargeIcon()!=null,"Sender avatar missing");require("Test group".contentEquals(message.extras.getCharSequence("android.conversationTitle")),"Group title missing");
  // Recover the platform-generated Intent from a PendingIntent to exercise token validation.
  JSONObject route=new JSONObject(context.getSharedPreferences("orbit-notification-permission",0).getString("action-synthetic-200","{}"));Intent intent=new Intent().setAction("com.orbit.messenger.MESSAGE").setData(android.net.Uri.parse("orbit-message://notification/synthetic-200/mute")).putExtra("orbit-message-token",route.getString("token"));notifications.getMethod("capture",Intent.class).invoke(alerts,intent);
  require(notifications.getMethod("takeAction",String.class).invoke(alerts,"different-account")==null,"Action crossed accounts");notifications.getMethod("capture",Intent.class).invoke(alerts,intent);JSONObject action=(JSONObject)notifications.getMethod("takeAction",String.class).invoke(alerts,"test-account");require(action!=null&&action.getString("action").equals("mute"),"Mute action token was not routed");
  intent.putExtra("orbit-message-token","forged");notifications.getMethod("capture",Intent.class).invoke(alerts,intent);require(notifications.getMethod("takeAction",String.class).invoke(alerts,"test-account")==null,"Forged action accepted");
  notifications.getMethod("show",JSONObject.class,boolean.class).invoke(alerts,args,false);message=waitMessage(manager,1,false);require(!message.extras.toString().contains("private line"),"Locked preview leaked accumulated text");notifications.getMethod("clearAll").invoke(alerts);
  result.putString("stream","PASS Reliability: native picker repeat insert/close/reopen, installed version, persisted stopwatch/laps, exact alarm add/delete, timer pause and background ringing, snooze, message history/avatar/actions, account/token checks and locked privacy.\n");finish(Activity.RESULT_OK,result);
 }catch(Throwable error){result.putString("stream",android.util.Log.getStackTraceString(error));finish(Activity.RESULT_CANCELED,result);}}
 private Object call(String method,Class<?>[] types,Object...args)throws Exception{return clock.getMethod(method,types).invoke(instance,args);}
 private Notification waitClockNotification(NotificationManager manager)throws Exception{for(int i=0;i<80;i++){var result=java.util.Arrays.stream(manager.getActiveNotifications()).filter(n->n.getId()==201).findFirst();if(result.isPresent())return result.get().getNotification();SystemClock.sleep(250);}throw new AssertionError("No ringing notification within 20 seconds");}
 private Notification waitMessage(NotificationManager manager,int count,boolean preview)throws Exception{for(int i=0;i<80;i++){var result=java.util.Arrays.stream(manager.getActiveNotifications()).filter(n->"orbit-room-synthetic-200".equals(n.getTag())).findFirst();if(result.isPresent()){var n=result.get().getNotification();var lines=n.extras.getParcelableArray("android.messages");if(lines!=null&&lines.length==count&&n.extras.toString().contains("private line")==preview)return n;}SystemClock.sleep(100);}throw new AssertionError("Message history/privacy notification update did not arrive");}
 private android.view.View findButton(android.view.View view){if(view instanceof android.widget.Button&&((android.widget.Button)view).getText().toString().equalsIgnoreCase("Stop alarm"))return view;if(view instanceof android.view.ViewGroup){var group=(android.view.ViewGroup)view;for(int i=0;i<group.getChildCount();i++){var found=findButton(group.getChildAt(i));if(found!=null)return found;}}return null;}
 private void waitJs(WebView view,String expression)throws Exception{for(int i=0;i<100;i++){if("true".equals(js(view,expression)))return;SystemClock.sleep(200);}throw new AssertionError("Timed out: "+expression);}
 private AccessibilityNodeInfo waitNode(UiAutomation ui,String kind,String name)throws Exception{for(int i=0;i<60;i++){var found=find(ui.getRootInActiveWindow(),kind,name);if(found!=null)return found;SystemClock.sleep(200);}throw new AssertionError("Missing control "+kind+" "+name);}
 private AccessibilityNodeInfo find(AccessibilityNodeInfo node,String kind,String name){if(node==null)return null;if((kind==null||kind.contentEquals(node.getClassName()))&&(name==null||name.equals(String.valueOf(node.getText()))||name.equals(String.valueOf(node.getContentDescription()))))return node;for(int i=0;i<node.getChildCount();i++){var found=find(node.getChild(i),kind,name);if(found!=null)return found;}return null;}
 private void tap(Rect bounds){long now=SystemClock.uptimeMillis();sendPointerSync(MotionEvent.obtain(now,now,MotionEvent.ACTION_DOWN,bounds.centerX(),bounds.centerY(),0));sendPointerSync(MotionEvent.obtain(now,now+30,MotionEvent.ACTION_UP,bounds.centerX(),bounds.centerY(),0));}
 private String js(WebView view,String expression)throws Exception{CountDownLatch done=new CountDownLatch(1);String[] result=new String[1];runOnMainSync(()->view.evaluateJavascript(expression,value->{result[0]=value;done.countDown();}));require(done.await(10,TimeUnit.SECONDS),"WebView callback timeout");return result[0];}
 private void require(boolean value,String message){if(!value)throw new AssertionError(message);}
}
