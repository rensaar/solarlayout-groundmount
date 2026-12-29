package com.rensaar.solarlayout.site.adapter.kml

import com.rensaar.solarlayout.site.application.LandFileLimit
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
import com.rensaar.solarlayout.site.domain.acceptOutlines
import io.kotest.matchers.maps.shouldContainExactly
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import java.io.File
import kotlin.math.roundToInt

/** What auto mode suggests for real land files, read as a user's are (Q82 to Q85). */
class SuggestedSitesTest {
    private val reader = KmlLandFileReader(LandFileLimit(25L * 1024 * 1024))
    private val words = ObstacleWords(ObstacleWordList.words)
    private val suggestions = SiteSuggestions(words, SetbackRules(Setbacks.table))

    /** The plots in ha, the largest first, and how many obstacles there are of each type once they are accepted. */
    private fun suggestedFor(file: String): Pair<List<Int>, Map<ObstacleKind, Int>> {
        val contents = reader.read(File(System.getProperty("fixtures.dir"), "kml/$file").readBytes())
        val draft = Drawn.draft(contents.shapes)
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
}
