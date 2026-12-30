package com.rensaar.solarlayout.site.adapter.kml

import com.rensaar.solarlayout.site.application.LandFileLimit
import com.rensaar.solarlayout.site.domain.BuildableAreaPreview
import com.rensaar.solarlayout.site.domain.Drawn
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.ObstacleKind.OTHER
import com.rensaar.solarlayout.site.domain.ObstacleKind.TRANSMISSION_LINE
import com.rensaar.solarlayout.site.domain.ObstacleKind.WATER_BODY
import com.rensaar.solarlayout.site.domain.ObstacleWordList
import com.rensaar.solarlayout.site.domain.ObstacleWords
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.Setbacks
import com.rensaar.solarlayout.site.domain.SiteSuggestions
import com.rensaar.solarlayout.site.domain.acceptObstacles
import com.rensaar.solarlayout.site.domain.acceptOutlines
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.maps.shouldContainExactly
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import java.io.File
import kotlin.math.roundToInt

/** What auto mode suggests for real land files, read as a user's are (Q82 to Q85). */
class SuggestedSitesTest {
    private val reader = KmlLandFileReader(LandFileLimit(25L * 1024 * 1024))
    private val words = ObstacleWords(ObstacleWordList.words)
    private val rules = SetbackRules(Setbacks.table)
    private val suggestions = SiteSuggestions(words, rules)

    /** The plots in ha, the largest first, and how many obstacles there are of each type once they are accepted. */
    private fun suggestedFor(file: String): Pair<List<Int>, Map<ObstacleKind, Int>> {
        val draft = Drawn.draft(read(file))
        val plots = suggestions.suggestFor(draft).outlines
        val numbers = plots.map { draft.suggestedOutlines.indexOf(it) + 1 }.toSet()
        val accepted = draft.acceptOutlines(numbers, words, Drawn.names, current = null, Drawn.now)
        val obstacles = suggestions.suggestFor(accepted).obstacles
        // Each line in these files is called "TL" alone, so its voltage is not known.
        obstacles.mapNotNull { it.type.lineVoltage } shouldBe emptyList()
        return plots.map { (it.area.squareMetres / 10_000).roundToInt() } to
            obstacles.groupingBy { it.type.kind }.eachCount()
    }

    @Test
    fun `real files get their boundaries and their named obstacles suggested`() {
        val files =
            listOf(
                "Balaton.kmz",
                "Solapur.kmz",
                "Egypt.kmz",
                "Bijabagri.kml",
                "Salgar.kmz",
                "Bellary.kmz",
                "lakhusar_input.kmz",
            )

        files.associateWith(::suggestedFor) shouldContainExactly
            mapOf(
                "Balaton.kmz" to (listOf(23) to mapOf(WATER_BODY to 2, TRANSMISSION_LINE to 1)),
                "Solapur.kmz" to (listOf(149, 72, 38, 35, 30, 21) to mapOf(WATER_BODY to 17, TRANSMISSION_LINE to 2)),
                "Egypt.kmz" to (listOf(36) to mapOf(WATER_BODY to 1, TRANSMISSION_LINE to 1, OTHER to 1)),
                // Its 49 points called "bw" are the corners of the boundary. The borewell and its room stand inside.
                "Bijabagri.kml" to (listOf(3) to mapOf(OTHER to 5)),
                // The 4 villages, joined, and none of the 2,134 parcels inside.
                "Salgar.kmz" to (listOf(6730) to emptyMap()),
                // Its line called "Untitled Path" is no road.
                "Bellary.kmz" to (listOf(261, 138, 38) to emptyMap()),
                // Without the 9 small boxes of its legend.
                "lakhusar_input.kmz" to (listOf(1603, 1321) to emptyMap()),
            )
    }

    /**
     * The expected areas share no code with ours. They were worked out on 30 Dec 2026 with the JDK's own geometry:
     * the file's 6 plots, 17 ponds and 2 lines, projected with proj4j (`+proj=etmerc`, centred on the plots), each as a
     * `java.awt.geom.Area`. A setback is a `BasicStroke` with round caps and joins, of twice its distance, taken away:
     * 6 m along the plots, 10 m around the ponds and 13.5 m around the lines. Counting the points of a 1 m grid gave
     * the same within 0.005%. Ours differ by 0.3 m² and 10 m², which the tolerances allow with some room.
     */
    @Test
    fun `Solapur as it is suggested has the area and the buildable area that another tool finds`() {
        val draft = Drawn.draft(read("Solapur.kmz"))
        val all = (1..suggestions.suggestFor(draft).outlines.size).toSet()
        val plots = draft.acceptOutlines(all, words, Drawn.names, current = null, Drawn.now)
        val obstacles =
            suggestions
                .suggestFor(plots)
                .obstacles
                .map { it.place }
                .toSet()

        val complete = plots.acceptObstacles(obstacles, suggestions, Drawn.now)
        val site = Drawn.newSite(complete.confirm(null, null, rules, Drawn.areaLimit, Drawn.now).land).revision

        site.area.squareMetres shouldBe (3_450_643.8 plusOrMinus 1.0)
        BuildableAreaPreview.of(site, rules).area.squareMetres shouldBe (2_829_808.0 plusOrMinus 20.0)
    }

    private fun read(file: String) =
        reader.read(File(System.getProperty("fixtures.dir"), "kml/$file").readBytes()).shapes
}
