package com.orbit.messenger

import java.io.DataInputStream
import java.io.File
import java.io.RandomAccessFile

internal object OrbitUpdatePatch {
    private const val limit = 128L * 1024 * 1024

    // ODP1 consists of bounded literal blocks and byte ranges from the base APK.
    fun apply(base: File, patch: File, output: File, cancelled: () -> Boolean) {
        DataInputStream(patch.inputStream().buffered()).use { input ->
            require(input.readInt() == 0x4f445031) { "Unknown Orbit patch format." }
            val expectedSize = input.readLong()
            require(expectedSize in 1..limit)
            RandomAccessFile(base, "r").use { previous ->
                output.outputStream().buffered().use { target ->
                    var written = 0L
                    val buffer = ByteArray(128 * 1024)
                    while (written < expectedSize) {
                        check(!cancelled())
                        val mode = input.readUnsignedByte()
                        require(mode in 0..1)
                        val size = input.readInt()
                        require(size > 0 && size <= expectedSize - written)
                        if (mode == 1) {
                            val offset = input.readLong()
                            require(offset >= 0 && offset <= previous.length() - size)
                            previous.seek(offset)
                        }
                        var remaining = size
                        while (remaining > 0) {
                            check(!cancelled())
                            val count = minOf(remaining, buffer.size)
                            if (mode == 1) previous.readFully(buffer, 0, count)
                            else input.readFully(buffer, 0, count)
                            target.write(buffer, 0, count)
                            remaining -= count
                        }
                        written += size
                    }
                    require(input.read() == -1)
                }
            }
        }
    }
}
