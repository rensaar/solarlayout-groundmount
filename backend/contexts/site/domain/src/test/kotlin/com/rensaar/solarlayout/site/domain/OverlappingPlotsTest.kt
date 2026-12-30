package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import com.rensaar.solarlayout.site.domain.OverlapState.ANSWERED
import com.rensaar.solarlayout.site.domain.OverlapState.KEPT_AS_NOW
import com.rensaar.solarlayout.site.domain.OverlapState.STRIP_FIXED
import com.rensaar.solarlayout.site.domain.OverlapState.TO_SOLVE
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.collections.shouldHaveSize
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import kotlin.math.roundToLong

/** Plots of a site do not overlap (Q112, Q113, Q115). */
class OverlappingPlotsTest {
    /** 100 m by 100 m, and a smaller one that covers 10 m of its east side. */
    private val field = rectangle(0, 0, 100, 100)
    private val beside = rectangle(90, 0, 80, 100)

    /** Each of these crosses the other from side to side. */
    private val wide = rectangle(0, 40, 100, 20)
    private val high = rectangle(40, 0, 20, 100)

    /** 3 plots that all cover the 10 m by 10 m in their middle. */
    private val inTheMiddle = listOf(rectangle(0, 0, 60, 60), rectangle(50, 0, 60, 60), rectangle(30, 50, 50, 60))

    private fun plots(
        vararg shapes: AreaShape,
        current: SiteRevision? = null,
    ) = draft(*shapes, current = current)
        .mark(Selection.Places((1..shapes.size).toSet()), Mark.PLOT, names, now)

    private fun saved(draft: SiteImport) = Drawn.newSite(draft.confirm(null, now).land).revision

    /** A site from before the rule, whose plots may overlap. */
    private fun savedBefore(vararg shapes: AreaShape) = Drawn.newSite(Drawn.land(*shapes)).revision

    private fun SiteImport.keep(
        keeper: Int,
        other: Int,
        current: SiteRevision? = null,
    ) = keepSharedLand(keeper, other, current, now)

    private fun SiteImport.overlaps(current: SiteRevision? = null) = reviewed(current).overlaps

    private fun SiteImport.states(current: SiteRevision? = null) =
        overlaps(current).map { Triple(it.places, it.state, it.keptBy) }

    /** The area of each plot that confirming saves, in whole square metres. */
    private fun SiteImport.savedAreas(current: SiteRevision? = null) =
        Drawn
            .newSite(confirm(current?.number, now, current).land)
            .revision
            .plots
            .map { it.area.squareMetres.roundToLong() }

    private infix fun Area?.isAbout(squareMetres: Double) =
        shouldNotBeNull().squareMetres shouldBe (squareMetres plusOrMinus 1.0)

    @Test
    fun `2 plots that overlap by more than 1 m stop the confirmation until the user solves it`() {
        val draft = plots(field, beside, rectangle(300, 0, 50, 50))

        val overlap = draft.overlaps().single()
        overlap.places shouldContainExactly listOf(1, 2)
        overlap.state shouldBe TO_SOLVE
        overlap.canKeep shouldContainExactly listOf(1, 2)
        overlap.area isAbout 1_000.0
        draft.progress(null, Drawn.suggestions)?.boundaryDone shouldBe false
        shouldThrow<ConfirmationRefused> { draft.confirm(null, now) }.problems shouldContainExactly
            listOf(Problem(ProblemKind.PLOTS_OVERLAP, 1), Problem(ProblemKind.PLOTS_OVERLAP, 2))
        draft
            .mark(2, Mark.LEFT_OUT)
            .confirm(null, now)
            .land.plots shouldHaveSize 2
    }

    @Test
    fun `the plot that keeps the shared land stays as drawn, and the other one loses it`() {
        val kept = plots(field, beside).keep(2, 1)

        kept.states() shouldContainExactly listOf(Triple(listOf(1, 2), ANSWERED, 2))
        kept.progress(null, Drawn.suggestions)?.boundaryDone shouldBe true
        kept.reviewed().import[1].measuredArea isAbout 9_000.0
        kept.reviewed().import.areaOfPlots() isAbout 17_000.0
        saved(kept).plots.map { it.shape }.last() shouldBe beside
        saved(kept).plotsShareLand shouldBe false
    }

    @Test
    fun `the user can give another answer, and Undo brings the first one back`() {
        val first = plots(field, beside).keep(1, 2)
        val second = first.keep(2, 1)

        second.savedAreas() shouldContainExactly listOf(9_000L, 8_000L)
        second.sharedLandAnswers shouldHaveSize 1
        second.keep(2, 1) shouldBe second
        second.undo(now).sharedLandAnswers shouldBe first.sharedLandAnswers
        second.undo(now).redo(now) shouldBe second
    }

    @Test
    fun `a strip goes to the larger plot by itself, and the user can still change that`() {
        val draft = plots(rectangle(99.2, 0, 80, 100), field)

        draft.states() shouldContainExactly listOf(Triple(listOf(1, 2), STRIP_FIXED, 2))
        draft.changes shouldHaveSize 1
        draft.savedAreas() shouldContainExactly listOf(7_920L, 10_000L)
        draft.keep(1, 2).savedAreas() shouldContainExactly listOf(8_000L, 9_920L)
        // Of 2 plots of the same size, the first one in the file is the larger (A146).
        plots(field, rectangle(99.2, 0, 100, 100)).overlaps().single().keptBy shouldBe 1
    }

    @Test
    fun `up to 1 square metre of shared land is an error of drawing`() {
        val draft = plots(field, rectangle(99.992, 0, 80, 100))

        draft.overlaps().shouldBeEmpty()
        draft
            .confirm(null, now)
            .land.plots
            .map { it.shape } shouldContainExactly draft.shapes.map { it.uploaded }
    }

    @Test
    fun `a strip and a wider place of the same 2 plots are fixed and solved apart`() {
        // The east plot reaches 0.8 m into the field at the south, and 10 m at the north.
        val steps =
            Drawn.path(
                99.2 to 0,
                180 to 0,
                180 to 100,
                90 to 100,
                90 to 60,
                110 to 60,
                110 to 40,
                99.2 to 40,
                99.2 to 0,
            )
        val draft = plots(field, AreaShape(steps))

        draft.states() shouldContainExactly
            listOf(Triple(listOf(1, 2), TO_SOLVE, null), Triple(listOf(1, 2), STRIP_FIXED, 1))
        draft.overlaps().map { it.area.squareMetres.roundToLong() } shouldContainExactly listOf(400L, 32L)
        // The answer is for each place where the 2 overlap.
        draft.keep(2, 1).states() shouldContainExactly listOf(Triple(listOf(1, 2), ANSWERED, 2))
        draft
            .keep(2, 1)
            .overlaps()
            .single()
            .land shouldHaveSize 2
    }

    @Test
    fun `a strip that would cut the smaller plot in 2 goes to the smaller one, and is asked about when it cuts both`() {
        val small = rectangle(60, -50, 80, 50)

        // A field with a tongue 0.8 m wide, which goes south through the small plot.
        fun tongueTo(south: Int) =
            AreaShape(
                Drawn.path(
                    100 to south,
                    100.8 to south,
                    100.8 to 0,
                    300 to 0,
                    300 to 400,
                    100 to 400,
                    100 to south,
                ),
            )

        plots(tongueTo(-50), small).states() shouldContainExactly listOf(Triple(listOf(1, 2), STRIP_FIXED, 2))
        plots(tongueTo(-80), small).states() shouldContainExactly listOf(Triple(listOf(1, 2), TO_SOLVE, null))
    }

    @Test
    fun `a plot inside another one makes a hole in it, or is left out`() {
        val draft = plots(field, rectangle(40, 40, 20, 20))

        val hole = saved(draft.keep(2, 1))
        hole.plots.map { it.shape.holes.size } shouldContainExactly listOf(1, 0)
        hole.area isAbout 10_000.0
        val gone = draft.keep(1, 2)
        gone.reviewed().import[2].mark shouldBe Mark.LEFT_OUT
        gone.states() shouldContainExactly listOf(Triple(listOf(1, 2), ANSWERED, 1))
        gone.savedAreas() shouldContainExactly listOf(10_000L)
    }

    @Test
    fun `2 plots that cross are joined or 1 is left out, because neither may fall into 2 pieces`() {
        val draft = plots(wide, high)

        draft
            .overlaps()
            .single()
            .canKeep
            .shouldBeEmpty()
        for ((keeper, other) in listOf(1 to 2, 2 to 1)) {
            shouldThrow<ChangeRefused> { draft.keep(keeper, other) }.reason shouldBe Refusal.CANNOT_KEEP_SHARED_LAND
        }
        draft.joinPlots(1, 2, null, now).savedAreas() shouldContainExactly listOf(3_600L)
        draft.mark(1, Mark.LEFT_OUT).savedAreas() shouldContainExactly listOf(2_000L)
    }

    @Test
    fun `plots that do not overlap are not solved`() {
        val draft = plots(field, rectangle(100, 0, 80, 100))

        for (act in listOf<() -> Any>(
            { draft.keep(1, 2) },
            { draft.joinPlots(1, 2, null, now) },
            { draft.keep(1, 9) },
        )) {
            shouldThrow<ChangeRefused> { act() }.reason shouldBe Refusal.PLOTS_DO_NOT_OVERLAP
        }
    }

    @Test
    fun `joining makes 1 plot with the name and the setback of the larger one`() {
        val draft = plots(beside, field).describe(2, "North", null, now, GivenSetback(Length(9.0)))
        val joined = draft.joinPlots(1, 2, null, now)

        val plot =
            joined
                .confirm(null, now)
                .land.plots
                .single()
        plot.name shouldBe "North"
        plot.ownSetback shouldBe Length(9.0)
        joined[3].joinedFrom shouldContainExactly listOf(1, 2)
        joined.savedAreas() shouldContainExactly listOf(17_000L)
        joined.overlaps().shouldBeEmpty()
        joined.undo(now).shapes shouldBe draft.shapes
        joined.undo(now).redo(now) shouldBe joined
    }

    @Test
    fun `a joined plot can be saved where the edges of the 2 nearly lie on each other`() {
        val one = Drawn.path(58 to 14, 10 to 43, -29 to 36, -52 to -24, 17 to -36, 58 to 14)
        val other = Drawn.path(67 to 2, 78 to 68, 30 to 20, 5 to 2, 18 to -35, 73 to -54, 67 to 2)
        val draft = plots(AreaShape(one), AreaShape(other))

        val land = draft.areaOfPlots().shouldNotBeNull().squareMetres
        saved(draft.joinPlots(1, 2, null, now)).area isAbout land
    }

    @Test
    fun `3 plots that share the same land are solved 2 at a time, and no land is lost`() {
        val draft = plots(*inTheMiddle.toTypedArray())
        val land = draft.areaOfPlots().shouldNotBeNull().squareMetres

        draft.overlaps().map { it.places } shouldContainExactlyInAnyOrder
            listOf(listOf(1, 2), listOf(1, 3), listOf(2, 3))
        val solved = draft.keep(1, 2).keep(3, 1).keep(2, 3)
        solved.overlaps().filter { it.state == TO_SOLVE }.shouldBeEmpty()
        saved(solved).area isAbout land
        saved(solved).sumOfPlotAreas isAbout land
    }

    @Test
    fun `a joined plot keeps what the user said about land that it shares with a third`() {
        val draft = plots(field, beside, rectangle(160, 0, 50, 50))
        val answered = draft.keep(3, 2)
        val joined = answered.joinPlots(1, 2, null, now)

        joined.states() shouldContainExactly listOf(Triple(listOf(3, 4), ANSWERED, 3))
        joined.savedAreas() shouldContainExactly listOf(2_500L, 16_500L)
    }

    @Test
    fun `when the user said 2 different things about a third plot, joining asks again`() {
        val across = rectangle(80, 50, 40, 20)
        val draft = plots(field, rectangle(90, 0, 80, 60), across).keep(1, 3).keep(3, 2)

        draft.joinPlots(1, 2, null, now).states() shouldContainExactly listOf(Triple(listOf(3, 4), TO_SOLVE, null))
    }

    @Test
    fun `an answer means that the obstacles are to be checked again (A61)`() {
        val checked = plots(field, beside).checkObstacles(now)

        checked.keep(1, 2).obstaclesChecked shouldBe false
    }

    @Test
    fun `the same file again changes nothing, and asks nothing again`() {
        val inner = rectangle(40, 40, 20, 20)
        val solved =
            listOf(
                listOf(field, beside) to plots(field, beside).keep(2, 1),
                listOf(field, beside) to plots(field, beside).keep(1, 2),
                listOf(field, beside) to plots(field, beside).joinPlots(1, 2, null, now),
                listOf(field, inner) to plots(field, inner).keep(2, 1),
                listOf(field, rectangle(99.2, 0, 80, 100)) to plots(field, rectangle(99.2, 0, 80, 100)).keep(2, 1),
                // Each of the 3 shares the land in the middle with the 2 others.
                inTheMiddle to plots(*inTheMiddle.toTypedArray()).keep(1, 2).keep(3, 1).keep(2, 3),
                // The joined plot gives land to a third one, and touches a third one.
                listOf(field, beside, rectangle(160, 0, 50, 50)) to
                    plots(field, beside, rectangle(160, 0, 50, 50)).joinPlots(1, 2, null, now).keep(3, 4),
                listOf(field, beside, rectangle(170, 0, 300, 100)) to
                    plots(field, beside, rectangle(170, 0, 300, 100)).joinPlots(1, 2, null, now),
            )
        for ((file, draft) in solved) {
            val site = saved(draft)
            val again = draft(*file.toTypedArray(), current = site)

            again
                .reviewed(site)
                .changesAgainst(site)
                .map { it.kind }
                .toSet() shouldBe setOf(ChangeKind.UNCHANGED)
            again.overlaps(site).filter { it.state == TO_SOLVE }.shouldBeEmpty()
            again
                .confirm(1, now, site)
                .land.plots
                .map { it.id } shouldContainExactlyInAnyOrder site.plots.map { it.id }
        }
    }

    @Test
    fun `the same file again changes nothing, however much land 1 of 2 plots gave away`() {
        val inside = listOf(49, 51, 64, 81, 98).map { rectangle(1, 1, it, 98) }
        val beside = listOf(10, 50, 90, 95, 98).map { rectangle(100 - it, 0, 300, 100) }
        // A pond, and the same plot drawn twice, are no other sign of what the plot is.
        val others = listOf(emptyList(), listOf(rectangle(99, 40, 1, 5)), listOf(field))
        for (other in inside + beside) {
            for (more in others) {
                val file = listOf(field, other) + more
                val site =
                    saved(
                        draft(
                            *file.toTypedArray(),
                        ).mark(Selection.Places(1, 2), Mark.PLOT, Drawn.names, now).keep(2, 1),
                    )
                val again = draft(*file.toTypedArray(), current = site)

                again
                    .reviewed(site)
                    .changesAgainst(site)
                    .map { it.kind }
                    .toSet() shouldBe setOf(ChangeKind.UNCHANGED)
                again
                    .confirm(1, now, site)
                    .land.plots
                    .map { it.id } shouldContainExactlyInAnyOrder
                    site.plots.map { it.id }
            }
        }
    }

    @Test
    fun `an area over 2 plots of which the file draws neither is the one that it is more like`() {
        val site = savedBefore(rectangle(0, 0, 40, 100), rectangle(40, 0, 90, 100))

        draft(field, current = site)[1].match?.id shouldBe site.plots.last().id
    }

    @Test
    fun `a corrected file keeps both plots, also when the inner one has the land (Q24, A120)`() {
        // In the middle, along 1 edge of the outer plot, and in its corner.
        val places =
            listOf<
                (
                    Int,
                    Int,
                ) -> AreaShape,
            >(
                { w, x -> rectangle(1 + x, 1, w, 98) },
                { w, x -> rectangle(x, 0, w, 100) },
                { w, x -> rectangle(x, 0, w, 60) },
            )
        for (width in listOf(20, 50, 80)) {
            for (innerAt in places) {
                val inner = innerAt(width, 0)
                val site = saved(plots(field, inner).keep(2, 1))

                val grown = draft(rectangle(0, 0, 105, 100), inner, current = site)
                grown.reviewed(site).changesAgainst(site).map { it.kind to it.place } shouldContainExactly
                    listOf(ChangeKind.CORRECTED to 1, ChangeKind.UNCHANGED to 2)

                // The outer plot has the rest of the land, so it changes too.
                val moved = draft(field, innerAt(width, 3), current = site)
                moved.reviewed(site).changesAgainst(site).map { it.kind to it.place } shouldContainExactly
                    listOf(ChangeKind.CORRECTED to 1, ChangeKind.CORRECTED to 2)
            }
        }
    }

    @Test
    fun `an outer plot with 2 plots inside it keeps its ID when it changes`() {
        val inner = listOf(rectangle(5, 5, 40, 90), rectangle(55, 5, 40, 90))
        val site = saved(plots(field, *inner.toTypedArray()).keep(2, 1).keep(3, 1))

        val again = draft(rectangle(0, 0, 105, 100), *inner.toTypedArray(), current = site)

        again.reviewed(site).changesAgainst(site).map { it.kind to it.place } shouldContainExactly
            listOf(ChangeKind.CORRECTED to 1, ChangeKind.UNCHANGED to 2, ChangeKind.UNCHANGED to 3)
    }

    @Test
    fun `the same file again keeps a joined plot, also when it is most like 1 of the areas it was joined from`() {
        val areas = arrayOf(rectangle(0, 0, 30, 100), rectangle(20, 0, 100, 100), rectangle(-100, 0, 125, 60))
        val site = saved(plots(*areas).joinPlots(1, 2, null, now).keep(3, 4))

        val again = draft(*areas, current = site)

        again.reviewed(site).changesAgainst(site).map { it.kind } shouldContainExactly
            List(2) { ChangeKind.UNCHANGED }
    }

    @Test
    fun `the outline of many plots is not the 1 that the file leaves out`() {
        val parcels = List(4) { rectangle(it * 60, 0, 50, 100) }
        val site = savedBefore(*parcels.toTypedArray())

        val again = draft(rectangle(0, 0, 230, 100), *parcels.take(3).toTypedArray(), current = site)

        again.shapes.take(4).map { it.match?.id } shouldContainExactly listOf(null) + site.plots.take(3).map { it.id }
    }

    @Test
    fun `the outline of plots that changed is still none of them`() {
        val parcels = List(4) { rectangle(it * 50, 0, 50, 100) }
        for (count in 2..4) {
            val site = savedBefore(*parcels.take(count).toTypedArray())
            val changed = List(count) { rectangle(it * 50, 0, 49, 90) }

            val again = draft(rectangle(0, 0, count * 50, 100), *changed.toTypedArray(), current = site)

            again[1].match shouldBe null
            again.shapes
                .drop(1)
                .take(count)
                .map { it.match?.id } shouldContainExactly site.plots.map { it.id }
        }
    }

    @Test
    fun `the outline of 2 plots is neither of them when the file draws the smaller one too, moved or in pieces`() {
        val small = rectangle(0, 0, 40, 100)
        val large = rectangle(40, 0, 60, 100)
        val site = savedBefore(small, large)
        val drawn =
            listOf(
                listOf(rectangle(0, 0, 38, 100)),
                List(3) { rectangle(0, it * 33, 40, 33) },
            )
        for (parts in drawn) {
            val again = draft(field, large, *parts.toTypedArray(), current = site)

            again[1].match shouldBe null
            again.shapes.drop(2).mapNotNull { it.match?.id } shouldContainExactly listOf(site.plots.first().id)
        }
    }

    @Test
    fun `a corrected file with the same overlap leaves the land with the plot that has it, and does not ask (A144)`() {
        val site = saved(plots(field, beside).keep(2, 1))
        // The east plot now reaches 20 m further, and the overlap is the same.
        val again = draft(field, rectangle(90, 0, 100, 100), current = site)

        again.states(site) shouldContainExactly listOf(Triple(listOf(1, 2), KEPT_AS_NOW, 2))
        again.reviewed(site).changesAgainst(site).map { it.kind } shouldContainExactly
            listOf(ChangeKind.UNCHANGED, ChangeKind.CORRECTED)
        // The same when the plot without the land is the one that changed.
        val west = draft(rectangle(-20, 0, 120, 100), beside, current = site)
        west.states(site) shouldContainExactly listOf(Triple(listOf(1, 2), KEPT_AS_NOW, 2))
        // The user can still decide otherwise.
        again.keep(1, 2, site).savedAreas(site) shouldContainExactly listOf(10_000L, 9_000L)
    }

    @Test
    fun `a new overlap in a corrected file is asked, although 1 plot has the land now (issue 216)`() {
        val apart = rectangle(150, 0, 100, 100) to rectangle(80, 0, 170, 100)
        val atACorner = rectangle(100, 100, 100, 100) to rectangle(80, 80, 120, 120)
        for ((today, corrected) in listOf(apart, atACorner)) {
            val site = saved(plots(field, today))
            val moved = draft(field, corrected, current = site)

            moved.shapes.map { it.match?.id } shouldContainExactly site.plots.map { it.id }
            moved.states(site) shouldContainExactly listOf(Triple(listOf(1, 2), TO_SOLVE, null))
        }
    }

    @Test
    fun `the outline of many plots is none of them, although each other plot has the rest of it`() {
        val parcels = List(4) { rectangle(it * 50, 0, 50, 100) }
        val site = savedBefore(*parcels.toTypedArray())
        val moved = rectangle(0, 0, 49, 100)

        val again = draft(rectangle(0, 0, 200, 100), moved, *parcels.drop(1).toTypedArray(), current = site)

        again[1].match shouldBe null
        again[2].match?.id shouldBe site.plots.first().id
    }

    @Test
    fun `a site that was saved with an overlap is solved without a file, and its plots keep their IDs`() {
        val site = savedBefore(field, beside, rectangle(169.5, 0, 50, 100))
        val edit = Drawn.edit(site)

        site.plotsShareLand shouldBe true
        edit.states(site) shouldContainExactly
            listOf(Triple(listOf(1, 2), TO_SOLVE, null), Triple(listOf(2, 3), STRIP_FIXED, 2))
        shouldThrow<ConfirmationRefused> { edit.confirm(1, now, site) }
        val kept = edit.keep(1, 2, site)
        kept
            .confirm(1, now, site)
            .land.plots
            .map { it.id } shouldContainExactly site.plots.map { it.id }
        kept.reviewed(site).changesAgainst(site).map { it.corrected } shouldContainExactly
            listOf(emptySet(), setOf(Correction.SHAPE), setOf(Correction.SHAPE))
        kept.savedAreas(site) shouldContainExactly listOf(10_000L, 7_000L, 4_950L)
    }

    @Test
    fun `the import says which plots were joined, also when a joined plot was joined again`() {
        val draft = plots(field, beside, rectangle(160, 0, 80, 100), rectangle(300, 0, 50, 50))
        val once = draft.joinPlots(1, 2, null, now)
        val twice = once.joinPlots(3, 5, null, now)

        draft.joinedPlots.shouldBeEmpty()
        once.joinedPlots shouldContainExactly listOf(PlotJoin(5, listOf(1, 2)))
        twice.joinedPlots shouldContainExactly listOf(PlotJoin(6, listOf(1, 2, 3)))
        twice.undo(now).joinedPlots shouldBe once.joinedPlots
        twice.mark(6, Mark.LEFT_OUT).joinedPlots.shouldBeEmpty()
    }

    @Test
    fun `a strip that was fixed when the draft started is no change of the user's (A157)`() {
        val site = savedBefore(field, rectangle(99.5, 0, 50, 100), rectangle(140, 0, 80, 100))
        val edit = Drawn.edit(site)

        edit.changedByUser shouldBe false
        edit.reviewed(site).changesAgainst(site).any { it.kind == ChangeKind.CORRECTED } shouldBe true
        edit.keep(3, 2, site).changedByUser shouldBe true
        edit.joinPlots(2, 3, site, now).changedByUser shouldBe true
    }

    @Test
    fun `joining without a file keeps the ID of the larger plot, and the other one is removed`() {
        val tree = point(5, 5)
        val obstacle = ConfirmedObstacle(null, "Tree", tree, Drawn.facts(ObstacleKind.TREE, tree))
        val site = Drawn.newSite(Drawn.land(beside, field, obstacles = listOf(obstacle))).revision
        val joined = Drawn.edit(site).joinPlots(1, 2, site, now)

        joined
            .confirm(1, now, site)
            .land.plots
            .map { it.id } shouldContainExactly listOf(site.plots[1].id)
        joined.reviewed(site).changesAgainst(site).map { it.kind } shouldContainExactly
            listOf(ChangeKind.REMOVED, ChangeKind.CORRECTED, ChangeKind.UNCHANGED)
        // A plot that was joined is no obstacle that can be brought back.
        joined.isRemoved(joined[1]) shouldBe false
        shouldThrow<ChangeRefused> { joined.bringBackObstacle(1, now) }.reason shouldBe Refusal.NOT_AN_OBSTACLE
    }
}
