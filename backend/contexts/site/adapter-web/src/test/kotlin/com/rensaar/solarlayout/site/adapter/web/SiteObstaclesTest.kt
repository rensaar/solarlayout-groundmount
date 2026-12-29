package com.rensaar.solarlayout.site.adapter.web

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.ObstacleKind
import io.kotest.assertions.withClue
import io.kotest.matchers.shouldBe
import org.hamcrest.Matchers.contains
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import org.springframework.test.web.servlet.post

private typealias Json = Map<String, Any>

/** The endpoints for obstacles that the user draws and removes without a file. */
class SiteObstaclesTest : SiteWebTest() {
    /** A draft without a file, with a plot at place 1. */
    private fun edit(): String {
        confirmedPlot()
        val started = mvc.post("/v1/projects/$project/site-imports") { json(EDIT) }
        return JsonPath.read(body(started.andExpect { status { isCreated() } }), "$.id")
    }

    private fun factsOf(import: String) = JsonPath.read<Json>(body(read("/v1/site-imports/$import/facts")), "$")

    /** These facts with what a change [changed], as the page applies it. */
    private fun Json.with(changed: Json): Json {
        get("version") shouldBe changed["fromVersion"]
        val gone = changed.byPlace("shapes").keys + (changed["takenAway"] as List<*>).map { it as Int }
        val lists =
            listOf("shapes", "madeGeometry").associateWith { list ->
                val now = byPlace(list) - gone + changed.byPlace(list)
                now.entries.sortedBy { it.key }.map { it.value }
            }
        return lists + ("version" to (get("version") as Int) + 1)
    }

    private fun Json.byPlace(list: String) = (get(list) as List<*>).associateBy { (it as Map<*, *>)["place"] as Int }

    private fun refused(
        import: String,
        change: String,
        body: String?,
        status: Int,
        code: String,
    ) = mvc.post("/v1/site-imports/$import/$change") { change(body, 0) }.andExpect {
        status { isEqualTo(status) }
        match(contract.matches())
        jsonPath("$.type") { value("urn:solarlayout:problem:$code") }
    }

    @Test
    fun `a tree is added, moved, removed and brought back, and the map draws it from the facts`() {
        val import = edit()

        review(import, 0, "obstacles", """{"type": "tree", "geometry": $POINT}""").andExpect {
            header { string("ETag", "\"1\"") }
            jsonPath("$.place") { value(2) }
            jsonPath("$.import.changes.added") { value(1) }
        }
        val facts = "/v1/site-imports/$import/facts"
        read(facts).andExpect {
            jsonPath("$.shapes[1].name") { value(names.nameOf(Mark.OBSTACLE, ObstacleKind.TREE, 1)) }
            jsonPath("$.shapes[1].origin") { value("by-hand") }
            jsonPath("$.shapes[*].redrawable") { value(contains(false, true)) }
            jsonPath("$.shapes[1].obstacle.canopyWidth.value") { value(5.0) }
            jsonPath("$.madeGeometry[*].place") { value(contains(2)) }
            jsonPath("$.madeGeometry[0].drawn.coordinates") { value(contains(75.001, 25.001)) }
        }
        // What the draft started with never changes.
        read("/v1/site-imports/$import/geometry").andExpect { jsonPath("$.shapes[*].place") { value(contains(1)) } }

        review(import, 1, "shapes/2/redraw", """{"geometry": $AREA}""")
        read(facts).andExpect {
            jsonPath("$.shapes[1].kind") { value("area") }
            jsonPath("$.madeGeometry[0].drawn.type") { value("Polygon") }
        }
        review(import, 2, "shapes/2/remove").andExpect { jsonPath("$.changes.added") { value(0) } }
        read(facts).andExpect {
            jsonPath("$.shapes[1].mark") { value("left-out") }
            jsonPath("$.shapes[1].origin") { value("by-hand") }
            jsonPath("$.shapes[1].redrawable") { value(false) }
            jsonPath("$.shapes[1].obstacle.type") { value("tree") }
        }
        review(import, 3, "shapes/2/bring-back").andExpect { jsonPath("$.changes.added") { value(1) } }
    }

    @Test
    fun `what a change made different, applied to the facts before it, gives the facts read again`() {
        val import = edit()
        val tree = """{"type": "tree", "geometry": $POINT}"""
        val sizes = """"height": {"value": 12, "unit": "m"}, "canopyWidth": {"value": 6, "unit": "m"}"""
        val named = """{"name": "Oak", "obstacle": {"type": "tree", $sizes}}"""
        val changes =
            listOf(
                "obstacles" to tree,
                "undo" to null,
                "redo" to null,
                "shapes/2/redraw" to """{"geometry": $AREA}""",
                "undo" to null,
                "shapes/2/describe" to named,
                "shapes/2/remove" to null,
                "shapes/2/bring-back" to null,
                "undo" to null,
                "obstacles" to tree,
            )

        var facts = factsOf(import)
        changes.forEachIndexed { version, (change, body) ->
            val answer = body(review(import, version.toLong(), change, body))
            val changed = if (change == "obstacles") "$.import.changed" else "$.changed"
            facts = facts.with(JsonPath.read(answer, changed))
            withClue("$version: $change") { facts shouldBe factsOf(import) }
        }
    }

    @Test
    fun `a new file keeps an obstacle added by hand near its plots, and counts the one that it drops`() {
        val edit = edit()
        review(edit, 0, "obstacles", """{"type": "tree", "geometry": $POINT}""")
        review(edit, 1, "confirm")
        val import = start("$SQUARE\n$FAR_SQUARE")
        val address = "/v1/site-imports/$import"

        read(address).andExpect {
            jsonPath("$.droppedObstacles") { value(0) }
            jsonPath("$.changes.unchanged") { value(2) }
        }
        read("$address/facts").andExpect {
            jsonPath("$.shapes[2].origin") { value("by-hand") }
            jsonPath("$.shapes[2].mark") { value("obstacle") }
            jsonPath("$.shapes[2].redrawable") { value(false) }
        }
        review(import, 0, "mark", """{"selection": {"places": [1, 2]}, "mark": "left-out"}""").andExpect {
            jsonPath("$.import.droppedObstacles") { doesNotExist() }
        }
        review(import, 1, "mark", """{"selection": {"places": [2]}, "mark": "plot"}""").andExpect {
            jsonPath("$.import.droppedObstacles") { value(1) }
            jsonPath("$.import.changes.removed") { value(2) }
        }
        read("$address/changes").andExpect {
            jsonPath("$.items[?(@.dropped == true)].mark") { value(contains("obstacle")) }
        }
        read("$address/facts").andExpect { jsonPath("$.shapes[*].place") { value(contains(1, 2)) } }
        // It can come back with the plots, so the map has its geometry from the start.
        read("$address/geometry").andExpect { jsonPath("$.shapes[*].place") { value(contains(1, 2, 3)) } }
    }

    @Test
    fun `each refusal is a problem that says whether the draft or the request is the cause`() {
        val fromFile = start("$SQUARE\n$LINE")
        review(fromFile, 0, "mark", """{"selection": {"places": [2]}, "mark": "obstacle"}""")
        val tree = """{"type": "tree", "geometry": $POINT}"""
        mvc.post("/v1/site-imports/$fromFile/obstacles") { change(tree, 1) }.andExpect {
            status { isConflict() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:import-from-a-file") }
        }
        mvc.post("/v1/site-imports/$fromFile/shapes/2/remove") { change(null, 1) }.andExpect {
            status { isConflict() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:shape-from-a-file") }
        }
        review(fromFile, 1, "discard")

        val edit = edit()
        val building = """{"type": "building", "geometry": $POINT}"""
        refused(edit, "obstacles", building, UNPROCESSABLE, "cannot-be-that")
        refused(edit, "obstacles", """{"type": "other", "geometry": $BOW}""", UNPROCESSABLE, "shape-not-usable")
        refused(edit, "shapes/1/redraw", """{"geometry": $AREA}""", UNPROCESSABLE, "not-an-obstacle")
        refused(edit, "shapes/1/remove", null, UNPROCESSABLE, "not-an-obstacle")
        refused(edit, "shapes/1/bring-back", null, UNPROCESSABLE, "not-an-obstacle")
    }

    @Test
    fun `the types come with their ways to draw, the usual one first, and where the facts start`() {
        val types = body(read("/v1/obstacle-types"))

        JsonPath.read<List<String>>(types, "$.items[*].type") shouldBe
            listOf("tree", "building", "water-body", "stream", "canal", "road", "transmission-line", "other")
        JsonPath.read<List<String>>(types, "$.items[0].waysToDraw[*].kind") shouldBe listOf("point", "area")
        JsonPath.read<Double>(types, "$.items[0].waysToDraw[0].starts.height.value") shouldBe 10.0
        JsonPath.read<Map<String, Any>>(types, "$.items[6].waysToDraw[0].starts") shouldBe mapOf("lineCurrent" to "ac")
        val some = "$.facts[?(@.fact in ['height', 'width', 'line-current'])]"
        JsonPath.read<List<Map<String, Any>>>(types, some) shouldBe
            listOf(
                mapOf("fact" to "height", "required" to true, "lowest" to 0.0, "lowestAllowed" to true),
                mapOf("fact" to "line-current", "required" to true),
                mapOf("fact" to "width", "required" to false, "lowest" to 0.0, "lowestAllowed" to false),
            )
    }

    @Test
    fun `the types come with the standard voltages, the one that is assumed, and what a setback may be (Q105, Q107)`() {
        val types = body(read("/v1/obstacle-types"))

        JsonPath.read<List<String>>(types, "$.lineVoltages[*].lineCurrent") shouldBe listOf("ac", "dc")
        JsonPath.read<Double>(types, "$.lineVoltages[0].standard[0].value") shouldBe 11_000.0
        JsonPath.read<Double>(types, "$.lineVoltages[0].assumed.value") shouldBe 132_000.0
        JsonPath.read<Map<String, Any>>(types, "$.lineVoltages[1]").keys shouldBe setOf("lineCurrent", "standard")
        JsonPath.read<Map<String, Any>>(types, "$.setback") shouldBe mapOf("lowest" to 0.0, "lowestAllowed" to true)
    }

    @ParameterizedTest
    @CsvSource(
        delimiter = '|',
        value = [
            "water-body | [[75,25],[75.01,25],[75.01,25.01],[75,25]]                           |",
            "water-body | [[75,25],[75,25]]                                                    | too-few-corners",
            "water-body | [[75,25],[75.01,25],[75,25]]                                         | too-few-corners",
            "water-body | [[75,25],[75.01,25],[75.01,25.01],[75.02,25.005],[75,25]]            | closing-line-crosses",
            "water-body | [[75,25],[75.01,25],[75.01,25.01],[75.005,24.99],[75,25]]            | crosses-itself",
            "road       | [[75,25],[75.01,25],[75.01,25.01],[75,25]]                           |",
            "tree       | [[75,25],[75.01,25],[75.01,25.01],[75,25]]                           |",
            "transmission-line | [[75,25],[75.01,25],[75.01,25.01],[75,25]]                    | not-drawn-so",
        ],
    )
    fun `an area is checked while it is drawn, also when it is not finished`(
        type: String,
        ring: String,
        problem: String?,
    ) {
        val area = """{"geometry": {"type": "Polygon", "coordinates": [$ring]}}"""

        val checked =
            mvc.post("/v1/obstacle-types/$type/check-shape") { json(area) }.andExpect {
                status { isOk() }
                match(contract.matches())
            }

        JsonPath.read<Map<String, String>>(body(checked), "$")["problem"] shouldBe problem
    }

    @ParameterizedTest
    @ValueSource(
        strings = [
            """{"type": "Point", "coordinates": [75]}""",
            """{"type": "Point", "coordinates": ["75", "25"]}""",
            """{"type": "Point", "coordinates": [75, 95]}""",
            """{"type": "LineString", "coordinates": []}""",
            """{"type": "LineString", "coordinates": [75, 25]}""",
            """{"type": "Polygon", "coordinates": [[[75, 25], [75.01, 25], [75.01, 25.01]]]}""",
            """{"type": "Polygon", "coordinates": [[[75, 25], [75, 25]], [[75, 25], [75, 25]]]}""",
            """{"type": "MultiLineString", "coordinates": [[[75, 25], [75.01, 25]]]}""",
        ],
    )
    fun `a geometry that is not a point, a line or a closed ring is invalid input`(geometry: String) {
        mvc.post("/v1/obstacle-types/other/check-shape") { json("""{"geometry": $geometry}""") }.andExpect {
            status { isUnprocessableContent() }
            match(contract.responseMatches())
            jsonPath("$.type") { value("urn:solarlayout:problem:validation-failed") }
        }
    }

    private companion object {
        const val FAR_SQUARE = "area f 76,25 76.01,25 76.01,25.01 76,25.01 76,25"
        const val POINT = """{"type": "Point", "coordinates": [75.001, 25.001]}"""
        const val RING = "[[75.001,25.001],[75.002,25.001],[75.002,25.002],[75.001,25.001]]"
        const val AREA = """{"type": "Polygon", "coordinates": [$RING]}"""
        const val BOW =
            """{"type": "Polygon", "coordinates": [[[75,25],[75.01,25.01],[75.01,25],[75,25.01],[75,25]]]}"""
        const val UNPROCESSABLE = 422
    }
}
