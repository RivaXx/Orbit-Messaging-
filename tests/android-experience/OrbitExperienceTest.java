package com.orbit.smoke;
import android.app.Activity;
import android.app.Instrumentation;
import android.app.UiAutomation;
import android.content.Context;
import android.graphics.Rect;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.webkit.WebView;
import java.lang.reflect.Field;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Disposable emulator only. Sets test PIN 4836 and never sends a message. */
public class OrbitExperienceTest extends Instrumentation {
 @Override public void onCreate(Bundle data){super.onCreate(data);start();}
 @Override public void onStart(){
  Bundle result=new Bundle();
  try{
   Class<?> vaultType=getTargetContext().getClassLoader().loadClass("com.orbit.messenger.DeviceVault");
   Object vault=vaultType.getConstructor(Context.class).newInstance(getTargetContext());
   vaultType.getMethod("setPin",String.class).invoke(vault,"4836");
   UiAutomation ui=getUiAutomation();
   Activity activity=startActivitySync(getTargetContext().getPackageManager().getLaunchIntentForPackage("com.orbit.messenger"));
   Rect bounds=new Rect();waitForNode(ui,"android.widget.EditText",null).getBoundsInScreen(bounds);tap(bounds.centerX(),bounds.centerY());SystemClock.sleep(400);sendStringSync("4836");
   SystemClock.sleep(400);waitForNode(ui,null,"Unlock").getBoundsInScreen(bounds);tap(bounds.centerX(),bounds.centerY());
   Field field=activity.getClass().getDeclaredField("page");field.setAccessible(true);
   Field started=activity.getClass().getDeclaredField("pageStarted");started.setAccessible(true);
   for(int i=0;i<100&&(field.get(activity)==null||!started.getBoolean(activity));i++)SystemClock.sleep(200);
   require(started.getBoolean(activity),"PIN did not unlock the bundled page");
   WebView view=(WebView)field.get(activity);require(view!=null,"Missing bundled WebView");SystemClock.sleep(3000);
   waitJs(view,"!!window.OrbitRelease && !!window.OrbitEmoji");
   byte[] png;
   try(var stream=getTargetContext().getAssets().open("flutter_assets/assets/emoji/1f600.png")){png=stream.readAllBytes();}
   require(png.length>1000,"Flutter 3D emoji asset missing");
   Class<?> sharing=getTargetContext().getClassLoader().loadClass("com.orbit.messenger.OrbitStickerShare");
   Object share=sharing.getConstructor(Activity.class).newInstance(activity);
   String id=(String)sharing.getMethod("start",String.class,long.class).invoke(share,"image/png",(long)png.length);
   for(int offset=0;offset<png.length;offset+=48000){byte[] chunk=java.util.Arrays.copyOfRange(png,offset,Math.min(png.length,offset+48000));sharing.getMethod("append",String.class,long.class,String.class).invoke(share,id,(long)offset,android.util.Base64.encodeToString(chunk,android.util.Base64.NO_WRAP));}
   android.content.ClipData clip=(android.content.ClipData)sharing.getMethod("copy",String.class).invoke(share,id);
   var clipboard=activity.getSystemService(android.content.ClipboardManager.class);
   runOnMainSync(()->clipboard.setPrimaryClip(clip));
   android.net.Uri copied=clipboard.getPrimaryClip().getItemAt(0).getUri();
   try(var stream=activity.getContentResolver().openInputStream(copied)){require(java.util.Arrays.equals(png,stream.readAllBytes()),"Clipboard image bytes were changed or replaced by a link");}
   require(activity.getSystemService(android.app.job.JobScheduler.class).getAllPendingJobs().stream().anyMatch(job->job.getId()==190&&job.isPeriodic()),"Background update check was not scheduled");
   js(view,"window.__releaseChecked=false;OrbitDevice('checkUpdate').then(x=>{window.__releaseChecked=Number.isInteger(x.versionCode)&&!!x.sha256}).catch(e=>{window.__releaseError=e.message});true");
   waitJs(view,"__releaseChecked||!!window.__releaseError");
   require("true".equals(js(view,"__releaseChecked")),"Native update feed failed: "+js(view,"window.__releaseError"));
   js(view,"OrbitRelease.check(true);true");waitJs(view,"document.getElementById('orbit-update-dialog')?.open && !document.querySelector('#orbit-update-dialog [data-install]').disabled");
   js(view,"document.getElementById('orbit-update-dialog').close();true");
   var uiShell=ui.executeShellCommand("pm grant com.orbit.messenger android.permission.POST_NOTIFICATIONS");uiShell.close();SystemClock.sleep(300);
   Class<?> notifications=getTargetContext().getClassLoader().loadClass("com.orbit.messenger.OrbitNotifications");
   Object alerts=notifications.getConstructor(Activity.class).newInstance(activity);
   org.json.JSONObject args=new org.json.JSONObject().put("kind","message").put("tag","orbit-test-style").put("title","Test sender").put("body","Private test text").put("preview",true);
   require((boolean)notifications.getMethod("show",org.json.JSONObject.class,boolean.class).invoke(alerts,args,true),"Message notification did not post");
   var manager=activity.getSystemService(android.app.NotificationManager.class);
   var notification=java.util.Arrays.stream(manager.getActiveNotifications()).filter(n->"orbit-test-style".equals(n.getTag())).findFirst().orElseThrow().getNotification();
   require(notification.extras.containsKey("android.messages"),"Notification did not use Android MessagingStyle");
   notifications.getMethod("show",org.json.JSONObject.class,boolean.class).invoke(alerts,args,false);
   notification=java.util.Arrays.stream(manager.getActiveNotifications()).filter(n->"orbit-test-style".equals(n.getTag())).findFirst().orElseThrow().getNotification();
   require(!notification.extras.toString().contains("Private test text"),"Locked notification leaked its preview");
   manager.cancel("orbit-test-style",0);
   result.putString("stream","PASS Experience: Flutter 3D asset, real Android image clipboard bytes, periodic update job, native release feed, update screen, MessagingStyle and locked preview privacy.\n");finish(Activity.RESULT_OK,result);
  }catch(Throwable error){result.putString("stream",android.util.Log.getStackTraceString(error));finish(Activity.RESULT_CANCELED,result);}
 }
 private void waitJs(WebView view,String expression)throws Exception{for(int i=0;i<100;i++){if("true".equals(js(view,expression)))return;SystemClock.sleep(200);}throw new AssertionError("Timed out: "+expression);}
    private AccessibilityNodeInfo waitForNode(UiAutomation ui, String kind, String name) throws Exception {
        for (int i = 0; i < 60; i++) {
            AccessibilityNodeInfo node = findNode(ui.getRootInActiveWindow(), kind, name);
            if (node != null) return node;
            SystemClock.sleep(200);
        }
        throw new AssertionError("Missing control " + kind + " " + name);
    }

    private AccessibilityNodeInfo findNode(AccessibilityNodeInfo node, String kind, String name) {
        if (node == null) return null;
        if ((kind == null || kind.contentEquals(node.getClassName())) &&
            (name == null || name.equals(String.valueOf(node.getText())) || name.equals(String.valueOf(node.getContentDescription())))) return node;
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo match = findNode(node.getChild(i), kind, name);
            if (match != null) return match;
        }
        return null;
    }

    private void tap(float x, float y) {
        long now = SystemClock.uptimeMillis();
        sendPointerSync(MotionEvent.obtain(now, now, MotionEvent.ACTION_DOWN, x, y, 0));
        sendPointerSync(MotionEvent.obtain(now, now + 30, MotionEvent.ACTION_UP, x, y, 0));
    }

    private String js(WebView view, String expression) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        String[] result = new String[1];
        runOnMainSync(() -> view.evaluateJavascript(expression, value -> { result[0] = value; done.countDown(); }));
        require(done.await(10, TimeUnit.SECONDS), "WebView evaluation timed out");
        return result[0];
    }

    private void require(boolean value, String message) { if (!value) throw new AssertionError(message); }
}
