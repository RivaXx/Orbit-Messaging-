package com.orbit.messenger

import android.app.PendingIntent
import android.appwidget.*
import android.content.*
import android.graphics.BitmapFactory
import android.os.*
import android.net.*
import android.text.format.DateUtils
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.*

abstract class OrbitWidgets(private val kind:String,private val layout:Int):AppWidgetProvider(){
    companion object {
        val routes=widgetRoutes
        private fun refresh(c:Context,vararg types:OrbitWidgets){
            val manager=AppWidgetManager.getInstance(c)
            types.forEach { widget ->
                val ids=manager.getAppWidgetIds(ComponentName(c,widget.javaClass))
                if(ids.isNotEmpty())widget.onUpdate(c,manager,ids)
            }
        }
        fun refreshClock(c:Context)=refresh(c,OrbitTimerWidget(),OrbitWatchWidget(),OrbitAlarmWidget())
        fun weather(c:Context,args:JSONObject){
            val temp=args.optInt("temperature",-999)
            if(temp !in -100..80)return
            c.getSharedPreferences("widgetWeather",0).edit().putInt("temperature",temp)
                .putString("condition",args.optString("label").take(32))
                .putString("range",if(args.isNull("high")||args.isNull("low"))"" else "↑ ${args.optInt("high")}°   ↓ ${args.optInt("low")}°")
                .putString("forecast",args.optJSONArray("outlook")?.toString()?:"[]").putLong("time",System.currentTimeMillis()).apply()
            refresh(c,OrbitWeatherWidget(),OrbitRangeWidget(),OrbitOutlookWidget())
        }
        fun photo(c:Context,id:Int)=File(c.noBackupFilesDir,"home-photo-$id.png")
    }

    private fun tap(c:Context,type:String,id:Int):PendingIntent {
        val target=when(type){ "Torch"->OrbitTorchActivity::class.java; in routes->OrbitActivity::class.java;else->OrbitTileActivity::class.java }
        val i=Intent(c,target).setAction("orbit.widget").putExtra("widget",type).putExtra("tileId",id)
        if(type=="Torch")i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
        return PendingIntent.getActivity(c,31*id+type.hashCode(),i,PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    override fun onDeleted(c:Context,ids:IntArray){if(kind=="Photo")ids.forEach{photo(c,it).delete()}}
    override fun onAppWidgetOptionsChanged(c:Context,m:AppWidgetManager,id:Int,options:Bundle)=onUpdate(c,m,intArrayOf(id))
    override fun onUpdate(c:Context,m:AppWidgetManager,ids:IntArray){
        for(id in ids){
            val views=RemoteViews(c.packageName,layout)
            val now=System.currentTimeMillis()
            fun label(main:String,detail:String){
                views.setTextViewText(R.id.ow_main,main)
                views.setTextViewText(R.id.ow_detail,detail)
                views.setContentDescription(R.id.ow_root,"$main $detail")
            }
            if(kind!="Tools"&&kind!="Playback")views.setOnClickPendingIntent(R.id.ow_root,tap(c,kind,id))
            when(kind){
                "Playback"->listOf(R.id.ow_media0,R.id.ow_media1,R.id.ow_media2).forEachIndexed{i,view->
                    views.setOnClickPendingIntent(view,tap(c,listOf("Previous","Play","Skip")[i],id))
                }
                "Outlook"->{
                    val p=c.getSharedPreferences("widgetWeather",0)
                    val stamp=p.getLong("time",0)
                    val forecast=org.json.JSONArray(p.getString("forecast","[]"))
                    if(now-stamp in 0..10800000L&&forecast.length()==5){
                        views.setTextViewText(R.id.ow_main,"Forecast  ·  "+android.text.format.DateFormat.getTimeFormat(c).format(Date(stamp)))
                        listOf(R.id.ow_forecast0,R.id.ow_forecast1,R.id.ow_forecast2,R.id.ow_forecast3,R.id.ow_forecast4)
                            .forEachIndexed{i,v->views.setTextViewText(v,forecast.optString(i))}
                    }
                }
                "Temperature"->{
                    val temp=c.registerReceiver(null,IntentFilter(Intent.ACTION_BATTERY_CHANGED))?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE,-1000)
                    label(if(temp==null||temp == -1000)"—" else (temp/10f).toString()+"°C","Battery")
                }
                "Network"->{
                    val net=c.getSystemService(ConnectivityManager::class.java)
                    val caps=net.getNetworkCapabilities(net.activeNetwork)
                    val type=when{
                        caps==null->"Offline"
                        caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)->"Wi-Fi"
                        caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)->"Mobile"
                        else->"Network"
                    }
                    label(type,android.text.format.DateFormat.getTimeFormat(c).format(Date(now)))
                }
                "Tools"->listOf(R.id.ow_tool0,R.id.ow_tool1,R.id.ow_tool2,R.id.ow_tool3).forEachIndexed{i,view->
                    views.setOnClickPendingIntent(view,tap(c,listOf("Calculator","Notes","Chats","Digital")[i],id))
                }
                "Week"->{
                    val day=Calendar.getInstance()
                    val today=day.get(Calendar.DAY_OF_YEAR)
                    day.add(Calendar.DATE,-((7+day.get(Calendar.DAY_OF_WEEK)-day.firstDayOfWeek)%7))
                    val format=SimpleDateFormat("EEE\nd",Locale.getDefault())
                    listOf(R.id.ow_week0,R.id.ow_week1,R.id.ow_week2,R.id.ow_week3,R.id.ow_week4,R.id.ow_week5,R.id.ow_week6).forEach{v->
                        views.setTextViewText(v,format.format(day.time))
                        views.setTextColor(v,c.getColor(if(today==day.get(Calendar.DAY_OF_YEAR))R.color.ow_red else R.color.ow_ink))
                        day.add(Calendar.DATE,1)
                    }
                }
                "Battery"->{
                    val b=c.getSystemService(BatteryManager::class.java)
                    val n=b.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
                    label(if(n in 0..100)"$n%" else "Battery",if(b.isCharging)"Charging" else "Battery")
                }
                "Storage"->label(android.text.format.Formatter.formatShortFileSize(c,c.filesDir.usableSpace),"Free space")
                "Weather","Range"->{
                    val p=c.getSharedPreferences("widgetWeather",0)
                    val time=p.getLong("time",0)
                    if(now-time in 0..10800000L){
                        val range=p.getString("range","").orEmpty()
                        val temp="${p.getInt("temperature",0)}°"
                        val stamp=android.text.format.DateFormat.getTimeFormat(c).format(Date(time))
                        if(kind=="Weather"){
                            label(temp,p.getString("condition","").orEmpty())
                            views.setTextViewText(R.id.ow_range,"$range  ·  $stamp")
                        }else label(range.ifBlank{temp},stamp)
                    }
                }
                "Photo"->BitmapFactory.decodeFile(photo(c,id).path)?.let{views.setImageViewBitmap(R.id.ow_photo,it)}
                "Alarm"->{
                    val rows=OrbitClock.state(c).getJSONArray("alarms")
                    val next=(0 until rows.length()).mapNotNull{OrbitClock.next(rows.getJSONObject(it),now)}.minOrNull()
                    label(next?.let{android.text.format.DateFormat.getTimeFormat(c).format(Date(it))}?:"Off",
                        next?.let{SimpleDateFormat("EEE · d MMM",Locale.getDefault()).format(Date(it))}?:"Next alarm")
                }
                "Timer","Watch"->{
                    val timer=kind=="Timer"
                    val info=OrbitClock.state(c).getJSONObject(if(timer)"timer" else "watch")
                    val running=info.optBoolean("running")
                    val ms=if(timer)info.optLong("remaining",300000) else info.optLong("displayElapsed")
                    views.setViewVisibility(R.id.ow_time,if(running)View.VISIBLE else View.GONE)
                    views.setViewVisibility(R.id.ow_main,if(running)View.GONE else View.VISIBLE)
                    views.setTextViewText(R.id.ow_main,DateUtils.formatElapsedTime(ms/1000))
                    views.setChronometerCountDown(R.id.ow_time,timer)
                    views.setChronometer(R.id.ow_time,SystemClock.elapsedRealtime()+(if(timer)ms else -ms),null,running)
                }
            }
            m.updateAppWidget(id,views)
        }
    }
}
