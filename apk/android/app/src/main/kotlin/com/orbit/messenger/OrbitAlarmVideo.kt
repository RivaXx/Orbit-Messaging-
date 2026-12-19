package com.orbit.messenger

import android.app.Activity
import android.graphics.Rect
import android.media.AudioManager
import android.net.Uri
import android.webkit.WebView
import android.webkit.WebViewClient

// Isolated player: no access to the messenger's native bridge.
class OrbitAlarmVideo(host:Activity, private val id:String, uri:Uri):WebView(host){
    private var started=false
    private var previous=-1.0
    private val audio=host.getSystemService(AudioManager::class.java)
    private val source=uri.getQueryParameter("v")?.let{"videoId:'$it'"}
        ?: "playerVars:{listType:'playlist',list:'${uri.getQueryParameter("list")}'}"
    init{
        settings.javaScriptEnabled=true
        settings.domStorageEnabled=true
        settings.allowFileAccess=false
        settings.allowContentAccess=false
        settings.mediaPlaybackRequiresUserGesture=false
        setBackgroundColor(android.graphics.Color.BLACK)
        webViewClient=object:WebViewClient(){
            override fun shouldOverrideUrlLoading(view:WebView,request:android.webkit.WebResourceRequest):Boolean{
                if(!request.isForMainFrame)return false
                if(request.hasGesture() && request.url.scheme=="https")
                    runCatching{host.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW,request.url))}
                return true
            }
        }
    }
    fun checkPlayer(){
        val rect=Rect()
        val visible=hasWindowFocus() && isShown && getGlobalVisibleRect(rect) &&
            rect.width()*rect.height()>width*height/2 && width>=200*resources.displayMetrics.density
        if(!visible){
            if(started)evaluateJavascript("window.player?.pauseVideo?.()",null)
            return
        }
        if(!started){
            started=true
            val origin="https://${context.packageName}"
            loadDataWithBaseURL("$origin/", """
                <!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
                <style>body,html,#yt{margin:0;width:100%;height:100%;background:black;border:0}</style>
                <div id="yt"></div><script>
                function onYouTubeIframeAPIReady(){
                    window.player=new YT.Player('yt',{width:'100%',height:'100%',$source,
                      events:{onReady:e=>{if(!document.hidden)e.target.playVideo()}}});
                }
                </script><script src="https://www.youtube.com/iframe_api"></script>
            """.trimIndent(),"text/html","UTF-8",null)
        }
        evaluateJavascript("(()=>{const p=window.player;return p?.getPlayerState?.()===1&&!p.isMuted()&&p.getVolume()>0?p.getCurrentTime():-1})()"){
            val pos=it.toDoubleOrNull()?:-1.0
            if(isAttachedToWindow && hasWindowFocus() && pos>previous && previous>=0 &&
                audio.getStreamVolume(AudioManager.STREAM_MUSIC)>0)OrbitClockRingService.musicPlaying(id)
            previous=pos
        }
    }
    fun releasePlayer(){
        (parent as? android.view.ViewGroup)?.removeView(this)
        destroy()
    }
}
