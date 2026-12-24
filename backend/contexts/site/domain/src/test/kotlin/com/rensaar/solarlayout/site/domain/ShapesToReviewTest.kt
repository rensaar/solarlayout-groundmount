package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import org.junit.jupiter.api.Test

/** The shapes of the file that nobody has marked, and those that a mark passes over. */
class ShapesToReviewTest {
    private val field = rectangle(0, 0, 100, 100)

    private fun SiteImport.toReview() =
        readiness(null, null, SetbackRules(Setbacks.table))
            .notices
            .filter { it.kind == NoticeKind.UNMARKED }
            .map { it.place }

    @Test
    fun `each shape that nobody has marked counts, also inside a plot, until the user marks it (Q102, A123)`() {
        val draft =
            draft(field, rectangle(10, 10, 5, 5), line(5 to 5, 9 to 9), point(50, 50), point(150, 50))
                .mark(1, Mark.PLOT)

        draft.toReview() shouldContainExactly listOf(2, 3, 4, 5)
        draft.mark(2, Mark.OBSTACLE).mark(3, Mark.LEFT_OUT).toReview() shouldContainExactly listOf(4, 5)
        // 1 point alone inside a plot counts too.
        draft(field, point(50, 50)).mark(1, Mark.PLOT).toReview() shouldContainExactly listOf(2)
    }

    @Test
    fun `what a joined plot is made of does not count, whatever its mark is`() {
        val draft = draft(point(0, 0), point(300, 0), point(300, 300), point(0, 300))

        draft.toReview().shouldBeEmpty()
        draft.mark(5, Mark.PLOT).toReview().shouldBeEmpty()
        draft.mark(5, Mark.LEFT_OUT).toReview().shouldBeEmpty()
    }

    @Test
    fun `a mark passes over the shapes that cannot take it, counted by cause (A27)`() {
        val divided = rectangle(500, 0, 100, 100, Drawn.corners(540, -10, 20, 120))
        val draft = draft(field, point(5, 5), point(6, 6), divided)
        val all = Selection.Places(1, 2, 3, 4)

        draft.passedOver(all, Mark.PLOT) shouldContainExactly
            listOf(PassedOver(MarkOffCause.POINT_NOT_PLOT, 2), PassedOver(MarkOffCause.ONLY_LEFT_OUT, 1))
        draft.passedOver(all, Mark.LEFT_OUT).shouldBeEmpty()
    }
}
