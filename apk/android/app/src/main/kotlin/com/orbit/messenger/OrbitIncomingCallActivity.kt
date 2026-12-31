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
import android.widget.ImageView
import android.widget.FrameLayout
import androidx.core.content.ContextCompat
import org.json.JSONObject

/** Incoming UI does not start Flutter, WebView, authentication or chat loading. */
class OrbitIncomingCallActivity:Activity() {
    private val handler=Handler(Looper.getMainLooper())
    private var call:JSONObject?=null
    private val avatars by lazy {OrbitNotificationAvatars(this)}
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
    private var awaitingFocus=false
    private fun recordScreen(){
        if(!awaitingFocus)return
        awaitingFocus=false
        OrbitWake.opened(this,"call",intent.data?.lastPathSegment=="ring")
    }
    override fun onWindowFocusChanged(hasFocus:Boolean){
        super.onWindowFocusChanged(hasFocus)
        if(hasFocus)recordScreen()
    }
    private fun show(intent:Intent){
        val row=OrbitIncomingPush.current(this);val path=intent.data?.pathSegments
        if(row==null||path?.size!=2||path[0]!=row.optString("id")||intent.getStringExtra("orbit-call-token")!=row.optString("token")||row.optBoolean("declining")){finish();return}
        awaitingFocus=true
        if(hasWindowFocus())recordScreen()
        call=row;handler.removeCallbacksAndMessages(null);handler.postDelayed({finish()},(row.getLong("expires")-System.currentTimeMillis()).coerceAtLeast(1))
        val compact=resources.configuration.screenHeightDp<700
        val root=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL;gravity=Gravity.CENTER_HORIZONTAL;setPadding(dp(24),dp(if(compact)24 else 42),dp(24),dp(if(compact)20 else 34));background=GradientDrawable(GradientDrawable.Orientation.TL_BR,intArrayOf(Color.rgb(48,66,91),Color.rgb(22,33,53),Color.rgb(9,17,31)))}
        fun label(text:String,size:Float,color:Int=Color.WHITE)=TextView(this).apply{this.text=text;textSize=size;setTextColor(color);gravity=Gravity.CENTER;setPadding(0,dp(if(compact)8 else 12),0,dp(if(compact)8 else 12))}
        root.addView(label("ORBIT AUDIO",12f,Color.rgb(194,209,228)).apply{typeface=Typeface.create("sans-serif-medium",Typeface.NORMAL);letterSpacing=.22f})
        val name=if(row.optBoolean("preview"))row.optString("title","Orbit caller")else "Orbit caller"
        root.addView(label(name,if(compact)30f else 36f).apply{typeface=Typeface.create("sans-serif-light",Typeface.NORMAL);maxLines=2;ellipsize=android.text.TextUtils.TruncateAt.END},LinearLayout.LayoutParams(-1,-2).apply{topMargin=dp(18)})
        root.addView(label("Incoming voice call",16f,Color.rgb(188,201,220)))
        root.addView(View(this),LinearLayout.LayoutParams(1,0,1f))
        val letter=String(Character.toChars(name.codePoints().findFirst().orElse(79))).uppercase()
        val portrait=FrameLayout(this).apply{background=GradientDrawable().apply{shape=GradientDrawable.OVAL;setColors(intArrayOf(Color.rgb(93,117,149),Color.rgb(45,62,87)));setStroke(dp(2),0x55ffffff)};clipToOutline=true;elevation=dp(10).toFloat()}
        val initial=label(letter,64f).apply{typeface=Typeface.create("sans-serif-light",Typeface.NORMAL)}
        val photo=ImageView(this).apply{scaleType=ImageView.ScaleType.CENTER_CROP;visibility=View.GONE;contentDescription="Caller profile photo"}
        portrait.addView(initial,FrameLayout.LayoutParams(-1,-1));portrait.addView(photo,FrameLayout.LayoutParams(-1,-1));root.addView(portrait,LinearLayout.LayoutParams(dp(if(compact)112 else 152),dp(if(compact)112 else 152)))
        if(row.optBoolean("preview")){
            val url=row.optString("avatar");val owner=row.optString("account")
            fun paint(bitmap:android.graphics.Bitmap){if(!isFinishing&&OrbitIncomingPush.current(this)?.optString("id")==row.optString("id")){photo.setImageBitmap(bitmap);photo.visibility=View.VISIBLE;initial.visibility=View.GONE}}
            avatars.cached(owner,url)?.let{paint(it)}?:avatars.request(owner,url){paint(it)}
        }
        root.addView(View(this),LinearLayout.LayoutParams(1,0,1.3f))
        if(!compact)root.addView(label("Microphone off until you answer",12f,Color.rgb(155,175,201)))
        val actions=LinearLayout(this).apply{gravity=Gravity.CENTER;orientation=LinearLayout.HORIZONTAL}
        fun button(title:String,color:Int,isDecline:Boolean):LinearLayout{
            val column=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL;gravity=Gravity.CENTER;setPadding(dp(28),dp(16),dp(28),0)}
            val button=ImageButton(this).apply {
                contentDescription=title+" Orbit call";setImageResource(android.R.drawable.sym_action_call);setColorFilter(Color.WHITE)
                if(isDecline)rotation=135f
                setPadding(dp(25),dp(25),dp(25),dp(25));background=android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x55ffffff),GradientDrawable().apply{shape=GradientDrawable.OVAL;setColor(color)},null);elevation=dp(3).toFloat()
                setOnClickListener {if(isDecline)decline()else answer()}
            }
            column.addView(button,LinearLayout.LayoutParams(dp(80),dp(80)));column.addView(label(title,14f));return column
        }
        actions.addView(button("Decline",Color.rgb(232,70,80),true));actions.addView(button("Answer",Color.rgb(48,183,112),false));root.addView(actions)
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
            .putExtra("orbit-call-token",row.getString("token")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP))
        finish()
    }
    private fun decline(){
        val row=call?:return
        sendBroadcast(Intent(this,OrbitCallActionReceiver::class.java).setAction("com.orbit.messenger.CALL").setData(android.net.Uri.parse("orbit-call://incoming/${row.getString("id")}/decline"))
            .putExtra("orbit-call-token",row.getString("token")))
        finish()
    }
    private fun dp(value:Int)=(value*resources.displayMetrics.density).toInt()
    override fun onDestroy(){handler.removeCallbacksAndMessages(null);avatars.close();unregisterReceiver(ended);super.onDestroy()}
}
