package com.orbit.messenger

import org.json.JSONArray
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import android.os.SystemClock

/**
 * Keep unrestricted transcription for names and dictation. A smaller decoder
 * hears the same frames, with a vocabulary biased towards the activation phrase.
 * Both decoders share one model and use the free decoder's utterance boundaries.
 */
internal class OrbitCommandRecognizer(
    model:Model, private val phrases:List<String>,
    private val level:(Boolean)->Unit
):Recognizer(model,16000f) {
    private val commands=Recognizer(model,16000f,JSONArray(phrases).toString()).apply { setWords(true) }
    private var armedUntil=0L
    private var activityAt=0L
    private var lastSignal=SystemClock.elapsedRealtime()
    private var muted=false

    override fun acceptWaveForm(data:ShortArray,length:Int):Boolean{
        val now=SystemClock.elapsedRealtime()
        var peak=0
        for(i in 0 until length step 4)peak=maxOf(peak,kotlin.math.abs(data[i].toInt()))
        if(peak>0)lastSignal=now
        if(peak>550&&now-activityAt>420){
            activityAt=now
            muted=false
            level(true)
        }else if(now-lastSignal>6000&&!muted){
            muted=true
            level(false)
        }
        commands.acceptWaveForm(data,length)
        return super.acceptWaveForm(data,length)
    }

    override fun getResult():String{
        val result=JSONObject(super.getResult())
        val free=result.optString("text").trim()
        val focused=JSONObject(commands.finalResult)
        commands.reset()
        val hint=focused.optString("text").trim().removePrefix("[unk] ").removePrefix("hey ")
        val words=focused.optJSONArray("result")
        val wake=(0 until minOf(2,words?.length()?:0)).mapNotNull{words?.optJSONObject(it)}
            .firstOrNull{it.optString("word")=="orbit"}
        val confident=wake!=null&&wake.optDouble("conf",0.0)>=0.75&&
            wake.optDouble("end")-wake.optDouble("start")>=0.17
        val now=SystemClock.elapsedRealtime()
        val explicit=Regex("^(?:(?:hey|hi|okay|ok|hello) )?orbit(?: |$)").find(free)
        val accepted=confident&&(hint=="orbit"||hint.startsWith("orbit "))
        val armed=now<armedUntil
        armedUntil=0
        val addressed=hint.substringBefore(" saying")+" saying"
        val text=when{
            !accepted&&explicit==null&&!armed->""
            (free=="orbit"||free=="hey orbit"||accepted&&hint=="orbit"&&free.split(' ').size<=2)->{
                armedUntil=now+5500
                "orbit"
            }
            accepted&&addressed in phrases&&hint.startsWith("orbit message ")&&" saying" in hint&&"saying " in free->
                addressed+" "+free.substringAfter("saying ")
            // The restricted vocabulary alone must never confirm sending.
            accepted&&hint in phrases&&hint!="orbit send message"&&hint!="orbit open chat with"&&
                (hint.startsWith("orbit open ")||hint=="orbit stop listening"||hint=="orbit cancel")->hint
            explicit!=null->free.replace("open shared with ","open chat with ").replace("open share with ","open chat with ")
            armed&&free.isNotEmpty()->"orbit $free"
            accepted->{
                val tail=Regex("\\b(?:open|show|go to|switch to|calculate|take a note|search notes|set an alarm|message|text|send message|write|replace|append|cancel|stop listening)\\b").find(free)
                if(tail==null)"orbit ?" else "orbit "+free.substring(tail.range.first).replace("open shared with ","open chat with ").replace("open share with ","open chat with ")
            }
            else->""
        }
        return result.put("text",text).toString()
    }
    override fun close(){commands.close();super.close()}
}
