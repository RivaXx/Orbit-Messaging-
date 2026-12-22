package com.orbit.messenger

import android.app.Activity
import android.os.Handler
import android.os.Looper
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import org.vosk.android.RecognitionListener
import org.vosk.android.SpeechService
import java.io.File
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.zip.ZipInputStream

/** Optional, local English recognition. No microphone data leaves this process. */
class OrbitHandsFree(private val host: Activity) {
    private val main=Handler(Looper.getMainLooper())
    private val worker=Executors.newSingleThreadExecutor()
    private var service: SpeechService?=null
    private var recognizer: Recognizer?=null
    private var model: Model?=null
    @Volatile private var generation=0
    private val name="vosk-model-small-en-in-0.4"
    private val hash="20663dcac4d5cb783a579c54d98339344a688e4ec6e1b4a4b059fd1235454cc7"

    private fun install(progress:(Int)->Unit):File {
        val target=File(host.noBackupFilesDir,name)
        if(target.isDirectory)return target
        val archive=File.createTempFile("orbit-en", ".zip",host.cacheDir)
        val stage=File(host.noBackupFilesDir,name+".partial")
        try{
            val conn=URL("https://alphacephei.com/vosk/models/$name.zip").openConnection()
            conn.connectTimeout=20000
            conn.readTimeout=90000
            val digest=MessageDigest.getInstance("SHA-256")
            conn.getInputStream().use{input->
                archive.outputStream().buffered().use{out->
                    val buffer=ByteArray(65536)
                    var total=0
                    var last=-1
                    while(true){
                        val n=input.read(buffer)
                        if(n<0)break
                        total+=n
                        require(total<=37573330)
                        out.write(buffer,0,n)
                        digest.update(buffer,0,n)
                        val percent=(total*100L/37573330).toInt()
                        if(percent!=last){progress(percent);last=percent}
                    }
                }
            }
            require(digest.digest().joinToString(""){"%02x".format(it)}==hash)
            stage.mkdirs()
            ZipInputStream(archive.inputStream().buffered()).use{zip->
                while(true){
                    val entry=zip.nextEntry?:break
                    if(entry.isDirectory)continue
                    require(entry.name.startsWith("$name/"))
                    val file=File(stage,entry.name.removePrefix("$name/"))
                    require(file.canonicalPath.startsWith(stage.canonicalPath+File.separator))
                    file.parentFile?.mkdirs()
                    file.outputStream().buffered().use{zip.copyTo(it)}
                }
            }
            require(stage.renameTo(target)||target.isDirectory)
            return target
        }finally{archive.delete()}
    }

    fun stop(release:Boolean=false){
        generation++
        val old=service
        val rec=recognizer
        service=null
        recognizer=null
        if(!worker.isShutdown)worker.execute{
            runCatching {old?.cancel();old?.shutdown()}
            rec?.close()
            if(release){model?.close();model=null}
        }
    }
    fun destroy(){stop(true);worker.shutdown()}
    fun start(names:List<String>,emit:(String,String)->Unit){
        stop()
        val ticket=generation
        fun send(kind:String,value:String){
            main.post{if(generation==ticket&&!host.isDestroyed)emit(kind,value)}
        }
        worker.execute{
            try{
                val folder=install{send("progress",it.toString())}
                if(ticket!=generation)return@execute
                send("loading","")
                // Do not write personal vocabulary to the native recognizer log.
                org.vosk.LibVosk.vosk_set_log_level(-2)
                val ready=model?:Model(folder.absolutePath).also{model=it}
                if(ticket!=generation)return@execute
                val phrases=host.resources.openRawResource(R.raw.orbit_commands).bufferedReader().use{it.readLines().filter(String::isNotBlank)}
                val contacts=names.filter{it.matches(Regex("[a-z]{2,24}( [a-z]{2,24})?"))}.distinct().take(100)
                    .flatMap{listOf("orbit message $it saying","orbit open chat with $it")}
                val rec=OrbitCommandRecognizer(ready,phrases+contacts){signal->send(if(signal)"signal" else "silent","")}
                val speech=try{SpeechService(rec,16000f)}catch(e:Exception){rec.close();throw e}
                main.post{
                    if(ticket!=generation||host.isDestroyed){
                        speech.shutdown();rec.close()
                        return@post
                    }
                    service=speech
                    recognizer=rec
                    val listener=object:RecognitionListener{
                        override fun onPartialResult(value:String){}
                        override fun onFinalResult(value:String){}
                        override fun onTimeout(){send("error","Microphone timed out.")}
                        override fun onError(error:Exception){send("error","Microphone unavailable.")}
                        override fun onResult(value:String){
                            val text=runCatching{JSONObject(value).optString("text").trim()}.getOrDefault("")
                            if(text=="orbit")send("wake","") else if(text.isNotBlank())send("speech",text.take(4096))
                        }
                    }
                    if(runCatching{speech.startListening(listener)}.getOrDefault(false))send("ready","")
                    else send("error","Microphone busy. Try again.")
                }
            }catch(e:LinkageError){send("error","This phone cannot load the offline speech engine.")}
            catch(e:SecurityException){send("error","Allow microphone access for Orbit in Android Settings.")}
            catch(e:Exception){send("error",if(File(host.noBackupFilesDir,name).isDirectory)"Speech could not start. Close other microphone apps and retry." else "Voice pack unavailable. Check internet access and free space, then retry.")}
        }
    }
}
