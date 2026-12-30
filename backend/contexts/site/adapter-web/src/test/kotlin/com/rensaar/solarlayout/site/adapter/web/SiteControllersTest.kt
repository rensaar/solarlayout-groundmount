package com.rensaar.solarlayout.site.adapter.web

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.application.fakes.ids
import com.rensaar.solarlayout.site.application.FakeLandFileReader
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.ObstacleId
import io.kotest.matchers.doubles.shouldBeGreaterThan
import io.kotest.matchers.doubles.shouldBeLessThan
import io.kotest.matchers.shouldBe
import org.hamcrest.Matchers.closeTo
import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.empty
import org.hamcrest.Matchers.everyItem
import org.hamcrest.Matchers.greaterThan
import org.hamcrest.Matchers.startsWith
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post

/** The site endpoints: each exchange matches the contract, and each failure becomes its problem. */
class SiteControllersTest : SiteWebTest() {
    @Test
    fun `an uploaded file becomes a draft with its address, ETag and source`() {
        val key = upload("$SQUARE\n$LINE\npoint p 75,25")
        val body =
            """{"file": {"key": "$key", "fileName": "land.kml", "surveyDate": "2026-11-30",
                "accuracy": {"value": 0.5, "unit": "m"}}}"""

        mvc.post("/v1/projects/$project/site-imports") { json(body) }.andExpect {
            status { isCreated() }
            match(contract.matches())
            header { string("ETag", "\"0\"") }
            header { string("Location", startsWith("/v1/site-imports/simp_")) }
            jsonPath("$.source.accuracy.value") { value(0.5) }
            jsonPath("$.source.file.type") { value("kml") }
            jsonPath("$.source.file.key") { doesNotExist() }
            jsonPath("$.changes") { doesNotExist() }
        }
    }

    @Test
    fun `a review ends in a site, whose revision gives its land`() {
        val import = start("$SQUARE\n$LINE")
        review(import, 0, "mark", """{"selection": {"places": [1]}, "mark": "plot"}""")
        review(import, 1, "mark", """{"selection": {"places": [2]}, "mark": "obstacle"}""").andExpect {
            header { string("ETag", "\"2\"") }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[0].blockers") { value(empty<String>()) }
            jsonPath("$.shapes[0].measuredPerimeter.value") { isNumber() }
            jsonPath("$.shapes[1].blockers") { value(contains("no-type")) }
            jsonPath("$.shapes[1].measuredLength.value") { isNumber() }
            jsonPath("$.shapes[1].factsTaken[?(@.type == 'road')].facts[*]") { value(contains("width")) }
        }
        val facts = """{"name": "Line", "obstacle": {"type": "transmission-line"}}"""
        review(import, 2, "shapes/2/describe", facts).andExpect { jsonPath("$.linesToCheck") { value(contains(2)) } }

        val own = """{"name": "Line", "obstacle": {"type": "transmission-line"}, "setback": $OWN_SETBACK}"""
        review(import, 3, "shapes/2/describe", own)

        val site = body(review(import, 4, "confirm").andExpect { header { string("ETag", "\"0\"") } })

        val id = JsonPath.read<String>(site, "$.id")
        read("/v1/projects/$project/site").andExpect {
            header { string("ETag", "\"0\"") }
            jsonPath("$.currentRevision.number") { value(1) }
            jsonPath("$.currentRevision.timeZone") { value("Asia/Kolkata") }
        }
        read("/v1/sites/$id/revisions/1").andExpect {
            jsonPath("$.plots[0].geometry.type") { value("Polygon") }
            jsonPath("$.plots[0].area.value") { value(closeTo(1_118_208.8, 100.0)) }
            jsonPath("$.plots[0].area.unit") { value("m2") }
            jsonPath("$.plots[0].perimeter.value") { value(closeTo(4_234.4, 0.5)) }
            jsonPath("$.plots[0].perimeter.unit") { value("m") }
            jsonPath("$.plots[0].geometry.coordinates[0].length()") { value(5) }
            jsonPath("$.obstacles[0].type") { value("transmission-line") }
            jsonPath("$.obstacles[0].lineVoltage") { doesNotExist() }
            jsonPath("$.obstacles[0].voltageToCheck") { value("not-known") }
            jsonPath("$.obstacles[0].assumedVoltage.value") { value(132_000.0) }
            jsonPath("$.obstacles[0].setback.from") { value("own") }
            jsonPath("$.obstacles[0].setback.distance.value") { value(20.0) }
            jsonPath("$.obstacles[0].setback.withoutOwn.value") { value(13.5) }
            jsonPath("$.obstacles[0].geometry.type") { value("LineString") }
            jsonPath("$.obstacles[0].length.value") { isNumber() }
            jsonPath("$.obstacles[0].area") { doesNotExist() }
        }
        read("/v1/sites/$id/revisions").andExpect { jsonPath("$.items[*].number") { value(contains(1)) } }
        read("/v1/sites/$id/revisions/1/original-file").andExpect { jsonPath("$.fileName") { value("land.kml") } }
        read("/v1/projects/$project/site-imports").andExpect {
            jsonPath("$.items[0].state") { value("confirmed") }
        }
    }

    @Test
    fun `a corrected file shows what it changes, and the user can choose another shape for the plot`() {
        val plot = confirmedPlot()
        val import = start("$CORRECTED_SQUARE\narea n 75,25.0095 75.01,25.0095 75.01,25.02 75,25.02 75,25.0095")

        read("/v1/site-imports/$import").andExpect {
            jsonPath("$.startedFrom") { value(1) }
            jsonPath("$.changes.corrected") { value(1) }
            jsonPath("$.changes.added") { value(1) }
            jsonPath("$.differentLand") { value(false) }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[0].match.id") { value(plot) }
            jsonPath("$.shapes[0].match.overlap") { value(closeTo(0.9, 0.001)) }
        }
        // The other area has a strip of the plot, so it may be it too.
        read("/v1/site-imports/$import/match-candidates/$plot").andExpect {
            jsonPath("$.id") { value(plot) }
            jsonPath("$.items[*].place") { value(contains(1, 2)) }
            jsonPath("$.items[0].overlap") { value(closeTo(0.9, 0.001)) }
            jsonPath("$.items[1].overlap") { value(closeTo(0.05, 0.001)) }
        }
        review(import, 0, "shapes/2/confirm-match", """{"id": "$plot"}""")
        review(import, 1, "shapes/1/confirm-match", """{"id": "$plot"}""")

        read("/v1/site-imports/$import/changes").andExpect {
            jsonPath("$.version") { value(2) }
            jsonPath("$.items[0].id") { value(plot) }
            jsonPath("$.items[0].areaBefore.value") { isNumber() }
            jsonPath("$.items[0].areaAfter.unit") { value("m2") }
            jsonPath("$.items[0].corrected[*]") { value(contains("shape")) }
            jsonPath("$.items[1].kind") { value("added") }
            jsonPath("$.items[1].place") { value(2) }
        }
    }

    @Test
    fun `a match with a line gives how far it lies, and so does each line to choose instead`() {
        val first = start("$SQUARE\n$LINE")
        review(first, 0, "mark", """{"selection": {"places": [1]}, "mark": "plot"}""")
        review(first, 1, "mark", """{"selection": {"places": [2]}, "mark": "obstacle"}""")
        val road = """{"name": "Road", "obstacle": {"type": "road"}}"""
        review(first, 2, "shapes/2/describe", road)
        val site = JsonPath.read<String>(body(review(first, 3, "confirm")), "$.id")
        val line = JsonPath.read<String>(body(read("/v1/sites/$site/revisions/1")), "$.obstacles[0].id")

        // About 2.2 m north of the road.
        val import = start("$SQUARE\nline l 75,25.00502 75.01,25.00502")

        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[1].match.id") { value(line) }
            jsonPath("$.shapes[1].match.distance.value") { value(closeTo(2.2, 0.05)) }
            jsonPath("$.shapes[1].match.overlap") { doesNotExist() }
            jsonPath("$.shapes[0].match.overlap") { value(closeTo(1.0, 0.001)) }
            jsonPath("$.shapes[0].match.distance") { doesNotExist() }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[1].match.distance.value") { value(closeTo(2.2, 0.05)) }
            jsonPath("$.shapes[1].name") { value("Road") }
            jsonPath("$.shapes[1].nameInFile") { value("l") }
        }
        read("/v1/site-imports/$import/match-candidates/$line").andExpect {
            jsonPath("$.items[*].place") { value(contains(2)) }
            jsonPath("$.items[0].distance.unit") { value("m") }
            jsonPath("$.items[0].overlap") { doesNotExist() }
        }
    }

    @ParameterizedTest
    @CsvSource("plot_01kc7v2m3n4p5q6r7s8t9v0w1z, 404", "plot_1, 422")
    fun `the shapes to choose are for a plot or obstacle of the revision that the draft started from`(
        id: String,
        status: Int,
    ) {
        confirmedPlot()
        val import = start(CORRECTED_SQUARE)

        mvc.get("/v1/site-imports/$import/match-candidates/$id") { with(signedIn(reader)) }.andExpect {
            status { isEqualTo(status) }
            match(contract.matches())
        }
    }

    @Test
    fun `a match that is refused makes the shape new, and only a match of the revision is accepted`() {
        confirmedPlot()
        val import = start(CORRECTED_SQUARE)

        review(import, 0, "shapes/1/mark-as-new").andExpect {
            jsonPath("$.changes.removed") { value(1) }
            jsonPath("$.changes.added") { value(1) }
            jsonPath("$.readiness.notices[?(@.kind == 'removed')].count") { value(contains(1)) }
        }
        read("/v1/site-imports/$import/changes").andExpect {
            jsonPath("$.items[*].kind") { value(contains("removed", "added")) }
        }
        val unknown = """{"id": "${ObstacleId.next(ids)}"}"""
        mvc.post("/v1/site-imports/$import/shapes/1/confirm-match") { change(unknown, 1) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:no-such-match") }
        }
    }

    @Test
    fun `an edit without a file starts from the current revision, and its shapes are fixed`() {
        confirmedPlot()
        val started = mvc.post("/v1/projects/$project/site-imports") { json(EDIT) }
        started.andExpect {
            status { isCreated() }
            match(contract.matches())
            jsonPath("$.source.editedFrom") { value(1) }
            jsonPath("$.source.file") { doesNotExist() }
            jsonPath("$.changes.unchanged") { value(1) }
        }
        val import = JsonPath.read<String>(body(started), "$.id")

        mvc
            .post("/v1/site-imports/$import/mark") {
                change("""{"selection": {"places": [1]}, "mark": "left-out"}""", 0)
            }.andExpect {
                status { isConflict() }
                match(contract.matches())
                jsonPath("$.type") { value("urn:solarlayout:problem:shapes-are-fixed") }
            }
    }

    @Test
    fun `a second start is a problem that names the change in progress, and the list finds that change`() {
        val discarded = start(SQUARE)
        review(discarded, 0, "discard")
        val draft = start(SQUARE)

        mvc.post("/v1/projects/$project/site-imports") { json(startBody(upload(SQUARE))) }.andExpect {
            status { isConflict() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:change-in-progress") }
            jsonPath("$.importId") { value(draft) }
        }
        read("/v1/projects/$project/site-imports?state=draft").andExpect {
            jsonPath("$.items[*].id") { value(contains(draft)) }
        }
    }

    @Test
    fun `a project without a site has nothing to edit`() {
        mvc.post("/v1/projects/$project/site-imports") { json(EDIT) }.andExpect {
            status { isNotFound() }
            match(contract.matches())
        }
    }

    @ParameterizedTest
    @ValueSource(
        strings = ["{}", """{"fromCurrentRevision": true, "file": {"key": "tenants/a", "fileName": "land.kml"}}"""],
    )
    fun `an import starts from exactly 1 thing`(body: String) {
        mvc.post("/v1/projects/$project/site-imports") { json(body) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.responseMatches())
            jsonPath("$.errors[0].field") { value("file") }
        }
    }

    @Test
    fun `the preview gives the land that is left as polygons`() {
        confirmedPlot()
        val site = JsonPath.read<String>(body(read("/v1/projects/$project/site")), "$.id")

        val preview = body(read("/v1/sites/$site/revisions/1/buildable-area-preview"))

        val whole = body(read("/v1/sites/$site/revisions/1"))
        val area = JsonPath.read<Double>(preview, "$.area.value")
        area shouldBeGreaterThan 0.0
        area shouldBeLessThan JsonPath.read<Double>(whole, "$.area.value")
        JsonPath.read<String>(preview, "$.shapes[0].type") shouldBe "Polygon"
    }

    @Test
    fun `a draft shows the same buildable area before it is saved as its site does after`() {
        val import = start(SQUARE)
        val draft = "/v1/site-imports/$import/buildable-area-preview"
        mvc.get(draft) { with(signedIn(reader)) }.andExpect {
            status { isConflict() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:site-import-not-ready") }
            jsonPath("$.problems[0].kind") { value("no-plot") }
        }
        review(import, 0, "mark", """{"selection": {"places": [1]}, "mark": "plot"}""")
        val before = body(read(draft))
        val site = JsonPath.read<String>(body(review(import, 1, "confirm")), "$.id")

        val after = body(read("/v1/sites/$site/revisions/1/buildable-area-preview"))

        JsonPath.read<Int>(before, "$.version") shouldBe 1
        for (it in listOf("$.area", "$.shapes")) {
            JsonPath.read<Any>(before, it) shouldBe JsonPath.read<Any>(after, it)
        }
    }

    @Test
    fun `the map shows an open boundary as a line, and the parts of 1 that crosses itself`() {
        val import = start("$OPEN_SQUARE\n$BOW_TIE")

        read("/v1/site-imports/$import/geometry").andExpect {
            jsonPath("$.shapes[*].place") { value(contains(1, 2)) }
            jsonPath("$.shapes[0].geometry.type") { value("LineString") }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[0].defects[0].kind") { value("gap") }
            jsonPath("$.shapes[0].defects[0].gapLimit.value") { value(100.0) }
            jsonPath("$.shapes[1].defects[0].loopLimit.value") { value(1.0) }
            jsonPath("$.shapes[*].defects[0].location.type") { value(contains("Point", "Point")) }
            jsonPath("$.madeGeometry[*].place") { value(contains(2)) }
            jsonPath("$.madeGeometry[0].parts.length()") { value(2) }
            jsonPath("$.madeGeometry[0].parts[0].geometry.type") { value("Polygon") }
            jsonPath("$.madeGeometry[0].parts[*].area.value") { value(everyItem(greaterThan(0.0))) }
        }
    }

    @Test
    fun `an other defect gives its reason, and leaves only leaving out (Q56)`() {
        val import = start(FLAT)

        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[0].marks") { value(contains("left-out")) }
            jsonPath("$.shapes[0].notices") { value(contains("unmarked")) }
        }
        mvc
            .post("/v1/site-imports/$import/mark") { change("""{"selection": {"places": [1]}, "mark": "plot"}""", 0) }
            .andExpect {
                status { isUnprocessableContent() }
                match(contract.matches())
            }

        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[0].defects[0].reason") { value("too-few-corners") }
        }
    }

    @Test
    fun `an open defect is resolved, and the repair undone`() {
        val import = start("$OPEN_SQUARE\n$BOW_TIE")

        fun stateIn(place: Int): String =
            JsonPath.read(body(read("/v1/site-imports/$import/facts")), "$.shapes[${place - 1}].defects[0].state")

        review(import, 0, "shapes/1/resolve", """{"closeWithStraightLine": true}""")
        stateIn(1) shouldBe "resolved"
        review(import, 1, "shapes/2/resolve", """{"keepPart": 0}""")
        stateIn(2) shouldBe "resolved"
        review(import, 2, "shapes/1/undo-repair", """{"defect": "gap"}""")
        stateIn(1) shouldBe "open"
    }

    @Test
    fun `points become a plot with a default name`() {
        val import = start("$LINE\npoint p1 75,25\npoint p2 75.01,25\npoint p3 75.01,25.01")

        review(import, 0, "join-points", """{"selection": {"places": [2, 3, 4]}}""").andExpect {
            jsonPath("$.fewestPointsToJoin") { value(3) }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[4].name") { value(names.nameOf(Mark.PLOT, null, 1)) }
            jsonPath("$.shapes[4].joinedFrom") { value(contains(2, 3, 4)) }
            jsonPath("$.shapes[4].closingLength.value") { value(closeTo(1500.0, 10.0)) }
            jsonPath("$.shapes[0].closingLength") { doesNotExist() }
            // Joined points make plots only, and a point is no plot.
            jsonPath("$.shapes[4].marks") { value(contains("plot", "left-out")) }
            jsonPath("$.shapes[1].marks") { value(contains("obstacle", "left-out")) }
            jsonPath("$.shapes[*].joinable") { value(contains(false, true, true, true, false)) }
        }
    }

    @Test
    fun `a file of only points is joined into a plot, which is a notice until the user accepts it (Q29, Q47)`() {
        val import = start("point p1 75,25\npoint p2 75.01,25\npoint p3 75.01,25.01")

        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[3].joinedFrom") { value(contains(1, 2, 3)) }
            jsonPath("$.shapes[3].notices") { value(contains("joined-plot")) }
            jsonPath("$.shapes[0].notices") { value(empty<String>()) }
        }
    }

    @Test
    fun `imports page newest first`() {
        val first = start("$SQUARE\n$LINE\npoint p 75,25")
        review(first, 0, "discard")
        val second = start(SQUARE)

        val newest = body(read("/v1/projects/$project/site-imports?limit=1"))
        val older = body(read(JsonPath.read(newest, "$.next")))

        JsonPath.read<List<String>>(newest, "$.items[*].id") shouldBe listOf(second)
        JsonPath.read<List<String>>(older, "$.items[*].id") shouldBe listOf(first)
    }

    @Test
    fun `a setback is 0 m or more, and the draft gives the setback of each plot and obstacle (Q103)`() {
        val import = start("$SQUARE\n$LINE")
        review(import, 0, "mark", """{"selection": {"places": [2]}, "mark": "obstacle", "type": "road"}""")

        mvc
            .post("/v1/site-imports/$import/shapes/2/describe") {
                change(describedWith("""{"distance": {"value": -1, "unit": "m"}}"""), 1)
            }.andExpect {
                status { isUnprocessableContent() }
                match(contract.matches())
                jsonPath("$.errors[0].field") { value("setback.distance") }
            }
        review(import, 1, "shapes/2/describe", describedWith(OWN_SETBACK))
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[0].setback") { doesNotExist() }
            jsonPath("$.shapes[1].setback.from") { value("own") }
        }
        review(import, 2, "shapes/2/describe", describedWith("{}"))
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[1].setback.from") { value("default") }
            jsonPath("$.shapes[1].setback.distance.value") { value(5.0) }
        }
    }

    @Test
    fun `the plot setback is given to the whole site, and is 1 of the changes of an edit`() {
        confirmedPlot()
        val import = start(SQUARE)

        review(import, 0, "plot-setback", OWN_SETBACK).andExpect {
            header { string("ETag", "\"1\"") }
            jsonPath("$.plotSetback.from") { value("site") }
            jsonPath("$.changes.plotSetback.before.value") { value(5.0) }
            jsonPath("$.changes.plotSetback.after.value") { value(20.0) }
            jsonPath("$.changes.corrected") { value(0) }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[0].setback.from") { value("site") }
            jsonPath("$.shapes[0].setback.distance.value") { value(20.0) }
        }
        review(import, 1, "plot-setback", "{}").andExpect {
            jsonPath("$.plotSetback.from") { value("default") }
            jsonPath("$.changes.plotSetback") { doesNotExist() }
        }
    }

    @Test
    fun `a setback larger than any default is to check, for the site and for a shape`() {
        val import = start("$SQUARE\n$LINE")
        val large = """{"distance": {"value": 1020, "unit": "m"}}"""

        review(import, 0, "mark", """{"selection": {"places": [2]}, "mark": "obstacle"}""")
        review(import, 1, "shapes/2/describe", describedWith(large)).andExpect {
            jsonPath("$.plotSetbackToCheck") { value(false) }
        }
        review(import, 2, "plot-setback", large).andExpect {
            jsonPath("$.plotSetbackToCheck") { value(true) }
            jsonPath("$.readiness.notices[?(@.kind == 'setback-to-check')].count") { value(contains(2)) }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[1].notices") { value(contains("setback-to-check")) }
        }
    }

    private fun describedWith(setback: String) =
        """{"name": "Road", "obstacle": {"type": "road"}, "setback": $setback}"""

    @ParameterizedTest
    @CsvSource(
        "mark | {\"selection\": {\"places\": [3]}, \"mark\": \"plot\"} | 422 | cannot-be-that",
        "join-points | {\"selection\": {\"places\": [3]}} | 422 | too-few-points",
        "shapes/1/resolve | {\"closeWithStraightLine\": true} | 422 | no-such-defect",
        "shapes/1/describe | {\"name\": \"A\", \"obstacle\": {\"type\": \"tree\"}} | 422 | not-an-obstacle",
        "accept-outlines | {\"numbers\": [9]} | 422 | no-such-outline",
        "accept-outlines | {\"numbers\": [], \"places\": [3]} | 422 | cannot-be-that",
        "accept-outlines | {\"numbers\": [1], \"places\": [9]} | 422 | validation-failed",
        "accept-obstacles | {\"places\": [2]} | 422 | no-such-suggestion",
        "mark | {\"selection\": {\"places\": [3]}, \"mark\": \"obstacle\", \"type\": \"road\"} | 422 | cannot-be-that",
        "shapes/9/describe | {\"name\": \"A\"} | 404 | not-found",
        delimiter = '|',
    )
    fun `a change that the draft does not allow is a problem`(
        change: String,
        body: String?,
        status: Int,
        code: String,
    ) {
        val import = start("$SQUARE\n$LINE\npoint p 75,25")

        mvc.post("/v1/site-imports/$import/$change") { change(body, 0) }.andExpect {
            status { isEqualTo(status) }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:$code") }
        }
    }

    @Test
    fun `the summary names the blockers that a confirmation refuses with, and a closed draft takes no change`() {
        val import = start("$OPEN_SQUARE\n$LINE")
        review(import, 0, "mark", """{"selection": {"places": [1]}, "mark": "plot"}""")
        review(import, 1, "mark", """{"selection": {"places": [2]}, "mark": "obstacle"}""").andExpect {
            jsonPath("$.import.readiness.blockers[*].kind") { value(contains("open-defect", "no-type")) }
            jsonPath("$.import.readiness.blockers[*].count") { value(contains(1, 1)) }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[0].blockers") { value(contains("open-defect")) }
            jsonPath("$.shapes[1].blockers") { value(contains("no-type")) }
        }

        mvc.post("/v1/site-imports/$import/confirm") { change(null, 2) }.andExpect {
            status { isConflict() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:site-import-not-ready") }
            jsonPath("$.problems[*].kind") { value(contains("open-defect", "no-type")) }
            jsonPath("$.problems[*].count") { value(contains(1, 1)) }
        }
        review(import, 2, "discard").andExpect { jsonPath("$.state") { value("discarded") } }
        mvc.post("/v1/site-imports/$import/discard") { change(null, 3) }.andExpect {
            status { isConflict() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:site-import-closed") }
        }
    }

    @ParameterizedTest
    @CsvSource(
        "nonsense, land-file-unreadable",
        "'', land-file-no-shape",
    )
    fun `a file that gives no draft is 422 with its problem`(
        text: String,
        code: String,
    ) {
        val key = upload(text)

        mvc.post("/v1/projects/$project/site-imports") { json(startBody(key)) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:$code") }
        }
    }

    @ParameterizedTest
    @ValueSource(
        strings = [
            """{}""",
            """{"places": [1], "folder": ["A"]}""",
            """{"places": [9]}""",
            """{"mapArea": {"west": 75, "south": 26, "east": 76, "north": 25}}""",
        ],
    )
    fun `a selection is exactly 1 that can be found, or 422 on its field`(selection: String) {
        val import = start(SQUARE)

        mvc
            .post("/v1/site-imports/$import/mark") { change("""{"selection": $selection, "mark": "plot"}""", 0) }
            .andExpect {
                status { isUnprocessableContent() }
                match(contract.responseMatches())
                jsonPath("$.errors[0].field") { value(startsWith("selection")) }
            }
    }

    @ParameterizedTest
    @CsvSource("0, too-few, 1", "101, too-many, 100")
    fun `a list with too few or too many items is 422 with the limit it breaks, in items`(
        items: Int,
        code: String,
        limit: Int,
    ) {
        val import = start(SQUARE)
        val folder = List(items) { "\"Land\"" }

        mvc
            .post("/v1/site-imports/$import/mark") {
                change("""{"selection": {"folder": $folder}, "mark": "plot"}""", 0)
            }.andExpect {
                status { isUnprocessableContent() }
                match(contract.responseMatches())
                jsonPath("$.errors[0].field") { value("selection.folder") }
                jsonPath("$.errors[0].code") { value(code) }
                jsonPath("$.errors[0].limit") { value(limit) }
            }
    }

    @Test
    fun `a resolution is exactly 1`() {
        val import = start(OPEN_SQUARE)

        mvc
            .post("/v1/site-imports/$import/shapes/1/resolve") {
                change("""{"closeWithStraightLine": true, "keepPart": 0}""", 0)
            }.andExpect {
                status { isUnprocessableContent() }
                match(contract.responseMatches())
            }
    }

    @Test
    fun `an upload over the land file limit is 422 on its size, with the limit in bytes`() {
        mvc.get("/v1/sites/uploads/limits") { with(signedIn(member)) }.andExpect {
            status { isOk() }
            match(contract.matches())
            jsonPath("$.maxSizeBytes") { value(LIMIT.bytes) }
        }
        val body = """{"fileName": "land.kml", "sizeBytes": ${LIMIT.bytes + 1}}"""

        mvc.post("/v1/sites/uploads") { json(body) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.matches())
            jsonPath("$.errors[0].field") { value("sizeBytes") }
            jsonPath("$.errors[0].limit") { value(LIMIT.bytes) }
        }
    }

    @Test
    fun `a file over the land file limit is 422 with the limit in bytes`() {
        val key = upload(FakeLandFileReader.TOO_LARGE)

        mvc.post("/v1/projects/$project/site-imports") { json(startBody(key)) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:land-file-too-large") }
            jsonPath("$.limit") { value(FakeLandFileReader.TOO_LARGE_LIMIT.bytes) }
        }
    }

    @Test
    fun `a removal names the draft that ends with the site, or is a problem (A105)`() {
        confirmedPlot()
        val site = JsonPath.read<String>(body(read("/v1/projects/$project/site")), "$.id")
        val draft = start(CORRECTED_SQUARE)

        mvc.delete("/v1/sites/$site") { change(null, 0) }.andExpect {
            status { isConflict() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:draft-not-named") }
        }
        mvc.delete("/v1/sites/$site?discards=$draft") { change(null, 0) }.andExpect {
            status { isNoContent() }
            match(contract.matches())
        }
        read("/v1/site-imports/$draft").andExpect { jsonPath("$.state") { value("discarded") } }
        mvc.get("/v1/projects/$project/site") { with(signedIn(reader)) }.andExpect {
            status { isNotFound() }
            match(contract.matches())
        }
    }

    @Test
    fun `a reader cannot change a draft, and an old version is refused`() {
        val import = start(SQUARE)

        mvc
            .post("/v1/site-imports/$import/discard") {
                with(signedIn(reader))
                header("If-Match", "\"0\"")
            }.andExpect {
                status { isForbidden() }
                match(contract.matches())
            }
        mvc.post("/v1/site-imports/$import/discard") { change(null, 7) }.andExpect {
            status { isPreconditionFailed() }
            match(contract.matches())
        }
    }
}

private const val OWN_SETBACK = """{"distance": {"value": 20, "unit": "m"}}"""
