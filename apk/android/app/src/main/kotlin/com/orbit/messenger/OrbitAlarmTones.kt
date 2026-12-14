package com.orbit.messenger

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager

internal object OrbitAlarmTones {
    private val melodies = setOf("aurora", "marimba", "pulse", "bells", "sunrise", "lighthouse")
    private val systemTones = mapOf(
        "phone-alarm" to RingtoneManager.TYPE_ALARM,
        "phone-ring" to RingtoneManager.TYPE_RINGTONE,
        "phone-notification" to RingtoneManager.TYPE_NOTIFICATION
    )

    fun play(context: Context, tone: String, loop: Boolean): MediaPlayer {
        return try {
            open(context, tone, loop)
        } catch (error: Exception) {
            if (tone == "orbit" || !loop) throw error
            open(context, "orbit", loop)
        }
    }

    private fun open(context: Context, tone: String, loop: Boolean): MediaPlayer {
        val player = MediaPlayer()
        try {
            player.setAudioAttributes(AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build())
            val systemType = systemTones[tone]
            when {
                systemType != null -> {
                    val uri = RingtoneManager.getActualDefaultRingtoneUri(context, systemType)
                        ?: error("This phone has no sound set for that option.")
                    player.setDataSource(context, uri)
                }
                tone in melodies -> context.assets.openFd("assets/clock/$tone.wav").use {
                    player.setDataSource(it.fileDescriptor, it.startOffset, it.length)
                }
                else -> {
                    val resource = when (tone) {
                        "gentle" -> R.raw.alarm_gentle
                        "classic" -> R.raw.alarm_classic
                        else -> R.raw.alarm_orbit
                    }
                    context.resources.openRawResourceFd(resource).use {
                        player.setDataSource(it.fileDescriptor, it.startOffset, it.length)
                    }
                }
            }
            player.isLooping = loop
            player.prepare()
            player.start()
            return player
        } catch (error: Exception) {
            player.release()
            throw error
        }
    }
}
