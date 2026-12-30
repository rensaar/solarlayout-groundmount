package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.Drawn.corners
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldNotThrowAny
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** The most land that the plots of an import have together (Q117). Each square here has 1 ha. */
class AreaLimitTest {
    private val rules = SetbackRules(Setbacks.table)

    private fun hectares(count: Double) = AreaLimit(Area(count * 10_000))

    private fun square(east: Int) = rectangle(east, 0, 100, 100)

    private fun AreaLimit.refusal(
        before: SiteImport,
        chose: SiteImport,
    ) = shouldThrow<LandRefused> { check(before, chose) }.tooMuchLand

    private fun SiteImport.blockers(limit: AreaLimit) = readiness(startedFrom, null, rules, limit).blockers

    @Test
    fun `a choice with too much land is refused, with the land it would have and the limit`() {
        val draft = Drawn.draft(square(0), square(500), square(1000))
        val limit = hectares(2.5)
        val two = draft.mark(1, Mark.PLOT).mark(2, Mark.PLOT)

        shouldNotThrowAny { limit.check(draft, two) }
        val refused = limit.refusal(two, two.mark(3, Mark.PLOT))
        refused.area.squareMetres shouldBe (30_000.0 plusOrMinus 1.0)
        refused.limit shouldBe limit.most
    }

    @Test
    fun `the land counts, not what else the file holds, and land that plots share counts once`() {
        val draft = Drawn.draft(square(0), rectangle(50, 0, 100, 100), rectangle(0, 5000, 9000, 9000))
        val both = draft.mark(1, Mark.PLOT).mark(2, Mark.PLOT)

        shouldNotThrowAny { hectares(1.6).check(draft, both) }
        hectares(1.4).refusal(draft, both).area.squareMetres shouldBe (15_000.0 plusOrMinus 1.0)
    }

    @Test
    fun `a user with too much land can take it away in steps, but not add more (A151)`() {
        val limit = hectares(1.5)
        val squares = Drawn.draft(square(0), square(500), square(1000), square(1500), square(2000))
        val all = (1..4).fold(squares) { draft, place -> draft.mark(place, Mark.PLOT) }
        val fewer = all.mark(1, Mark.LEFT_OUT)

        shouldNotThrowAny { limit.check(all, fewer) }
        shouldNotThrowAny { limit.check(fewer, fewer.mark(2, Mark.PLOT)) }
        limit.refusal(fewer, fewer.mark(5, Mark.PLOT))
    }

    @Test
    fun `ticked shapes are measured as if they were the plots, and the draft stays`() {
        val draft = Drawn.draft(square(0), rectangle(50, 0, 100, 100), square(1000), point(0, 0)).mark(3, Mark.PLOT)
        val ticked = { places: Set<Int> -> draft.landWith(TickedPlots.Shapes(places), hectares(1.4)) }

        // Shared land counts once, and the plot that is not ticked does not count.
        ticked(setOf(1, 2, 4)).shouldNotBeNull().squareMetres shouldBe (15_000.0 plusOrMinus 1.0)
        ticked(setOf(1, 4)).shouldBeNull()
        ticked(emptySet()).shouldBeNull()
        shouldThrow<UnknownShape> { ticked(setOf(9)) }
        draft.shapes.map { it.mark } shouldContainExactly listOf(null, null, Mark.PLOT, null)
    }

    @Test
    fun `a ticked shape that can only be left out does not count`() {
        val holed = Drawn.draft(rectangle(0, 0, 100, 100, corners(90, 40, 20, 20)))
        val undone = holed.undoRepair(1, DefectKind.CROSSING_HOLE, null, now)

        undone.landWith(TickedPlots.Shapes(setOf(1)), hectares(0.5)).shouldBeNull()
    }

    @Test
    fun `ticked outlines are measured as if they were accepted`() {
        val draft = Drawn.draft(square(0), square(500))
        val ticked = { numbers: Set<Int> -> draft.landWith(TickedPlots.Outlines(numbers), hectares(1.5)) }

        ticked(setOf(1, 2)).shouldNotBeNull().squareMetres shouldBe (20_000.0 plusOrMinus 1.0)
        ticked(setOf(2)).shouldBeNull()
    }

    private fun SiteImport.landWith(
        ticked: TickedPlots,
        limit: AreaLimit,
    ) = tooMuchLandWith(ticked, limit, ObstacleWords(ObstacleWordList.words), names, now)?.area

    @Test
    fun `points that are joined with 1 of them far away are refused`() {
        val draft = Drawn.draft(point(0, 0), point(100, 0), point(100_000, 100_000), point(0, 100))
        val joined = draft.joinPoints(Selection.Places(1, 2, 3, 4), names, null, now)

        hectares(100.0).refusal(draft, joined)
    }

    @Test
    fun `an import with too much land is not saved until some is left out (A152)`() {
        val limit = hectares(1.5)
        val draft = Drawn.draft(square(0), square(500)).mark(1, Mark.PLOT).mark(2, Mark.PLOT)

        draft.blockers(limit).map { it.kind } shouldContainExactly listOf(ProblemKind.TOO_MUCH_LAND)
        val tooMuch =
            draft
                .blockers(limit)
                .single()
                .tooMuchLand
                .shouldNotBeNull()
        tooMuch.area.squareMetres shouldBe (20_000.0 plusOrMinus 1.0)
        draft.progress(null, Drawn.suggestions, limit)?.readyToConfirm shouldBe false
        shouldThrow<ConfirmationRefused> { draft.confirm(null, null, rules, limit, now) }
        draft.mark(1, Mark.LEFT_OUT).blockers(limit).shouldBeEmpty()
    }

    @Test
    fun `a corrected file starts with too much land, and a saved site can still be edited (A152, A153)`() {
        val limit = hectares(1.5)
        val land = Drawn.draft(square(0), square(500)).mark(1, Mark.PLOT).mark(2, Mark.PLOT)
        val saved = Drawn.newSite(land.confirm(null, now).land).revision

        val corrected = Drawn.draft(square(0), square(500), current = saved)
        limit.excessOf(corrected).shouldNotBeNull()
        val edit = Drawn.edit(saved)
        limit.excessOf(edit).shouldBeNull()
        shouldNotThrowAny { edit.confirm(1, saved, rules, limit, now) }
    }

    @Test
    fun `a boundary as large as a continent is refused like any other`() {
        fun around(
            west: Double,
            east: Double,
            south: Double,
            north: Double,
        ) = AreaShape(
            listOf(west to south, east to south, east to north, west to north, west to south).map { (x, y) ->
                Position(x, y)
            },
        )
        for (land in listOf(
            around(-106.0, -94.0, 26.0, 36.0),
            around(-20.0, 50.0, -35.0, 35.0),
            around(-170.0, 170.0, -80.0, 80.0),
        )) {
            val draft = Drawn.draft(land)
            Drawn.areaLimit.refusal(draft, draft.mark(1, Mark.PLOT))
        }
    }
}
