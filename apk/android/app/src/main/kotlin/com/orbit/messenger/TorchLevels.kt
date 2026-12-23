package com.orbit.messenger

import kotlin.math.roundToInt

/** Zero is reserved for power. Gesture positions and remembered levels are always 1..maximum. */
internal class TorchLevels(
    val maximum:Int,
    saved:Int,
    private val write:(Int)->Unit,
    private val read:()->Int,
    private val remember:(Int)->Unit,
    private val show:(Int, String?)->Unit,
    private val schedule:(Long,()->Unit)->Unit,
    private val cancel:()->Unit
){
    init { require(maximum>=1) }
    var selected=saved.coerceIn(1,maximum)
        private set
    var on=false
        private set
    var confirmed:Int?=null
        private set
    private var pending=false
    private var settling=false
    private var lastWrite=-1
    private var revision=0L

    fun position()=if(maximum==1)1f else (selected-1f)/(maximum-1)
    fun drag(fraction:Float){
        if(maximum>1)choose(1+(fraction.coerceIn(0f,1f)*(maximum-1)).roundToInt())
    }
    fun step(delta:Int)=choose(selected+delta)
    fun choose(value:Int){
        val next=value.coerceIn(1,maximum)
        if(on&&selected==next&&lastWrite==next)return
        selected=next
        show(next,null)
        if(!on){invalidate();applyActive(false);return}
        if(pending)return
        invalidate()
        pending=true
        later(32){flush()}
    }
    fun flush(){
        if(!pending)return
        invalidate()
        applyActive(false)
    }
    private fun later(ms:Long,task:()->Unit){
        val ticket=revision
        schedule(ms){if(revision==ticket)task()}
    }
    private fun invalidate(){
        revision++
        cancel()
        pending=false
        settling=false
    }
    private fun applyActive(retry:Boolean){
        settling=true
        val target=selected
        val ok=runCatching{write(target)}.isSuccess
        lastWrite=if(ok)target else -1
        if(ok){
            on=true
            show(target,null)
        }
        if(maximum==1&&ok){
            settling=false
            return
        }
        later(180){
            val actual=if(ok)reported() else null
            if(actual==target){
                settling=false
                confirmed=target
                remember(target)
                show(target,null)
            }else if(!retry){
                applyActive(true)
            }else{
                settling=false
                lastWrite=-1
                val value=actual?:reported()
                confirmed=value
                if(value!=null&&on)selected=value
                val message=when{
                    !ok->"Couldn’t apply level $target · try again"
                    value==null->"Level $target · phone didn’t confirm"
                    else->"Requested $target · phone reports $value of $maximum"
                }
                show(if(on)selected else 0,message)
            }
        }
    }
    private fun reported()=runCatching{read()}.getOrNull()?.takeIf{it in 1..maximum}
    fun power(){
        invalidate()
        if(!on){applyActive(false);return}
        try{
            write(0)
            confirmed=null
            lastWrite=0
            on=false
            show(0,null)
        }catch(_:Exception){show(selected,"Couldn’t turn off · try again")}
    }
    fun mode(enabled:Boolean,initial:Boolean=false){
        if(!enabled){
            confirmed=null
            invalidate()
            on=false
            lastWrite=0
            if(initial)power() else show(0,null)
        }else{
            on=true
            changed()
        }
    }
    // Callbacks can be delayed or reordered. Always ask the driver for the current level.
    fun changed(){
        if(!on||pending||settling)return
        val current=if(maximum==1)1 else reported()
        confirmed=current
        if(current!=null){selected=current;lastWrite=current}
        show(selected,if(current==null)"Brightness not confirmed" else null)
    }
    fun detach(){invalidate()}
}

/** Track finger motion independently of rounded levels. Discard any travel past
 * either stop immediately, so reversing a long swipe responds at once. */
internal class TorchSwipe(
    private val maximum:Int,
    initial:Int,
    start:Float,
    private val height:Float,
    private val travel:Float
){
    private val span=(maximum-1).coerceAtLeast(1)
    private var last=start
    private var position=(initial-1f)/span
    private val initialLevel=initial
    private val origin=start
    private var crossed=false
    fun move(y:Float,release:Boolean=false):Float{
        val dy=last-y
        val distance=travel.coerceAtLeast(1f)
        position=when{
            y<=0f->1f
            y>=height->0f
            else->(position+dy/distance).coerceIn(0f,1f)
        }
        last=y
        // On a phone with only two or three steps, a short intentional flick
        // can fall below half a step. Give it one level on release.
        if((position*span).roundToInt()!=initialLevel-1)crossed=true
        if(release && !crossed && kotlin.math.abs(origin-y)>=distance*.14f){
            val direction=if(y<origin)1 else -1
            return ((initialLevel-1+direction).toFloat()/span).coerceIn(0f,1f)
        }
        return position
    }
}

/** The rail uses absolute positions so any level can be selected in one touch. */
internal fun railLevel(y:Float,height:Float,inset:Float):Float{
    return (1f-(y-inset)/(height-2*inset).coerceAtLeast(1f)).coerceIn(0f,1f)
}

internal fun screenPercent(value:Float,dy:Float,height:Int)=
    (value+dy*95f/(height*.6f).coerceAtLeast(1f)).coerceIn(5f,100f)
