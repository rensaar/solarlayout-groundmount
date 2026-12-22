package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.Drawn.edit
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.path
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.assertions.withClue
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import io.kotest.matchers.shouldNotBe
import org.junit.jupiter.api.Test

/** Obstacles that the user adds, draws again, removes and brings back without a file (Q87). */
class ObstaclesByHandTest {
    private val field = rectangle(0, 0, 100, 100)
    private val road = line(0 to 10, 100 to 10)

    /** Revision 1: a plot at place 1, and at place 2 a road from a file. */
    private val current = siteWith(ConfirmedObstacle(null, "Road", road, Drawn.facts(ObstacleKind.ROAD, road)))
    private val draft = edit(current)

    private fun siteWith(vararg obstacles: ConfirmedObstacle) =
        Drawn.newSite(Drawn.land(field, obstacles = obstacles.toList())).revision

    private fun SiteImport.add(
        kind: ObstacleKind,
        shape: Shape,
    ) = addObstacle(kind, shape, names, now)

    private fun SiteImport.seen() = copy(changes = emptyList())

    private fun refusal(block: () -> Unit) = shouldThrow<ChangeRefused> { block() }.reason

    @Test
    fun `an added obstacle starts with a name of its type and the facts of its form (A89)`() {
        val added =
            draft
                .add(ObstacleKind.TREE, point(5, 5))
                .add(ObstacleKind.BUILDING, rectangle(500, 0, 10, 10))
                .add(ObstacleKind.TREE, rectangle(20, 20, 5, 5))

        added.shapes.drop(2).map { it.name } shouldContainExactly listOf("TREE 1", "BUILDING 1", "TREE 2")
        added[3].draftFacts shouldBe
            DraftFacts(ObstacleType.of(ObstacleKind.TREE), Length(10.0), canopyWidth = Length(5.0))
        added[5].draftFacts shouldBe DraftFacts(ObstacleType.of(ObstacleKind.TREE), Length(10.0))
        added.changesAgainst(current).map { it.kind } shouldContainExactly
            listOf(ChangeKind.UNCHANGED, ChangeKind.UNCHANGED, ChangeKind.ADDED, ChangeKind.ADDED, ChangeKind.ADDED)
    }

    @Test
    fun `a name that another shape has is passed over`() {
        val renamed = draft.describe(2, "TREE 1", null, now)

        renamed.add(ObstacleKind.TREE, point(5, 5))[3].name shouldBe "TREE 2"
    }

    @Test
    fun `each way to draw a type is 1 that an obstacle of it can have (A86, A95)`() {
        for (kind in ObstacleKind.entries) {
            withClue(kind) { kind.waysToDraw.all { kind.canBe(it.form) } shouldBe true }
        }
        refusal { draft.add(ObstacleKind.BUILDING, point(5, 5)) } shouldBe Refusal.CANNOT_BE_THAT
        refusal { draft.add(ObstacleKind.TRANSMISSION_LINE, field) } shouldBe Refusal.CANNOT_BE_THAT
    }

    @Test
    fun `a drawn shape is valid from the start, or refused without a repair (A87)`() {
        fun area(vararg corners: Pair<Int, Int>) = AreaShape(path(*corners, corners.first()))
        val problems =
            mapOf(
                area(0 to 0) to DrawnShapeProblem.TOO_FEW_CORNERS,
                area(0 to 0, 10 to 0) to DrawnShapeProblem.TOO_FEW_CORNERS,
                area(0 to 0, 10 to 0, 20 to 0) to DrawnShapeProblem.TOO_FEW_CORNERS,
                area(0 to 0, 10 to 0, 10 to 10) to null,
                area(0 to 0, 10 to 0, 10 to 10, 10 to 10) to null,
                // From the last corner, only the line back to the first crosses a side.
                area(0 to 0, 10 to 0, 10 to 10, 20 to 5) to DrawnShapeProblem.CLOSING_LINE_CROSSES,
                area(0 to 0, 10 to 0, 10 to 10, 5 to 5, 5 to -5) to DrawnShapeProblem.CROSSES_ITSELF,
                // A loop this small is repaired in a file.
                area(0 to 0, 10 to 0, 10 to 10, 9 to 10, 9 to 11, 10 to 9, 0 to 9) to DrawnShapeProblem.CROSSES_ITSELF,
                line(0 to 0) to DrawnShapeProblem.TOO_FEW_POINTS,
                line(0 to 0, 0 to 0) to DrawnShapeProblem.TOO_FEW_POINTS,
                line(0 to 0, 10 to 0, 5 to 5, 5 to -5) to null,
            )

        for ((shape, problem) in problems) {
            withClue(shape) { ObstacleKind.OTHER.problemOf(shape) shouldBe problem }
        }
        refusal { draft.add(ObstacleKind.TREE, area(0 to 0, 10 to 0)) } shouldBe Refusal.SHAPE_NOT_USABLE
    }

    @Test
    fun `obstacles are added and drawn again only without a file`() {
        val fromFile = Drawn.draft(field, point(5, 5)).mark(2, Mark.OBSTACLE)

        refusal { fromFile.add(ObstacleKind.TREE, point(5, 5)) } shouldBe Refusal.IMPORT_FROM_A_FILE
        refusal { fromFile.redrawObstacle(2, point(6, 6), now) } shouldBe Refusal.IMPORT_FROM_A_FILE
        refusal { fromFile.removeObstacle(2, now) } shouldBe Refusal.SHAPE_FROM_A_FILE
        refusal { fromFile.mark(2, Mark.LEFT_OUT).bringBackObstacle(2, now) } shouldBe Refusal.NOT_AN_OBSTACLE
    }

    @Test
    fun `an obstacle drawn again keeps what its new form takes, and the rest starts again (A85, A99)`() {
        val described = ObstacleDescription(ObstacleKind.TREE, height = Length(14.0), canopyWidth = Length(8.0))
        val tree = draft.add(ObstacleKind.TREE, point(5, 5)).describe(3, "Old tree", described, now)

        val moved = tree.redrawObstacle(3, point(6, 6), now)
        val asArea = moved.redrawObstacle(3, rectangle(0, 0, 9, 9), now)

        moved[3].draftFacts shouldBe tree[3].draftFacts
        (asArea[3].name to asArea[3].height) shouldBe ("Old tree" to Length(14.0))
        asArea[3].canopyWidth.shouldBeNull()
        asArea.redrawObstacle(3, point(6, 6), now)[3].canopyWidth shouldBe Length(5.0)
        refusal { tree.redrawObstacle(2, line(0 to 0, 9 to 9), now) } shouldBe Refusal.SHAPE_FROM_A_FILE
        refusal { tree.redrawObstacle(1, field, now) } shouldBe Refusal.NOT_AN_OBSTACLE
        refusal { tree.redrawObstacle(3, line(0 to 0, 9 to 9), now) } shouldBe Refusal.CANNOT_BE_THAT
    }

    @Test
    fun `a removed obstacle comes back with its name and facts, whatever changed after`() {
        val wide = ObstacleDescription(ObstacleKind.ROAD, width = Length(6.0))
        val described = draft.describe(2, "Main road", wide, now)
        val removed = described.removeObstacle(2, now)
        val later = removed.add(ObstacleKind.TREE, point(5, 5))

        removed.changesAgainst(current).map { it.kind } shouldContainExactly
            listOf(ChangeKind.UNCHANGED, ChangeKind.REMOVED)
        removed
            .confirm(1, now)
            .land.obstacles
            .shouldBeEmpty()
        later.bringBackObstacle(2, now)[2] shouldBe described[2]
        refusal { removed.removeObstacle(2, now) } shouldBe Refusal.NOT_AN_OBSTACLE
        refusal { removed.redrawObstacle(2, road, now) } shouldBe Refusal.NOT_AN_OBSTACLE
        refusal { described.bringBackObstacle(2, now) } shouldBe Refusal.NOT_AN_OBSTACLE
        refusal { draft.removeObstacle(1, now) } shouldBe Refusal.NOT_AN_OBSTACLE
    }

    @Test
    fun `each is 1 change that keeps only its own shape, and undo and redo follow it`() {
        val added = draft.add(ObstacleKind.TREE, point(5, 5))
        val redrawn = added.redrawObstacle(3, point(6, 6), now)
        val removed = redrawn.removeObstacle(3, now)
        val back = removed.bringBackObstacle(3, now)
        val steps = listOf(draft, added, redrawn, removed, back)

        for ((before, after) in steps.zipWithNext()) {
            withClue(after.changes.last().action) {
                after.undo(now).seen() shouldBe before.seen()
                after.undo(now).redo(now) shouldBe after
            }
        }
        back.changes.map { it.added.map(DraftShape::place) to it.shapes } shouldContainExactly
            listOf(
                listOf(3) to emptyList(),
                emptyList<Int>() to
                    listOf(ShapeChange(3, redrawn = BeforeAndAfter(null, point(6, 6)))),
                emptyList<Int>() to
                    listOf(ShapeChange(3, mark = BeforeAndAfter(Mark.OBSTACLE, Mark.LEFT_OUT))),
                emptyList<Int>() to
                    listOf(ShapeChange(3, mark = BeforeAndAfter(Mark.LEFT_OUT, Mark.OBSTACLE))),
            )
    }

    @Test
    fun `an obstacle added by hand keeps its ID and its origin in later revisions (A81)`() {
        val (_, land) = draft.add(ObstacleKind.TREE, point(5, 5)).confirm(1, now)
        val second = Drawn.newSite(land).revision
        val tree = second.obstacles.last()

        tree.origin shouldBe Origin.BY_HAND
        second.obstacles.first().origin shouldBe Origin.FILE
        val moved = edit(second).redrawObstacle(3, point(7, 7), now)
        moved.changesAgainst(second).last().corrected shouldBe setOf(Correction.SHAPE)
        val kept =
            moved
                .confirm(1, now)
                .land.obstacles
                .last()
        (kept.id to kept.shape) shouldBe (tree.id to point(7, 7))
        kept.origin shouldBe Origin.BY_HAND
    }

    @Test
    fun `an obstacle added by hand counts as from a file once its shape comes from a file (A90)`() {
        val tree =
            ConfirmedObstacle(null, "Tree", point(5, 5), Drawn.facts(ObstacleKind.TREE, point(5, 5)), Origin.BY_HAND)
        val revision = siteWith(tree)
        val again = Drawn.draft(field, point(5, 5), current = revision)

        again[2].match?.id shouldBe revision.obstacles.single().id
        again[2].match shouldNotBe null
        again
            .confirm(1, now)
            .land.obstacles
            .single()
            .origin shouldBe Origin.FILE
    }
}
