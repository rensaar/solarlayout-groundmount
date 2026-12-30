package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.path
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** Undo and Redo of what the user did in a draft (Q78, A59, A60). */
class UndoTest {
    private val field = rectangle(0, 0, 100, 100)
    private val far = rectangle(1000, 0, 50, 50)

    /** The larger part is 100 m by 100 m, and the loop is 20 m by 10 m. */
    private val crossed = AreaShape(path(0 to 0, 100 to 0, 100 to 120, 120 to 100, 0 to 100, 0 to 0))

    /** What the user sees, without the record of the changes. */
    private fun SiteImport.seen() = copy(changes = emptyList())

    private fun refusal(block: () -> Unit) = shouldThrow<ChangeRefused> { block() }.reason

    @Test
    fun `undo reverses the last change, as often as needed, and redo brings each back in order (Q78)`() {
        val started = draft(field, far)
        val first = started.mark(1, Mark.PLOT)
        val second = first.mark(2, Mark.OBSTACLE)

        val undoneOnce = second.undo(now)
        val undoneTwice = undoneOnce.undo(now)

        undoneOnce.seen() shouldBe first.seen()
        undoneTwice.seen() shouldBe started.seen()
        undoneTwice.redo(now).seen() shouldBe first.seen()
        undoneTwice.redo(now).redo(now) shouldBe second
    }

    @Test
    fun `there is nothing to undo at the start, and nothing to redo until something is undone`() {
        val started = draft(field, far)
        val marked = started.mark(1, Mark.PLOT)

        (started.canUndo to started.canRedo) shouldBe (false to false)
        (marked.canUndo to marked.canRedo) shouldBe (true to false)
        marked.undo(now).let { it.canUndo to it.canRedo } shouldBe (false to true)
        refusal { started.undo(now) } shouldBe Refusal.NOTHING_TO_UNDO
        refusal { marked.redo(now) } shouldBe Refusal.NOTHING_TO_REDO
    }

    @Test
    fun `a new change drops what was undone, and an action that changes nothing does not (A59)`() {
        val undone = draft(field, far).mark(1, Mark.PLOT).mark(2, Mark.OBSTACLE).undo(now)

        undone.mark(2, Mark.LEFT_OUT).canRedo shouldBe false
        undone.mark(1, Mark.PLOT) shouldBe undone
    }

    @Test
    fun `1 action on many shapes is 1 change, which keeps only what it touched (A59)`() {
        val many = List(40) { rectangle(it * 100, 0, 50, 50) }.toTypedArray<Shape>()
        val marked = draft(*many).mark(Selection.Places((1..39).toSet()), Mark.PLOT, names, now)

        val change = marked.changes.single()

        change.action shouldBe UserAction.MARK
        change.shapes.map { it.place } shouldContainExactly (1..39).toList()
        change.shapes.first() shouldBe ShapeChange(1, mark = BeforeAndAfter(null, Mark.PLOT))
        marked
            .undo(now)
            .shapes
            .mapNotNull { it.mark }
            .shouldBeEmpty()
    }

    @Test
    fun `a joined plot goes when it is undone, and comes back as it was`() {
        val draft = draft(point(0, 0), point(100, 0), point(100, 100), field)
        val joined = draft.joinPoints(Selection.Places(1, 2, 3), names, null, now)

        joined.undo(now).shapes shouldBe draft.shapes
        joined.undo(now).redo(now) shouldBe joined
    }

    @Test
    fun `an automatic repair is not undone unasked, and undoing it on the shape is a change (A60)`() {
        val open = draft(line(0 to 0, 200 to 0, 200 to 200, 0 to 200, 0 to 60)).mark(1, Mark.PLOT)
        val undoneRepair = open.undoRepair(1, DefectKind.GAP, null, now)

        undoneRepair.undo(now).seen() shouldBe open.seen()
        undoneRepair
            .undo(now)
            .undo(now)[1]
            .mark
            .shouldBeNull()
        draft(AreaShape(path(0 to 0, 200 to 0, 200 to 200, 0 to 200, 0 to 60))).canUndo shouldBe false
    }

    @Test
    fun `undoing a fix brings back the outlines that were suggested before it`() {
        val draft = draft(crossed, far)
        val fixed = draft.resolve(1, Resolution.KeepPart(0), null, now)

        fixed.suggestedOutlines.map { it.places } shouldContainExactly listOf(listOf(1), listOf(2))
        fixed.undo(now).seen() shouldBe draft.seen()
        fixed.undo(now).redo(now) shouldBe fixed
    }

    @Test
    fun `a confirmed match and the match it was taken from come back`() {
        val current = Drawn.newSite(Drawn.land(field)).revision
        val draft = draft(rectangle(0, 0, 100, 40), rectangle(0, 45, 100, 55), current = current)
        val chosen = draft.confirmMatch(1, current.plots.single().id, current)

        chosen.undo(now).seen() shouldBe draft.seen()
        chosen.undo(now).redo(now) shouldBe chosen
    }

    @Test
    fun `undo and redo work on names and facts in a draft from the current revision`() {
        val current = Drawn.newSite(Drawn.land(field)).revision
        val draft = Drawn.edit(current)
        val renamed = draft.describe(1, "North field", null, now)

        renamed.undo(now)[1].name shouldBe "Plot 1"
        renamed.undo(now).redo(now)[1].name shouldBe "North field"
    }

    @Test
    fun `only an edit without any change ends when the user goes back, and an undone change counts (A147)`() {
        val edit = Drawn.edit(Drawn.newSite(Drawn.land(field)).revision)
        val renamed = edit.describe(1, "North field", null, now)

        edit.endsWhenLeft shouldBe true
        renamed.endsWhenLeft shouldBe false
        renamed.undo(now).endsWhenLeft shouldBe false
        edit.discard(now).endsWhenLeft shouldBe false
        draft(field).endsWhenLeft shouldBe false
    }

    @Test
    fun `a change that is undone, or reversed by another one, leaves nothing changed (A157)`() {
        val edit = Drawn.edit(Drawn.newSite(Drawn.land(field)).revision)
        val renamed = edit.describe(1, "North field", null, now)
        val withTree = edit.addObstacle(ObstacleKind.TREE, Drawn.point(20, 20), Drawn.names, now)
        val given = edit.givePlotSetback(GivenSetback(Length(9.0)), now)

        for (changed in listOf(renamed, withTree, given)) {
            changed.changedByUser shouldBe true
            changed.undo(now).changedByUser shouldBe false
            changed.undo(now).redo(now).changedByUser shouldBe true
        }
        renamed.describe(1, "Plot 1", null, now).changedByUser shouldBe false
        withTree.removeObstacle(2, now).changedByUser shouldBe false
        given.givePlotSetback(GivenSetback(edit.plotSetback), now).changedByUser shouldBe false
    }

    @Test
    fun `a confirmed or discarded import is not undone, and keeps no changes`() {
        val marked = draft(field, far).mark(1, Mark.PLOT)

        for (closed in listOf(marked.confirm(null, now).import, marked.discard(now))) {
            closed.canUndo shouldBe false
            closed.changes.shouldBeEmpty()
            shouldThrow<ImportClosed> { closed.undo(now) }
            shouldThrow<ImportClosed> { closed.redo(now) }
        }
    }
}
