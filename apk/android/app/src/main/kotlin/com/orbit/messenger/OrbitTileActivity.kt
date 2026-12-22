package com.orbit.messenger

import android.app.*
import android.appwidget.AppWidgetManager
import android.content.*
import android.content.pm.PackageManager
import android.graphics.*
import android.media.AudioManager
import android.view.KeyEvent
import android.hardware.camera2.*
import android.os.*
import android.provider.*
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import java.io.File

/** Non-exported trampoline for system surfaces. No arbitrary actions or URLs from the launcher. */
class OrbitTileActivity:ComponentActivity(){
    private val widgetId get()=intent.getIntExtra("tileId",-1)
    private val choose=registerForActivityResult(ActivityResultContracts.GetContent()){uri->
        if(uri==null){finish();return@registerForActivityResult}
        Thread {
            val ok=runCatching{
                val opts=BitmapFactory.Options().apply{inJustDecodeBounds=true}
                contentResolver.openInputStream(uri)!!.use{BitmapFactory.decodeStream(it,null,opts)}
                require(opts.outWidth>0&&opts.outHeight>0)
                while(maxOf(opts.outWidth,opts.outHeight)/opts.inSampleSize.coerceAtLeast(1)>1400)
                    opts.inSampleSize=opts.inSampleSize.coerceAtLeast(1)*2
                opts.inJustDecodeBounds=false
                val photo=contentResolver.openInputStream(uri)!!.use{BitmapFactory.decodeStream(it,null,opts)}!!
                val result=Bitmap.createBitmap(360,360,Bitmap.Config.ARGB_8888)
                val shader=BitmapShader(photo,Shader.TileMode.CLAMP,Shader.TileMode.CLAMP)
                val scale=360f/minOf(photo.width,photo.height)
                shader.setLocalMatrix(Matrix().apply{
                    setScale(scale,scale)
                    postTranslate((360-photo.width*scale)/2,(360-photo.height*scale)/2)
                })
                Canvas(result).drawRoundRect(0f,0f,360f,360f,60f,60f,Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply{this.shader=shader})
                val manager=AppWidgetManager.getInstance(this)
                check(manager.getAppWidgetInfo(widgetId)?.provider==ComponentName(this,OrbitPhotoWidget::class.java))
                val file=OrbitWidgets.photo(this,widgetId)
                val temp=File.createTempFile("widget",".tmp",noBackupFilesDir)
                try{
                    temp.outputStream().use{check(result.compress(Bitmap.CompressFormat.PNG,100,it))}
                    check(temp.renameTo(file))
                }finally{temp.delete()}
                OrbitPhotoWidget().onUpdate(this,manager,intArrayOf(widgetId))
            }.isSuccess
            runOnUiThread{if(ok)finish()else unavailable()}
        }.start()
    }
    private fun unavailable(){
        Toast.makeText(this,"This device has no available handler for that tile.",Toast.LENGTH_SHORT).show()
        finish()
    }
    private val permission=registerForActivityResult(ActivityResultContracts.RequestPermission()){if(it)torch()else finish()}
    private var callback:CameraManager.TorchCallback?=null
    private val timeout=Handler(Looper.getMainLooper())
    private fun torch(){
        if(checkSelfPermission(android.Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED){
            permission.launch(android.Manifest.permission.CAMERA);return
        }
        runCatching{
            val camera=getSystemService(CameraManager::class.java)
            val id=camera.cameraIdList.first{camera.getCameraCharacteristics(it)[CameraCharacteristics.FLASH_INFO_AVAILABLE]==true}
            val cb=object:CameraManager.TorchCallback(){
                override fun onTorchModeChanged(cameraId:String,enabled:Boolean){
                    if(id!=cameraId||callback!==this)return
                    camera.unregisterTorchCallback(this);callback=null
                    runCatching{camera.setTorchMode(id,!enabled)}.onFailure{unavailable()}
                    finish()
                }
            }
            callback=cb;camera.registerTorchCallback(cb,timeout);timeout.postDelayed({unavailable()},2000)
        }.onFailure{unavailable()}
    }
    override fun onDestroy(){
        timeout.removeCallbacksAndMessages(null)
        callback?.let{getSystemService(CameraManager::class.java).unregisterTorchCallback(it)}
        super.onDestroy()
    }
    override fun onCreate(savedInstanceState:Bundle?){
        super.onCreate(savedInstanceState)
        val key=intent.getStringExtra("widget")?:return finish()
        if(key=="Photo"){if(savedInstanceState==null)choose.launch("image/*");return}
        if(key=="Torch"){if(savedInstanceState==null)torch();return}
        fun launch(vararg intents:Intent){
            for(i in intents)if(runCatching{startActivity(i)}.isSuccess){finish();return}
            unavailable()
        }
        fun app(pkg:String)=Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setPackage(pkg)
        fun setting(name:String)=Intent("android.settings.$name")
        val settings=mapOf("Temperature" to "BATTERY_USAGE_SUMMARY","Network" to "WIRELESS_SETTINGS",
            "Headset" to "BLUETOOTH_SETTINGS","PowerShare" to "BATTERY_SAVER_SETTINGS","DataSaver" to "DATA_SAVER_SETTINGS",
            "Glyph" to "ACCESSIBILITY_SETTINGS","Bedtime" to "ZEN_MODE_SETTINGS","Bluetooth" to "BLUETOOTH_SETTINGS","Pair" to "BLUETOOTH_SETTINGS",
            "Wifi" to "WIFI_SETTINGS","Data" to "DATA_USAGE_SETTINGS","Hotspot" to "TETHER_SETTINGS",
            "Flight" to "AIRPLANE_MODE_SETTINGS","Rotate" to "DISPLAY_SETTINGS","Display" to "DISPLAY_SETTINGS",
            "Bright" to "DISPLAY_SETTINGS","Saver" to "BATTERY_SAVER_SETTINGS","Location" to "LOCATION_SOURCE_SETTINGS",
            "Nfc" to "NFC_SETTINGS","Cast" to "CAST_SETTINGS","Sound" to "SOUND_SETTINGS","Quiet" to "ZEN_MODE_SETTINGS",
            "Mic" to "PRIVACY_SETTINGS","Sharing" to "WIRELESS_SETTINGS","Battery" to "BATTERY_USAGE_SUMMARY",
            "Screen" to "DIGITAL_WELLBEING_SETTINGS","Storage" to "INTERNAL_STORAGE_SETTINGS")
        when(key){
            "Previous","Play","Skip"->{
                val keyCode=when(key){"Previous"->KeyEvent.KEYCODE_MEDIA_PREVIOUS;"Skip"->KeyEvent.KEYCODE_MEDIA_NEXT;else->KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE}
                val audio=getSystemService(AudioManager::class.java)
                runCatching{for(action in 0..1)audio.dispatchMediaKeyEvent(KeyEvent(action,keyCode))}
                    .onFailure{unavailable()}
                finish()
            }
            "PowerShare"->launch(setting("BATTERY_USAGE_SUMMARY"),Intent(Intent.ACTION_POWER_USAGE_SUMMARY))
            "Temperature","Battery"->launch(Intent(Intent.ACTION_POWER_USAGE_SUMMARY),setting("BATTERY_SAVER_SETTINGS"))
            "Capture"->launch(app("com.miui.screenrecorder"),app("com.coloros.screenrecorder"),app("com.oplus.screenrecorder"),app("com.heytap.screenrecorder"))
            "Glyph"->launch(setting("FLASH_NOTIFICATIONS_SETTINGS"),setting("ACCESSIBILITY_SETTINGS"))
            "Record"->launch(Intent(MediaStore.Audio.Media.RECORD_SOUND_ACTION),app("com.android.soundrecorder"),app("com.google.android.apps.recorder"))
            "Camera"->launch(Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA),Intent(MediaStore.ACTION_IMAGE_CAPTURE))
            "Video"->launch(Intent(MediaStore.INTENT_ACTION_VIDEO_CAMERA),Intent(MediaStore.ACTION_VIDEO_CAPTURE))
            "Music"->launch(Intent.makeMainSelectorActivity(Intent.ACTION_MAIN,Intent.CATEGORY_APP_MUSIC),app("com.google.android.apps.youtube.music"),app("com.spotify.music"))
            "Remote"->launch(app("com.google.android.videos"),app("com.duokan.phone.remotecontroller"),setting("CAST_SETTINGS"))
            "Controls"->launch(app("com.google.android.apps.chromecast.app"),app("com.xiaomi.smarthome"),setting("HOME_SETTINGS"))
            "Steps"->launch(app("com.google.android.apps.fitness"),app("com.sec.android.app.shealth"),app("com.xiaomi.wearable"),setting("HEALTH_HOME_SETTINGS"))
            "Scan"->launch(app("com.google.ar.lens"),app("com.xiaomi.scanner"),Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA))
            "Sharing"->launch(Intent("com.google.android.gms.nearby.sharing.NEARBY_SHARING_SETTINGS").setPackage("com.google.android.gms"),setting("WIRELESS_SETTINGS"))
            "Screen"->launch(setting("DIGITAL_WELLBEING_SETTINGS"),app("com.google.android.apps.wellbeing"),setting("USAGE_ACCESS_SETTINGS"))
            else->settings[key]?.let{launch(setting(it),setting("SETTINGS"))}?:finish()
        }
    }
}
