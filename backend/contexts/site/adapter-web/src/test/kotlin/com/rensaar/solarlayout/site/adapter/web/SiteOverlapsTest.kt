package com.rensaar.solarlayout.site.adapter.web

import com.jayway.jsonpath.JsonPath
import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.equalTo
import org.hamcrest.Matchers.everyItem
import org.hamcrest.Matchers.hasSize
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post

/** The endpoints for 2 plots of a draft that overlap (Q112). */
class SiteOverlapsTest : SiteWebTest() {
    /** A draft with these areas marked as plots, at version 1. */
    private fun plots(vararg areas: String): String {
        val places = areas.indices.map { it + 1 }
        return start(areas.joinToString("\n")).also {
            review(it, 0, "mark", """{"selection": {"places": $places}, "mark": "plot"}""")
        }
    }

    @Test
    fun `an overlap stops the confirmation, and the map draws the plot that lost the land without it`() {
        val import = plots(SQUARE, EAST)

        read("/v1/site-imports/$import").andExpect {
            jsonPath("$.overlaps[0].places") { value(contains(1, 2)) }
            jsonPath("$.overlaps[0].state") { value("to-solve") }
            jsonPath("$.overlaps[0].canKeep") { value(contains(1, 2)) }
            jsonPath("$.overlaps[0].land") { value(hasSize<Any>(1)) }
            jsonPath("$.overlaps[0].keptBy") { doesNotExist() }
            jsonPath("$.progress.boundaryDone") { value(false) }
        }
        mvc.post("/v1/site-imports/$import/confirm") { change(null, 1) }.andExpect {
            status { isConflict() }
            match(contract.matches())
            jsonPath("$.problems[*].kind") { value(contains("plots-overlap")) }
            jsonPath("$.problems[*].count") { value(contains(2)) }
        }
        read("/v1/site-imports/$import/overlap-answers/2/1").andExpect {
            match(contract.matches())
            jsonPath("$.version") { value(1) }
            jsonPath("$.answers[*].kind") { value(contains("keep", "keep", "join", "leave-out", "leave-out")) }
            jsonPath("$.answers[0].plots[*].place") { value(contains(1, 2)) }
            jsonPath("$.answers[2].plots[0].place") { doesNotExist() }
            jsonPath("$.answers[*].appliesNow") { value(everyItem(equalTo(false))) }
            jsonPath("$.inside") { doesNotExist() }
        }
        review(import, 1, "keep-shared-land", """{"places": [1, 2], "keptBy": 2}""").andExpect {
            jsonPath("$.overlaps[0].state") { value("answered") }
            jsonPath("$.overlaps[0].keptBy") { value(2) }
            jsonPath("$.readiness.blockers") { value(hasSize<Any>(0)) }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.madeGeometry[*].place") { value(contains(1)) }
            jsonPath("$.madeGeometry[0].keptLand.type") { value("Polygon") }
        }
        review(import, 2, "undo").andExpect { jsonPath("$.overlaps[0].state") { value("to-solve") } }
    }

    @Test
    fun `2 plots that are joined are saved as 1`() {
        val import = plots(SQUARE, EAST)

        review(import, 1, "join-plots", """{"places": [2, 1]}""").andExpect {
            jsonPath("$.overlaps") { value(hasSize<Any>(0)) }
            jsonPath("$.joinedPlots[0].place") { value(3) }
            jsonPath("$.joinedPlots[0].from") { value(contains(1, 2)) }
            jsonPath("$.changedByUser") { value(true) }
        }
        read("/v1/site-imports/$import/facts").andExpect {
            jsonPath("$.shapes[2].joinedFrom") { value(contains(1, 2)) }
            jsonPath("$.madeGeometry[*].place") { value(contains(3)) }
        }
        val site = JsonPath.read<String>(body(review(import, 2, "confirm")), "$.id")
        read("/v1/sites/$site/revisions/1").andExpect {
            jsonPath("$.plots") { value(hasSize<Any>(1)) }
            jsonPath("$.plotsShareLand") { value(false) }
        }
    }

    @ParameterizedTest
    @CsvSource(
        "join-plots | {\"places\": [1, 3]} | plots-do-not-overlap",
        "keep-shared-land | {\"places\": [1, 3], \"keptBy\": 1} | plots-do-not-overlap",
        "keep-shared-land | {\"places\": [1, 2], \"keptBy\": 1} | cannot-keep-shared-land",
        "keep-shared-land | {\"places\": [1, 2], \"keptBy\": 3} | validation-failed",
        delimiter = '|',
    )
    fun `each refusal is a problem`(
        change: String,
        body: String,
        code: String,
    ) {
        val import = plots(ACROSS, UPRIGHT, FAR)

        mvc.post("/v1/site-imports/$import/$change") { change(body, 1) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:$code") }
        }
    }

    @Test
    fun `plots that do not overlap have no answers`() {
        val import = plots(SQUARE, FAR)

        mvc.get("/v1/site-imports/$import/overlap-answers/1/2") { with(signedIn(reader)) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:plots-do-not-overlap") }
        }
    }

    private companion object {
        const val EAST = "area e 75.008,25 75.015,25 75.015,25.01 75.008,25.01 75.008,25"

        // Each of these 2 crosses the other from side to side.
        const val ACROSS = "area x 75,25.004 75.01,25.004 75.01,25.006 75,25.006 75,25.004"
        const val UPRIGHT = "area y 75.004,25 75.006,25 75.006,25.01 75.004,25.01 75.004,25"
        const val FAR = "area z 75.02,25 75.03,25 75.03,25.01 75.02,25.01 75.02,25"
    }
}
