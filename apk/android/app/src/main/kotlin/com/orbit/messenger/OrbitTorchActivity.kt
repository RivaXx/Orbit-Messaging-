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
    private var maxLevel=1
    private var level=0
    private var lastOn=1
    private lateinit var beam:BeamView
    private lateinit var status:TextView
    private lateinit var power:Button
    private lateinit var slider:SeekBar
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
            val current=if(!enabled)0 else if(Build.VERSION.SDK_INT>=33&&maxLevel>1)
                runCatching{cameras.getTorchStrengthLevel(id)}.getOrDefault(lastOn) else 1
            if(auto&&!enabled)applyLevel(lastOn) else render(current)
        }
        override fun onTorchStrengthLevelChanged(id:String,strength:Int){
            if(registered&&cameraId==id&&!slider.isPressed)render(strength)
        }
    }
    private fun connect(){
        if(registered||isFinishing)return
        runCatching{
            val rear=cameras.cameraIdList.map{it to cameras.getCameraCharacteristics(it)}
                .filter{(_,c)->c[Lens.FLASH_INFO_AVAILABLE]==true&&c[Lens.LENS_FACING]==Lens.LENS_FACING_BACK}
            fun maximum(c:Lens)=if(Build.VERSION.SDK_INT>=33)c[Lens.FLASH_INFO_STRENGTH_MAXIMUM_LEVEL]?:1 else 1
            val (id,lens)=rear.maxByOrNull{maximum(it.second)}?:return unavailable("No rear flashlight found")
            cameraId=id
            maxLevel=maximum(lens).coerceAtLeast(1)
            val default=if(Build.VERSION.SDK_INT>=33)lens[Lens.FLASH_INFO_STRENGTH_DEFAULT_LEVEL]?:1 else 1
            lastOn=getSharedPreferences("torch",0).getInt("strength",default).coerceIn(1,maxLevel)
            slider.max=maxLevel
            cameras.registerTorchCallback(listener,Handler(Looper.getMainLooper()))
            registered=true
        }.onFailure{unavailable("Flashlight unavailable")}
    }
    private fun unavailable(message:String){
        beam.animateLight(0f)
        status.text=message
        power.isEnabled=false
        power.text="Unavailable"
        slider.visibility=View.GONE
    }
    private fun render(value:Int){
        level=value.coerceIn(0,maxLevel)
        if(level>0)lastOn=level
        power.isEnabled=true
        power.text=if(level==0)"Turn on" else "Turn off"
        slider.visibility=if(maxLevel>1)View.VISIBLE else View.GONE
        if(!slider.isPressed)slider.progress=level
        status.text=when{
            maxLevel==1->if(level==0)"Off  ·  Single brightness" else "On  ·  Single brightness"
            level==0->"Off  ·  Slide to brighten"
            else->"Brightness  ·  "+(level*100f/maxLevel).roundToInt()+"%"
        }
        beam.animateLight(level.toFloat()/maxLevel)
    }
    private fun applyLevel(requested:Int){
        if(!registered)return
        val n=requested.coerceIn(0,maxLevel)
        try{
            if(n>0&&maxLevel>1&&Build.VERSION.SDK_INT>=33)cameras.turnOnTorchWithStrengthLevel(cameraId,n)
            else cameras.setTorchMode(cameraId,n>0)
            if(n>0)getSharedPreferences("torch",0).edit().putInt("strength",n).apply()
            render(n)
        }catch(_:Exception){
            if(n>0&&maxLevel>1){maxLevel=1;applyLevel(1)}
            else unavailable("Flashlight busy · try again")
        }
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
        beam.toggle={if(power.isEnabled)power.performClick()}
        beam.adjust={if(maxLevel>1&&power.isEnabled)applyLevel((it*maxLevel).roundToInt())}
        panel.addView(beam,LinearLayout.LayoutParams(-1,0,1f))
        status=TextView(this).apply{textSize=14f;setTextColor(0xffced2e6.toInt());text="Connecting…";gravity=Gravity.CENTER}
        panel.addView(status,-1,dp(40))
        slider=SeekBar(this).apply{
            visibility=View.GONE;contentDescription="Flashlight brightness"
            progressTintList=android.content.res.ColorStateList.valueOf(0xffbfccff.toInt())
            thumbTintList=android.content.res.ColorStateList.valueOf(Color.WHITE)
            setOnSeekBarChangeListener(object:SeekBar.OnSeekBarChangeListener{
                override fun onStartTrackingTouch(bar:SeekBar){}
                override fun onStopTrackingTouch(bar:SeekBar){bar.progress=level}
                override fun onProgressChanged(bar:SeekBar,n:Int,user:Boolean){if(user&&n!=level)applyLevel(n)}
            })
        }
        panel.addView(slider,-1,dp(48))
        power=Button(this).apply{
            text="Turn on";isAllCaps=false;textSize=17f;setTextColor(0xff14172a.toInt());isEnabled=false
            background=GradientDrawable().apply{cornerRadius=dp(28).toFloat();setColor(0xffe4e8ff.toInt())}
            setOnClickListener{applyLevel(if(level>0)0 else lastOn)}
        }
        panel.addView(power,-1,dp(54))
        val metrics=resources.displayMetrics
        outer.addView(panel,FrameLayout.LayoutParams(min(dp(350),metrics.widthPixels-dp(24)),min(dp(510),metrics.heightPixels-dp(72)),Gravity.CENTER))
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
        if(registered){registered=false;cameras.unregisterTorchCallback(listener)}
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
    var toggle:()->Unit={}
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
        animation=ValueAnimator.ofFloat(fraction,f).apply{
            duration=if(sliding)75 else 260
            interpolator=DecelerateInterpolator()
            addUpdateListener{fraction=it.animatedValue as Float;invalidate()}
            start()
        }
    }
    override fun onDetachedFromWindow(){animation?.cancel();super.onDetachedFromWindow()}
    override fun performClick():Boolean{super.performClick();toggle();return true}
    private fun scale()=min(width/300f,height/270f).coerceAtLeast(.01f)
    override fun onTouchEvent(event:MotionEvent):Boolean{
        when(event.actionMasked){
            MotionEvent.ACTION_DOWN->{startY=event.y;startValue=fraction;arc=event.y<height*.32f;sliding=false}
            MotionEvent.ACTION_MOVE,MotionEvent.ACTION_UP->{
                if(abs(startY-event.y)>8*resources.displayMetrics.density||arc)sliding=true
                if(sliding)adjust((if(arc).5f+(event.x-width/2)/(scale()*214f) else startValue+(startY-event.y)/(height*.7f)).coerceIn(0f,1f))
                else if(event.actionMasked==MotionEvent.ACTION_UP)performClick()
                if(event.actionMasked==MotionEvent.ACTION_UP)sliding=false
            }
            MotionEvent.ACTION_CANCEL->sliding=false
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
        paint.style=Paint.Style.STROKE;paint.strokeWidth=3f;paint.color=0x50ffffff
        canvas.drawArc(11f,26f,289f,304f,220f,100f,false,paint)
        paint.color=0xffe4e8ff.toInt();canvas.drawArc(11f,26f,289f,304f,220f,100f*f,false,paint)
        val a=Math.toRadians(220.0+100*f)
        paint.style=Paint.Style.FILL
        canvas.drawCircle(150f+139f*cos(a).toFloat(),165f+139f*sin(a).toFloat(),6f,paint)
        paint.style=Paint.Style.STROKE;paint.strokeWidth=1.7f
        canvas.drawCircle(22f,88f,3f,paint);canvas.drawCircle(278f,88f,5f,paint)
        for(i in 0..7){canvas.drawLine(278f,79f,278f,76f,paint);canvas.rotate(45f,278f,88f)}
    }
}
