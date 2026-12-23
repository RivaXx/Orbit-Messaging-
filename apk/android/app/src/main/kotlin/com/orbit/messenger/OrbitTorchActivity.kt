package com.orbit.messenger

import android.Manifest
import android.animation.ValueAnimator
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.*
import android.graphics.drawable.GradientDrawable
import android.hardware.camera2.CameraCharacteristics as Lens
import android.hardware.camera2.CameraManager
import android.os.*
import android.view.*
import android.view.animation.DecelerateInterpolator
import android.widget.*
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import kotlin.math.*

/** The widget opens this panel because a launcher RemoteViews cannot host a draggable control. */
class OrbitTorchActivity:ComponentActivity(){
    private val cameras by lazy{getSystemService(CameraManager::class.java)}
    private var cameraId=""
    private var registered=false
    private var first=true
    private var levels:TorchLevels?=null
    private val updates=Handler(Looper.getMainLooper())
    private lateinit var beam:BeamView
    private lateinit var status:TextView
    private lateinit var power:Button
    private lateinit var controls:LinearLayout
    private lateinit var lower:Button
    private lateinit var higher:Button
    private val permission=registerForActivityResult(ActivityResultContracts.RequestPermission()){
        if(it)connect() else unavailable("Allow camera access to use the flashlight")
    }
    private fun dp(n:Int)=(n*resources.displayMetrics.density).roundToInt()
    private val listener=object:CameraManager.TorchCallback(){
        override fun onTorchModeUnavailable(id:String){
            if(registered&&cameraId==id){first=false;unavailable("Flashlight busy · close the camera")}
        }
        override fun onTorchModeChanged(id:String,enabled:Boolean){
            if(!registered||cameraId!=id)return
            val auto=first
            first=false
            levels?.mode(enabled,auto)
        }
        override fun onTorchStrengthLevelChanged(id:String,strength:Int){
            if(registered&&cameraId==id)levels?.changed()
        }
    }
    private fun connect(){
        if(registered||isFinishing)return
        runCatching{
            val rear=cameras.cameraIdList.mapNotNull{id->
                runCatching{id to cameras.getCameraCharacteristics(id)}.getOrNull()
            }.filter{(_,c)->c[Lens.FLASH_INFO_AVAILABLE]==true&&c[Lens.LENS_FACING]==Lens.LENS_FACING_BACK}
            fun maximum(c:Lens)=if(Build.VERSION.SDK_INT>=33)c[Lens.FLASH_INFO_STRENGTH_MAXIMUM_LEVEL]?:1 else 1
            val (id,lens)=rear.maxByOrNull{maximum(it.second)}?:return unavailable("No rear flashlight found")
            cameraId=id
            val maxLevel=maximum(lens).coerceAtLeast(1)
            val default=if(Build.VERSION.SDK_INT>=33)lens[Lens.FLASH_INFO_STRENGTH_DEFAULT_LEVEL]?:1 else 1
            val prefs=getSharedPreferences("torch",0)
            levels=TorchLevels(maxLevel,prefs.getInt("strength",default),
                write={n->
                    require(n in 0..maxLevel)
                    if(n==0)cameras.setTorchMode(id,false)
                    else if(maxLevel>1&&Build.VERSION.SDK_INT>=33)cameras.turnOnTorchWithStrengthLevel(id,n)
                    else cameras.setTorchMode(id,true)
                },
                read={if(maxLevel>1&&Build.VERSION.SDK_INT>=33)cameras.getTorchStrengthLevel(id) else 1},
                remember={prefs.edit().putInt("strength",it).apply()},
                show=::render,
                schedule={ms,run->updates.postDelayed({run()},ms)},
                cancel={updates.removeCallbacksAndMessages(null)}
            )
            cameras.registerTorchCallback(listener,Handler(Looper.getMainLooper()))
            registered=true
        }.onFailure{unavailable("Flashlight unavailable")}
    }
    private fun unavailable(message:String){
        levels?.detach()
        beam.animateLight(0f)
        status.text=message
        power.isEnabled=false
        power.text="Unavailable";beam.adjustable=false
        controls.visibility=View.GONE
    }
    private fun render(value:Int,notice:String?){
        val state=levels?:return
        val maxLevel=state.maximum
        val level=value.coerceIn(0,maxLevel)
        power.isEnabled=true
        power.text=if(level==0)"Turn on" else "Turn off"
        controls.visibility=if(maxLevel>1)View.VISIBLE else View.GONE
        lower.isEnabled=state.selected>1
        higher.isEnabled=state.selected<maxLevel
        lower.alpha=if(lower.isEnabled)1f else .38f
        higher.alpha=if(higher.isEnabled)1f else .38f
        status.text=notice?:when{
            maxLevel==1->"Phone reports one brightness level"
            level==0->"Off  ·  Last level ${state.selected} of $maxLevel"
            else->"↑ Swipe ↓   ·   $level / $maxLevel"
        }
        beam.position=state.position()
        beam.adjustable=maxLevel>1
        beam.animateLight(level.toFloat()/maxLevel)
    }
    private fun stepButton(change:Int):Button=Button(this).apply{
        text=if(change>0)"+" else "−"
        contentDescription=if(change>0)"Brighter" else "Dimmer"
        setTextColor(Color.WHITE);textSize=23f
        setPadding(0,0,0,0)
        background=GradientDrawable().apply{shape=GradientDrawable.OVAL;setColor(0x24c2cbff)}
        setOnClickListener{levels?.step(change);levels?.flush()}
    }
    override fun onKeyDown(keyCode:Int,event:KeyEvent):Boolean{
        if(power.isEnabled&&controls.visibility==View.VISIBLE){
            val delta=when(keyCode){
                KeyEvent.KEYCODE_VOLUME_DOWN->-1
                KeyEvent.KEYCODE_VOLUME_UP->1
                else->0
            }
            if(delta!=0){levels?.step(delta);return true}
        }
        return super.onKeyDown(keyCode,event)
    }
    override fun onCreate(state:Bundle?){
        super.onCreate(state)
        first=state==null
        window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        window.setDimAmount(.13f)
        val outer=FrameLayout(this).apply{setOnClickListener{finish()}}
        val panel=object:LinearLayout(this){
            private val slop=ViewConfiguration.get(context).scaledTouchSlop
            private var origin=0f
            private var initial=0f
            override fun dispatchTouchEvent(e:MotionEvent):Boolean{
                when(e.actionMasked){
                    MotionEvent.ACTION_DOWN->{
                        origin=e.y
                        initial=levels?.position()?:0f
                        beam.sliding=false
                    }
                    MotionEvent.ACTION_MOVE, MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL->{
                        if(!beam.sliding&&e.actionMasked!=MotionEvent.ACTION_CANCEL&&
                            power.isEnabled&&beam.adjustable&&abs(e.y-origin)>slop){
                            beam.sliding=true
                            // Cancel a pending button tap when a swipe starts on a control.
                            val cancel=MotionEvent.obtain(e)
                            cancel.action=MotionEvent.ACTION_CANCEL
                            super.dispatchTouchEvent(cancel)
                            cancel.recycle()
                        }
                        if(beam.sliding){
                            if(e.actionMasked!=MotionEvent.ACTION_CANCEL)
                                levels?.drag(swipeLevel(initial,origin,e.y,height.toFloat(),dp(104).toFloat()))
                            if(e.actionMasked!=MotionEvent.ACTION_MOVE){
                                levels?.flush()
                                beam.sliding=false
                            }
                            return true
                        }
                    }
                }
                return super.dispatchTouchEvent(e)
            }
        }.apply{
            orientation=LinearLayout.VERTICAL
            gravity=Gravity.CENTER_HORIZONTAL
            isClickable=true;importantForAccessibility=View.IMPORTANT_FOR_ACCESSIBILITY_NO
            setPadding(dp(12),dp(10),dp(12),dp(12))
            background=GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,intArrayOf(0xff181924.toInt(),0xff08090f.toInt())).apply{
                cornerRadius=dp(34).toFloat();setStroke(dp(1),0x42ffffff)
            }
        }
        beam=BeamView(this)
        panel.addView(beam,LinearLayout.LayoutParams(-1,0,1f))
        status=TextView(this).apply{textSize=13f;setTextColor(0xffced2e6.toInt());text="Connecting…";gravity=Gravity.CENTER}
        status.accessibilityLiveRegion=View.ACCESSIBILITY_LIVE_REGION_POLITE
        panel.addView(status,-1,-2)
        lower=stepButton(-1);higher=stepButton(1)
        controls=LinearLayout(this).apply{
            visibility=View.GONE
            addView(lower,dp(44),dp(44))
            addView(higher,dp(44),dp(44))
        }
        power=Button(this).apply{
            text="Turn on";isAllCaps=false;textSize=14f;setTextColor(0xff14172a.toInt());isEnabled=false
            setPadding(0,0,0,0)
            background=GradientDrawable().apply{cornerRadius=dp(24).toFloat();setColor(0xffe4e8ff.toInt())}
            setOnClickListener{levels?.power()}
        }
        panel.addView(LinearLayout(this).apply{
            gravity=Gravity.CENTER_VERTICAL
            addView(controls)
            addView(power,LinearLayout.LayoutParams(0,dp(44),1f).apply{leftMargin=dp(6)})
        },-1,dp(56))
        val metrics=resources.displayMetrics
        outer.addView(panel,FrameLayout.LayoutParams(min(dp(204),metrics.widthPixels-dp(24)),min(dp(278),metrics.heightPixels-dp(72)),Gravity.CENTER))
        setContentView(outer)
        panel.alpha=0f;panel.scaleX=.78f;panel.scaleY=.78f
        panel.post{
            intent.sourceBounds?.let{bounds->
                val offset=IntArray(2)
                outer.getLocationOnScreen(offset)
                panel.x=(bounds.centerX()-offset[0]-panel.width/2f).coerceIn(0f,(outer.width-panel.width).coerceAtLeast(0).toFloat())
                panel.y=(bounds.centerY()-offset[1]-panel.height/2f).coerceIn(0f,(outer.height-panel.height).coerceAtLeast(0).toFloat())
            }
            panel.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(185).setInterpolator(DecelerateInterpolator()).start()
        }
        if(state==null&&checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED)permission.launch(Manifest.permission.CAMERA)
    }
    override fun onStart(){
        super.onStart()
        if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)connect()
    }
    override fun onStop(){
        if(registered){levels?.flush();levels?.detach();registered=false;cameras.unregisterTorchCallback(listener)}
        super.onStop()
    }
}

private class BeamView(c:Context):View(c){
    private val paint=Paint(Paint.ANTI_ALIAS_FLAG).apply{strokeCap=Paint.Cap.ROUND}
    private val body=Path().apply{
        moveTo(134f,190f);lineTo(166f,190f);quadTo(166f,199f,159f,207f)
        lineTo(159f,243f);quadTo(159f,249f,153f,249f);lineTo(147f,249f)
        quadTo(141f,249f,141f,243f);lineTo(141f,207f);quadTo(134f,199f,134f,190f);close()
    }
    private var fraction=0f
    private var animation:ValueAnimator?=null
    var sliding=false
    var position=0f
    var adjustable=false
    private val aura=RadialGradient(150f,167f,154f,intArrayOf(Color.WHITE,0xcdb0bafa.toInt(),0x6040588a,0x00192039),floatArrayOf(0f,.12f,.52f,1f),Shader.TileMode.CLAMP)
    private val rays=SweepGradient(150f,174f,intArrayOf(0,0,0x309beaff,0xccd2dcff.toInt(),Color.WHITE,0xccd2dcff.toInt(),0x30ffbd95,0,0),floatArrayOf(0f,.60f,.637f,.69f,.75f,.81f,.863f,.90f,1f))
    private val mask=LinearGradient(0f,28f,0f,174f,0,Color.WHITE,Shader.TileMode.CLAMP)
    private val fan=ComposeShader(rays,mask,PorterDuff.Mode.DST_IN)
    init{isClickable=true;importantForAccessibility=IMPORTANT_FOR_ACCESSIBILITY_NO}
    fun animateLight(f:Float){
        animation?.cancel()
        if(sliding){fraction=f;invalidate();return}
        animation=ValueAnimator.ofFloat(fraction,f).apply{
            duration=145
            interpolator=DecelerateInterpolator()
            addUpdateListener{fraction=it.animatedValue as Float;invalidate()}
            start()
        }
    }
    override fun onDetachedFromWindow(){animation?.cancel();super.onDetachedFromWindow()}
    private fun scale()=min(width/300f,height/270f).coerceAtLeast(.01f)
    override fun onDraw(canvas:Canvas){
        val f=fraction
        val scale=scale()
        canvas.translate((width-300*scale)/2,(height-270*scale)/2)
        canvas.scale(scale,scale)
        paint.style=Paint.Style.FILL
        if(f>0){
            paint.shader=aura;paint.alpha=(220*sqrt(f)).toInt();canvas.drawRect(0f,0f,300f,270f,paint)
            canvas.save();canvas.scale(.66f+.34f*f,1f,150f,174f)
            paint.shader=fan;paint.alpha=(248*sqrt(f)).toInt();canvas.drawRect(-50f,0f,350f,174f,paint)
            canvas.restore()
        }
        paint.shader=null
        paint.color=Color.rgb((135+120*f).toInt(),(146+109*f).toInt(),(170+85*f).toInt())
        canvas.drawRoundRect(134f,179f,166f,187f,4f,4f,paint);canvas.drawPath(body,paint)
        if(!adjustable)return
        paint.style=Paint.Style.STROKE;paint.strokeWidth=3f;paint.color=0x50ffffff
        canvas.drawArc(11f,26f,289f,304f,220f,100f,false,paint)
        paint.color=0xffe4e8ff.toInt();canvas.drawArc(11f,26f,289f,304f,220f,100f*position,false,paint)
        val a=Math.toRadians(220.0+100*position)
        paint.style=Paint.Style.FILL
        canvas.drawCircle(150f+139f*cos(a).toFloat(),165f+139f*sin(a).toFloat(),6f,paint)
        paint.style=Paint.Style.STROKE;paint.strokeWidth=1.7f
        canvas.drawCircle(22f,88f,3f,paint);canvas.drawCircle(278f,88f,5f,paint)
        for(i in 0..7){canvas.drawLine(278f,79f,278f,76f,paint);canvas.rotate(45f,278f,88f)}
    }
}
