package com.rensaar.solarlayout.site.domain

import java.nio.file.Files
import java.nio.file.Path
import java.util.zip.ZipFile

/**
 * The boundaries drawn as areas in a file of `fixtures/public/kml`, for tests
 * that measure real land. It finds coordinates by pattern and nothing more:
 * reading a land file is the KML and KMZ reader's work.
 */
object SampleFiles {
    private val folder = Path.of(System.getProperty("fixtures.dir"), "kml")
    private val area = Regex("<(?:\\w+:)?Polygon\\b.*?</(?:\\w+:)?Polygon>", RegexOption.DOT_MATCHES_ALL)
    private val boundary = Regex("<LinearRing>.*?</LinearRing>", RegexOption.DOT_MATCHES_ALL)
    private val coordinates = Regex("<(?:\\w+:)?coordinates>(.*?)</", RegexOption.DOT_MATCHES_ALL)

    /** Each area in file order. A boundary outside any area element is an area too. */
    fun areas(file: String): List<AreaShape> {
        val text = text(file)
        val areas = area.findAll(text).map { it.value }.toList()
        return areas.ifEmpty { boundary.findAll(text).map { it.value }.toList() }.map { drawn ->
            val boundaries = coordinates.findAll(drawn).map { positions(it.groupValues[1]) }.toList()
            AreaShape(boundaries.first(), boundaries.drop(1))
        }
    }

    private fun positions(text: String) =
        text
            .trim()
            .split(Regex("\\s+"))
            .map { it.split(",") }
            .map { (longitude, latitude) -> Position(longitude.toDouble(), latitude.toDouble()) }

    private fun text(file: String): String {
        val path = folder.resolve(file)
        if (file.endsWith(".kml")) return Files.readString(path)
        return ZipFile(path.toFile()).use { zip ->
            val kml = zip.stream().toList().first { it.name.endsWith(".kml") }
            zip.getInputStream(kml).readBytes().decodeToString()
        }
    }
}
