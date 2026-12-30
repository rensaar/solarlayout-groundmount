package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.path
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** Accepting outlines and single shapes as the land in 1 change, and what lies inside an outline (A161, A162). */
class AcceptLandTest {
    private val words = ObstacleWords(ObstacleWordList.words)

    /**
     * 2 parcels that touch, with a yard in the first and a road through both;
     * a field apart from them, with a shed in it; and a line far away.
     */
    private val file =
        draft(
            rectangle(0, 0, 300, 200),
            rectangle(300, 0, 300, 200),
            rectangle(20, 20, 50, 50),
            line(100 to 100, 300 to 110, 500 to 100),
            rectangle(1000, 0, 200, 200),
            rectangle(1020, 20, 10, 10),
            line(2000 to 0, 2100 to 0, 2100 to 100),
            point(50, 50),
        )
    private val parcels = 1
    private val field = 2

    private fun SiteImport.accept(
        numbers: Set<Int> = emptySet(),
        places: Set<Int>? = null,
    ) = acceptLand(TickedPlots(numbers, places), words, names, null, now)

    private fun SiteImport.plots() = shapes.filter { it.mark == Mark.PLOT }.map { it.place }

    private fun refusal(accept: () -> Unit) = shouldThrow<ChangeRefused> { accept() }.reason

    @Test
    fun `an outline knows its parts and the shapes inside it, but no point and not itself`() {
        file.suggestedOutlines.map { it.places } shouldContainExactly listOf(listOf(1, 2), listOf(5))

        val inside = file.insideOutlines()

        file.suggestedOutlines.map(inside::get) shouldContainExactly listOf(listOf(1, 2, 3, 4), listOf(6))
        file.accept(setOf(parcels)).insideOutlines() shouldBe inside
    }

    @Test
    fun `a shape in the corner that an outline leaves out is not inside it`() {
        val bent = path(0 to 0, 300 to 0, 300 to 100, 100 to 100, 100 to 300, 0 to 300, 0 to 0)
        val corner = draft(AreaShape(bent, emptyList()), rectangle(200, 200, 50, 50))

        corner.insideOutlines().values.flatten() shouldBe emptyList()
    }

    @Test
    fun `outlines and shapes become the land in 1 change, and undo brings both back`() {
        val accepted = file.accept(setOf(parcels), setOf(6))

        accepted.plots() shouldContainExactly listOf(6, 9)
        accepted[9].joinedFrom shouldContainExactly listOf(1, 2)
        accepted[5].mark shouldBe Mark.LEFT_OUT
        accepted.undo(now).shapes shouldBe file.shapes
    }

    @Test
    fun `with single shapes, a plot that is not ticked is left out, and without them it stays`() {
        val before = file.mark(6, Mark.PLOT)

        // Nothing that is ticked holds the shed, so only the missing tick takes it out.
        before.accept(setOf(parcels), setOf(7)).plots() shouldContainExactly listOf(7, 9)
        before.accept(setOf(parcels)).plots() shouldContainExactly listOf(6, 9)
        before.accept(setOf(parcels), emptySet()).plots() shouldContainExactly listOf(9)
        file.accept(setOf(parcels)).accept(places = setOf(3)).plots() shouldContainExactly listOf(3)
    }

    @Test
    fun `an outline that the file draws can be ticked as a shape`() {
        file.accept(places = setOf(5)).shapes shouldBe file.accept(setOf(field), emptySet()).shapes
    }

    @Test
    fun `an outline and a shape inside it are not accepted together (A162)`() {
        refusal { file.accept(setOf(parcels), setOf(3)) } shouldBe Refusal.INSIDE_OUTLINE
        refusal { file.accept(setOf(parcels), setOf(1)) } shouldBe Refusal.INSIDE_OUTLINE
        file.accept(setOf(parcels, field), setOf(5)).plots() shouldContainExactly listOf(5, 9)
        val pond =
            draft(
                listOf(
                    UploadedShape("Field", emptyList(), rectangle(0, 0, 300, 200)),
                    UploadedShape("Village pond", emptyList(), rectangle(50, 50, 50, 50)),
                ),
            )
        refusal { pond.accept(setOf(1), setOf(2)) } shouldBe Refusal.INSIDE_OUTLINE
    }

    @Test
    fun `a point is no plot, and a shape that is not there is unknown`() {
        refusal { file.accept(setOf(parcels), setOf(8)) } shouldBe Refusal.CANNOT_BE_THAT
        shouldThrow<UnknownShape> { file.accept(setOf(parcels), setOf(80)) }
    }

    @Test
    fun `the check for too much land counts outlines and shapes together`() {
        fun landOf(ticked: TickedPlots) =
            file.tooMuchLandWith(ticked, AreaLimit(Area(120_000.0 + 50)), words, names, now)

        landOf(TickedPlots(setOf(parcels))).shouldBeNull()
        landOf(TickedPlots(setOf(parcels), setOf(8))).shouldBeNull()
        landOf(TickedPlots(setOf(parcels), setOf(6))).shouldNotBeNull().area.squareMetres shouldBe
            (120_100.0 plusOrMinus 0.1)
    }

    @Test
    fun `the name of a shape is a hint of its type, when the shape can be that`() {
        val names = listOf("Plot near the canal" to rectangle(0, 0, 9, 9), "Mango tree" to line(0 to 0, 9 to 0))
        val draft = draft(names.map { (name, shape) -> UploadedShape(name, emptyList(), shape) })

        draft.shapes.map { Drawn.suggestions.namedType(it)?.kind } shouldContainExactly listOf(ObstacleKind.CANAL, null)
    }
}
