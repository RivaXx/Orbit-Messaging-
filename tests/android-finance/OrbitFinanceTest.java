package com.orbit.smoke;
import android.app.*;
import android.content.*;
import android.os.*;
import android.webkit.WebView;
import android.graphics.Rect;
import android.view.MotionEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import java.lang.reflect.*;
import java.util.concurrent.*;

/** Only a disposable emulator, synthetic account and synthetic expenses. */
public class OrbitFinanceTest extends Instrumentation {
 private WebView page;private volatile Intent exported;
 @Override public void onCreate(Bundle data){super.onCreate(data);start();}
 @Override public void onStart(){Bundle result=new Bundle();try{
  Context context=getTargetContext();Class<?> vaultClass=context.getClassLoader().loadClass("com.orbit.messenger.DeviceVault");Object vault=vaultClass.getConstructor(Context.class).newInstance(context);vaultClass.getMethod("setPin",String.class).invoke(vault,"4836");
  Activity activity=startActivitySync(context.getPackageManager().getLaunchIntentForPackage(context.getPackageName()));Rect bounds=new Rect();waitNode("android.widget.EditText",null).getBoundsInScreen(bounds);tap(bounds);SystemClock.sleep(300);sendStringSync("4836");SystemClock.sleep(300);waitNode(null,"Unlock").getBoundsInScreen(bounds);tap(bounds);
  Field field=activity.getClass().getDeclaredField("page");field.setAccessible(true);Field started=activity.getClass().getDeclaredField("pageStarted");started.setAccessible(true);for(int i=0;i<120&&(field.get(activity)==null||!started.getBoolean(activity));i++)SystemClock.sleep(250);page=(WebView)field.get(activity);require(page!=null,"Missing Orbit WebView");
  waitJs("!!window.OrbitExpenses&&document.getElementById('orbit-current-version')?.textContent==='1.22.0'");
  SystemClock.sleep(3500);js("OrbitIntroduction?.finish();currentUser={id:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'};ensureSupabase=async()=>({rpc:async()=>({error:{code:'offline',message:'Synthetic offline fixture'}})});window.__financeTest='starting';(async()=>{await OrbitNotes.load();const core=await import('https://appassets.androidplatform.net/assets/js/expenses-core.mjs?v=finance-261');const d=new Date(),date=new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);await OrbitNotes.saveRecord({title:'Android coffee',content:core.encode({v:1,name:'Android coffee',date,amount:2550,category:'Food',scale:'small',method:'UPI',memo:''})},null,currentUser.id);await OrbitExpenses.open();__financeTest='ready'})().catch(e=>__financeTest=e.message);true");
  waitJs("window.__financeTest==='ready'&&document.querySelector('[data-total]')?.textContent==='₹25.50'");
  require("true".equals(js("document.querySelectorAll('.orbit-expenses .debt-bottom-nav svg').length===4")),"Finance navigation icons absent");
  ActivityMonitor monitor=new ActivityMonitor(){@Override public ActivityResult onStartActivity(Intent intent){if(Intent.ACTION_CREATE_DOCUMENT.equals(intent.getAction())){exported=new Intent(intent);return new ActivityResult(Activity.RESULT_CANCELED,null);}return null;}};addMonitor(monitor);
  for(String format:new String[]{"xlsx","csv","pdf"}){
   exported=null;js("window.__exportError='';(async()=>{const exp=await import('https://appassets.androidplatform.net/assets/js/finance-export.mjs?v=finance-261'),core=await import('https://appassets.androidplatform.net/assets/js/expenses-core.mjs?v=finance-261');const rows=OrbitNotes.state.rows.map(core.parse).filter(Boolean),blob=await exp.create('expenses',rows,'"+format+"');await OrbitFinance.download(blob,'Orbit-test."+format+"',currentUser.id)})().catch(e=>__exportError=e.message);true");
   long until=SystemClock.elapsedRealtime()+60000;while(exported==null&&SystemClock.elapsedRealtime()<until)SystemClock.sleep(250);require(exported!=null,"Save dialog absent: "+format+" "+js("__exportError"));
   String mime=format.equals("xlsx")?"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":format.equals("csv")?"text/csv":"application/pdf";require(mime.equals(exported.getType()),"Wrong Android export MIME for "+format);require(("Orbit-test."+format).equals(exported.getStringExtra(Intent.EXTRA_TITLE)),"Export filename changed");SystemClock.sleep(700);
  }
  removeMonitor(monitor);js("OrbitExpenses.close();true");require("true".equals(js("!OrbitExpenses.isOpen()")),"Expense worker screen did not close");
  result.putString("stream","PASS Finance Android: bundled offline Python calculates exact expenses, SVG navigation is present, Excel/CSV/PDF native save intents have correct MIME and filenames, close releases the expense screen.\n");finish(Activity.RESULT_OK,result);
 }catch(Throwable e){String diagnostic="";try{if(page!=null)diagnostic=js("JSON.stringify({state:window.__financeTest,total:document.querySelector('[data-total]')?.textContent,status:document.querySelector('[data-expense-status]')?.textContent,exportError:window.__exportError})");}catch(Throwable ignored){}result.putString("stream",android.util.Log.getStackTraceString(e)+"\n"+diagnostic);finish(Activity.RESULT_CANCELED,result);}}
 private void waitJs(String expression)throws Exception{long end=SystemClock.elapsedRealtime()+120000;while(SystemClock.elapsedRealtime()<end){if("true".equals(js(expression)))return;SystemClock.sleep(300);}throw new AssertionError("Timeout: "+expression);}
 private String js(String expression)throws Exception{CountDownLatch done=new CountDownLatch(1);String[] value={null};runOnMainSync(()->page.evaluateJavascript(expression,result->{value[0]=result;done.countDown();}));require(done.await(20,TimeUnit.SECONDS),"WebView callback timed out");return value[0];}
 private void require(boolean condition,String message){if(!condition)throw new AssertionError(message);}
 private AccessibilityNodeInfo waitNode(String kind,String name)throws Exception{for(int i=0;i<80;i++){AccessibilityNodeInfo node=find(getUiAutomation().getRootInActiveWindow(),kind,name);if(node!=null)return node;SystemClock.sleep(200);}throw new AssertionError("Missing control "+kind+" "+name);}
 private AccessibilityNodeInfo find(AccessibilityNodeInfo node,String kind,String name){if(node==null)return null;if((kind==null||kind.contentEquals(node.getClassName()))&&(name==null||name.equals(String.valueOf(node.getText()))||name.equals(String.valueOf(node.getContentDescription()))))return node;for(int i=0;i<node.getChildCount();i++){AccessibilityNodeInfo found=find(node.getChild(i),kind,name);if(found!=null)return found;}return null;}
 private void tap(Rect b){long now=SystemClock.uptimeMillis();sendPointerSync(MotionEvent.obtain(now,now,MotionEvent.ACTION_DOWN,b.centerX(),b.centerY(),0));sendPointerSync(MotionEvent.obtain(now,now+30,MotionEvent.ACTION_UP,b.centerX(),b.centerY(),0));}
}
