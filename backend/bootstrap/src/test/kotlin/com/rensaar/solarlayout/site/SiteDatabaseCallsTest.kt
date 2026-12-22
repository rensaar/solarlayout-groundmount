package com.rensaar.solarlayout.site

import com.rensaar.solarlayout.Caller
import io.kotest.matchers.ints.shouldBeGreaterThan
import io.kotest.matchers.shouldBe
import jakarta.persistence.EntityManagerFactory
import org.hibernate.SessionFactory
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import org.springframework.beans.factory.annotation.Autowired
import java.io.File

/** 1 request makes a fixed number of database calls, whatever the size of the site (ADR 052). */
class SiteDatabaseCallsTest : SiteApi() {
    @Autowired private lateinit var entityManagers: EntityManagerFactory

    @TempDir private lateinit var folder: File

    @Test
    fun `opening a draft and changing 1 shape take as many database calls for 100 shapes as for 10`() {
        val few = callsFor(shapes = 10)

        few.values.forEach { it shouldBeGreaterThan 0 }
        callsFor(shapes = 100) shouldBe few
    }

    /** The database calls of each request, for a draft with this many [shapes]. */
    private fun callsFor(shapes: Int): Map<String, Int> {
        val member = Caller.new("member")
        val import = start(member, project(member), land(shapes))
        val opening =
            listOf("", "/geometry", "/facts", "/changes", "/suggested-outlines").associateWith {
                callsOf { get(member, "/v1/site-imports/$import$it") }
            }
        val mark = """{"selection": {"places": [1]}, "mark": "obstacle"}"""
        return opening + ("/mark" to callsOf { change(member, import, 0, "mark", mark).first shouldBe 200 })
    }

    private fun callsOf(request: () -> Unit): Int {
        val statistics = entityManagers.unwrap(SessionFactory::class.java).statistics
        statistics.isStatisticsEnabled = true
        statistics.clear()
        request()
        return statistics.prepareStatementCount.toInt()
    }

    /** A file of this many small areas, apart from each other. */
    private fun land(shapes: Int): File {
        val areas =
            (0 until shapes).joinToString("") {
                val west = 75 + it * 0.001
                val east = west + 0.0005
                val ring = "$west,25 $east,25 $east,25.0005 $west,25.0005 $west,25"
                "<Placemark><name>Hut $it</name><Polygon><outerBoundaryIs><LinearRing><coordinates>$ring" +
                    "</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>"
            }
        val kml = """<kml xmlns="http://www.opengis.net/kml/2.2"><Document>$areas</Document></kml>"""
        return File(folder, "huts-$shapes.kml").apply { writeText(kml) }
    }
}
