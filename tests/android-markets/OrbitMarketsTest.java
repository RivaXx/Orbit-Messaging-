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
public class OrbitMarketsTest extends Instrumentation {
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
   waitJs(view,"!!window.OrbitMarkets && typeof filterNewsCategory==='function'");
   js(view,"window.__stockCsp=[];document.addEventListener('securitypolicyviolation',e=>{if(e.blockedURI.includes('tradingview'))__stockCsp.push(e.blockedURI)});currentUser={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};filterNewsCategory('markets');OrbitMarkets.open();true");
   waitJs(view,"document.querySelector('#orbit-stock-research')?.open && !!document.querySelector('.stocks-company')");
   require("true".equals(js(view,"!document.getElementById('orbit-markets-entry').hidden")),"News entry stayed hidden");
   js(view,"document.querySelector('.stocks-company').click();true");
   waitJs(view,"document.querySelectorAll('#orbit-stock-research iframe').length===2 && !document.querySelector('.stocks-widget-loading:not([hidden])')");
   require("true".equals(js(view,"Array.from(document.querySelectorAll('#orbit-stock-research iframe')).every(f=>f.src.includes('symbol=BSE%3ARELIANCE')&&f.getAttribute('sandbox').includes('allow-scripts'))")),"Android loaded wrong company or unsafe iframe");
   SystemClock.sleep(7000);
   require("0".equals(js(view,"__stockCsp.length")),"Android CSP blocked market data");
   require("true".equals(js(view,"document.querySelector('.stocks-data-note').textContent.includes('End-of-day')")),"Missing data timing label");
   require("true".equals(js(view,"window.orbitAndroidBack() && document.querySelectorAll('#orbit-stock-research iframe').length===0 && document.getElementById('orbit-stock-research').open")),"Android Back failed to return to search and remove charts");
   require("true".equals(js(view,"window.orbitAndroidBack() && !document.getElementById('orbit-stock-research').open")),"Android Back failed to return to News");
   result.putString("stream","PASS Markets Android bundled page, News entry, BSE provider frames, timing label, frame CSP, Back navigation and chart cleanup.\n");finish(Activity.RESULT_OK,result);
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
