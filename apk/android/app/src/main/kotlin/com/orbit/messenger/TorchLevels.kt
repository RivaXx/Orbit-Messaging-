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
        later(50){flush()}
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
                remember(target)
                show(target,null)
            }else if(!retry){
                applyActive(true)
            }else{
                settling=false
                lastWrite=-1
                val value=actual?:reported()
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
            lastWrite=0
            on=false
            show(0,null)
        }catch(_:Exception){show(selected,"Couldn’t turn off · try again")}
    }
    fun mode(enabled:Boolean,initial:Boolean=false){
        if(!enabled){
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
        if(current!=null){selected=current;lastWrite=current}
        show(selected,if(current==null)"Brightness not confirmed" else null)
    }
    fun detach(){invalidate()}
}

/** A swipe spans the available travel, even when it starts near a card edge. */
internal fun swipeLevel(initial:Float,start:Float,y:Float,height:Float,travel:Float):Float{
    val dy=start-y
    val room=if(dy>0)start else height-start
    return (initial+dy/minOf(room,travel).coerceAtLeast(1f)).coerceIn(0f,1f)
}
