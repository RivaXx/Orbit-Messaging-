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

/** Disposable emulator only. All notes and shared-account responses are synthetic. */
public class OrbitNotesTest extends Instrumentation {
 @Override public void onCreate(Bundle data){super.onCreate(data);start();}
 @Override public void onStart(){Bundle result=new Bundle();try{
  Context context=getTargetContext();UiAutomation ui=getUiAutomation();ui.executeShellCommand("pm grant com.orbit.messenger android.permission.POST_NOTIFICATIONS").close();
  ClassLoader loader=context.getClassLoader();Class<?> vaultType=loader.loadClass("com.orbit.messenger.DeviceVault");Object vault=vaultType.getConstructor(Context.class).newInstance(context);vaultType.getMethod("setPin",String.class).invoke(vault,"4836");
  Activity activity=startActivitySync(context.getPackageManager().getLaunchIntentForPackage(context.getPackageName()));Rect bounds=new Rect();waitNode(ui,"android.widget.EditText",null).getBoundsInScreen(bounds);tap(bounds);SystemClock.sleep(300);sendStringSync("4836");SystemClock.sleep(300);waitNode(ui,null,"Unlock").getBoundsInScreen(bounds);tap(bounds);
  Field field=activity.getClass().getDeclaredField("page");field.setAccessible(true);Field started=activity.getClass().getDeclaredField("pageStarted");started.setAccessible(true);for(int i=0;i<100&&(field.get(activity)==null||!started.getBoolean(activity));i++)SystemClock.sleep(200);WebView view=(WebView)field.get(activity);require(view!=null,"Missing WebView");SystemClock.sleep(4500);waitJs(view,"typeof OrbitNotes!=='undefined'&&typeof OrbitNoteSharing!=='undefined'");
  require("\"1.12.0\"".equals(js(view,"document.getElementById('orbit-current-version').textContent")),"Wrong bundled version");
  js(view,"OrbitIntroduction?.finish();currentUser={id:'cccccccc-cccc-4ccc-8ccc-cccccccccccc'};ensureSupabase=async()=>({rpc:async(name)=>name==='orbit_shared_notes'?{data:[{note:{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',user_id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',title:'Shared trip',content:'Tickets',revision:'1',attachments:[],updated_at:new Date().toISOString()},role:'viewer',owner_name:'Test friend'}]}:{error:{code:'offline',message:'Synthetic offline test'}}});document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');switchTab('notes');true");
  waitJs(view,"typeof OrbitNoteSharing!=='undefined'&&!!document.getElementById('notes-toolbar')");
  require("true".equals(js(view,"(()=>{let r=document.getElementById('tab-notes').getBoundingClientRect();return Math.abs(r.x)<1&&Math.abs(r.y)<1&&Math.abs(r.height-innerHeight)<2&&getComputedStyle(document.getElementById('tab-notes')).position==='fixed'})()")),"Notes not full screen");
  js(view,"document.querySelector('[data-note-filter=shared]').click();true");waitJs(view,"!!document.querySelector('[data-shared-id]')");
  js(view,"document.querySelector('[data-shared-id]').click();true");waitJs(view,"!!document.querySelector('.notes-shared-editor [data-content]')");
  require("true".equals(js(view,"document.querySelector('.notes-shared-editor [data-content]').readOnly")),"Viewer editor is writable");
  require("true".equals(js(view,"orbitAndroidBack()")),"Shared editor Back not handled");waitJs(view,"!document.querySelector('dialog[open]')");
  js(view,"document.querySelector('[data-note-filter=all]').click();openNewNoteModal();true");waitJs(view,"document.getElementById('modal-note').classList.contains('active')");
  js(view,"document.getElementById('note-title-inp').value='Native draft';document.getElementById('note-title-inp').dispatchEvent(new Event('input'));document.getElementById('note-body-inp').value='Offline note';document.getElementById('note-body-inp').dispatchEvent(new Event('input'));orbitAndroidBack();true");
  waitJs(view,"!document.getElementById('modal-note').classList.contains('active')&&OrbitNotes.state.rows.some(n=>n.title==='Native draft'&&n.content==='Offline note')");
  require("true".equals(js(view,"orbitAndroidBack()")),"Notes workspace Back not handled");waitJs(view,"document.getElementById('tab-notes').classList.contains('hide')");
  result.putString("stream","PASS Notes: installed 1.12.0 assets, full-screen viewport, shared collection, read-only shared editor, Android Back closes shared editor, personal editor autosave and Back to Orbit.\n");finish(Activity.RESULT_OK,result);
 }catch(Throwable e){result.putString("stream",android.util.Log.getStackTraceString(e));finish(Activity.RESULT_CANCELED,result);}}
 private void waitJs(WebView view,String expression)throws Exception{for(int i=0;i<100;i++){try{if("true".equals(js(view,expression)))return;}catch(AssertionError e){if(!e.getMessage().contains("callback"))throw e;}SystemClock.sleep(200);}throw new AssertionError("Timed out: "+expression);}
 private AccessibilityNodeInfo waitNode(UiAutomation ui,String kind,String name)throws Exception{for(int i=0;i<80;i++){var n=find(ui.getRootInActiveWindow(),kind,name);if(n!=null)return n;SystemClock.sleep(200);}throw new AssertionError("Missing control "+kind+" "+name);}
 private AccessibilityNodeInfo find(AccessibilityNodeInfo node,String kind,String name){if(node==null)return null;if((kind==null||kind.contentEquals(node.getClassName()))&&(name==null||name.equals(String.valueOf(node.getText()))||name.equals(String.valueOf(node.getContentDescription()))))return node;for(int i=0;i<node.getChildCount();i++){var n=find(node.getChild(i),kind,name);if(n!=null)return n;}return null;}
 private void tap(Rect bounds){long now=SystemClock.uptimeMillis();sendPointerSync(MotionEvent.obtain(now,now,MotionEvent.ACTION_DOWN,bounds.centerX(),bounds.centerY(),0));sendPointerSync(MotionEvent.obtain(now,now+30,MotionEvent.ACTION_UP,bounds.centerX(),bounds.centerY(),0));}
 private String js(WebView view,String expression)throws Exception{CountDownLatch done=new CountDownLatch(1);String[] result=new String[1];runOnMainSync(()->view.evaluateJavascript(expression,value->{result[0]=value;done.countDown();}));require(done.await(10,TimeUnit.SECONDS),"WebView callback timeout");return result[0];}
 private void require(boolean value,String message){if(!value)throw new AssertionError(message);}
}
