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
        "220,  AC, 17.5,",
        // Not in the table: the next higher voltage of the same kind.
        "100,  AC, 11.0,",
        "320,  DC, 26.0,",
        // Above the highest of its kind, or not known: the largest AC setback.
        "1500, AC, 44.5, ABOVE_TABLE",
        "1000, DC, 44.5, ABOVE_TABLE",
        ",     AC, 44.5, NOT_KNOWN",
        ",     DC, 44.5, NOT_KNOWN",
    )
    fun `a line's setback comes from its voltage and its kind of current`(
        kilovolts: Double?,
        current: LineCurrent,
        metres: Double,
        toCheck: VoltageToCheck?,
    ) {
        val type = ObstacleType.of(TRANSMISSION_LINE, kilovolts?.let { Voltage(it * 1_000) }, current)

        rules.defaultFor(type) shouldBe Length(metres)
        rules.voltageToCheck(type) shouldBe toCheck
    }

    @Test
    fun `any other obstacle's setback comes from its kind, and is not flagged`() {
        rules.defaultFor(ObstacleType.of(ObstacleKind.CANAL)) shouldBe Length(10.0)
        rules.voltageToCheck(ObstacleType.of(ObstacleKind.CANAL)) shouldBe null
        rules.defaultForPlotBoundary() shouldBe Length(5.0)
    }

    @Test
    fun `a draft's lines with an unknown voltage are flagged, and its other shapes are not`() {
        val line = Drawn.line(0 to 0, 10 to 0)
        val drawn = Drawn.draft(line, line, line, Drawn.line(0 to 50, 10 to 50))
        val marked = (1..3).fold(drawn) { draft, place -> draft.mark(place, Mark.OBSTACLE) }
        val draft =
            marked
                .describe(1, "A", ObstacleDescription(TRANSMISSION_LINE), Drawn.now)
                .describe(2, "B", ObstacleDescription(TRANSMISSION_LINE, Voltage(220_000.0)), Drawn.now)

        draft.shapes.voltagesToCheck(rules) shouldBe mapOf(1 to VoltageToCheck.NOT_KNOWN)
        // A line that is left out needs no setback.
        draft.mark(1, Mark.LEFT_OUT).shapes.voltagesToCheck(rules) shouldBe emptyMap()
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
