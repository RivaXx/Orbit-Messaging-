package com.orbit.messenger

import android.app.Activity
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
import android.text.format.DateFormat
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.Date

class OrbitClockRingActivity : Activity() {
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

    private fun render(intent: Intent) {
        handler.removeCallbacksAndMessages(null)
        val id = intent.data?.lastPathSegment ?: return finish()
        if (!OrbitClock.ringing(this, id)) return finish()
        val timer = id == "timer"
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(26), dp(24), dp(26), dp(26))
        }
        fun add(view: android.view.View, width: Int, height: Int, below: Int) {
            content.addView(view, LinearLayout.LayoutParams(width, height).apply {
                gravity = Gravity.CENTER_HORIZONTAL
                bottomMargin = dp(below)
            })
        }
        add(label(if (timer) "TIMER COMPLETE" else "ALARM RINGING", 13f, gold, true)
            .apply { letterSpacing = .14f }, -1, -2, 12)
        add(ImageView(this).apply {
            scaleType = ImageView.ScaleType.FIT_CENTER
            importantForAccessibility = android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO
            assets.open("assets/clock/orbital-sun.png").use {
                setImageDrawable(android.graphics.drawable.Drawable.createFromStream(it, null))
            }
        }, dp(164), dp(136), 12)
        add(label(DateFormat.getTimeFormat(this).format(Date()), 50f, Color.WHITE, true), -1, -2, 6)
        add(label(OrbitClock.label(this), 19f, muted, true), -1, -2, 32)

        for ((action, title) in listOf("stop" to if (timer) "Stop timer" else "Stop alarm",
            "snooze" to "Snooze 5 min")) {
            val primary = action == "stop"
            add(Button(this).apply {
                text = title
                isAllCaps = false
                textSize = 17f
                minHeight = dp(56)
                setTextColor(if (primary) this@OrbitClockRingActivity.background else Color.WHITE)
                val pill = GradientDrawable().apply {
                    cornerRadius = dp(30).toFloat()
                    setColor(if (primary) gold else Color.rgb(35, 46, 67))
                }
                background = RippleDrawable(ColorStateList.valueOf(0x30000000), pill, null)
                setOnClickListener {
                    OrbitClock.receive(this@OrbitClockRingActivity, Intent().setAction(action)
                        .setData(Uri.parse("orbit-clock://alarm/" + Uri.encode(id))))
                    finish()
                }
            }, -1, -2, 10)
        }
        setContentView(ScrollView(this).apply {
            setBackgroundColor(this@OrbitClockRingActivity.background)
            isFillViewport = true
            addView(content)
            setOnApplyWindowInsetsListener { view, insets ->
                @Suppress("DEPRECATION")
                view.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
                insets
            }
        })
        handler.post(object : Runnable {
            override fun run() {
                if (!OrbitClock.ringing(this@OrbitClockRingActivity, id)) finish()
                else handler.postDelayed(this, 500)
            }
        })
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        super.onDestroy()
    }
}
