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
    private lateinit var slider:SeekBar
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
            slider.max=maxLevel-1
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
        power.text="Unavailable"
        controls.visibility=View.GONE
    }
    private fun render(value:Int,notice:String?){
        val state=levels?:return
        val maxLevel=state.maximum
        val level=value.coerceIn(0,maxLevel)
        power.isEnabled=true
        power.text=if(level==0)"Turn on" else "Turn off"
        controls.visibility=if(maxLevel>1)View.VISIBLE else View.GONE
        if(!slider.isPressed)slider.progress=state.selected-1
        if(Build.VERSION.SDK_INT>=30)slider.stateDescription="Level ${state.selected} of $maxLevel"
        lower.isEnabled=state.selected>1
        higher.isEnabled=state.selected<maxLevel
        lower.alpha=if(lower.isEnabled)1f else .38f
        higher.alpha=if(higher.isEnabled)1f else .38f
        status.text=notice?:when{
            maxLevel==1->"Phone reports one brightness level"
            level==0->"Off  ·  Last level ${state.selected} of $maxLevel"
            else->"Level $level of $maxLevel"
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
        window.setDimAmount(.47f)
        val outer=FrameLayout(this).apply{setOnClickListener{finish()}}
        val panel=LinearLayout(this).apply{
            orientation=LinearLayout.VERTICAL
            gravity=Gravity.CENTER_HORIZONTAL
            isClickable=true
            setPadding(dp(20),dp(14),dp(20),dp(20))
            background=GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,intArrayOf(0xff181924.toInt(),0xff08090f.toInt())).apply{
                cornerRadius=dp(42).toFloat();setStroke(dp(1),0x42ffffff)
            }
        }
        val header=LinearLayout(this).apply{gravity=Gravity.CENTER_VERTICAL}
        header.addView(TextView(this).apply{
            gravity=Gravity.CENTER_VERTICAL;text="Flashlight";textSize=20f;setTextColor(Color.WHITE);typeface=Typeface.DEFAULT_BOLD
        },LinearLayout.LayoutParams(0,dp(48),1f))
        header.addView(Button(this).apply{
            text="×";textSize=24f;setTextColor(Color.WHITE);contentDescription="Close flashlight controls"
            setPadding(0,0,0,0)
            background=GradientDrawable().apply{shape=GradientDrawable.OVAL;setColor(0x19ffffff)}
            setOnClickListener{finish()}
        },dp(46),dp(46))
        panel.addView(header,-1,dp(48))
        beam=BeamView(this)
        beam.adjust={if(power.isEnabled)levels?.drag(it)}
        beam.finishDrag={levels?.flush()}
        panel.addView(beam,LinearLayout.LayoutParams(-1,0,1f))
        status=TextView(this).apply{textSize=14f;setTextColor(0xffced2e6.toInt());text="Connecting…";gravity=Gravity.CENTER}
        panel.addView(status,-1,dp(40))
        slider=SeekBar(this).apply{
            contentDescription="Flashlight brightness"
            progressTintList=android.content.res.ColorStateList.valueOf(0xffbfccff.toInt())
            thumbTintList=android.content.res.ColorStateList.valueOf(Color.WHITE)
            setOnSeekBarChangeListener(object:SeekBar.OnSeekBarChangeListener{
                override fun onStartTrackingTouch(bar:SeekBar){}
                override fun onStopTrackingTouch(bar:SeekBar){levels?.flush();bar.progress=(levels?.selected?:1)-1}
                override fun onProgressChanged(bar:SeekBar,n:Int,user:Boolean){if(user)levels?.choose(n+1)}
            })
        }
        lower=stepButton(-1);higher=stepButton(1)
        controls=LinearLayout(this).apply{
            gravity=Gravity.CENTER_VERTICAL
            visibility=View.GONE
            addView(lower,dp(48),dp(48))
            addView(slider,LinearLayout.LayoutParams(0,dp(48),1f))
            addView(higher,dp(48),dp(48))
        }
        panel.addView(controls,-1,dp(68))
        power=Button(this).apply{
            text="Turn on";isAllCaps=false;textSize=17f;setTextColor(0xff14172a.toInt());isEnabled=false
            background=GradientDrawable().apply{cornerRadius=dp(28).toFloat();setColor(0xffe4e8ff.toInt())}
            setOnClickListener{levels?.power()}
        }
        panel.addView(power,-1,dp(54))
        val metrics=resources.displayMetrics
        outer.addView(panel,FrameLayout.LayoutParams(min(dp(350),metrics.widthPixels-dp(24)),min(dp(530),metrics.heightPixels-dp(72)),Gravity.CENTER))
        setContentView(outer)
        panel.alpha=0f;panel.translationY=dp(22).toFloat()
        panel.animate().alpha(1f).translationY(0f).setDuration(260).setInterpolator(DecelerateInterpolator()).start()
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
    var finishDrag:()->Unit={}
    var position=0f
    var adjustable=false
    private var startX=0f
    private var horizontal=false
    private val slop=ViewConfiguration.get(c).scaledTouchSlop
    var adjust:(Float)->Unit={}
    private var startY=0f
    private var startValue=0f
    private var sliding=false
    private var arc=false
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
    override fun onTouchEvent(event:MotionEvent):Boolean{
        if(!adjustable)return false
        val s=scale()
        val dx=event.x-startX
        val dy=startY-event.y
        when(event.actionMasked){
            MotionEvent.ACTION_DOWN->{
                startX=event.x;startY=event.y;startValue=position
                arc=event.y<height*.34f
                sliding=false
                horizontal=false
                parent?.requestDisallowInterceptTouchEvent(true)
            }
            MotionEvent.ACTION_MOVE,MotionEvent.ACTION_UP->{
                if(!sliding&&(arc||max(abs(dx),abs(dy))>slop)){
                    sliding=true
                    horizontal=abs(dx)>abs(dy)
                }
                if(sliding){
                    val value=when{
                        arc->.5f+(event.x-width/2)/(s*214f)
                        horizontal->startValue+dx/(s*214f)
                        else->startValue+dy/(s*160f)
                    }
                    adjust(value.coerceIn(0f,1f))
                }
                if(event.actionMasked==MotionEvent.ACTION_UP){sliding=false;finishDrag()}
            }
            MotionEvent.ACTION_CANCEL->{sliding=false;finishDrag()}
        }
        return true
    }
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
