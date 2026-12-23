package com.orbit.messenger

import android.graphics.ImageFormat
import android.hardware.camera2.*
import android.media.ImageReader
import android.os.Handler
import android.os.Looper
import android.util.Size
import androidx.annotation.RequiresApi

/** Some cameras expose variable torch strength only during a camera session.
 * User initiated, foreground only. Drop opaque frames without reading pixels. */
@RequiresApi(35)
internal class CameraDimmer private constructor(
    val id:String,val maximum:Int,val default:Int,private val size:Size
){
    companion object{
        fun find(rear:List<Pair<String,CameraCharacteristics>>):CameraDimmer?=
            rear.mapNotNull{(id,c)->runCatching{
                val max=c[CameraCharacteristics.FLASH_TORCH_STRENGTH_MAX_LEVEL]?:1
                if(max<=1||CaptureRequest.FLASH_STRENGTH_LEVEL !in c.availableCaptureRequestKeys)return@mapNotNull null
                val sizes=c[CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP]?.getOutputSizes(ImageFormat.PRIVATE)
                val size=sizes?.minByOrNull{it.width.toLong()*it.height}?:return@mapNotNull null
                CameraDimmer(id,max,c[CameraCharacteristics.FLASH_TORCH_STRENGTH_DEFAULT_LEVEL]?:1,size)
            }.getOrNull()}.maxByOrNull{it.maximum}
    }

    private val handler=Handler(Looper.getMainLooper())
    private var camera:CameraDevice?=null
    private var reader:ImageReader?=null
    private var session:CameraCaptureSession?=null
    private var closed=false
    private var generation=0
    var reported=0
        private set

    fun close(){
        closed=true
        handler.removeCallbacksAndMessages(null)
        session?.close()
        camera?.close()
        reader?.close()
        reader=null;camera=null;session=null
    }

    @android.annotation.SuppressLint("MissingPermission")
    fun open(manager:CameraManager,ready:()->Unit,failed:()->Unit){
        fun fail(){if(!closed){close();failed()}}
        handler.postDelayed({if(session==null)fail()},4000L)
        runCatching{
            manager.openCamera(id,object:CameraDevice.StateCallback(){
                override fun onDisconnected(device:CameraDevice){device.close();fail()}
                override fun onError(device:CameraDevice,error:Int){device.close();fail()}
                override fun onOpened(device:CameraDevice){
                    if(closed){device.close();return}
                    camera=device
                    runCatching{
                        val sink=ImageReader.newInstance(size.width,size.height,ImageFormat.PRIVATE,2)
                        reader=sink
                        sink.setOnImageAvailableListener({if(!closed)it.acquireLatestImage()?.close()},handler)
                        @Suppress("DEPRECATION")
                        device.createCaptureSession(listOf(sink.surface),object:CameraCaptureSession.StateCallback(){
                            override fun onConfigureFailed(s:CameraCaptureSession){s.close();fail()}
                            override fun onConfigured(s:CameraCaptureSession){
                                if(closed){s.close();return}
                                session=s
                                ready()
                            }
                        },handler)
                    }.onFailure{fail()}
                }
            },handler)
        }.onFailure{fail()}
    }

    fun write(level:Int){
        require(level in 0..maximum)
        val active=checkNotNull(session)
        val request=checkNotNull(camera).createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW).apply{
            addTarget(checkNotNull(reader).surface)
            set(CaptureRequest.CONTROL_AE_MODE,CaptureRequest.CONTROL_AE_MODE_ON)
            set(CaptureRequest.FLASH_MODE,if(level==0)CaptureRequest.FLASH_MODE_OFF else CaptureRequest.FLASH_MODE_TORCH)
            if(level>0)set(CaptureRequest.FLASH_STRENGTH_LEVEL,level)
        }.build()
        val ticket=++generation
        reported=0
        active.setRepeatingRequest(request,object:CameraCaptureSession.CaptureCallback(){
            override fun onCaptureCompleted(s:CameraCaptureSession,r:CaptureRequest,result:TotalCaptureResult){
                if(!closed&&ticket==generation&&level>0)reported=result[CaptureResult.FLASH_STRENGTH_LEVEL]?:0
            }
        },handler)
    }
}
