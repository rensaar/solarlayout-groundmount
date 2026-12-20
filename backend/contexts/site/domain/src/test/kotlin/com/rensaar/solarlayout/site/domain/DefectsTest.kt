package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.DefectKind.CROSSING_HOLE
import com.rensaar.solarlayout.site.domain.DefectKind.GAP
import com.rensaar.solarlayout.site.domain.DefectKind.OTHER
import com.rensaar.solarlayout.site.domain.DefectKind.SELF_CROSSING
import com.rensaar.solarlayout.site.domain.DefectState.OPEN
import com.rensaar.solarlayout.site.domain.DefectState.REPAIRED
import com.rensaar.solarlayout.site.domain.DefectState.RESOLVED
import com.rensaar.solarlayout.site.domain.DefectState.UNDONE
import com.rensaar.solarlayout.site.domain.Drawn.corners
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.path
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.collections.shouldHaveSize
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** What is wrong with an uploaded shape, what the draft repairs by itself, and what the user resolves. */
class DefectsTest {
    /** A boundary of 100 m by 100 m, drawn as a line whose last corner is this far from its first. */
    private fun openBy(metres: Double) = line(0 to 0, 200 to 0, 200 to 200, 0 to 200, 0 to metres)

    /** A field with a loop of [size]² / 2 m² where its boundary crosses itself, beyond its corner at (100, 100). */
    private fun crossed(size: Double) =
        AreaShape(path(0 to 0, 100 to 0, 100 to 100 + size, 100 + size to 100, 0 to 100, 0 to 0))

    /** Within 1 mm of this point of the field. */
    private infix fun Position.shouldBeAt(point: Pair<Number, Number>) {
        val expected = Drawn.at(point.first.toDouble(), point.second.toDouble())
        longitude shouldBe (expected.longitude plusOrMinus 1e-8)
        latitude shouldBe (expected.latitude plusOrMinus 1e-8)
    }

    private fun DraftShape.states() = defects.map { it.kind to it.state }

    private fun SiteImport.resolve(resolution: Resolution) = resolve(1, resolution, null, Drawn.now)

    private fun SiteImport.undo(kind: DefectKind) = undoRepair(1, kind, null, Drawn.now)

    @Test
    fun `a line is checked for a gap only when it is marked as a plot`() {
        val unmarked = draft(openBy(60.0))
        val asObstacle = unmarked.mark(1, Mark.OBSTACLE)
        val asPlot = unmarked.mark(1, Mark.PLOT)

        unmarked[1].defects.shouldBeEmpty()
        asObstacle[1].shape shouldBe openBy(60.0)
        asObstacle[1].defects.shouldBeEmpty()
        asPlot[1].states() shouldContainExactly listOf(GAP to REPAIRED)
        asPlot[1]
            .defects
            .single()
            .gap
            .shouldNotBeNull()
            .metres shouldBe (60.0 plusOrMinus 0.001)
        asPlot[1].repaired shouldBe AreaShape(openBy(60.0).positions + openBy(60.0).positions.first())
        // The line as uploaded is kept, so that marking it as an obstacle brings it back.
        asPlot.mark(1, Mark.OBSTACLE)[1].shape shouldBe openBy(60.0)
    }

    @Test
    fun `a gap over 100 m stays open until the user closes it with a straight line`() {
        val draft = draft(openBy(101.0)).mark(1, Mark.PLOT)
        val closed = draft.resolve(Resolution.CloseWithStraightLine)

        draft[1].states() shouldContainExactly listOf(GAP to OPEN)
        draft[1].repaired.shouldBeNull()
        closed[1].states() shouldContainExactly listOf(GAP to RESOLVED)
        closed[1].repaired.shouldNotBeNull()
    }

    @Test
    fun `an undone repair stays undone until the user resolves it (Q66)`() {
        val undone = draft(openBy(60.0)).mark(1, Mark.PLOT).undo(GAP)
        val closed = undone.resolve(Resolution.CloseWithStraightLine)

        undone[1].states() shouldContainExactly listOf(GAP to UNDONE)
        undone[1].hasOpenDefect shouldBe true
        undone[1].repaired.shouldBeNull()
        closed[1].states() shouldContainExactly listOf(GAP to RESOLVED)
        shouldThrow<ChangeRefused> { undone.undo(GAP) }.reason shouldBe Refusal.NO_SUCH_DEFECT
    }

    @Test
    fun `undoing the user's own choice brings back the state before it (A40)`() {
        val closedAgain = draft(openBy(60.0)).mark(1, Mark.PLOT).undo(GAP).resolve(Resolution.CloseWithStraightLine)
        val neverRepaired = draft(openBy(150.0)).mark(1, Mark.PLOT).resolve(Resolution.CloseWithStraightLine)
        val partKept = draft(crossed(1.0)).undo(SELF_CROSSING).resolve(Resolution.KeepPart(0))
        val largeLoopCut = draft(crossed(20.0)).resolve(Resolution.KeepPart(0))

        closedAgain.undo(GAP)[1].states() shouldContainExactly listOf(GAP to UNDONE)
        neverRepaired.undo(GAP)[1].states() shouldContainExactly listOf(GAP to OPEN)
        partKept.undo(SELF_CROSSING)[1].states() shouldContainExactly listOf(SELF_CROSSING to UNDONE)
        largeLoopCut.undo(SELF_CROSSING)[1].states() shouldContainExactly listOf(SELF_CROSSING to OPEN)
    }

    @Test
    fun `a loop up to 1 m² in an area is removed when the draft starts`() {
        val shape = draft(crossed(1.0))[1]

        shape.states() shouldContainExactly listOf(SELF_CROSSING to REPAIRED)
        shape.defects
            .single()
            .loop
            .shouldNotBeNull()
            .squareMetres shouldBe (0.5 plusOrMinus 0.01)
        shape.measuredArea.shouldNotBeNull().squareMetres shouldBe (10_000.0 plusOrMinus 1.0)
        // Corners that are not part of the loop stay exactly where the file put them.
        shape.repaired
            .shouldNotBeNull()
            .outer
            .filter { it in crossed(1.0).outer }
            .toSet() shouldHaveSize 3
    }

    @Test
    fun `for a larger loop the user chooses which part to keep, knowing the area of each`() {
        val draft = draft(crossed(40.0))

        draft[1].states() shouldContainExactly listOf(SELF_CROSSING to OPEN)
        draft[1].parts shouldHaveSize 2

        val small = draft.resolve(Resolution.KeepPart(1))[1]
        small.states() shouldContainExactly listOf(SELF_CROSSING to RESOLVED)
        small.repaired shouldBe draft[1].parts[1].shape
        small.measuredArea.shouldNotBeNull().squareMetres shouldBe (800.0 plusOrMinus 1.0)
        // Each part's area is the one it has once kept.
        draft[1].parts.map { it.area } shouldBe
            listOf(draft.resolve(Resolution.KeepPart(0))[1].measuredArea, small.measuredArea)
    }

    @Test
    fun `a gap or a loop gives the limit up to which it is repaired without asking`() {
        val gaps = listOf(draft(openBy(60.0)), draft(openBy(101.0))).map { it.mark(1, Mark.PLOT)[1].defects.single() }
        val loops = listOf(draft(crossed(1.0)), draft(crossed(40.0))).map { it[1].defects.single() }
        val loopedHole = path(40 to 40, 60 to 60, 60 to 40, 40 to 60, 40 to 40)

        gaps.map { it.state to it.gapLimit } shouldContainExactly
            listOf(REPAIRED to Length(100.0), OPEN to Length(100.0))
        gaps.map { it.loopLimit } shouldContainExactly listOf(null, null)
        loops.map { it.state to it.loopLimit } shouldContainExactly listOf(REPAIRED to Area(1.0), OPEN to Area(1.0))
        loops.map { it.gapLimit } shouldContainExactly listOf(null, null)
        val holeWithLoop = draft(rectangle(0, 0, 100, 100, loopedHole))[1].defects.single()
        holeWithLoop.loopLimit shouldBe Area(1.0)
        holeWithLoop.loop.shouldNotBeNull().squareMetres shouldBe (100.0 plusOrMinus 0.01)
        // A hole drawn out and back along 2 sides has no part with an area: no loop is over the limit.
        val flatHole = draft(rectangle(0, 0, 100, 100, path(40 to 40, 60 to 40, 60 to 60, 60 to 40, 40 to 40)))[1]
        flatHole.defects.map { it.reason } shouldContainExactly listOf(OtherReason.LOOP_IN_A_HOLE)
        listOf(flatHole.defects.single().loop, flatHole.defects.single().loopLimit) shouldContainExactly
            listOf(null, null)
        // Nothing else is repaired by its size.
        val flat = draft(AreaShape(path(0 to 0, 100 to 0, 0 to 0)))[1].defects.single()
        listOf(flat.gapLimit, flat.loopLimit) shouldContainExactly listOf(null, null)
    }

    @Test
    fun `a gap is located halfway between its ends, and a crossing at its largest loop (A66)`() {
        val gap = draft(openBy(101.0)).mark(1, Mark.PLOT)[1].defects.single()
        // Its top edge crosses itself at (140, 110) with a loop of 100 m², then at (70, 120) with 1 of 400 m².
        val small = path(200 to 100, 150 to 100, 130 to 120, 150 to 120, 130 to 100)
        val large = path(90 to 100, 50 to 140, 90 to 140, 50 to 100)
        val twice = AreaShape(path(0 to 0, 200 to 0) + small + large + path(0 to 100, 0 to 0))
        val crossing = draft(twice)[1].defects.single()
        val cutHole = draft(rectangle(0, 0, 100, 100, corners(80, 40, 40, 20)))[1].defects.single()

        gap.location.shouldNotBeNull() shouldBeAt (0 to 50.5)
        crossing.kind shouldBe SELF_CROSSING
        crossing.location.shouldNotBeNull() shouldBeAt (70 to 120)
        cutHole.kind shouldBe CROSSING_HOLE
        cutHole.location.shouldBeNull()
    }

    @Test
    fun `after undoing a removed loop the user chooses the part to keep`() {
        val undone = draft(crossed(1.0)).undo(SELF_CROSSING)

        undone[1].states() shouldContainExactly listOf(SELF_CROSSING to UNDONE)
        undone.resolve(Resolution.KeepPart(0))[1].hasOpenDefect shouldBe false
    }

    @Test
    fun `a boundary that was closed is then checked for loops`() {
        val open = LineShape(crossed(1.0).outer.dropLast(1) + path(0 to 20))
        val draft = draft(open).mark(1, Mark.PLOT)

        draft[1].states() shouldContainExactly listOf(GAP to REPAIRED, SELF_CROSSING to REPAIRED)
        // Undoing the loop keeps the gap closed; undoing the gap leaves no boundary to check.
        draft.undo(SELF_CROSSING)[1].states() shouldContainExactly listOf(GAP to REPAIRED, SELF_CROSSING to UNDONE)
        draft.undo(GAP)[1].states() shouldContainExactly listOf(GAP to UNDONE)
    }

    @Test
    fun `a spike has no area, so it is removed like a small loop`() {
        val spiked = AreaShape(path(0 to 0, 100 to 0, 100 to 100, 100 to 150, 100 to 100, 0 to 100, 0 to 0))

        draft(spiked)[1].states() shouldContainExactly listOf(SELF_CROSSING to REPAIRED)
        draft(spiked)[1].measuredArea.shouldNotBeNull().squareMetres shouldBe (10_000.0 plusOrMinus 1.0)
    }

    @Test
    fun `an area that the file leaves open is checked for its gap at the start`() {
        val draft = draft(AreaShape(corners(0, 0, 80, 80).dropLast(1)))

        draft[1].states() shouldContainExactly listOf(GAP to REPAIRED)
    }

    @Test
    fun `a hole that crosses the outer edge is cut there`() {
        // 10 m by 20 m of the hole lies in the field, and as much outside it.
        val field = rectangle(0, 0, 100, 100, corners(90, 40, 20, 20), corners(10, 10, 5, 5))
        val shape = draft(field)[1]

        shape.states() shouldContainExactly listOf(CROSSING_HOLE to REPAIRED)
        shape.defects
            .single()
            .outside
            .shouldNotBeNull()
            .squareMetres shouldBe (200.0 plusOrMinus 0.1)
        shape.measuredArea.shouldNotBeNull().squareMetres shouldBe (9_775.0 plusOrMinus 1.0)
        shape.repaired.shouldNotBeNull().holes shouldContainExactly listOf(field.holes.last())
        // The field's own corners stay exactly where the file put them.
        shape.repaired.outer
            .filter { it in field.outer }
            .toSet() shouldHaveSize 4
    }

    @Test
    fun `after undoing the cut of a hole, the shape can only be left out`() {
        val undone = draft(rectangle(0, 0, 100, 100, corners(90, 40, 20, 20))).undo(CROSSING_HOLE)

        undone[1].states() shouldContainExactly listOf(CROSSING_HOLE to UNDONE)
        undone[1].repaired.shouldBeNull()
        shouldThrow<ChangeRefused> { undone.resolve(Resolution.CloseWithStraightLine) }
        shouldThrow<ChangeRefused> { undone.resolve(Resolution.KeepPart(0)) }
        shouldThrow<ChangeRefused> { undone.undo(CROSSING_HOLE) }
    }

    @Test
    fun `a shape that can only be left out takes no other mark, and once left out it stops nothing (Q56)`() {
        val undone = draft(rectangle(0, 0, 100, 100, corners(90, 40, 20, 20))).undo(CROSSING_HOLE)
        val divided = draft(rectangle(0, 0, 100, 100, corners(40, -10, 20, 120)))

        for (draft in listOf(undone, divided)) {
            draft[1].marks shouldContainExactly listOf(Mark.LEFT_OUT)
            for (mark in listOf(Mark.PLOT, Mark.OBSTACLE)) {
                shouldThrow<ChangeRefused> { draft.mark(Selection.Places(setOf(1)), mark, Drawn.names, Drawn.now) }
                    .reason shouldBe Refusal.CANNOT_BE_THAT
            }
            val leftOut = draft.mark(Selection.Places(setOf(1)), Mark.LEFT_OUT, Drawn.names, Drawn.now)
            leftOut
                .readiness(null, null, SetbackRules(Setbacks.table))
                .blockers
                .filter { it.kind == ProblemKind.OPEN_DEFECT }
                .shouldBeEmpty()
        }
        // A shape whose open defect the user can still fix takes any mark.
        draft(openBy(150.0))[1].marks shouldContainExactly listOf(Mark.PLOT, Mark.OBSTACLE, Mark.LEFT_OUT)
    }

    @Test
    fun `a hole that divides the land, or covers it, cannot be cut`() {
        val divided = rectangle(0, 0, 100, 100, corners(40, -10, 20, 120))
        val covered = rectangle(0, 0, 100, 100, corners(-10, -10, 120, 120))

        for (shape in listOf(divided, covered)) {
            draft(shape)[1].states() shouldContainExactly listOf(OTHER to OPEN)
        }
    }

    @Test
    fun `a hole that crosses the edge of the part to keep is cut there too`() {
        // The hole crosses the field's west edge. Its large loop lies at the other corner.
        val draft = draft(AreaShape(crossed(40.0).outer, listOf(corners(-10, 40, 20, 20))))
        val kept = draft.resolve(Resolution.KeepPart(0))

        draft[1].states() shouldContainExactly listOf(SELF_CROSSING to OPEN)
        kept[1].states() shouldContainExactly listOf(SELF_CROSSING to RESOLVED, CROSSING_HOLE to REPAIRED)
        kept[1].measuredArea.shouldNotBeNull().squareMetres shouldBe (9_800.0 plusOrMinus 1.0)
        kept.undo(CROSSING_HOLE)[1].hasOpenDefect shouldBe true
        // The other part has no hole.
        draft.resolve(Resolution.KeepPart(1))[1].states() shouldContainExactly listOf(SELF_CROSSING to RESOLVED)
    }

    @Test
    fun `an other defect says why, with too few corners, a hole that cannot be cut or a loop in a hole`() {
        val loopedHole = path(40 to 40, 60 to 60, 60 to 40, 40 to 60, 40 to 40)
        val reasons =
            mapOf(
                AreaShape(path(0 to 0, 100 to 0, 0 to 0)) to OtherReason.TOO_FEW_CORNERS,
                // 3 different corners on 1 line enclose no area (Q53).
                AreaShape(path(0 to 0, 50 to 0, 100 to 0, 0 to 0)) to OtherReason.TOO_FEW_CORNERS,
                rectangle(0, 0, 100, 100, corners(40, -10, 20, 120)) to OtherReason.HOLE_CANNOT_BE_CUT,
                rectangle(0, 0, 100, 100, corners(200, 200, 10, 10)) to OtherReason.HOLE_CANNOT_BE_CUT,
                rectangle(0, 0, 100, 100, loopedHole) to OtherReason.LOOP_IN_A_HOLE,
            )

        for ((shape, reason) in reasons) {
            draft(shape)[1].defects.map { it.kind to it.reason } shouldContainExactly listOf(OTHER to reason)
        }
        draft(rectangle(0, 0, 100, 100))[1].defects.shouldBeEmpty()
    }

    @Test
    fun `any other defect can only be left out`() {
        val flat = draft(AreaShape(path(0 to 0, 100 to 0, 0 to 0)))
        val strayHole = draft(rectangle(0, 0, 100, 100, corners(200, 200, 10, 10)))

        for (draft in listOf(flat, strayHole)) {
            draft[1].states() shouldContainExactly listOf(OTHER to OPEN)
            shouldThrow<ChangeRefused> { draft.resolve(Resolution.CloseWithStraightLine) }
            shouldThrow<ChangeRefused> { draft.resolve(Resolution.KeepPart(0)) }
            shouldThrow<ChangeRefused> { draft.undo(OTHER) }
        }
    }

    @Test
    fun `Solapur has 2 small loops, 1 in a plot and 1 in a pond`() {
        val draft = draft(*SampleFiles.areas("Solapur.kmz").toTypedArray())

        val repaired = draft.shapes.flatMap { it.defects }
        repaired.map { it.kind to it.state }.toSet() shouldContainExactly setOf(SELF_CROSSING to REPAIRED)
        repaired.map { it.loop.shouldNotBeNull().squareMetres }.sorted().let { (pond, plot) ->
            pond shouldBe (0.05 plusOrMinus 0.01)
            plot shouldBe (0.29 plusOrMinus 0.01)
        }
    }

    @Test
    fun `Salgar has 1 parcel with a hole across its edge, which is cut`() {
        val draft = draft(*SampleFiles.areas("Salgar.kmz").toTypedArray())

        val parcel = draft.shapes.single { it.defects.isNotEmpty() }
        parcel.place shouldBe 280
        parcel.states() shouldContainExactly listOf(CROSSING_HOLE to REPAIRED)
        parcel.defects
            .single()
            .outside
            .shouldNotBeNull()
            .squareMetres shouldBe (341.0 plusOrMinus 5.0)
        parcel.measuredArea.shouldNotBeNull().squareMetres shouldBe (46_860.0 plusOrMinus 500.0)
    }
}
