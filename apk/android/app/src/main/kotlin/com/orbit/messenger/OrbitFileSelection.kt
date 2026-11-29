package com.orbit.messenger

import android.app.Activity
import android.content.Intent
import android.net.Uri

/** File chooser results may carry a single data URI, ClipData, or stream extras. */
internal object OrbitFileSelection {
    @Suppress("DEPRECATION")
    fun read(resultCode: Int, result: Intent?, packageName: String): Array<Uri>? {
        if (resultCode != Activity.RESULT_OK || result == null) return null
        val uris = linkedSetOf<Uri>()
        result.data?.let(uris::add)
        result.clipData?.let { clip ->
            require(clip.itemCount <= 20) { "Choose at most 20 files." }
            for (index in 0 until clip.itemCount) clip.getItemAt(index).uri?.let(uris::add)
        }
        runCatching { result.getParcelableExtra<Uri>(Intent.EXTRA_STREAM) }.getOrNull()?.let(uris::add)
        runCatching { result.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM) }.getOrNull()?.let(uris::addAll)
        require(uris.size <= 20) { "Choose at most 20 files." }
        require(uris.all { it.scheme == "content" && !it.authority.isNullOrBlank() &&
            it.authority?.startsWith(packageName) == false }) { "Gallery returned an unsupported file location. Choose the file from device storage." }
        return uris.takeIf { it.isNotEmpty() }?.toTypedArray()
    }
}
