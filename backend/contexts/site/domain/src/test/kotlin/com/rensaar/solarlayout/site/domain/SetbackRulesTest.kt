package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.LineCurrent.AC
import com.rensaar.solarlayout.site.domain.LineCurrent.DC
import com.rensaar.solarlayout.site.domain.ObstacleKind.ROAD
import com.rensaar.solarlayout.site.domain.ObstacleKind.TRANSMISSION_LINE
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource

class SetbackRulesTest {
    private val rules = SetbackRules(Setbacks.table)

    @ParameterizedTest
    @CsvSource(
        "220,  AC, 17.5, false",
        // Not in the table: the next higher voltage of the same kind.
        "100,  AC, 11.0, false",
        "320,  DC, 26.0, false",
        // Above the highest of its kind, or not known: the largest AC setback.
        "1500, AC, 44.5, true",
        "1100, DC, 44.5, true",
        ",     AC, 44.5, true",
        ",     DC, 44.5, true",
    )
    fun `a line's setback comes from its voltage and its kind of current`(
        kilovolts: Double?,
        current: LineCurrent,
        metres: Double,
        flagged: Boolean,
    ) {
        val type = ObstacleType.of(TRANSMISSION_LINE, kilovolts?.let { Voltage(it * 1_000) }, current)

        rules.defaultFor(type) shouldBe Length(metres)
        rules.isFlagged(type) shouldBe flagged
    }

    @Test
    fun `any other obstacle's setback comes from its kind, and is not flagged`() {
        rules.defaultFor(ObstacleType.of(ObstacleKind.CANAL)) shouldBe Length(10.0)
        rules.isFlagged(ObstacleType.of(ObstacleKind.CANAL)) shouldBe false
        rules.defaultForPlotBoundary() shouldBe Length(5.0)
    }

    @Test
    fun `a table must have a distance for each kind, for the boundary and for an AC line`() {
        val withoutRoad = Setbacks.table.filterNot { it.appliesTo == ROAD }
        val withoutBoundary = Setbacks.table.filterNot { it.appliesTo == null }
        val withoutAc = Setbacks.table.filterNot { it.lineCurrent == AC }

        for (table in listOf(withoutRoad, withoutBoundary, withoutAc)) {
            shouldThrow<IllegalArgumentException> { SetbackRules(table) }
        }
    }
}

/** The default setbacks as the domain expert gave them (interview.md, Q15 and Q22). */
object Setbacks {
    private val lines =
        listOf(
            11 to 3.5,
            33 to 7.5,
            66 to 9.0,
            110 to 11.0,
            132 to 13.5,
            220 to 17.5,
            400 to 23.0,
            765 to 33.5,
            1_200 to 44.5,
        )
    private val kinds =
        listOf(null, ROAD, ObstacleKind.STREAM, ObstacleKind.BUILDING).map { it to 5.0 } +
            listOf(ObstacleKind.CANAL, ObstacleKind.WATER_BODY).map { it to 10.0 } +
            listOf(ObstacleKind.TREE, ObstacleKind.OTHER).map { it to 0.0 }

    val table: List<DefaultSetback> =
        kinds.map { (kind, metres) -> DefaultSetback(kind, Length(metres)) } +
            lines.map { (kilovolts, metres) -> line(kilovolts, AC, metres) } +
            listOf(line(500, DC, 26.0), line(800, DC, 34.5))

    private fun line(
        kilovolts: Int,
        current: LineCurrent,
        metres: Double,
    ) = DefaultSetback(TRANSMISSION_LINE, Length(metres), Voltage(kilovolts * 1_000.0), current)
}
