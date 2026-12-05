package com.orbit.messenger

import android.app.Activity
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import org.json.JSONObject

/** Incoming UI does not start Flutter, WebView, authentication or chat loading. */
class OrbitIncomingCallActivity:Activity() {
    private val handler=Handler(Looper.getMainLooper())
    private var call:JSONObject?=null
    private val ended=object:BroadcastReceiver(){override fun onReceive(c:Context,i:Intent){if(call?.optString("id")==i.getStringExtra("id"))finish()}}
    override fun onCreate(state:Bundle?){
        super.onCreate(state)
        if(Build.VERSION.SDK_INT>=27){setShowWhenLocked(true);setTurnScreenOn(true)}
        else @Suppress("DEPRECATION") window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.statusBarColor=Color.rgb(12,18,28);window.navigationBarColor=Color.rgb(12,18,28)
        ContextCompat.registerReceiver(this,ended,IntentFilter("com.orbit.messenger.CALL_CLEARED"),ContextCompat.RECEIVER_NOT_EXPORTED)
        show(intent)
    }
    override fun onNewIntent(intent:Intent){super.onNewIntent(intent);setIntent(intent);show(intent)}
    private fun show(intent:Intent){
        val row=OrbitIncomingPush.current(this);val path=intent.data?.pathSegments
        if(row==null||path?.size!=2||path[0]!=row.optString("id")||intent.getStringExtra("orbit-call-token")!=row.optString("token")||row.optBoolean("declining")){finish();return}
        call=row;handler.removeCallbacksAndMessages(null);handler.postDelayed({finish()},(row.getLong("expires")-System.currentTimeMillis()).coerceAtLeast(1))
        val root=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL;gravity=Gravity.CENTER_HORIZONTAL;setPadding(dp(28),dp(36),dp(28),dp(36));setBackgroundColor(Color.rgb(12,18,28))}
        fun label(text:String,size:Float,color:Int=Color.WHITE)=TextView(this).apply{this.text=text;textSize=size;setTextColor(color);gravity=Gravity.CENTER;setPadding(0,dp(12),0,dp(12))}
        root.addView(label("ORBIT",15f,Color.rgb(255,217,56)).apply{typeface=Typeface.DEFAULT_BOLD;letterSpacing=.18f})
        root.addView(View(this),LinearLayout.LayoutParams(1,0,1f))
        val name=if(row.optBoolean("preview"))row.optString("title","Orbit caller")else "Orbit caller"
        val letter=String(Character.toChars(name.codePoints().findFirst().orElse(79))).uppercase()
        root.addView(label(letter,48f).apply{background=GradientDrawable().apply{shape=GradientDrawable.OVAL;setColor(Color.rgb(44,57,77))}},LinearLayout.LayoutParams(dp(104),dp(104)))
        root.addView(label(name,30f).apply{typeface=Typeface.DEFAULT_BOLD})
        root.addView(label("Incoming Orbit voice call",15f,Color.rgb(179,193,212)))
        root.addView(View(this),LinearLayout.LayoutParams(1,0,1.5f))
        val actions=LinearLayout(this).apply{gravity=Gravity.CENTER;orientation=LinearLayout.HORIZONTAL}
        fun button(title:String,color:Int,isDecline:Boolean):LinearLayout{
            val column=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL;gravity=Gravity.CENTER;setPadding(dp(22),0,dp(22),0)}
            val button=ImageButton(this).apply {
                contentDescription=title+" Orbit call";setImageResource(android.R.drawable.sym_action_call);setColorFilter(Color.WHITE)
                if(isDecline)rotation=135f
                setPadding(dp(24),dp(24),dp(24),dp(24));background=GradientDrawable().apply{shape=GradientDrawable.OVAL;setColor(color)}
                setOnClickListener {if(isDecline)decline()else answer()}
            }
            column.addView(button,LinearLayout.LayoutParams(dp(80),dp(80)));column.addView(label(title,14f));return column
        }
        actions.addView(button("Decline",Color.rgb(195,55,70),true));actions.addView(button("Answer",Color.rgb(25,143,88),false));root.addView(actions)
        setContentView(root)
        if(path[1]=="answer")answer()
    }
    private fun answer(){
        val row=call?:return
        if(OrbitIncomingPush.current(this)?.optString("id")!=row.optString("id")){finish();return}
        val guard=getSystemService(KeyguardManager::class.java)
        if(Build.VERSION.SDK_INT>=26&&guard.isKeyguardLocked){guard.requestDismissKeyguard(this,object:KeyguardManager.KeyguardDismissCallback(){override fun onDismissSucceeded(){answer()}});return}
        OrbitIncomingPush.answering(this,row.getString("id"))
        startActivity(Intent(this,OrbitActivity::class.java).setAction("com.orbit.messenger.CALL").setData(android.net.Uri.parse("orbit-call://incoming/${row.getString("id")}/answer"))
            .putExtra("orbit-call-token",row.getString("token")).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP))
        finish()
    }
    private fun decline(){
        val row=call?:return
        sendBroadcast(Intent(this,OrbitCallActionReceiver::class.java).setAction("com.orbit.messenger.CALL").setData(android.net.Uri.parse("orbit-call://incoming/${row.getString("id")}/decline"))
            .putExtra("orbit-call-token",row.getString("token")))
        finish()
    }
    private fun dp(value:Int)=(value*resources.displayMetrics.density).toInt()
    override fun onDestroy(){handler.removeCallbacksAndMessages(null);unregisterReceiver(ended);super.onDestroy()}
}
