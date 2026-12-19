package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** The shapes inside a plot that nobody has marked: they are counted, listed and left out in 1 step (Q71). */
class ShapesInsideTest {
    private val field = rectangle(0, 0, 100, 100)
    private val rules = SetbackRules(Setbacks.table)

    private fun SiteImport.noticed(kind: NoticeKind) =
        readiness(null, null, rules).notices.filter { it.kind == kind }.map { it.place }

    @Test
    fun `a plot counts the areas, lines and points inside it that have no mark`() {
        val draft =
            draft(
                field,
                rectangle(10, 10, 5, 5),
                rectangle(20, 20, 5, 5),
                line(5 to 5, 9 to 9),
                point(50, 50),
                point(150, 50),
            ).mark(1, Mark.PLOT)
        val inside = draft.shapesInside.single()

        inside.place shouldBe 1
        inside.name shouldBe "Shape 1"
        listOf(inside.areas, inside.lines, inside.points) shouldContainExactly listOf(2, 1, 1)
        // A shape is in 1 of the 2 notices, never in both (A47).
        draft.noticed(NoticeKind.INSIDE_PLOT) shouldContainExactly listOf(2, 3, 4, 5)
        draft.noticed(NoticeKind.UNMARKED) shouldContainExactly listOf(6)
        // What the user marks is no longer counted.
        draft
            .mark(2, Mark.OBSTACLE)
            .shapesInside
            .single()
            .places shouldContainExactly setOf(3, 4, 5)
        draft.mark(1, Mark.LEFT_OUT).shapesInside.shouldBeEmpty()
    }

    @Test
    fun `a shape is inside when at least 95 percent of it is (A43)`() {
        val draft =
            draft(
                field,
                rectangle(80.8, 0, 20, 10),
                rectangle(81.2, 20, 20, 10),
                line(80.8 to 50, 100.8 to 50),
                line(81.2 to 60, 101.2 to 60),
            ).mark(1, Mark.PLOT)

        draft.shapesInside.single().places shouldContainExactly setOf(2, 4)
    }

    @Test
    fun `leaving out the rest keeps what the user marked`() {
        val draft =
            draft(field, rectangle(10, 10, 5, 5), rectangle(20, 20, 5, 5), point(150, 50))
                .mark(1, Mark.PLOT)
                .mark(2, Mark.OBSTACLE)

        val left = draft.leaveOutRest(1, now)

        left.shapes.map { it.mark } shouldContainExactly listOf(Mark.PLOT, Mark.OBSTACLE, Mark.LEFT_OUT, null)
        left.shapesInside.shouldBeEmpty()
        left.noticed(NoticeKind.INSIDE_PLOT).shouldBeEmpty()
        shouldThrow<ChangeRefused> { left.leaveOutRest(2, now) }.reason shouldBe Refusal.NOT_A_PLOT
        shouldThrow<UnknownShape> { left.leaveOutRest(9, now) }
    }

    @Test
    fun `a shape inside 2 plots is listed for each, counts once, and is left out for both`() {
        val draft =
            draft(field, rectangle(0, 0, 60, 60), rectangle(10, 10, 5, 5), rectangle(80, 80, 5, 5))
                .mark(Selection.Places(1, 2), Mark.PLOT, Drawn.names, now)

        draft.shapesInside.map { it.places } shouldContainExactly listOf(setOf(3, 4), setOf(3))
        draft.noticed(NoticeKind.INSIDE_PLOT) shouldContainExactly listOf(3, 4)
        draft.leaveOutRest(2, now).shapesInside.map { it.places } shouldContainExactly listOf(setOf(4))
    }

    @Test
    fun `a draft from the current revision has nothing inside its plots to mark`() {
        val pond = ConfirmedObstacle(null, "Pond", rectangle(10, 10, 5, 5), Drawn.facts(ObstacleKind.WATER_BODY))
        val current = Drawn.newSite(Drawn.land(field, obstacles = listOf(pond))).revision
        val project = ProjectToChange(Drawn.tenant, Drawn.project, null)

        val draft = NewImports(Drawn.ids, Drawn.names).fromCurrentRevision(project, current, Drawn.user, now)

        draft.shapesInside.shouldBeEmpty()
        shouldThrow<ChangeRefused> { draft.leaveOutRest(1, now) }.reason shouldBe Refusal.SHAPES_ARE_FIXED
    }

    @Test
    fun `a mark passes over the shapes that cannot take it, counted by cause (A27)`() {
        val divided = rectangle(500, 0, 100, 100, Drawn.corners(540, -10, 20, 120))
        val draft = draft(field, point(5, 5), point(6, 6), divided)
        val all = Selection.Places(1, 2, 3, 4)

        draft.passedOver(all, Mark.PLOT) shouldContainExactly
            listOf(PassedOver(NotCandidateCause.POINT_NOT_PLOT, 2), PassedOver(NotCandidateCause.ONLY_LEFT_OUT, 1))
        draft.passedOver(all, Mark.LEFT_OUT).shouldBeEmpty()
    }

    @Test
    fun `1 point alone inside a plot gives no notice, and 2 do (A52)`() {
        val parcel = rectangle(0, 0, 100, 100)
        val labelled = draft(parcel, point(50, 50)).mark(1, Mark.PLOT)
        val surveyed = draft(parcel, point(50, 50), point(60, 60)).mark(1, Mark.PLOT)

        labelled.shapesInside.shouldBeEmpty()
        labelled.readiness(null, null, rules).notices.shouldBeEmpty()
        surveyed.noticed(NoticeKind.INSIDE_PLOT) shouldContainExactly listOf(2, 3)
    }
}
