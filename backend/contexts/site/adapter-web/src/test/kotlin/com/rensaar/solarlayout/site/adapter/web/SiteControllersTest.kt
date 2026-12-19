package com.rensaar.solarlayout.site.adapter.web

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.fakes.FakePorts
import com.rensaar.solarlayout.application.fakes.FakeStorage
import com.rensaar.solarlayout.application.fakes.actor
import com.rensaar.solarlayout.application.fakes.ids
import com.rensaar.solarlayout.application.fakes.tickingClock
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.site.application.FakeLandFileReader
import com.rensaar.solarlayout.site.application.FakeSiteImports
import com.rensaar.solarlayout.site.application.FakeSites
import com.rensaar.solarlayout.site.application.GetLandFileLimits
import com.rensaar.solarlayout.site.application.LandFileLimit
import com.rensaar.solarlayout.site.application.LandFiles
import com.rensaar.solarlayout.site.application.SiteRules
import com.rensaar.solarlayout.site.application.SiteStores
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.site.application.StartLandFileUpload
import com.rensaar.solarlayout.site.application.fakeSetbacks
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.ObstacleId
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.testing.ApiContract
import com.rensaar.solarlayout.web.ApiJson
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.GenericProblems
import com.rensaar.solarlayout.web.InputProblemsAdvice
import com.rensaar.solarlayout.web.ProblemDetailsAdvice
import com.rensaar.solarlayout.web.ProblemFactory
import io.kotest.matchers.doubles.shouldBeGreaterThan
import io.kotest.matchers.doubles.shouldBeLessThan
import io.kotest.matchers.shouldBe
import org.hamcrest.Matchers.closeTo
import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.empty
import org.hamcrest.Matchers.everyItem
import org.hamcrest.Matchers.greaterThan
import org.hamcrest.Matchers.startsWith
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.request.RequestPostProcessor
import java.time.ZoneId

/**
 * The site endpoints with the real use cases over in-memory sites and
 * storage: each exchange matches the contract, and each failure becomes its
 * problem.
 */
@WebMvcTest(
    LandUploadsController::class,
    SiteImportsController::class,
    SiteReviewController::class,
    SitesController::class,
)
@Import(
    SiteProblemsAdvice::class,
    BlockerConverter::class,
    NoticeConverter::class,
    ImportStateConverter::class,
    SiteProblems::class,
    CatalogNames::class,
    ProblemDetailsAdvice::class,
    InputProblemsAdvice::class,
    ProblemFactory::class,
    GenericProblems::class,
    ApiJson::class,
)
class SiteControllersTest {
    @Autowired private lateinit var mvc: MockMvc

    @Autowired private lateinit var imports: FakeSiteImports

    @Autowired private lateinit var sites: FakeSites

    @Autowired private lateinit var storage: FakeStorage

    private val contract = ApiContract("site")

    // The fakes stand in for Hibernate's tenant filter: each test sees its member's tenant.
    @BeforeEach
    fun forgetSites() {
        imports.rows.clear()
        sites.rows.clear()
        sites.revisions.clear()
        imports.tenant = member.tenantId
        sites.tenant = member.tenantId
    }

    @Test
    fun `an uploaded file becomes a draft with its address, ETag, counts and source`() {
        val key = upload("$SQUARE\n$LINE\npoint p 75,25")
        val body =
            """{"file": {"key": "$key", "fileName": "land.kml", "surveyDate": "2026-11-30",
                "accuracy": {"value": 0.5, "unit": "m"}}}"""

        mvc.post("/v1/projects/$project/site-imports") { json(body) }.andExpect {
            status { isCreated() }
            match(contract.matches())
            header { string("ETag", "\"0\"") }
            header { string("Location", startsWith("/v1/site-imports/simp_")) }
            jsonPath("$.shapes.points") { value(1) }
            jsonPath("$.shapes.lines") { value(1) }
            jsonPath("$.shapes.areas") { value(1) }
            jsonPath("$.marked.leftOut") { value(3) }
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
        review(import, 1, "mark", """{"selection": {"nameStart": "l"}, "mark": "obstacle"}""").andExpect {
            header { string("ETag", "\"2\"") }
            jsonPath("$.marked.plots") { value(1) }
        }
        read("/v1/site-imports/$import/shapes").andExpect {
            jsonPath("$.items[0].blockers") { value(empty<String>()) }
            jsonPath("$.items[0].measuredPerimeter.value") { isNumber() }
            jsonPath("$.items[1].blockers") { value(contains("no-type", "no-height")) }
            jsonPath("$.items[1].measuredLength.value") { isNumber() }
            jsonPath("$.items[1].factsTaken[?(@.type == 'road')].facts[*]") { value(contains("width")) }
        }
        val facts = """{"name": "Line", "obstacle": {"type": "transmission-line",
            "height": {"value": 30.0, "unit": "m"}}}"""
        review(import, 2, "shapes/2/describe", facts).andExpect { jsonPath("$.linesToCheck") { value(contains(2)) } }

        val site = body(review(import, 3, "confirm").andExpect { header { string("ETag", "\"0\"") } })

        val id = JsonPath.read<String>(site, "$.id")
        read("/v1/projects/$project/site").andExpect {
            header { string("ETag", "\"0\"") }
            jsonPath("$.currentRevision.number") { value(1) }
            jsonPath("$.currentRevision.timeZone") { value("Asia/Kolkata") }
        }
        read("/v1/sites/$id/revisions/1").andExpect {
            jsonPath("$.plots[0].geometry.type") { value("Polygon") }
            jsonPath("$.plots[0].geometry.coordinates[0].length()") { value(5) }
            jsonPath("$.obstacles[0].type") { value("transmission-line") }
            jsonPath("$.obstacles[0].lineVoltage") { doesNotExist() }
            jsonPath("$.obstacles[0].voltageToCheck") { value("not-known") }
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
    fun `a corrected file shows what it changes, and a confirmed match keeps the plot's ID`() {
        val plot = confirmedPlot()
        val import = start("$CORRECTED_SQUARE\narea n 76,25 76.01,25 76.01,25.01 76,25")

        read("/v1/site-imports/$import").andExpect {
            jsonPath("$.startedFrom") { value(1) }
            jsonPath("$.changes.corrected") { value(1) }
            jsonPath("$.changes.added") { value(0) }
        }
        read("/v1/site-imports/$import/shapes").andExpect {
            jsonPath("$.items[0].match.id") { value(plot) }
            jsonPath("$.items[0].match.state") { value("proposed") }
            jsonPath("$.items[0].match.overlap") { value(closeTo(0.9, 0.001)) }
        }
        // The other area lies apart from the plot, so only the corrected 1 may be it.
        read("/v1/site-imports/$import/match-candidates/$plot").andExpect {
            jsonPath("$.id") { value(plot) }
            jsonPath("$.items[*].place") { value(contains(1)) }
            jsonPath("$.items[0].overlap") { value(closeTo(0.9, 0.001)) }
            jsonPath("$.notCandidates[0].place") { value(2) }
            jsonPath("$.notCandidates[0].cause") { value("no-overlap") }
        }
        review(import, 0, "shapes/2/confirm-match", """{"id": "$plot"}""")
        review(import, 1, "shapes/1/confirm-match", """{"id": "$plot"}""")
        review(import, 2, "mark", """{"selection": {"places": [2]}, "mark": "plot"}""")

        val first = body(read("/v1/site-imports/$import/changes?limit=1"))
        JsonPath.read<String>(first, "$.items[0].id") shouldBe plot
        JsonPath.read<List<String>>(first, "$.items[0].corrected") shouldBe listOf("shape")
        read(JsonPath.read(first, "$.next")).andExpect {
            jsonPath("$.items[0].kind") { value("added") }
            jsonPath("$.items[0].place") { value(2) }
            jsonPath("$.next") { doesNotExist() }
        }
        read("/v1/site-imports/$import/map").andExpect {
            jsonPath("$.features[0].properties.match.state") { value("confirmed") }
        }
    }

    @Test
    fun `a match with a line gives how far it lies, and so does each line to choose instead`() {
        val first = start("$SQUARE\n$LINE")
        review(first, 0, "mark", """{"selection": {"places": [1]}, "mark": "plot"}""")
        review(first, 1, "mark", """{"selection": {"places": [2]}, "mark": "obstacle"}""")
        val road = """{"name": "Road", "obstacle": {"type": "road", "height": {"value": 0, "unit": "m"}}}"""
        review(first, 2, "shapes/2/describe", road)
        val site = JsonPath.read<String>(body(review(first, 3, "confirm")), "$.id")
        val line = JsonPath.read<String>(body(read("/v1/sites/$site/revisions/1")), "$.obstacles[0].id")

        // About 2.2 m north of the road.
        val import = start("$SQUARE\nline l 75,25.00502 75.01,25.00502")

        read("/v1/site-imports/$import/shapes").andExpect {
            jsonPath("$.items[1].match.id") { value(line) }
            jsonPath("$.items[1].match.distance.value") { value(closeTo(2.2, 0.05)) }
            jsonPath("$.items[1].match.overlap") { doesNotExist() }
            jsonPath("$.items[0].match.overlap") { value(closeTo(1.0, 0.001)) }
            jsonPath("$.items[0].match.distance") { doesNotExist() }
        }
        read("/v1/site-imports/$import/map").andExpect {
            jsonPath("$.features[1].properties.match.distance.value") { value(closeTo(2.2, 0.05)) }
        }
        read("/v1/site-imports/$import/match-candidates/$line").andExpect {
            jsonPath("$.items[*].place") { value(contains(2)) }
            jsonPath("$.items[0].distance.unit") { value("m") }
            jsonPath("$.items[0].overlap") { doesNotExist() }
            jsonPath("$.notCandidates[0].place") { value(1) }
            jsonPath("$.notCandidates[0].cause") { value("kind") }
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
    fun `a split plot names its piece that is not marked, until the user marks it`() {
        val plot = confirmedPlot()
        val import = start(SPLIT_SQUARE)

        read("/v1/site-imports/$import").andExpect {
            jsonPath("$.splitPlots[0].id") { value(plot) }
            jsonPath("$.splitPlots[0].unmarked") { value(contains(2)) }
        }
        review(import, 0, "mark", """{"selection": {"places": [2]}, "mark": "plot"}""").andExpect {
            jsonPath("$.splitPlots.length()") { value(0) }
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
        read("/v1/site-imports/$import/changes?kind=removed").andExpect {
            jsonPath("$.items.length()") { value(1) }
            jsonPath("$.items[0].kind") { value("removed") }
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
    fun `the map shows an open boundary as a line, and the parts of 1 that crosses itself`() {
        val import = start("$OPEN_SQUARE\n$BOW_TIE")

        read("/v1/site-imports/$import/map").andExpect {
            header { string("Content-Type", startsWith("application/geo+json")) }
            jsonPath("$.features[0].geometry.type") { value("LineString") }
            jsonPath("$.features[0].properties.defects[0].kind") { value("gap") }
            jsonPath("$.features[0].properties.defects[0].gapLimit.value") { value(100.0) }
            jsonPath("$.features[1].id") { value(2) }
            jsonPath("$.features[1].properties.defects[0].loopLimit.value") { value(1.0) }
            jsonPath("$.features[1].properties.parts.length()") { value(2) }
            jsonPath("$.features[1].properties.parts[0].geometry.type") { value("Polygon") }
            jsonPath("$.features[1].properties.parts[*].area.value") { value(everyItem(greaterThan(0.0))) }
        }
    }

    @Test
    fun `an other defect gives its reason, on the summary and on the map, and leaves only leaving out (Q56)`() {
        val import = start(FLAT)

        read("/v1/site-imports/$import/shapes").andExpect {
            jsonPath("$.items[0].marks") { value(contains("left-out")) }
            jsonPath("$.items[0].notices") { value(contains("unmarked")) }
        }
        mvc
            .post("/v1/site-imports/$import/mark") { change("""{"selection": {"places": [1]}, "mark": "plot"}""", 0) }
            .andExpect {
                status { isUnprocessableContent() }
                match(contract.matches())
            }

        read("/v1/site-imports/$import").andExpect {
            jsonPath("$.defects[0].kind") { value("other") }
            jsonPath("$.defects[0].reason") { value("too-few-corners") }
        }
        read("/v1/site-imports/$import/map").andExpect {
            jsonPath("$.features[0].properties.defects[0].reason") { value("too-few-corners") }
        }
    }

    @Test
    fun `an open defect is resolved, and the repair undone`() {
        val import = start("$OPEN_SQUARE\n$BOW_TIE")

        review(import, 0, "shapes/1/resolve", """{"closeWithStraightLine": true}""").andExpect {
            jsonPath("$.defects[?(@.place == 1)].state") { value(contains("resolved")) }
        }
        review(import, 1, "shapes/2/resolve", """{"keepPart": 0}""").andExpect {
            jsonPath("$.defects[?(@.place == 2)].state") { value(contains("resolved")) }
        }
        review(import, 2, "shapes/1/undo-repair", """{"defect": "gap"}""").andExpect {
            jsonPath("$.defects[?(@.place == 1)].state") { value(contains("open")) }
        }
    }

    @Test
    fun `points become a plot with a default name`() {
        val import = start("$LINE\npoint p1 75,25\npoint p2 75.01,25\npoint p3 75.01,25.01")

        review(import, 0, "join-points", """{"selection": {"nameStart": "p"}}""").andExpect {
            jsonPath("$.shapes.joinedPlots") { value(1) }
            jsonPath("$.shapes.areas") { value(0) }
            jsonPath("$.fewestPointsToJoin") { value(3) }
        }
        read("/v1/site-imports/$import/shapes").andExpect {
            jsonPath("$.items[4].name") { value(names.nameOf(Mark.PLOT, 1)) }
            jsonPath("$.items[4].joinedFrom") { value(contains(2, 3, 4)) }
            jsonPath("$.items[4].closingLength.value") { value(closeTo(1500.0, 10.0)) }
            jsonPath("$.items[0].closingLength") { doesNotExist() }
            // Joined points make plots only, and a point is no plot.
            jsonPath("$.items[4].marks") { value(contains("plot", "left-out")) }
            jsonPath("$.items[1].marks") { value(contains("obstacle", "left-out")) }
            jsonPath("$.items[*].joinable") { value(contains(false, true, true, true, false)) }
        }
    }

    @Test
    fun `a file of only points is joined into a plot, which is a notice until the user accepts it (Q29, Q47)`() {
        val import = start("point p1 75,25\npoint p2 75.01,25\npoint p3 75.01,25.01")

        read("/v1/site-imports/$import/shapes").andExpect {
            jsonPath("$.items[3].joinedFrom") { value(contains(1, 2, 3)) }
            jsonPath("$.items[3].notices") { value(contains("joined-plot")) }
            jsonPath("$.items[0].notices") { value(contains("unmarked")) }
        }
    }

    @Test
    fun `shapes page in the file's order, and imports newest first`() {
        val first = start("$SQUARE\n$LINE\npoint p 75,25")
        review(first, 0, "discard")
        val second = start(SQUARE)

        val shapes = body(read("/v1/site-imports/$first/shapes?limit=2"))
        val rest = body(read(JsonPath.read(shapes, "$.next")))
        val newest = body(read("/v1/projects/$project/site-imports?limit=1"))
        val older = body(read(JsonPath.read(newest, "$.next")))

        JsonPath.read<List<Int>>(shapes, "$.items[*].place") shouldBe listOf(1, 2)
        JsonPath.read<List<Int>>(rest, "$.items[*].place") shouldBe listOf(3)
        JsonPath.read<List<String>>(newest, "$.items[*].id") shouldBe listOf(second)
        JsonPath.read<List<String>>(older, "$.items[*].id") shouldBe listOf(first)
    }

    @ParameterizedTest
    @CsvSource(
        "mark | {\"selection\": {\"places\": [3]}, \"mark\": \"plot\"} | 422 | cannot-be-that",
        "join-points | {\"selection\": {\"places\": [3]}} | 422 | too-few-points",
        "shapes/1/resolve | {\"closeWithStraightLine\": true} | 422 | no-such-defect",
        "shapes/1/describe | {\"name\": \"A\", \"obstacle\": {\"type\": \"tree\"}} | 422 | not-an-obstacle",
        "shapes/9/describe | {\"name\": \"A\"} | 404 | not-found",
        delimiter = '|',
    )
    fun `a change that the draft does not allow is a problem`(
        change: String,
        body: String,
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
            jsonPath("$.readiness.blockers[*].kind") { value(contains("open-defect", "no-type", "no-height")) }
            jsonPath("$.readiness.blockers[*].count") { value(contains(1, 1, 1)) }
        }
        // The shapes behind a blocker come from the list and the map, filtered by its kind.
        read("/v1/site-imports/$import/shapes?blocker=no-type").andExpect {
            jsonPath("$.items[*].place") { value(contains(2)) }
        }
        read("/v1/site-imports/$import/map?blocker=open-defect").andExpect {
            jsonPath("$.features[*].properties.place") { value(contains(1)) }
        }

        mvc.post("/v1/site-imports/$import/confirm") { change(null, 2) }.andExpect {
            status { isConflict() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:site-import-not-ready") }
            jsonPath("$.problems[*].kind") { value(contains("open-defect", "no-type", "no-height")) }
            jsonPath("$.problems[*].count") { value(contains(1, 1, 1)) }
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
            """{"places": [1], "nameStart": "a"}""",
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

    @Test
    fun `a resolution is exactly 1, and a cursor is 1 that the list gave`() {
        val import = start(OPEN_SQUARE)

        mvc
            .post("/v1/site-imports/$import/shapes/1/resolve") {
                change("""{"closeWithStraightLine": true, "keepPart": 0}""", 0)
            }.andExpect {
                status { isUnprocessableContent() }
                match(contract.responseMatches())
            }
        mvc
            .get("/v1/site-imports/$import/shapes?cursor=AZr0AAAAcACAAAAAAAAAAA") { with(signedIn(reader)) }
            .andExpect {
                status { isUnprocessableContent() }
                match(contract.matches())
                jsonPath("$.errors[0].field") { value("cursor") }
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

    /** Starts an upload and PUTs [text] to storage, as the browser does; returns its key. */
    private fun upload(text: String): String {
        val target =
            mvc
                .post("/v1/sites/uploads") { json("""{"fileName": "land.kml", "sizeBytes": ${text.length + 1}}""") }
                .andExpect {
                    status { isCreated() }
                    match(contract.matches())
                }
        return JsonPath.read<String>(body(target), "$.key").also { storage.put(it, text.encodeToByteArray()) }
    }

    private fun startBody(key: String) = """{"file": {"key": "$key", "fileName": "land.kml"}}"""

    private fun start(text: String): String {
        val started = mvc.post("/v1/projects/$project/site-imports") { json(startBody(upload(text))) }
        return JsonPath.read(body(started.andExpect { status { isCreated() } }), "$.id")
    }

    /** Confirms a site of 1 plot; returns the plot's ID. */
    private fun confirmedPlot(): String {
        val import = start(SQUARE)
        review(import, 0, "mark", """{"selection": {"places": [1]}, "mark": "plot"}""")
        val site = JsonPath.read<String>(body(review(import, 1, "confirm")), "$.id")
        return JsonPath.read(body(read("/v1/sites/$site/revisions/1")), "$.plots[0].id")
    }

    private fun review(
        import: String,
        version: Long,
        change: String,
        body: String? = null,
    ) = mvc.post("/v1/site-imports/$import/$change") { change(body, version) }.andExpect {
        status { isOk() }
        match(contract.matches())
    }

    private fun read(path: String) =
        mvc.get(path) { with(signedIn(reader)) }.andExpect {
            status { isOk() }
            match(contract.matches())
        }

    private fun MockHttpServletRequestDsl.change(
        body: String?,
        version: Long,
    ) {
        if (body == null) with(signedIn(member)) else json(body)
        header("If-Match", "\"$version\"")
    }

    private fun MockHttpServletRequestDsl.json(body: String) {
        with(signedIn(member))
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun body(result: ResultActionsDsl): String = result.andReturn().response.contentAsString

    private fun signedIn(actor: Actor) =
        RequestPostProcessor { it.also { request -> CurrentActor.bind(request, actor) } }

    private companion object {
        val LIMIT = LandFileLimit(5_000)
        const val SQUARE = "area a 75,25 75.01,25 75.01,25.01 75,25.01 75,25"
        const val CORRECTED_SQUARE = "area a 75,25 75.01,25 75.01,25.009 75,25.009 75,25"
        const val SPLIT_SQUARE =
            "area w 75,25 75.006,25 75.006,25.01 75,25.01 75,25\n" +
                "area e 75.006,25 75.01,25 75.01,25.01 75.006,25.01 75.006,25"
        const val EDIT = """{"fromCurrentRevision": true}"""
        const val OPEN_SQUARE = "area o 75,25 75.01,25 75.01,25.01 75,25.01"
        const val BOW_TIE = "area b 75,25 75.01,25.01 75.01,25 75,25.01 75,25"
        const val LINE = "line l 75,25.005 75.01,25.005"
        const val FLAT = "area f 75,25 75.01,25 75,25"

        val project = ProjectId.next(ids)
        val member = actor(permissions = setOf(Permission.SITE_READ, Permission.SITE_MANAGE))
        val reader = actor(permissions = setOf(Permission.SITE_READ), tenantId = member.tenantId)
        val names: DefaultNames = CatalogNames()
    }

    @SpringBootApplication
    class TestApplication {
        private val ports = FakePorts(tickingClock()).common

        @Bean
        fun imports() = FakeSiteImports()

        @Bean
        fun sites() = FakeSites()

        @Bean
        fun storage() = FakeStorage()

        @Bean
        fun startLandFileUpload(storage: FakeStorage) = StartLandFileUpload(storage, ports, LIMIT)

        @Bean
        fun getLandFileLimits() = GetLandFileLimits(LIMIT)

        @Bean
        fun siteUseCases(
            imports: FakeSiteImports,
            sites: FakeSites,
            storage: FakeStorage,
            names: DefaultNames,
        ) = SiteUseCases(
            SiteStores(imports, sites, sites, fakeSetbacks),
            LandFiles(storage, FakeLandFileReader()),
            { _, id -> id == project },
            SiteRules(names) { ZoneId.of("Asia/Kolkata") },
            ports,
        )
    }
}
