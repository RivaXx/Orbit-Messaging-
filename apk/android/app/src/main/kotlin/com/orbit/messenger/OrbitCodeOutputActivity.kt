package com.orbit.messenger

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebResourceRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.ConsoleMessage
import android.text.TextUtils
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.TextView
import java.io.File

/** Dedicated :code process: no Flutter, Orbit bridge, cookies or account data. */
class OrbitCodeOutputActivity:Activity(){
    private companion object {var directoryReady=false}
    private var page:WebView?=null
    private var source:File?=null
    override fun onCreate(state:Bundle?){
        super.onCreate(state)
        if(Build.VERSION.SDK_INT<28){finish();return}
        if(!directoryReady){WebView.setDataDirectorySuffix("orbit-code-output");directoryReady=true}
        window.statusBarColor=Color.BLACK;window.navigationBarColor=Color.BLACK
        if(Build.VERSION.SDK_INT>=33){setRecentsScreenshotEnabled(false);onBackInvokedDispatcher.registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT){finish()}}
        val name=intent.getStringExtra("code-file").orEmpty()
        if(!name.matches(Regex("[a-f0-9-]{36}\\.html"))){finish();return}
        val file=File(cacheDir,"orbit-code-output/$name")
        if(!file.isFile||file.length() !in 1..8000000){finish();return};source=file
        val root=FrameLayout(this);root.setBackgroundColor(Color.WHITE)
        @Suppress("DEPRECATION")
        root.setOnApplyWindowInsetsListener{v,i->v.setPadding(i.systemWindowInsetLeft,i.systemWindowInsetTop,i.systemWindowInsetRight,i.systemWindowInsetBottom);i}
        val view=WebView(this);page=view;view.setBackgroundColor(Color.WHITE)
        @Suppress("SetJavaScriptEnabled")
        view.settings.apply{javaScriptEnabled=true;domStorageEnabled=false;allowFileAccess=false;allowContentAccess=false;blockNetworkLoads=true;mixedContentMode=android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW;setSupportMultipleWindows(false)}
        view.webViewClient=object:WebViewClient(){
            override fun shouldOverrideUrlLoading(view:WebView,request:WebResourceRequest):Boolean=true
            override fun onRenderProcessGone(view:WebView,detail:RenderProcessGoneDetail):Boolean{
                root.removeView(view);view.destroy();page=null
                root.addView(TextView(this@OrbitCodeOutputActivity).apply{text="The program stopped. Use Back to return to Notes.";setTextColor(Color.DKGRAY);setPadding(24,90,24,24)})
                return true
            }
        }
        root.addView(view,FrameLayout.LayoutParams(-1,-1))
        val errors=TextView(this).apply{visibility=android.view.View.GONE;setTextColor(Color.WHITE);setBackgroundColor(0xed6c2334.toInt());textSize=14f;maxLines=4;ellipsize=TextUtils.TruncateAt.END;setPadding(dp(14),dp(12),dp(14),dp(12));contentDescription="Program error"}
        var latest=""
        var count=0
        var expanded=false
        fun showConsole(){
            errors.text=if(expanded)latest else "Issues · $count"
            errors.contentDescription=if(expanded)"$latest. Tap to minimize." else "Show latest code issue. $count reported."
            errors.visibility=android.view.View.VISIBLE
        }
        errors.background=GradientDrawable().apply{cornerRadius=dp(16).toFloat();setColor(0xe3212a3c.toInt())}
        errors.setOnClickListener{expanded=!expanded;showConsole()}
        root.addView(errors,FrameLayout.LayoutParams(-2,-2,Gravity.BOTTOM or Gravity.START).apply{leftMargin=dp(12);bottomMargin=dp(12);rightMargin=dp(12)})
        view.webChromeClient=object:WebChromeClient(){override fun onConsoleMessage(message:ConsoleMessage):Boolean{
            if(message.messageLevel()==ConsoleMessage.MessageLevel.ERROR){count++;latest=(if(message.lineNumber()>0)"Line ${message.lineNumber()}: " else "Program error: ")+message.message().take(1000);if(count==1||expanded||count%10==0)showConsole()}
            return true
        }}
        val close=ImageButton(this).apply{contentDescription="Back to Orbit Notes";setImageResource(android.R.drawable.ic_menu_close_clear_cancel);setColorFilter(Color.WHITE);background=GradientDrawable().apply{shape=GradientDrawable.OVAL;setColor(0xb319293e.toInt())};setPadding(dp(10),dp(10),dp(10),dp(10));setOnClickListener{finish()}}
        root.addView(close,FrameLayout.LayoutParams(dp(40),dp(40),Gravity.TOP or Gravity.END).apply{topMargin=dp(12);rightMargin=dp(12)})
        setContentView(root)
        Thread({val html=runCatching{file.readText(Charsets.UTF_8)}.getOrNull();file.delete();runOnUiThread{if(!isFinishing&&!isDestroyed){if(html==null)finish()else view.loadDataWithBaseURL("https://orbit-code.invalid/",html,"text/html","UTF-8",null)}}},"Orbit code document").start()
    }
    private fun dp(v:Int)=(v*resources.displayMetrics.density).toInt()
    @Deprecated("Native back always closes the isolated result") override fun onBackPressed(){finish()}
    override fun onStop(){super.onStop();if(!isChangingConfigurations)finish()}
    override fun onDestroy(){
        if(Build.VERSION.SDK_INT>=29)runCatching{page?.webViewRenderProcess?.terminate()}
        page?.destroy();page=null;source?.delete();super.onDestroy()
        if(Build.VERSION.SDK_INT>=28&&android.app.Application.getProcessName()==packageName+":code")android.os.Process.killProcess(android.os.Process.myPid())
    }
}
