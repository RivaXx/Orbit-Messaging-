package com.orbit.messenger

import android.content.ContentUris
import android.content.Context
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Instances
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone

// Read only Google calendars made visible by the device's sync adapter.
object OrbitCalendars {
    fun read(context:Context,args:JSONObject):JSONObject {
        val resolver=context.contentResolver
        val result=JSONObject()
        val calendars=JSONArray()
        val selected=args.optLong("calendar",-1)
        var allowed=false
        val columns=arrayOf(Calendars._ID, Calendars.ACCOUNT_NAME, Calendars.CALENDAR_DISPLAY_NAME)
        resolver.query(Calendars.CONTENT_URI,columns,
            "${Calendars.ACCOUNT_TYPE}=? AND ${Calendars.VISIBLE}=1 AND ${Calendars.CALENDAR_ACCESS_LEVEL}>=?",
            arrayOf("com.google",Calendars.CAL_ACCESS_READ.toString()),null)?.use { cursor ->
            while(cursor.moveToNext()){
                val id=cursor.getLong(0)
                if(id==selected) allowed=true
                calendars.put(JSONObject().put("id",id.toString()).put("account",cursor.getString(1)).put("name",cursor.getString(2)))
            }
        }
        result.put("calendars",calendars)
        if(!allowed)return result
        val year=args.getInt("year")
        val month=args.getInt("month")
        require(year in 1900..2200 && month in 0..11)
        val start=Calendar.getInstance().apply {clear();set(year,month,1)}
        val end=(start.clone() as Calendar).apply{add(Calendar.MONTH,1)}
        val utc=TimeZone.getTimeZone("UTC")
        val startUtc=Calendar.getInstance(utc).apply{clear();set(year,month,1)}
        val endUtc=(startUtc.clone() as Calendar).apply{add(Calendar.MONTH,1)}
        val uri=Instances.CONTENT_URI.buildUpon()
        ContentUris.appendId(uri,minOf(start.timeInMillis,startUtc.timeInMillis))
        ContentUris.appendId(uri,maxOf(end.timeInMillis,endUtc.timeInMillis))
        val events=JSONArray()
        resolver.query(uri.build(),arrayOf(Instances.EVENT_ID,Instances.BEGIN,Instances.END,Instances.ALL_DAY,Instances.TITLE),
            "${Instances.CALENDAR_ID}=? AND (${Instances.STATUS}!=? OR ${Instances.STATUS} IS NULL)",arrayOf(selected.toString(),Instances.STATUS_CANCELED.toString()),Instances.BEGIN+" ASC")?.use{ cursor ->
            while(cursor.moveToNext()){
                if(events.length()>=500){result.put("limited",true);break}
                events.put(JSONObject().put("id",cursor.getLong(0).toString()).put("start",cursor.getLong(1))
                    .put("end",cursor.getLong(2)).put("allDay",cursor.getInt(3)==1)
                    .put("title",cursor.getString(4)?.take(160)?:"Busy"))
            }
        }
        return result.put("events",events)
    }
}
