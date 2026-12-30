package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** A setback that is larger than any default is to check, until it is saved (A167). */
class SetbackToCheckTest {
    private val rules = SetbackRules(Setbacks.table)
    private val field = rectangle(0, 0, 500, 500)
    private val besideIt = rectangle(1000, 0, 500, 500)
    private val farther = rectangle(2000, 0, 500, 500)
    private val pond = rectangle(200, 200, 50, 50)
    private val water = ObstacleDescription(ObstacleKind.WATER_BODY)

    private val drawn = draft(field, pond).mark(1, Mark.PLOT).mark(2, Mark.OBSTACLE)

    private fun SiteImport.pondAt(
        metres: Double?,
        name: String = "Pond",
    ) = describe(2, name, water, now, GivenSetback(metres?.let(::Length)))

    private fun SiteImport.plotAt(
        place: Int,
        metres: Double,
    ) = describe(place, "Plot $place", null, now, GivenSetback(Length(metres)))

    private fun SiteImport.allPlotsAt(metres: Double) = givePlotSetback(GivenSetback(Length(metres)), now)

    /** What is to check, by place: null for the plot setback of the site. */
    private fun SiteImport.toCheck(current: SiteRevision? = null) =
        readiness(current?.number, current, rules)
            .notices
            .filter { it.kind == NoticeKind.SETBACK_TO_CHECK }
            .map { it.place }

    private fun SiteImport.saved() = Drawn.newSite(confirm(null, now).land).revision

    @Test
    fun `a setback above the largest default is to check, and 1 up to it is not`() {
        drawn.pondAt(1_020.0).toCheck() shouldContainExactly listOf(2)
        drawn.plotAt(1, 68.0).toCheck() shouldContainExactly listOf(1)

        for (usual in listOf(20.0, 44.5)) drawn.pondAt(usual).toCheck().shouldBeEmpty()
    }

    @Test
    fun `a default is never to check`() {
        val line = ObstacleDescription(ObstacleKind.TRANSMISSION_LINE, Voltage(1_200_000.0), LineCurrent.AC)
        val draft = draft(field, line(-50 to 250, 550 to 250)).mark(1, Mark.PLOT).mark(2, Mark.OBSTACLE)

        val described = draft.describe(2, "Line", line, now)

        described.setbacksOf(described.shapes, rules).getValue(2).distance shouldBe rules.largest
        described.toCheck().shouldBeEmpty()
    }

    @Test
    fun `the plot setback counts once, however many plots follow it`() {
        val three = (1..3).fold(draft(field, besideIt, farther)) { draft, place -> draft.mark(place, Mark.PLOT) }

        three.allPlotsAt(68.0).toCheck() shouldContainExactly listOf(null)
    }

    @Test
    fun `it stops nothing, and what is left out has none`() {
        val large = drawn.pondAt(1_020.0)

        large.readiness(null, null, rules).blockers.shouldBeEmpty()
        large.mark(2, Mark.LEFT_OUT).toCheck().shouldBeEmpty()
    }

    @Test
    fun `saving confirms it, for an edit and for a corrected file`() {
        val site = drawn.pondAt(60.0).saved()

        Drawn.edit(site).toCheck(site).shouldBeEmpty()
        Drawn
            .edit(site)
            .pondAt(60.0, name = "Village pond")
            .toCheck(site)
            .shouldBeEmpty()
        draft(field, pond, current = site).toCheck(site).shouldBeEmpty()
    }

    @Test
    fun `another large distance is to check again, until it is undone`() {
        val site = drawn.pondAt(60.0).saved()

        val changed = Drawn.edit(site).pondAt(600.0)

        changed.toCheck(site) shouldContainExactly listOf(2)
        changed.undo(now).toCheck(site).shouldBeEmpty()
    }

    @Test
    fun `a saved plot setback is not asked about for a new plot, nor for a plot that gets it as its own`() {
        val site = drawn.pondAt(null).allPlotsAt(50.0).saved()
        val withNewPlot = draft(field, pond, besideIt, current = site).mark(3, Mark.PLOT)

        withNewPlot.setbacksOf(withNewPlot.shapes, rules).getValue(3).distance shouldBe Length(50.0)
        withNewPlot.toCheck(site).shouldBeEmpty()
        Drawn
            .edit(site)
            .plotAt(1, 50.0)
            .toCheck(site)
            .shouldBeEmpty()
        Drawn.edit(site).allPlotsAt(500.0).toCheck(site) shouldContainExactly listOf(null)
    }
}
