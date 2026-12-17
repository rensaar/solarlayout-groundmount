package com.rensaar.solarlayout.site.adapter.kml

import com.rensaar.solarlayout.site.application.UnreadableLandFile
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.NotShown
import com.rensaar.solarlayout.site.domain.NotShownKind
import com.rensaar.solarlayout.site.domain.UploadedShape

/**
 * Collects what a KML document draws, in its own order. Folders nest, and a
 * document inside another element groups shapes as a folder does. A folder
 * without a name adds nothing to the path of its shapes.
 */
internal class KmlDocument(
    private val xml: XmlElements,
) {
    val shapes = mutableListOf<UploadedShape>()
    val notShown = mutableListOf<NotShown>()

    fun read() {
        val root = xml.root()
        if (root != "kml") throw UnreadableLandFile.NotKml("The outermost element is $root")
        // The document around everything is the file itself, not a folder.
        xml.children { if (it == "Document") readGroup(emptyList(), named = false) else readFeature(it, emptyList()) }
    }

    private fun readGroup(
        outer: List<String>,
        named: Boolean,
    ) {
        var folder = outer
        xml.children {
            if (it == "name") {
                val name = xml.text()
                if (named && name != null) folder = outer + name
            } else {
                readFeature(it, folder)
            }
        }
    }

    private fun readFeature(
        element: String,
        folder: List<String>,
    ) {
        when (element) {
            "Folder", "Document" -> readGroup(folder, named = true)
            "Placemark" -> readPlacemark(folder)
            "GroundOverlay", "ScreenOverlay", "PhotoOverlay" -> readNotShown(NotShownKind.IMAGE_OVERLAY)
            "NetworkLink" -> readNotShown(NotShownKind.LINK)
        }
    }

    private fun readNotShown(kind: NotShownKind) {
        var name: String? = null
        xml.children { if (it == "name") name = xml.text() }
        notShown += NotShown(kind, name)
    }

    private fun readPlacemark(folder: List<String>) {
        var name: String? = null
        var area: String? = null
        val geometry = KmlGeometry(xml)
        xml.children {
            when (it) {
                "name" -> name = xml.text()
                "ExtendedData" -> area = StatedArea(xml).read()
                else -> geometry.read(it)
            }
        }
        geometry.shapes.mapTo(shapes) { UploadedShape(name, folder, it, area.takeIf { _ -> it is AreaShape }) }
        repeat(geometry.models) { notShown += NotShown(NotShownKind.MODEL, name) }
    }
}
