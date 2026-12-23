package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.Drawn.corners
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.land
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.newSite
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.path
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import kotlin.math.roundToInt

/** The outlines of a file that may be the site's boundary, and what accepting 1 does (Q68 to Q70). */
class SuggestedOutlinesTest {
    private val pond = rectangle(40, 40, 10, 10)

    /** A site of 1 plot, 200 m by 100 m. */
    private val siteOf1 = Drawn.newSite(Drawn.land(rectangle(0, 0, 200, 100))).revision
    private val plot = siteOf1.plots.single()

    private fun inFolder(
        folder: String,
        vararg shapes: Shape,
    ) = shapes.map { UploadedShape(null, listOf(folder), it) }

    /** A boundary of 400 m by 400 m in 3 lines, 1 of them drawn the other way, whose ends lie [gap] apart. */
    private fun pieces(gap: Number = 0) =
        arrayOf<Shape>(
            line(0 to 0, 400 to 0),
            line(400 to 400, 400 to 200, 400 to 0),
            line(400 to 400, 0 to 400, 0 to gap),
        )

    private fun SiteImport.places() = suggestedOutlines.map { it.places }

    private fun SiteImport.accept(
        vararg numbers: Int,
        current: SiteRevision? = null,
    ) = acceptOutlines(numbers.toSet(), ObstacleWords(ObstacleWordList.words), names, current, now)

    @Test
    fun `each area that stands alone is suggested, whatever it holds, the largest first (Q76)`() {
        val draft =
            draft(
                rectangle(0, 0, 100, 100),
                pond,
                rectangle(1000, 0, 300, 300),
                point(1050, 50),
                rectangle(2000, 0, 200, 200),
            )

        draft.places() shouldContainExactly listOf(listOf(3), listOf(5), listOf(1))
        draft.suggestedOutlines.map { it.name } shouldContainExactly listOf("Shape 3", "Shape 5", "Shape 1")
        draft.suggestedOutlines
            .first()
            .area.squareMetres shouldBe (90_000.0 plusOrMinus 1.0)
    }

    @Test
    fun `a closed line is suggested only when it holds an area or a line (Q69, A42)`() {
        val closed = line(0 to 0, 400 to 0, 400 to 400, 0 to 400, 0 to 0)

        draft(closed, line(10 to 10, 20 to 20)).places() shouldContainExactly listOf(listOf(1))
        draft(closed, point(50, 50)).places().shouldBeEmpty()
    }

    @Test
    fun `an outline inside a suggested outline is not suggested, also after the outer 1 is left out (A42, A48)`() {
        val draft = draft(rectangle(0, 0, 300, 300), rectangle(20, 20, 100, 100), pond)

        draft.places() shouldContainExactly listOf(listOf(1))
        draft.mark(1, Mark.LEFT_OUT).places() shouldContainExactly listOf(listOf(1))
    }

    @Test
    fun `land that touches, overlaps or lies within 1 m is suggested as 1 outer boundary (Q72)`() {
        fun outlinesWith(gap: Number) =
            draft(rectangle(0, 0, 100, 100), rectangle(100 + gap.toDouble(), 0, 100, 100)).suggestedOutlines

        for (gap in listOf(-20, 0, 0.9)) {
            val outline = outlinesWith(gap).single()
            outline.places shouldContainExactly listOf(1, 2)
            outline.name.shouldBeNull()
            outline.area.squareMetres shouldBe (100.0 * (200 + gap.toDouble()) plusOrMinus 1.0)
        }
        outlinesWith(1.1).size shouldBe 2
    }

    @Test
    fun `an outline that others cover together is no part of the boundary, and is inside it (Q73)`() {
        val draft = draft(rectangle(0, 0, 200, 200), rectangle(200, 0, 200, 200), rectangle(150, 50, 100, 100), pond)

        draft.places() shouldContainExactly listOf(listOf(1, 2))
        val accepted = draft.accept(1)
        accepted.shapesInside.single().places shouldContainExactly setOf(3, 4)
        // The separate pieces stay available by hand.
        accepted.mark(3, Mark.PLOT)[3].mark shouldBe Mark.PLOT
    }

    @Test
    fun `a closed line that holds nothing does not join the land beside it (A50)`() {
        val arrow = line(90 to 40, 130 to 40, 130 to 60, 90 to 40)

        draft(rectangle(0, 0, 100, 100), pond, arrow).places() shouldContainExactly listOf(listOf(1))
    }

    @Test
    fun `land that the boundary encloses stays a hole, unless it is up to 1 m wide on average (A51)`() {
        // 2 areas that share an edge, with a notch of these corners left out of the first along it.
        fun holesAround(vararg notch: Pair<Number, Number>): Int {
            val west = path(0 to 0, 50 to 0, 50 to 40, *notch, 50 to 60, 50 to 100, 0 to 100, 0 to 0)
            val draft = draft(AreaShape(west), rectangle(50, 0, 50, 100))
            return draft.shapeOf(draft.suggestedOutlines.single()).holes.size
        }

        holesAround(30 to 40, 30 to 60) shouldBe 1
        // Long and narrow, but wider than 1 m from end to end.
        holesAround(48.8 to 40, 48.8 to 60) shouldBe 1
        // A wedge, 1.3 m wide at 1 end.
        holesAround(48.7 to 40) shouldBe 0
    }

    @Test
    fun `an outline with a defect that the user must resolve is not suggested`() {
        val crossed = AreaShape(path(0 to 0, 100 to 0, 100 to 120, 120 to 100, 0 to 100, 0 to 0))

        draft(crossed, pond).places() shouldContainExactly listOf(listOf(2))
    }

    @Test
    fun `lines of 1 folder that meet are joined, with a gap up to the limit closed (A44)`() {
        fun outlinesWith(gap: Number) =
            draft(inFolder("Boundary", *pieces(gap)) + inFolder("Ponds", pond)).suggestedOutlines

        for (gap in listOf(0, 0.0009, 90)) {
            val outline = outlinesWith(gap).single()
            outline.places shouldContainExactly listOf(1, 2, 3)
            outline.folder shouldContainExactly listOf("Boundary")
            outline.area.squareMetres shouldBe (160_000.0 plusOrMinus 1.0)
        }
        // Only the pond is left.
        outlinesWith(110).map { it.places } shouldContainExactly listOf(listOf(4))
    }

    @Test
    fun `lines of 2 folders are not joined`() {
        val (south, east, rest) = pieces()

        draft(inFolder("A", south, east) + inFolder("B", rest, pond)).places() shouldContainExactly listOf(listOf(4))
    }

    @Test
    fun `a line drawn twice counts once, and both are parts of the outline (A45)`() {
        val draft = draft(inFolder("Boundary", *pieces(), pieces().first()) + inFolder("Ponds", pond))

        draft.places() shouldContainExactly listOf(listOf(1, 2, 3, 4))
        draft.accept(1).leftOut.map { it.place } shouldContainExactly listOf(5)
    }

    @Test
    fun `an accepted area is marked as a plot, and counts as accepted while it is 1`() {
        val draft = draft(rectangle(0, 0, 100, 100), pond)
        val accepted = draft.accept(1)

        fun SiteImport.isAccepted() = isAccepted(suggestedOutlines.single())

        accepted[1].mark shouldBe Mark.PLOT
        accepted.shapes.size shouldBe 2
        draft.isAccepted() shouldBe false
        accepted.isAccepted() shouldBe true
        draft.mark(1, Mark.PLOT).isAccepted() shouldBe true
        accepted.mark(1, Mark.LEFT_OUT).isAccepted() shouldBe false
    }

    @Test
    fun `an outline is called what its shape is called, also after the shape gets a name`() {
        val draft = draft(inFolder("Village", rectangle(0, 0, 100, 100), pond))

        fun SiteImport.name() = nameOf(suggestedOutlines.single())

        draft.name().shouldBeNull()
        draft.accept(1).name() shouldBe "Plot 1"
    }

    @Test
    fun `an accepted outline of lines is 1 plot more, with a default name and its folder (A49)`() {
        val draft = draft(inFolder("Boundary 1", *pieces(gap = 90)) + inFolder("Ponds", pond))
        val accepted = draft.accept(1)

        accepted[5].joinedFrom shouldContainExactly listOf(1, 2, 3)
        accepted[5].name shouldBe "Plot 1"
        accepted[5].folder shouldContainExactly listOf("Boundary 1")
        accepted[5].mark shouldBe Mark.PLOT
        // It gets the checks of any plot, so the user sees the gap that was closed.
        accepted[5].defects.map { it.kind to it.state } shouldContainExactly
            listOf(DefectKind.GAP to DefectState.REPAIRED)
        accepted.closingLengths().keys.shouldBeEmpty()
        accepted.leftOut.map { it.place } shouldContainExactly listOf(4)
        // Accepting it again marks the same plot.
        val again = accepted.mark(5, Mark.LEFT_OUT).accept(1)
        again.shapes.size shouldBe 5
        again[5].mark shouldBe Mark.PLOT
    }

    @Test
    fun `an area is suggested once the user fixes it, and no longer when its repair is undone (A55)`() {
        val crossed = AreaShape(path(0 to 0, 100 to 0, 100 to 120, 120 to 100, 0 to 100, 0 to 0))
        val cut = rectangle(1000, 0, 50, 50, corners(1045, 10, 10, 10))
        val draft = draft(crossed, cut)
        val fixed = draft.resolve(1, Resolution.KeepPart(0), null, now)

        fixed.places() shouldContainExactly listOf(listOf(1), listOf(2))
        fixed.suggestedOutlines
            .first()
            .area.squareMetres shouldBe (10_000.0 plusOrMinus 1.0)
        fixed.shapeOf(fixed.suggestedOutlines.first()) shouldBe fixed[1].shape
        fixed.undoRepair(2, DefectKind.CROSSING_HOLE, null, now).places() shouldContainExactly listOf(listOf(1))
    }

    @Test
    fun `accepting says which outlines are the land, and leaves each other one out (A57)`() {
        val (first, second, third) = listOf(0, 1000, 2000).map { rectangle(it, 0, 100, 100) }
        val current = Drawn.newSite(Drawn.land(rectangle(1000, 0, 100, 90))).revision
        val draft = draft(first, second, third, current = current).mark(3, Mark.OBSTACLE)

        val all = draft.accept(1, 2, current = current)
        val one = all.accept(1, current = current)

        draft[2].match?.state shouldBe MatchState.PROPOSED
        one.shapes.map { it.mark } shouldContainExactly listOf(Mark.PLOT, Mark.LEFT_OUT, Mark.OBSTACLE)
        // Nobody is asked about land that the user said is not theirs.
        one.blockers(current.number).map { it.kind } shouldContainExactly
            listOf(ProblemKind.NO_TYPE)
        one.undo(now).shapes shouldBe all.shapes
    }

    @Test
    fun `clearing an outline that is not joined yet leaves its parts out, but not 1 that is already a plot (A57)`() {
        val draft = draft(rectangle(0, 0, 100, 100), rectangle(100, 0, 100, 100), rectangle(1000, 0, 300, 300))

        val accepted = draft.mark(2, Mark.PLOT).accept(1)

        accepted.shapes.map { it.mark } shouldContainExactly listOf(Mark.LEFT_OUT, Mark.PLOT, Mark.PLOT)
    }

    @Test
    fun `after a fix a larger outline replaces the plots made from its parts or inside it (A55, A58)`() {
        val crossed = AreaShape(path(100 to 0, 200 to 0, 200 to 120, 220 to 100, 100 to 100, 100 to 0))
        val draft = draft(rectangle(0, 0, 100, 100), crossed).accept(1)
        val fixed = draft.resolve(2, Resolution.KeepPart(0), null, now)

        // The plot stays as it is until the user accepts the larger outline.
        fixed.places() shouldContainExactly listOf(listOf(1, 2))
        fixed[1].mark shouldBe Mark.PLOT
        fixed
            .accept(1)
            .shapes
            .filter { it.mark == Mark.PLOT }
            .map { it.place } shouldContainExactly listOf(3)

        val around = AreaShape(path(0 to 0, 400 to 0, 400 to 420, 420 to 400, 0 to 400, 0 to 0))
        val inner = draft(around, rectangle(50, 50, 100, 100)).accept(1)
        val outer = inner.resolve(1, Resolution.KeepPart(0), null, now).accept(1)
        outer.shapes.map { it.mark } shouldContainExactly listOf(Mark.PLOT, Mark.LEFT_OUT)
    }

    @Test
    fun `a plot that the user marks inside an accepted outline stays when it is accepted again`() {
        val marked = draft(rectangle(0, 0, 300, 300), pond).accept(1).mark(2, Mark.PLOT)

        marked.accept(1) shouldBe marked
    }

    @Test
    fun `suggested outlines share no land, so their areas add up`() {
        val draft = draft(*SampleFiles.areas("Solapur.kmz").toTypedArray())
        val shapes = draft.suggestedOutlines.map(draft::shapeOf)

        Land(shapes).area.squareMetres shouldBe
            (draft.suggestedOutlines.sumOf { it.area.squareMetres } plusOrMinus 1.0)
    }

    @Test
    fun `an accepted outline of lines is matched with the current plots`() {
        val current = Drawn.newSite(Drawn.land(rectangle(0, 0, 400, 400))).revision
        val draft = draft(inFolder("Boundary", *pieces()) + inFolder("Ponds", pond), current)

        val accepted = draft.accept(1, current = current)

        accepted[5].match shouldBe Match(current.plots.single().id, MatchState.PROPOSED)
    }

    @Test
    fun `an outline that the import does not suggest cannot be accepted`() {
        val draft = draft(rectangle(0, 0, 100, 100), pond)

        shouldThrow<ChangeRefused> { draft.accept(1, 2) }.reason shouldBe Refusal.NO_SUCH_OUTLINE
        shouldThrow<ChangeRefused> { draft.accept(0) }.reason shouldBe Refusal.NO_SUCH_OUTLINE
    }

    @Test
    fun `real files suggest their outer boundaries, with the areas inside each`() {
        val inside =
            listOf("Solapur.kmz", "Salgar.kmz", "Budharmora.kmz", "Bellary.kmz").associateWith { file ->
                val draft = draft(*SampleFiles.areas(file).toTypedArray())
                val accepted = draft.accept(*IntArray(draft.suggestedOutlines.size) { it + 1 })
                draft.suggestedOutlines.map { outline ->
                    val plot = accepted.placeOf(outline)
                    val areas = accepted.shapesInside.firstOrNull { it.place == plot }?.areas ?: 0
                    (outline.area.squareMetres / 10_000).roundToInt() to areas
                }
            }

        inside shouldBe
            mapOf(
                "Solapur.kmz" to listOf(149 to 2, 72 to 5, 38 to 1, 35 to 6, 30 to 1, 21 to 2),
                // Its 4 villages, with the 2 patches drawn across them inside.
                "Salgar.kmz" to listOf(6730 to 2134),
                "Budharmora.kmz" to listOf(24 to 0),
                // The last is Bellary PS. The lines and points inside are not read here.
                "Bellary.kmz" to listOf(261 to 0, 138 to 0, 38 to 0),
            )
    }

    @Test
    fun `real files that draw only boundaries get each of them suggested (Q76)`() {
        val suggested =
            mapOf(
                "Lakhusar_cleaned.kmz" to 2,
                "Kudlugi.kmz" to 6,
                "KORETI.kml" to 7,
                "Kanotiya.kmz" to 1,
                "Karni-Nagar.kmz" to 1,
                "Thoombali.kmz" to 1,
            )

        suggested.mapValues { (file) -> draft(*SampleFiles.areas(file).toTypedArray()).suggestedOutlines.size } shouldBe
            suggested
    }

    @Test
    fun `the gaps between real parcels leave no holes in their outer boundary (A51)`() {
        val draft = draft(*SampleFiles.areas("Budharmora.kmz").toTypedArray())

        draft.shapeOf(draft.suggestedOutlines.single()).holes.shouldBeEmpty()
    }

    @Test
    fun `the outer edge of a site with 1 plot is as long as the boundary of that plot (Q37)`() {
        listOf("Budharmora.kmz", "KORETI.kml", "Bellary.kmz").forEach { file ->
            val draft = draft(*SampleFiles.areas(file).toTypedArray())
            draft.suggestedOutlines.forEach { outline ->
                val revision = newSite(land(draft.shapeOf(outline))).revision

                revision.perimeter.metres shouldBe (
                    revision.plots
                        .single()
                        .perimeter.metres plusOrMinus 0.1
                )
            }
        }
    }

    private fun SiteImport.matches() = outlineMatches(siteOf1).mapKeys { it.key.places }

    @Test
    fun `an outline says which plot it is and whether it changed, and new land says nothing`() {
        fun matchesOf(shape: Shape) = draft(shape, rectangle(1000, 0, 50, 50), current = siteOf1).matches()

        matchesOf(rectangle(0, 0, 200, 100)) shouldBe
            mapOf(listOf(1) to OutlineMatch(plot.id, "Plot 1", isPiece = false, shapeChanged = false))
        matchesOf(rectangle(0, 0, 200, 90)) shouldBe
            mapOf(listOf(1) to OutlineMatch(plot.id, "Plot 1", isPiece = false, shapeChanged = true))
    }

    @Test
    fun `each outline that a split plot is drawn as is a piece of it`() {
        val draft = draft(rectangle(0, 0, 90, 100), rectangle(110, 0, 90, 100), current = siteOf1)
        val piece = OutlineMatch(plot.id, "Plot 1", isPiece = true, shapeChanged = true)

        draft.matches() shouldBe mapOf(listOf(1) to piece, listOf(2) to piece)
        // Also once it is marked, so that the user can look back.
        draft.accept(1, 2, current = siteOf1).matches() shouldBe mapOf(listOf(1) to piece, listOf(2) to piece)
    }

    @Test
    fun `a joined outline says the match that it gets when it is accepted`() {
        val draft = draft(rectangle(0, 0, 120, 100), rectangle(120, 0, 100, 100), current = siteOf1)

        draft.matches() shouldBe
            mapOf(listOf(1, 2) to OutlineMatch(plot.id, "Plot 1", isPiece = false, shapeChanged = true))
        draft.accept(1, current = siteOf1)[3].match shouldBe Match(plot.id, MatchState.PROPOSED)
    }
}
