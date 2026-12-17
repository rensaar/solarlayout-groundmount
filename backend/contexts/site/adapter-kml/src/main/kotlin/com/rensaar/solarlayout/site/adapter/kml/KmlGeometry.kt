package com.rensaar.solarlayout.site.adapter.kml

import com.rensaar.solarlayout.site.application.UnreadableLandFile
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.NotShownKind
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.Shape

/**
 * The shapes of 1 placemark, as drawn: a boundary that does not close stays
 * open. A geometry without a position draws nothing, and is passed over.
 */
internal class KmlGeometry(
    private val xml: XmlElements,
) {
    val shapes = mutableListOf<Shape>()

    /** What the placemark holds that is not a shape. */
    val notShown = mutableListOf<NotShownKind>()

    fun read(element: String) {
        when (element) {
            "Point" -> positions().firstOrNull()?.let { shapes += PointShape(it) }

            "LineString" -> positions().ifNotEmpty { shapes += LineShape(it) }

            "Polygon" -> readPolygon()

            // A boundary outside any area element, as CAD exports write it.
            "LinearRing" -> positions().ifNotEmpty { shapes += AreaShape(it) }

            "MultiGeometry" -> xml.children(::read)

            "Model" -> notShown += NotShownKind.MODEL

            // A track in several pieces is 1 recording.
            "Track", "MultiTrack" -> notShown += NotShownKind.TRACK
        }
    }

    private fun readPolygon() {
        var outer = emptyList<Position>()
        val holes = mutableListOf<List<Position>>()
        xml.children {
            when (it) {
                "outerBoundaryIs" -> xml.children { outer = positions() }
                "innerBoundaryIs" -> xml.children { positions().ifNotEmpty(holes::add) }
            }
        }
        outer.ifNotEmpty { shapes += AreaShape(it, holes) }
    }

    /** The positions of the current element, with every digit that the file gives. */
    private fun positions(): List<Position> {
        var coordinates = ""
        xml.children { if (it == "coordinates") coordinates = xml.text().orEmpty() }
        if (coordinates.isEmpty()) return emptyList()
        return coordinates.replace(AROUND_COMMA, ",").split(SPACES).map(::position)
    }

    /** "longitude,latitude" or "longitude,latitude,height". The height is dropped (ADR 041). */
    private fun position(text: String): Position {
        val (longitude, latitude) = text.split(',').map { it.toDoubleOrNull() } + listOf(null, null)
        val inDegrees = longitude != null && latitude != null
        if (!inDegrees || longitude !in LONGITUDES || latitude !in LATITUDES) {
            throw UnreadableLandFile.WrongPositions(text)
        }
        return Position(longitude, latitude)
    }

    private fun List<Position>.ifNotEmpty(use: (List<Position>) -> Unit) {
        if (isNotEmpty()) use(this)
    }

    private companion object {
        val AROUND_COMMA = Regex("\\s*,\\s*")
        val SPACES = Regex("\\s+")
        val LONGITUDES = -180.0..180.0
        val LATITUDES = -90.0..90.0
    }
}
