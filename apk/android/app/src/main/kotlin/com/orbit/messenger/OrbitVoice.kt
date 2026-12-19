package com.orbit.messenger

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer

// One foreground utterance. Each listener owns its recognizer so stale callbacks are ignored.
class OrbitVoice(private val host: Activity) {
    private val handler = Handler(Looper.getMainLooper())
    private var engine: SpeechRecognizer? = null
    private var complete: ((String, String?) -> Unit)? = null
    private val timeout = Runnable { finish("", "No command heard. Tap the microphone to try again.") }

    fun stop() = finish("", null)
    private fun finish(text: String, error: String?) {
        handler.removeCallbacks(timeout)
        val previous = engine
        engine = null
        val done = complete
        complete = null
        runCatching { previous?.cancel() }
        runCatching { previous?.destroy() }
        done?.invoke(text, error)
    }

    fun listen(done: (String, String?) -> Unit) {
        stop()
        complete = done
        try {
            if (!SpeechRecognizer.isRecognitionAvailable(host)) {
                finish("", "Enable a speech recognition service in Android settings.")
                return
            }
            val recognizer = SpeechRecognizer.createSpeechRecognizer(host)
            engine = recognizer
            recognizer.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {}
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
                override fun onPartialResults(partialResults: Bundle?) {}
                override fun onResults(results: Bundle?) {
                    if (engine !== recognizer) return
                    finish(results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty().take(180), null)
                }
                override fun onError(error: Int) {
                    if (engine !== recognizer) return
                    finish("", when (error) {
                        SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No command heard. Tap the microphone to try again."
                        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Allow microphone access for voice commands."
                        SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Speech recognition needs a connection or an offline language pack."
                        else -> "Speech recognition unavailable. Tap the microphone to retry."
                    })
                }
            })
            handler.postDelayed(timeout, 14000)
            recognizer.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            })
        } catch (_: Exception) {
            finish("", "Could not start speech recognition.")
        }
    }
}
