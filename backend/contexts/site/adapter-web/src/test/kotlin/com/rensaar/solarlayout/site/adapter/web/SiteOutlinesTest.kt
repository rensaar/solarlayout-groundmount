package com.rensaar.solarlayout.site.adapter.web

import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.containsString
import org.hamcrest.Matchers.empty
import org.hamcrest.Matchers.greaterThan
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post

/** An area of about 11,000 km². */
private const val HUGE = "area huge 75,25 76,25 76,26 75,26 75,25"

/** The endpoints for suggested outlines, for the shapes inside a plot and for those in a map area. */
class SiteOutlinesTest : SiteWebTest() {
    @Test
    fun `an accepted outline is a plot, and what nobody has marked is counted, also inside it (Q102)`() {
        val import = start("$SQUARE\n$POND\n$LINE")
        read("/v1/site-imports/$import").andExpect { jsonPath("$.suggestedOutlines") { value(1) } }
        read("/v1/site-imports/$import/suggested-outlines").andExpect {
            jsonPath("$.items[*].number") { value(contains(1)) }
            jsonPath("$.items[0].place") { value(1) }
            jsonPath("$.items[0].accepted") { value(false) }
            jsonPath("$.items[0].joinedFrom") { value(empty<Int>()) }
            jsonPath("$.items[0].geometry.type") { value("Polygon") }
        }

        review(import, 0, "accept-outlines", """{"numbers": [1]}""").andExpect {
            jsonPath("$.readiness.notices[?(@.kind == 'unmarked')].count") { value(contains(2)) }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[0].mark") { value("plot") }
            jsonPath("$.shapes[*].notices[*]") { value(contains("unmarked", "unmarked")) }
        }
    }

    @Test
    fun `the suggested plots and then their obstacles are accepted, with the voltage that a line's name gives`() {
        val import = start("$SQUARE\nline TL132 75.0005,25.001 75.001,25.001\npoint p 75.001,25.0005")
        read("/v1/site-imports/$import/suggestion").andExpect {
            jsonPath("$.outlines") { value(contains(1)) }
            jsonPath("$.obstacles") { value(empty<Any>()) }
        }

        review(import, 0, "accept-outlines", """{"numbers": [1]}""").andExpect {
            jsonPath("$.progress.obstaclesSuggested") { value(true) }
        }
        read("/v1/site-imports/$import/suggestion").andExpect {
            jsonPath("$.obstacles[*].place") { value(contains(2)) }
            jsonPath("$.obstacles[0].name") { value("TL132") }
            jsonPath("$.obstacles[0].type") { value("transmission-line") }
            jsonPath("$.obstacles[0].lineVoltage.value") { value(132_000.0) }
            jsonPath("$.obstacles[0].geometry.type") { value("LineString") }
        }
        review(import, 1, "accept-obstacles", """{"places": [2]}""").andExpect {
            jsonPath("$.progress.obstaclesSuggested") { value(false) }
            jsonPath("$.progress.obstaclesChecked") { value(true) }
        }
    }

    @Test
    fun `an outline drawn with 2 lines has no place until it is accepted, and names its lines`() {
        val import = start("$HALF_OUTLINES\n$POND")
        read("/v1/site-imports/$import/suggested-outlines").andExpect {
            jsonPath("$.items[0].joinedFrom") { value(contains(1, 2)) }
            jsonPath("$.items[0].place") { doesNotExist() }
        }

        review(import, 0, "accept-outlines", """{"numbers": [1]}""")

        read("/v1/site-imports/$import/suggested-outlines").andExpect {
            jsonPath("$.items[0].place") { value(4) }
            jsonPath("$.items[0].name") { value("Plot 1") }
            jsonPath("$.items[0].folder") { value(contains("Boundary")) }
            jsonPath("$.items[0].accepted") { value(true) }
        }
        // Its lines meet, so no gap was closed for it.
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[3].joinedFrom") { value(contains(1, 2)) }
            jsonPath("$.shapes[3].closingLength") { doesNotExist() }
        }
        // The plot made of them is drawn from the facts: what was uploaded never changes.
        read("/v1/site-imports/$import/geometry").andExpect {
            jsonPath("$.shapes[*].place") { value(contains(1, 2, 3)) }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.madeGeometry[*].place") { value(contains(4)) }
            jsonPath("$.madeGeometry[0].joined.type") { value("Polygon") }
        }
    }

    @Test
    fun `an outline and a shape are accepted in 1 change, unless the shape lies inside the outline`() {
        val import =
            start(
                "$HALF_OUTLINES\narea Pond1 75.0002,25.0002 75.0004,25.0002 75.0004,25.0004 75.0002,25.0002\n" +
                    "area Other 75.02,25 75.024,25 75.024,25.004 75.02,25.004 75.02,25",
            )
        read("/v1/site-imports/$import/suggested-outlines").andExpect {
            // Shape 2 is a line with 2 corners, which cannot be a plot.
            jsonPath("$.items[0].inside") { value(contains(1, 3)) }
            jsonPath("$.items[1].inside") { doesNotExist() }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[2].namedType") { value("water-body") }
            jsonPath("$.shapes[3].namedType") { doesNotExist() }
        }

        val noLand = listOf("""{"numbers": []}""", """{"numbers": [], "places": []}""")
        for (refused in noLand + """{"numbers": [1], "places": [3]}""") {
            mvc.post("/v1/site-imports/$import/accept-outlines") { change(refused, 0) }.andExpect {
                status { isUnprocessableContent() }
                match(contract.responseMatches())
            }
        }
        review(import, 0, "accept-outlines", """{"numbers": [1], "places": [4]}""")

        read("/v1/site-imports/$import/suggested-outlines").andExpect {
            jsonPath("$.items[*].accepted") { value(contains(true, true)) }
        }
    }

    @Test
    fun `the plot that was chosen by hand is the only one that stays chosen`() {
        val import = start("$SQUARE\narea Other 75.02,25 75.024,25 75.024,25.004 75.02,25.004 75.02,25")
        read("/v1/site-imports/$import/suggestion").andExpect { jsonPath("$.chosen") { value(contains(1, 2)) } }

        review(import, 0, "mark", """{"selection": {"places": [2]}, "mark": "plot"}""")

        read("/v1/site-imports/$import/suggestion").andExpect {
            jsonPath("$.outlines") { value(contains(1, 2)) }
            jsonPath("$.chosen") { value(contains(2)) }
        }
    }

    private fun refusedAsTooMuch(
        import: String,
        version: Long,
        choice: String,
        body: String,
    ) = mvc.post("/v1/site-imports/$import/$choice") { change(body, version) }.andExpect {
        status { isUnprocessableContent() }
        match(contract.responseMatches())
        jsonPath("$.type") { value("urn:solarlayout:problem:too-much-land") }
        jsonPath("$.tooMuchLand.area.value") { value(greaterThan(100_000_000.0)) }
        jsonPath("$.tooMuchLand.limit.value") { value(100_000_000.0) }
    }

    @Test
    fun `each way to choose plots refuses too much land with both figures, and the draft stays (Q117)`() {
        val import = start("$HUGE\npoint p 75,25\npoint q 76,25\npoint r 76,26")

        refusedAsTooMuch(import, 0, "accept-outlines", """{"numbers": [1]}""")
        refusedAsTooMuch(import, 0, "mark", """{"selection": {"places": [1]}, "mark": "plot"}""")
        refusedAsTooMuch(import, 0, "join-points", """{"selection": {"places": [2, 3, 4]}}""")

        read("/v1/site-imports/$import").andExpect {
            jsonPath("$.canUndo") { value(false) }
            jsonPath("$.areaOfPlots") { doesNotExist() }
        }
    }

    @Test
    fun `ticked plots with too much land are told before they are chosen, and nothing changes`() {
        val import = start("$HUGE\n$SQUARE\npoint p 75,25")
        val tooMuch = { ticked: String ->
            mvc.post("/v1/site-imports/$import/check-land") { change(ticked, 0) }.andExpect {
                status { isOk() }
                match(contract.matches())
            }
        }

        for (ticked in listOf(
            """{"numbers": [1]}""",
            """{"places": [1, 3]}""",
            """{"numbers": [1], "places": [3]}""",
        )) {
            tooMuch(ticked).andExpect {
                jsonPath("$.tooMuchLand.area.value") { value(greaterThan(100_000_000.0)) }
                jsonPath("$.tooMuchLand.limit.value") { value(100_000_000.0) }
            }
        }
        tooMuch("""{"places": [2, 3]}""").andExpect { jsonPath("$.tooMuchLand") { doesNotExist() } }
        mvc.post("/v1/site-imports/$import/check-land") { change("{}", 0) }.andExpect {
            status { isUnprocessableContent() }
        }
        read("/v1/site-imports/$import").andExpect { jsonPath("$.version") { value(0) } }
    }

    @Test
    fun `a corrected file with too much land starts, and is not saved until some is left out (A152)`() {
        val plot = confirmedPlot()
        val smaller = "area a 75,25 75.008,25 75.008,25.01 75,25.01 75,25"
        // It has a strip of the plot, so the user may choose it for the plot.
        val import = start("$smaller\narea new 75.009,25 76,25 76,26 75.009,26 75.009,25")
        read("/v1/site-imports/$import").andExpect {
            jsonPath("$.readiness.blockers[*].kind") { value(contains("too-much-land")) }
            jsonPath("$.readiness.blockers[0].count") { value(1) }
            jsonPath("$.readiness.blockers[0].tooMuchLand.limit.value") { value(100_000_000.0) }
        }
        mvc.post("/v1/site-imports/$import/confirm") { change(null, 0) }.andExpect {
            status { isConflict() }
            match(contract.responseMatches())
            jsonPath("$.problems[0].tooMuchLand.area.value") { value(greaterThan(100_000_000.0)) }
        }

        review(import, 0, "mark", """{"selection": {"places": [2]}, "mark": "left-out"}""")
        read("/v1/site-imports/$import").andExpect {
            jsonPath("$.readiness.blockers") { value(empty<Any>()) }
        }
        // The large area cannot become the plot by another way either.
        refusedAsTooMuch(import, 1, "shapes/2/confirm-match", """{"id": "$plot"}""")
    }

    @Test
    fun `an undone change comes back, and the import says what is done and what is left`() {
        val import = start("$SQUARE\n$POND")
        read("/v1/site-imports/$import").andExpect {
            jsonPath("$.canUndo") { value(false) }
            jsonPath("$.areaOfPlots") { doesNotExist() }
        }
        review(import, 0, "accept-outlines", """{"numbers": [1]}""")
        review(import, 1, "check-obstacles").andExpect {
            jsonPath("$.areaOfPlots.value") { value(greaterThan(0.0)) }
            jsonPath("$.progress.obstaclesChecked") { value(true) }
            jsonPath("$.progress.readyToConfirm") { value(true) }
        }

        review(import, 2, "undo").andExpect {
            jsonPath("$.progress.obstaclesChecked") { value(false) }
            jsonPath("$.canRedo") { value(true) }
        }
        review(import, 3, "redo").andExpect {
            jsonPath("$.progress.obstaclesChecked") { value(true) }
            jsonPath("$.canRedo") { value(false) }
        }
    }

    @ParameterizedTest
    @ValueSource(strings = ["undo", "redo"])
    fun `a draft without a change has nothing to undo or redo`(action: String) {
        val import = start(SQUARE)

        mvc
            .post("/v1/site-imports/$import/$action") {
                with(signedIn(member))
                header("If-Match", "\"0\"")
            }.andExpect {
                status { isConflict() }
                match(contract.responseMatches())
                jsonPath("$.type") { value("urn:solarlayout:problem:nothing-to-$action") }
            }
    }

    @Test
    fun `the shapes in a map area are listed, and marking says how many it passed over`() {
        val import = start("$SQUARE\n$LINE\npoint p 75.005,25.005\npoint q 76,25")
        val area = "west=74.99&south=24.99&east=75.02&north=25.02"
        read("/v1/site-imports/$import/shapes-in-map-area?$area").andExpect {
            jsonPath("$.places") { value(contains(1, 2, 3)) }
        }

        val selection = """{"mapArea": {"west": 74.99, "south": 24.99, "east": 75.02, "north": 25.02}}"""
        review(import, 0, "mark", """{"selection": $selection, "mark": "plot"}""").andExpect {
            jsonPath("$.passedOver[*].cause") { value(contains("point-not-plot", "too-few-corners")) }
            jsonPath("$.passedOver[*].count") { value(contains(1, 1)) }
        }

        // A mark that no selected shape can take says why, and nothing else.
        val point = """{"selection": {"places": [3]}, "mark": "obstacle", "type": "water-body"}"""
        mvc.post("/v1/site-imports/$import/mark") { change(point, 1) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.responseMatches())
            jsonPath("$.passedOver[*].cause") { value(contains("not-that-type")) }
        }

        // Shape 2 is left out, and the map hides it: the list and the change agree.
        review(import, 1, "mark", """{"selection": {"places": [2]}, "mark": "left-out"}""")
        read("/v1/site-imports/$import/shapes-in-map-area?$area&leftOut=false").andExpect {
            jsonPath("$.places") { value(contains(1, 3)) }
        }
        val shown = selection.replace("}}", """, "leftOut": false}}""")
        review(import, 2, "mark", """{"selection": $shown, "mark": "obstacle"}""")
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[?(@.mark == 'obstacle')].place") { value(contains(1, 3)) }
        }

        val upsideDown = "west=74.99&south=25.02&east=75.02&north=24.99"
        mvc
            .get("/v1/site-imports/$import/shapes-in-map-area?$upsideDown") { with(signedIn(reader)) }
            .andExpect {
                status { isUnprocessableContent() }
                match(contract.responseMatches())
                jsonPath("$.errors[0].field") { value("south") }
            }
    }
}
