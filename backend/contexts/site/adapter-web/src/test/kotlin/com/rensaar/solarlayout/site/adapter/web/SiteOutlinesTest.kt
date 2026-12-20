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

/** The endpoints for suggested outlines, for the shapes inside a plot and for those in a map area. */
class SiteOutlinesTest : SiteWebTest() {
    @Test
    fun `an accepted outline is a plot, with the shapes inside it counted until the rest is left out`() {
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
            jsonPath("$.marked.plots") { value(1) }
            jsonPath("$.shapesInside[0].place") { value(1) }
            jsonPath("$.shapesInside[0].areas") { value(1) }
            jsonPath("$.shapesInside[0].lines") { value(1) }
        }
        read("/v1/site-imports/$import/shapes?insidePlot=1&limit=1").andExpect {
            jsonPath("$.items[*].place") { value(contains(2)) }
            jsonPath("$.next") { value(containsString("insidePlot=1")) }
        }
        read("/v1/site-imports/$import/facts?insidePlot=1").andExpect {
            jsonPath("$.shapes[*].place") { value(contains(2, 3)) }
            // The import gives them for each plot, so no shape repeats it.
            jsonPath("$.shapes[*].notices[*]") { value(empty<String>()) }
        }
    }

    @Test
    fun `the suggested site is accepted in 1 change, with the voltage that a line's name gives`() {
        val import = start("$SQUARE\nline TL132 75.0005,25.001 75.001,25.001\npoint p 75.001,25.0005")
        read("/v1/site-imports/$import/suggestion").andExpect {
            jsonPath("$.outlines") { value(contains(1)) }
            jsonPath("$.obstacles[*].place") { value(contains(2)) }
            jsonPath("$.obstacles[0].name") { value("TL132") }
            jsonPath("$.obstacles[0].type") { value("transmission-line") }
            jsonPath("$.obstacles[0].lineVoltage.value") { value(132_000.0) }
            jsonPath("$.obstacles[0].geometry.type") { value("LineString") }
            jsonPath("$.leftOut") { value(1) }
        }

        review(import, 0, "accept-suggestion").andExpect {
            jsonPath("$.marked.plots") { value(1) }
            jsonPath("$.marked.obstacles") { value(1) }
            jsonPath("$.progress.suggestionOpen") { value(false) }
            jsonPath("$.progress.obstaclesChecked") { value(true) }
        }
    }

    @Test
    fun `a file without land suggests no site to accept`() {
        val import = start(LINE)

        mvc.post("/v1/site-imports/$import/accept-suggestion") { change(null, 0) }.andExpect {
            status { isEqualTo(422) }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:nothing-suggested") }
        }
    }

    @Test
    fun `an outline drawn with 2 lines has no place until it is accepted, and names its lines`() {
        val import = start("$HALF_OUTLINES\n$POND")
        read("/v1/site-imports/$import/suggested-outlines").andExpect {
            jsonPath("$.items[0].joinedFrom") { value(contains(1, 2)) }
            jsonPath("$.items[0].place") { doesNotExist() }
        }

        review(import, 0, "accept-outlines", """{"numbers": [1]}""").andExpect {
            jsonPath("$.shapes.joinedPlots") { value(1) }
        }

        read("/v1/site-imports/$import/suggested-outlines").andExpect {
            jsonPath("$.items[0].place") { value(4) }
            jsonPath("$.items[0].name") { value("Plot 1") }
            jsonPath("$.items[0].folder") { value(contains("Boundary")) }
            jsonPath("$.items[0].accepted") { value(true) }
        }
        // Its lines meet, so no gap was closed for it.
        read("/v1/site-imports/$import/shapes").andExpect {
            jsonPath("$.items[3].joinedFrom") { value(contains(1, 2)) }
            jsonPath("$.items[3].closingLength") { doesNotExist() }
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
    fun `an undone change comes back, and the import says what is done and what is left`() {
        val import = start("$SQUARE\n$POND")
        read("/v1/site-imports/$import").andExpect {
            jsonPath("$.canUndo") { value(false) }
            jsonPath("$.areaOfPlots") { doesNotExist() }
            jsonPath("$.progress.plotsAccepted") { value(0) }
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
            jsonPath("$.passedOver[*].cause") { value(contains("point-not-plot")) }
            jsonPath("$.passedOver[0].count") { value(1) }
        }

        // Shape 2 is left out, and the map hides it: the list and the change agree.
        review(import, 1, "mark", """{"selection": {"places": [2]}, "mark": "left-out"}""")
        read("/v1/site-imports/$import/shapes-in-map-area?$area&leftOut=false").andExpect {
            jsonPath("$.places") { value(contains(1, 3)) }
        }
        val shown = selection.replace("}}", """, "leftOut": false}}""")
        review(import, 2, "mark", """{"selection": $shown, "mark": "obstacle"}""").andExpect {
            jsonPath("$.import.marked.obstacles") { value(2) }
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
