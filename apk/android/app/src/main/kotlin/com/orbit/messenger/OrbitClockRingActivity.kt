package com.orbit.messenger

import android.app.Activity
import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.widget.FrameLayout
import android.widget.TextClock
import android.view.View
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

class OrbitClockRingActivity : Activity() {
    private var motion: ObjectAnimator? = null
    private val handler = Handler(Looper.getMainLooper())
    private val background = Color.rgb(15, 21, 35)
    private val gold = Color.rgb(255, 215, 104)
    private val muted = Color.rgb(190, 202, 227)

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.statusBarColor = background
        window.navigationBarColor = background
        render(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        render(intent)
    }

    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

    private fun label(value: String, size: Float, color: Int, bold: Boolean = false) =
        TextView(this).apply {
            text = value
            textSize = size
            setTextColor(color)
            gravity = Gravity.CENTER
            if (bold) typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        }

    private var video:OrbitAlarmVideo?=null
    private fun render(intent: Intent) {
        video?.releasePlayer();video=null
        handler.removeCallbacksAndMessages(null)
        val id = intent.data?.lastPathSegment ?: return finish()
        if (!OrbitClock.ringing(this, id)) return finish()
        awaitingFocus=true
        if(hasWindowFocus())recordScreen()
        val timer = id == "timer"
        motion?.cancel()
        val scene = OrbitClock.scene(this)
        val accent = when(scene) {
            "tide" -> Color.rgb(134, 231, 219)
            "nova" -> Color.rgb(217, 193, 255)
            else -> gold
        }
        val controls = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(24),dp(6),dp(24),dp(10))
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(26), dp(24), dp(26), dp(26))
        }
        fun add(view: android.view.View, width: Int, height: Int, below: Int) {
            val parent = if(view is Button) controls else content
            parent.addView(view, LinearLayout.LayoutParams(width, height).apply {
                gravity = Gravity.CENTER_HORIZONTAL
                bottomMargin = dp(below)
            })
        }
        add(label(if (timer) "TIMER COMPLETE" else "ALARM RINGING", 13f, accent, true)
            .apply { letterSpacing = .14f }, -1, -2, 12)
        val width = minOf(dp(408),resources.displayMetrics.widthPixels - dp(64)).coerceAtLeast(dp(100))
        val landscape = FrameLayout(this).apply {
            background = GradientDrawable().also { it.setColor(Color.rgb(33,45,76)); it.cornerRadius=dp(26).toFloat() }
            clipToOutline = true
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        }
        for (suffix in listOf("", "-motion")) {
            val layer = ImageView(this).apply {
                scaleType = ImageView.ScaleType.FIT_XY
                assets.open("assets/clock/$scene$suffix.png").use { setImageBitmap(android.graphics.BitmapFactory.decodeStream(it)) }
            }
            landscape.addView(layer,FrameLayout.LayoutParams(-1,-1))
            if (suffix.isNotEmpty() && (Build.VERSION.SDK_INT < 26 || ValueAnimator.areAnimatorsEnabled())) {
                val horizontal = scene == "tide"
                val shift = if(horizontal) width*.085f else width*.028f
                motion = ObjectAnimator.ofFloat(layer, if(horizontal) View.TRANSLATION_X else View.TRANSLATION_Y, -shift, shift).apply {
                    duration = if(horizontal) 6200L else 3700L
                    repeatMode = ValueAnimator.REVERSE
                    repeatCount = ValueAnimator.INFINITE
                }
            }
        }
        val source=OrbitMusic.link(OrbitClock.music(this))
        if(!timer && OrbitClock.autoplay(this) && source!=null){
            video=runCatching{OrbitAlarmVideo(this,id,source)}.getOrNull()
        }
        if(video!=null)add(video!!,-1,dp(210),12) else add(landscape,width,width*3/5,20)
        add(TextClock(this).apply {
            format12Hour = "h:mm a"
            format24Hour = "HH:mm"
            textSize = 48f
            typeface = Typeface.create("sans-serif-medium",Typeface.NORMAL)
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
        },-1,-2,8)
        add(label(OrbitClock.label(this), 22f, accent, true), -1, -2, 10)
        val caption=OrbitClock.caption(this)
        if(caption.isNotBlank()) add(label(caption,17f,muted).apply {
            setLineSpacing(dp(3).toFloat(),1f)
        },-1,-2,8)

        val music=OrbitClock.music(this)
        val actions=mutableListOf("stop" to if (timer) "Stop timer" else "Stop alarm",
            "snooze" to "Snooze 5 min")
        if(id==OrbitClock.TEST_ID) actions.removeAll{it.first=="snooze"}
        if(!timer && music.isNotEmpty()) actions.add(0,"music" to "Stop & play music")
        for ((action, title) in actions) {
            val primary = action == "stop"
            add(Button(this).apply {
                text = title
                isAllCaps = false
                textSize = 17f
                minHeight = dp(56)
                setTextColor(if (primary) this@OrbitClockRingActivity.background else Color.WHITE)
                val pill = GradientDrawable().apply {
                    cornerRadius = dp(30).toFloat()
                    setColor(if (primary) accent else Color.rgb(35, 46, 67))
                }
                background = RippleDrawable(ColorStateList.valueOf(0x30000000), pill, null)
                setOnClickListener {
                    if(action=="music" && !OrbitMusic.launch(this@OrbitClockRingActivity,music)){
                        android.widget.Toast.makeText(this@OrbitClockRingActivity,"Install YouTube Music or a browser.",android.widget.Toast.LENGTH_LONG).show()
                        return@setOnClickListener
                    }
                    OrbitClock.receive(this@OrbitClockRingActivity, Intent().setAction(if(action=="music") "stop" else action)
                        .setData(Uri.parse("orbit-clock://alarm/" + Uri.encode(id))))
                    finish()
                }
            }, -1, -2, 10)
        }
        val scroll = ScrollView(this).apply {
            isFillViewport = true
            addView(content)
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(this@OrbitClockRingActivity.background)
            addView(scroll,LinearLayout.LayoutParams(-1,0,1f))
            addView(controls,LinearLayout.LayoutParams(-1,-2))
            setOnApplyWindowInsetsListener { view, insets ->
                @Suppress("DEPRECATION")
                view.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
                insets
            }
        })
        if (hasWindowFocus()) motion?.start()
        handler.post(object : Runnable {
            override fun run() {
                if (!OrbitClock.ringing(this@OrbitClockRingActivity, id)) finish()
                else {video?.checkPlayer();handler.postDelayed(this, 500)}
            }
        })
    }

    private var awaitingFocus=false
    private fun recordScreen(){
        if(!awaitingFocus)return
        awaitingFocus=false
        OrbitWake.opened(this,"alarm",intent.getBooleanExtra("automatic",false))
    }
    override fun onWindowFocusChanged(hasFocus:Boolean) {
        if(hasFocus)recordScreen()
        super.onWindowFocusChanged(hasFocus)
        if(hasFocus) motion?.start() else {motion?.cancel();video?.checkPlayer()}
    }

    override fun onDestroy() {
        video?.releasePlayer();video=null
        motion?.cancel()
        handler.removeCallbacksAndMessages(null)
        super.onDestroy()
    }
}
