package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.path
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import com.rensaar.solarlayout.site.domain.OverlapAnswerKind.JOIN
import com.rensaar.solarlayout.site.domain.OverlapAnswerKind.KEEP
import com.rensaar.solarlayout.site.domain.OverlapAnswerKind.LEAVE_OUT
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.assertions.withClue
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import kotlin.math.roundToLong
import kotlin.random.Random

/** What the user can answer for 2 plots that overlap, shown before the user confirms it (Q122). */
class OverlapAnswersTest {
    private val field = rectangle(0, 0, 100, 100)
    private val beside = rectangle(90, 0, 80, 100)
    private val inside = rectangle(20, 20, 30, 30)

    private fun plots(
        vararg shapes: AreaShape,
        current: SiteRevision? = null,
    ) = draft(*shapes, current = current).mark(Selection.Places((1..shapes.size).toSet()), Mark.PLOT, names, now)

    private fun OverlapAnswers.offered() = answers.map { it.kind to it.place }

    private fun OverlapAnswer.areas() = plots.map { it.area.squareMetres.roundToLong() }

    private fun OverlapAnswers.now() = answers.filter { it.appliesNow }.map { it.kind to it.place }

    private fun SiteImport.given(
        answer: OverlapAnswer,
        places: List<Int>,
        current: SiteRevision?,
    ) = when (answer.kind) {
        KEEP -> keepSharedLand(answer.place, places.single { it != answer.place }, current, now)
        JOIN -> joinPlots(places[0], places[1], current, now)
        LEAVE_OUT -> mark(Selection.Places(answer.place), Mark.LEFT_OUT, names, now)
    }

    /** Gives each possible answer, and compares the plots that it makes with those that were shown. */
    private fun SiteImport.keepsItsWord(
        one: Int,
        other: Int,
        current: SiteRevision? = null,
    ) {
        val possible = overlapAnswers(one, other, current)
        for (answer in possible.answers) {
            withClue("$answer of $possible") {
                val after = given(answer, possible.places, current)
                val made =
                    after.reviewed(current).import.shapes.filter {
                        it.mark == Mark.PLOT && (it.place in possible.places || it.place > shapes.size)
                    }
                made.map { it.place.takeIf { place -> place <= shapes.size } } shouldContainExactly
                    answer.plots.map { it.place }
                possible.places - made.map { it.place }.toSet() shouldBe answer.gone
                for ((shown, plot) in answer.plots.zip(made)) {
                    val shape = checkNotNull(plot.plotShape)
                    val plane = LocalPlane.centredOn(listOf(shape))
                    val difference = plane.polygonOf(shown.shape).symDifference(plane.polygonOf(shape)).area
                    difference shouldBe (0.0 plusOrMinus ROUNDING)
                    shown.area.squareMetres shouldBe (checkNotNull(plot.measuredArea).squareMetres plusOrMinus ROUNDING)
                }
            }
        }
    }

    @Test
    fun `each answer is offered with the plots that it makes, the larger plot first`() {
        val answers = plots(beside, field).overlapAnswers(1, 2, null)

        answers.offered() shouldContainExactly
            listOf(KEEP to 2, KEEP to 1, JOIN to 2, LEAVE_OUT to 1, LEAVE_OUT to 2)
        answers.answers.map { it.areas() } shouldContainExactly
            listOf(listOf(7_000L, 10_000L), listOf(8_000L, 9_000L), listOf(17_000L), listOf(10_000L), listOf(8_000L))
        answers.answers.map { it.gone } shouldContainExactly
            listOf(emptyList(), emptyList(), listOf(1, 2), listOf(1), listOf(2))
        answers.area.squareMetres.roundToLong() shouldBe 1_000L
        answers.now().shouldBeEmpty()
    }

    @Test
    fun `the plot inside the other one is named, as the file draws both and with 1 m² to spare (A164)`() {
        fun insideOf(vararg shapes: AreaShape) = plots(*shapes).overlapAnswers(1, 2, null).inside

        insideOf(field, inside) shouldBe 2
        insideOf(inside, field) shouldBe 1
        insideOf(field, beside).shouldBeNull()
        insideOf(field, rectangle(50, 50, 50.01, 50)) shouldBe 2
        insideOf(field, rectangle(50, 50, 50.05, 50)).shouldBeNull()
        // Another plot took a part of it, which changes nothing.
        plots(field, inside, rectangle(30, 30, 200, 10))
            .keepSharedLand(3, 2, null, now)
            .overlapAnswers(1, 2, null)
            .inside shouldBe 2
    }

    @Test
    fun `a plot that would cut the other one in 2 is not offered to keep the land, and the import says which`() {
        val wide = rectangle(0, 40, 100, 20)
        val crossed = plots(wide, rectangle(40, 0, 20, 100)).overlapAnswers(1, 2, null)
        crossed.cannotKeep shouldContainExactly listOf(1, 2)
        crossed.offered() shouldContainExactly listOf(JOIN to 1, LEAVE_OUT to 2, LEAVE_OUT to 1)

        val across = plots(wide, rectangle(40, 0, 20, 50)).overlapAnswers(1, 2, null)
        across.cannotKeep.shouldBeEmpty()
        val through = plots(wide, rectangle(40, 30, 20, 40)).overlapAnswers(1, 2, null)
        through.cannotKeep shouldContainExactly listOf(1, 2)
    }

    @Test
    fun `an answer that gives the same land as one before it is not offered (A155)`() {
        val answers = plots(field, inside).overlapAnswers(1, 2, null)

        answers.offered() shouldContainExactly listOf(KEEP to 1, KEEP to 2, LEAVE_OUT to 1)
        answers.answers.map { it.gone } shouldContainExactly listOf(listOf(2), emptyList(), listOf(1))
        answers.cannotKeep.shouldBeEmpty()
        plots(field, field).overlapAnswers(1, 2, null).offered() shouldContainExactly listOf(KEEP to 1)
    }

    @Test
    fun `the land of the question is all that the 2 plots share, in each place, also a strip`() {
        // The second plot reaches 10 m into the field in the north, and 0.5 m in the south.
        val steps = listOf(90 to 100, 90 to 60, 99.5 to 60, 99.5 to 40, 101 to 40, 101 to 20, 99.5 to 20, 99.5 to 0)
        val ring = steps + listOf(200 to 0, 200 to 100, 90 to 100)
        val draft = plots(field, AreaShape(path(*ring.toTypedArray())))
        val answers = draft.overlapAnswers(1, 2, null)

        answers.land.size shouldBe draft.reviewed().overlaps.sumOf { it.land.size }
        answers.land.size shouldBe 2
        answers.area.squareMetres.roundToLong() shouldBe 420L
        draft.keepsItsWord(1, 2)
    }

    @Test
    fun `without a file no answer leaves a plot out (A142)`() {
        val site = Drawn.newSite(Drawn.land(field, beside)).revision

        Drawn.edit(site).overlapAnswers(1, 2, site).offered() shouldContainExactly
            listOf(KEEP to 1, KEEP to 2, JOIN to 1)
        Drawn.edit(site).keepsItsWord(1, 2, site)
    }

    @Test
    fun `the answer that applies now is the user's, the strip that was fixed, or the land of now`() {
        val solved = plots(field, beside).keepSharedLand(2, 1, null, now)
        solved.overlapAnswers(1, 2, null).now() shouldContainExactly listOf(KEEP to 2)

        plots(field, rectangle(99.2, 0, 80, 100)).overlapAnswers(1, 2, null).now() shouldContainExactly
            listOf(KEEP to 1)

        val site = Drawn.newSite(solved.confirm(null, now).land).revision
        val again = draft(field, rectangle(90, 0, 90, 100), current = site)
        again.overlapAnswers(1, 2, site).now() shouldContainExactly listOf(KEEP to 2)
        again.keepsItsWord(1, 2, site)
    }

    @Test
    fun `the plot that has the land today is offered first, also when it is the smaller one`() {
        val site = Drawn.newSite(plots(field, rectangle(150, 0, 100, 100)).confirm(null, now).land).revision
        val moved = draft(field, rectangle(80, 0, 170, 100), current = site)

        moved
            .overlapAnswers(1, 2, site)
            .answers
            .filter { it.kind == KEEP }
            .map { it.place } shouldContainExactly listOf(1, 2)
    }

    @Test
    fun `2 plots that do not overlap have no answers, and neither has a closed import`() {
        val draft = plots(field, rectangle(200, 0, 50, 50))

        shouldThrow<ChangeRefused> { draft.overlapAnswers(1, 2, null) }.reason shouldBe Refusal.PLOTS_DO_NOT_OVERLAP
        shouldThrow<ImportClosed> { draft.discard(now).overlapAnswers(1, 2, null) }
    }

    @Test
    fun `each answer makes the plots that were shown, also beside other overlaps and after earlier answers`() {
        val random = Random(SEED)
        repeat(SITES) {
            fun side() = random.nextInt(20, 120)

            fun at() = random.nextInt(0, 100)
            var draft = plots(*Array(random.nextInt(2, 6)) { rectangle(at(), at(), side(), side()) })
            repeat(3) {
                // Also where the user has answered, which changes that answer.
                val overlaps = draft.reviewed().overlaps
                overlaps.map { it.places }.distinct().forEach { (one, other) -> draft.keepsItsWord(one, other) }
                val places = overlaps.randomOrNull(random)?.places ?: return@repeat
                val answers = draft.overlapAnswers(places[0], places[1], null).answers
                draft = draft.given(answers.random(random), places, null)
            }
        }
    }

    private companion object {
        /** In square metres: a draft without 1 of its plots is measured from another centre, on a grid. */
        const val ROUNDING = 0.1
        const val SEED = 183
        const val SITES = 50
    }
}
