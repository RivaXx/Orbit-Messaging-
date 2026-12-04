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
public class OrbitActivityTest extends Instrumentation {
 @Override public void onCreate(Bundle data){super.onCreate(data);start();}
 @Override public void onStart(){Bundle result=new Bundle();try{
  Context context=getTargetContext();UiAutomation ui=getUiAutomation();ui.executeShellCommand("pm grant com.orbit.messenger android.permission.POST_NOTIFICATIONS").close();
  android.graphics.Paint emojiPaint=new android.graphics.Paint();emojiPaint.setTypeface(android.graphics.Typeface.createFromAsset(context.getAssets(),"flutter_assets/assets/fonts/OrbitEmoji.ttf"));require(emojiPaint.hasGlyph("\uD83D\uDE00"),"Bundled emoji font cannot render face");require(emojiPaint.hasGlyph("\uD83E\uDEE9"),"Bundled emoji font lacks newer emoji");
  ClassLoader loader=context.getClassLoader();Class<?> vaultType=loader.loadClass("com.orbit.messenger.DeviceVault");Object vault=vaultType.getConstructor(Context.class).newInstance(context);vaultType.getMethod("setPin",String.class).invoke(vault,"4836");vaultType.getMethod("disablePinLock").invoke(vault);require(!(Boolean)vaultType.getMethod("getPinRequired").invoke(vault),"PIN disable not persisted");require((Boolean)vaultType.getMethod("getHasPin").invoke(vault),"PIN verifier was lost");vaultType.getMethod("setPin",String.class).invoke(vault,"4836");require((Boolean)vaultType.getMethod("getPinRequired").invoke(vault),"PIN not enabled again");
  Activity activity=startActivitySync(context.getPackageManager().getLaunchIntentForPackage(context.getPackageName()));Rect bounds=new Rect();waitNode(ui,"android.widget.EditText",null).getBoundsInScreen(bounds);tap(bounds);SystemClock.sleep(300);sendStringSync("4836");SystemClock.sleep(300);waitNode(ui,null,"Unlock").getBoundsInScreen(bounds);tap(bounds);
  Field field=activity.getClass().getDeclaredField("page");field.setAccessible(true);Field started=activity.getClass().getDeclaredField("pageStarted");started.setAccessible(true);for(int i=0;i<100&&(field.get(activity)==null||!started.getBoolean(activity));i++)SystemClock.sleep(200);WebView view=(WebView)field.get(activity);require(view!=null,"Missing WebView");SystemClock.sleep(4500);waitJs(view,"typeof OrbitNotes!=='undefined'&&typeof OrbitNoteSharing!=='undefined'");
  waitJs(view,"document.getElementById('orbit-current-version')?.textContent==='1.17.0'");
  js(view,"OrbitIntroduction?.finish();currentUser={id:'cccccccc-cccc-4ccc-8ccc-cccccccccccc'};ensureSupabase=async()=>({rpc:async(name)=>name==='orbit_activity_feed'?{data:{events:[{id:'1',kind:'friend_request',body:'sent you a friend request',actor_name:'Test friend',actor_id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',target:{request:'dddddddd-dddd-4ddd-8ddd-dddddddddddd'},created_at:new Date().toISOString(),read_at:null}],unread:1}}:name==='orbit_shared_notes'?{data:[{note:{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',user_id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',title:'Shared trip',content:'Tickets',revision:'1',attachments:[],updated_at:new Date().toISOString()},role:'viewer',owner_name:'Test friend'}]}:{error:{code:'offline',message:'Synthetic offline test'}}});document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));document.getElementById('screen-dash').classList.add('active');switchTab('notes');true");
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

  Class<?> shareType=loader.loadClass("com.orbit.messenger.OrbitStickerShare");Object share=shareType.getConstructor(Activity.class).newInstance(activity);
  String fileId=(String)shareType.getMethod("startFile",long.class).invoke(share,4L);byte[] original=new byte[]{0,1,(byte)255,13};
  shareType.getMethod("append",String.class,long.class,String.class).invoke(share,fileId,0L,android.util.Base64.encodeToString(original,android.util.Base64.NO_WRAP));
  java.io.File exported=(java.io.File)shareType.getMethod("takePack",String.class,String.class).invoke(share,fileId,"application/octet-stream");require(java.util.Arrays.equals(original,java.nio.file.Files.readAllBytes(exported.toPath())),"Generic file bytes changed");exported.delete();
  try{shareType.getMethod("startFile",long.class).invoke(share,50L*1024*1024+1);throw new AssertionError("Oversized file accepted");}catch(InvocationTargetException expected){require(expected.getCause() instanceof IllegalArgumentException,"Wrong size rejection");}
  Class<?> deliveryType=loader.loadClass("com.orbit.messenger.OrbitNotificationDelivery");Object delivery=deliveryType.getField("INSTANCE").get(null);Method present=deliveryType.getMethod("presentation",Context.class,String.class,String.class,boolean.class);String event="orbit-message-"+java.util.UUID.randomUUID();String owner="cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  require(((Number)present.invoke(delivery,context,owner,event,false)).intValue()==1,"Initial fallback rejected");require(((Number)present.invoke(delivery,context,owner,event,false)).intValue()==0,"Duplicate fallback not suppressed");require(((Number)present.invoke(delivery,context,owner,event,true)).intValue()==2,"Decrypted preview cannot replace fallback");require(((Number)present.invoke(delivery,context,owner,event,true)).intValue()==0,"Duplicate preview not suppressed");
  Method getter=activity.getClass().getDeclaredMethod("getNotifications");getter.setAccessible(true);Object alerts=getter.invoke(activity);Class<?> type=alerts.getClass();
  JSONObject args=new JSONObject().put("kind","activity").put("tag","orbit-activity-synthetic-230").put("account","cccccccc-cccc-4ccc-8ccc-cccccccccccc").put("title","Test friend").put("body","Private friend request preview").put("preview",true).put("silent",false);
  type.getMethod("show",JSONObject.class,boolean.class).invoke(alerts,args,true);var manager=context.getSystemService(NotificationManager.class);Notification notice=waitActivityNotification(manager);
  require(Notification.CATEGORY_SOCIAL.equals(notice.category),"Activity category missing");require(notice.getSmallIcon()!=null&&notice.getLargeIcon()!=null,"Orbit branding missing");require(notice.extras.toString().contains("Private friend request preview"),"Allowed activity preview missing");
  notice.contentIntent.send();waitJs(view,"!!document.querySelector('.orbit-activity-dialog[open]')&&!!document.querySelector('.activity-event')");
  require("true".equals(js(view,"orbitAndroidBack()")),"Notification inbox Back failed");
  context.getSharedPreferences("orbit-notification-delivery",Context.MODE_PRIVATE).edit().clear().commit();
  type.getMethod("show",JSONObject.class,boolean.class).invoke(alerts,args,false);notice=waitActivityNotification(manager);require(!notice.extras.toString().contains("Private friend request preview"),"Locked activity leaked text");require("New Orbit activity".contentEquals(notice.extras.getCharSequence("android.text")),"Locked activity fallback incorrect");type.getMethod("clearAll").invoke(alerts);
  result.putString("stream","PASS Activity: installed 1.17.0, PIN lock off/on and notification preview upgrade, Notes/shared editor/autosave/Back, native social notification with Orbit branding, real notification tap opens the inbox, and locked previews stay private.\n");finish(Activity.RESULT_OK,result);
 }catch(Throwable e){result.putString("stream",android.util.Log.getStackTraceString(e));finish(Activity.RESULT_CANCELED,result);}}
 private Notification waitActivityNotification(NotificationManager manager)throws Exception{for(int i=0;i<80;i++){for(var row:manager.getActiveNotifications())if("orbit-activity-synthetic-230".equals(row.getTag()))return row.getNotification();SystemClock.sleep(100);}throw new AssertionError("Activity notification missing");}
 private void waitJs(WebView view,String expression)throws Exception{long until=SystemClock.elapsedRealtime()+60000;while(SystemClock.elapsedRealtime()<until){try{if("true".equals(js(view,expression)))return;}catch(AssertionError error){if(!error.getMessage().contains("callback"))throw error;}SystemClock.sleep(300);}throw new AssertionError("Timed out: "+expression);}
 private AccessibilityNodeInfo waitNode(UiAutomation ui,String kind,String name)throws Exception{for(int i=0;i<80;i++){var n=find(ui.getRootInActiveWindow(),kind,name);if(n!=null)return n;SystemClock.sleep(200);}throw new AssertionError("Missing control "+kind+" "+name);}
 private AccessibilityNodeInfo find(AccessibilityNodeInfo node,String kind,String name){if(node==null)return null;if((kind==null||kind.contentEquals(node.getClassName()))&&(name==null||name.equals(String.valueOf(node.getText()))||name.equals(String.valueOf(node.getContentDescription()))))return node;for(int i=0;i<node.getChildCount();i++){var n=find(node.getChild(i),kind,name);if(n!=null)return n;}return null;}
 private void tap(Rect bounds){long now=SystemClock.uptimeMillis();sendPointerSync(MotionEvent.obtain(now,now,MotionEvent.ACTION_DOWN,bounds.centerX(),bounds.centerY(),0));sendPointerSync(MotionEvent.obtain(now,now+30,MotionEvent.ACTION_UP,bounds.centerX(),bounds.centerY(),0));}
 private String js(WebView view,String expression)throws Exception{CountDownLatch done=new CountDownLatch(1);String[] result=new String[1];runOnMainSync(()->view.evaluateJavascript(expression,value->{result[0]=value;done.countDown();}));require(done.await(20,TimeUnit.SECONDS),"WebView callback timeout");return result[0];}
 private void require(boolean value,String message){if(!value)throw new AssertionError(message);}
}
