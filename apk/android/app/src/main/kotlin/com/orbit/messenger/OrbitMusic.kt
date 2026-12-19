package com.orbit.messenger

import android.app.Activity
import android.content.Intent
import android.net.Uri

object OrbitMusic {
    fun link(value: String): Uri? {
        if (value.length !in 1..2048) return null
        val uri = Uri.parse(value)
        if (uri.scheme != "https" || uri.authority !in setOf("music.youtube.com", "youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be")) return null
        val id = when {
            uri.host == "youtu.be" -> uri.lastPathSegment
            uri.path == "/watch" -> uri.getQueryParameter("v")
            uri.pathSegments.firstOrNull() in setOf("shorts","live","embed") -> uri.pathSegments.getOrNull(1)
            else -> null
        }
        val playlist = uri.getQueryParameter("list")
        val base = Uri.Builder().scheme("https").authority("music.youtube.com")
        val valid = Regex("[A-Za-z0-9_-]{1,150}")
        if (id != null && valid.matches(id)) base.path("watch").appendQueryParameter("v",id)
        else if (playlist != null && valid.matches(playlist)) base.path("playlist")
        else return null
        if (playlist != null && valid.matches(playlist)) base.appendQueryParameter("list", playlist)
        return base.build()
    }

    fun launch(host: Activity, value: String): Boolean {
        val uri = link(value) ?: return false
        for (pkg in listOf("com.google.android.apps.youtube.music", null)) {
            try {
                host.startActivity(Intent(Intent.ACTION_VIEW, uri).setPackage(pkg))
                return true
            } catch (_: android.content.ActivityNotFoundException) {
            } catch (_: SecurityException) {}
        }
        return false
    }
}
