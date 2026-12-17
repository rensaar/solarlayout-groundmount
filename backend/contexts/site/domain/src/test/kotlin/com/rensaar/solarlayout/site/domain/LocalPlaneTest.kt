package com.rensaar.solarlayout.site.domain

import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.doubles.shouldBeLessThan
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.locationtech.proj4j.CRSFactory
import org.locationtech.proj4j.ProjCoordinate
import kotlin.math.abs
import kotlin.math.hypot

/** The plane of ADR 041, checked against proj4j and against exact areas on the ellipsoid. */
class LocalPlaneTest {
    @Test
    fun `it agrees with proj4j to within 1 mm, up to 100 km from its centre`() {
        for (latitude in listOf(-35.0, 0.0, 25.0, 47.0)) {
            val centre = Position(75.0, latitude)
            val plane = LocalPlane(centre)
            val parameters = "+proj=etmerc +lat_0=$latitude +lon_0=75 +k=1 +ellps=WGS84"
            val reference = CRSFactory().createFromParameters("local", parameters)
            for ((east, north) in listOf(0.0 to 0.0, 0.1 to 0.0, 0.0 to -0.1, 0.7 to 0.6, -0.7 to 0.6)) {
                val position = Position(75.0 + east, latitude + north)
                val expected = ProjCoordinate()
                reference.projection.project(ProjCoordinate(position.longitude, position.latitude), expected)

                val actual = plane.pointOf(position)

                hypot(actual.x - expected.x, actual.y - expected.y) shouldBeLessThan 0.001
            }
        }
    }

    @Test
    fun `a position survives the way to the plane and back`() {
        val plane = LocalPlane(Position(75.0, 25.0))
        val position = Position(75.4321, 24.8765)

        val back = plane.positionOf(plane.pointOf(position))

        back.longitude shouldBe (position.longitude plusOrMinus 1e-11)
        back.latitude shouldBe (position.latitude plusOrMinus 1e-11)
    }

    @Test
    fun `a site across the 180th meridian is measured as 1 place`() {
        val plane = LocalPlane(Position(179.9995, 0.0))

        // 0.001° of longitude on the equator.
        plane.pointOf(Position(-179.9995, 0.0)).x shouldBe (111.3195 plusOrMinus 0.001)
    }

    @Test
    fun `the areas of real plots are within 0,001 percent of the exact ellipsoid areas`() {
        // Worked out with GeographicLib from the positions in each file, in m².
        val exact =
            mapOf(
                "Budharmora.kmz" to listOf(48_089.506, 11_635.957, 20_772.453, 25_153.488),
                "Kudlugi.kmz" to listOf(45_962.944, 78_992.509, 49_043.615, 43_809.282),
                "KORETI.kml" to listOf(51_763.597, 291_815.876, 66_767.042, 39_688.021),
                "Thoombali.kmz" to listOf(44_178_620.785),
                "Egypt.kmz" to listOf(360_144.100),
            )

        for ((file, areas) in exact) {
            val shapes = SampleFiles.areas(file)
            val plane = LocalPlane.centredOn(shapes)
            shapes.zip(areas).forEach { (shape, expected) ->
                abs(plane.polygonOf(shape).area / expected - 1) shouldBeLessThan 0.00001
            }
        }
    }
}
