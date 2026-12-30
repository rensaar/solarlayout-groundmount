package com.rensaar.solarlayout.site.adapter.kml

import com.rensaar.solarlayout.site.application.UnreadableLandFile
import java.io.FilterInputStream
import java.io.InputStream
import java.io.OutputStream
import java.util.zip.ZipInputStream

/**
 * A KMZ file, unpacked as it is read and never to disk. The first KML file in
 * it is its content. A file that unpacks to far more than its own size is
 * refused as soon as it passes a limit.
 */
internal class KmzArchive(
    private val bytes: ByteArray,
) : AutoCloseable {
    private val zip = ZipInputStream(bytes.inputStream())
    private var unpacked = 0L

    /** The KML file in the archive, as a stream that keeps to the limits. */
    fun kml(): InputStream {
        val content = Limited(zip)
        val entries = generateSequence { zip.nextEntry }
        entries.forEachIndexed { i, entry ->
            if (i == MAX_ENTRIES) throw UnreadableLandFile.TooLargeUnpacked("1,000 entries")
            if (entry.name.endsWith(".kml", ignoreCase = true)) return content
            content.transferTo(OutputStream.nullOutputStream())
        }
        throw UnreadableLandFile.NotKml("No KML file in the KMZ file")
    }

    override fun close() = zip.close()

    private fun count(read: Int) {
        if (read > 0) unpacked += read
        if (unpacked > MAX_UNPACKED) throw UnreadableLandFile.TooLargeUnpacked("20 MB unpacked")
        if (unpacked > bytes.size * MAX_RATIO) throw UnreadableLandFile.TooLargeUnpacked("100 times its size")
    }

    private inner class Limited(
        entry: InputStream,
    ) : FilterInputStream(entry) {
        override fun read(): Int = super.read().also { if (it >= 0) count(1) }

        override fun read(
            buffer: ByteArray,
            offset: Int,
            length: Int,
        ): Int = super.read(buffer, offset, length).also(::count)
    }

    private companion object {
        const val MAX_ENTRIES = 1_000

        // What 1 GB of memory carries through a whole import, also when each shape is tiny (issue 231).
        const val MAX_UNPACKED = 20L * 1024 * 1024

        const val MAX_RATIO = 100L
    }
}
