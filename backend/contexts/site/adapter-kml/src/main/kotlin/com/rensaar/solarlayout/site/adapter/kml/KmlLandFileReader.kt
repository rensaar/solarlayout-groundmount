package com.rensaar.solarlayout.site.adapter.kml

import com.rensaar.solarlayout.site.application.LandFileContents
import com.rensaar.solarlayout.site.application.LandFileLimit
import com.rensaar.solarlayout.site.application.LandFileReader
import com.rensaar.solarlayout.site.application.LandFileType
import com.rensaar.solarlayout.site.application.UnreadableLandFile
import org.springframework.stereotype.Component
import java.io.IOException
import java.io.InputStream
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
    override fun read(bytes: ByteArray): LandFileContents {
        if (bytes.size > limit.bytes) throw UnreadableLandFile.TooLarge(limit)
        return try {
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
}
