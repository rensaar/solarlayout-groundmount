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
    fun `each request about a site takes as many database calls for 100 shapes as for 10`() {
        val few = callsFor(shapes = 10)

        few.values.forEach { it shouldBeGreaterThan 0 }
        callsFor(shapes = 100) shouldBe few
    }

    /** The database calls of each request, for a file with this many [shapes], all of them plots of the site. */
    private fun callsFor(shapes: Int): Map<String, Int> {
        val member = Caller.new("member")
        val project = project(member)
        val file = land(shapes)
        val imports = "/v1/projects/$project/site-imports"
        val key = upload(member, file)
        var import = ""
        val calls = mutableMapOf<String, Int>()
        calls["start an import"] = callsOf { import = id(post(member, imports, startBody(key, file.name))) }
        listOf("", "/geometry", "/facts", "/changes", "/suggested-outlines").forEach {
            calls["read the draft$it"] = callsOf { get(member, "/v1/site-imports/$import$it") }
        }
        val all = """{"selection": {"places": ${(1..shapes).toList()}}, "mark": "plot"}"""
        change(member, import, 0, "mark", all).first shouldBe OK
        val first = """{"selection": {"places": [1]}, "mark": "left-out"}"""
        calls["mark 1 shape"] = callsOf { change(member, import, 1, "mark", first).first shouldBe OK }
        calls["save the site"] = callsOf { change(member, import, 2, "confirm").first shouldBe OK }
        calls["start an edit"] = callsOf { import = id(post(member, imports, EDIT)) }
        // Fewer than the shapes, as each is a request, but more on the larger site.
        val trees = shapes / SHAPES_PER_TREE
        repeat(trees) { change(member, import, it, "obstacles", TREE).first shouldBe OK }
        calls["save the edit"] = callsOf { change(member, import, trees, "confirm").first shouldBe OK }
        calls["start an import over the site"] =
            callsOf { import = id(post(member, imports, startBody(upload(member, file), file.name))) }
        listOf("", "/facts", "/changes").forEach {
            calls["read the import over the site$it"] = callsOf { get(member, "/v1/site-imports/$import$it") }
        }
        calls["save the import over the site"] =
            callsOf { change(member, import, 0, "confirm").first shouldBe OK }
        return calls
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

    private companion object {
        const val SHAPES_PER_TREE = 10
    }
}
