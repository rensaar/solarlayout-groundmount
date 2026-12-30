package com.rensaar.solarlayout.site.adapter.kml

import com.rensaar.solarlayout.site.application.LandFileContents
import com.rensaar.solarlayout.site.application.LandFileLimit
import com.rensaar.solarlayout.site.application.LandFileReader
import com.rensaar.solarlayout.site.application.LandFileType
import com.rensaar.solarlayout.site.application.UnreadableLandFile
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import java.io.IOException
import java.io.InputStream
import java.util.concurrent.TimeUnit
import javax.xml.stream.XMLStreamException

/**
 * Reads KML, and KMZ, which is a ZIP file that holds a KML file. The type
 * comes from the bytes, not from the file's name. Nothing that a file points
 * to is ever opened.
 */
@Component
class KmlLandFileReader(
    private val limit: LandFileLimit,
) : LandFileReader {
    /** Logged at its start and its end, with sizes and never a name: a file that takes too long has only the first. */
    override fun read(bytes: ByteArray): LandFileContents {
        log.atInfo().addKeyValue("bytes", bytes.size).log("Started to read a land file")
        if (bytes.size > limit.bytes) throw UnreadableLandFile.TooLarge(limit)
        val start = System.nanoTime()
        val contents = contentsOf(bytes)
        log
            .atInfo()
            .addKeyValue("bytes", bytes.size)
            .addKeyValue("shapes", contents.shapes.size)
            .addKeyValue("milliseconds", TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start))
            .log("Read a land file")
        return contents
    }

    private fun contentsOf(bytes: ByteArray): LandFileContents =
        try {
            if (bytes.isZip()) {
                KmzArchive(bytes).use { read(LandFileType.KMZ, it.kml()) }
            } else {
                read(LandFileType.KML, bytes.inputStream())
            }
        } catch (e: XMLStreamException) {
            throw UnreadableLandFile.NotKml("Not well-formed KML", e)
        } catch (e: IOException) {
            throw UnreadableLandFile.NotKml("A damaged KMZ file", e)
        }

    private fun read(
        type: LandFileType,
        kml: InputStream,
    ): LandFileContents {
        val document = KmlDocument(XmlElements(kml)).apply { read() }
        // KML has 1 coordinate system (OGC 07-147r2).
        return LandFileContents(type, "WGS 84", document.shapes, document.notShown)
    }

    private fun ByteArray.isZip() = size > 1 && this[0] == 'P'.code.toByte() && this[1] == 'K'.code.toByte()

    private companion object {
        val log = LoggerFactory.getLogger(KmlLandFileReader::class.java)
    }
}
