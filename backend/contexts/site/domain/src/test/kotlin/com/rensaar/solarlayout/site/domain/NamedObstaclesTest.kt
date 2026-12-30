package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.Drawn.corners
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.path
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** An area that is named as an obstacle never makes a plot larger or smaller (Q124, Q125). */
class NamedObstaclesTest {
    private val words = ObstacleWords(ObstacleWordList.words)
    private val rules = SetbackRules(Setbacks.table)
    private val suggestions = SiteSuggestions(words, rules)

    /** The word at the start, and the word at the end. */
    private val ponds = listOf("Pond 1", "Village pond")

    /** A plot of 6 ha. */
    private val field = "Field" to rectangle(0, 0, 300, 200)

    private fun draft(
        vararg shapes: Pair<String, Shape>,
        current: SiteRevision? = null,
    ) = Drawn.draft(shapes.map { (name, shape) -> UploadedShape(name, emptyList(), shape) }, current)

    /** The parts of each listed outline, the largest first. */
    private fun SiteImport.listed() = suggestions.suggestFor(this).outlines.map { it.places }

    private fun SiteImport.chosen() = suggestions.chosenIn(this).map { it.places }

    private fun SiteImport.accept(vararg places: Int): SiteImport {
        val numbers = places.map { place -> suggestedOutlines.indexOfFirst { place in it.places } + 1 }
        return acceptOutlines(numbers.toSet(), words, names, null, now)
    }

    private fun SiteImport.suggested() = suggestions.suggestFor(this).obstacles.map { it.place }

    /** The import as somebody does it who changes nothing that it suggests. */
    private fun SiteImport.asSuggested(): SiteImport {
        val plots = accept(*chosen().map { it.first() }.toIntArray())
        return plots.acceptObstacles(plots.suggested().toSet(), suggestions, now)
    }

    private fun SiteImport.hectares() = checkNotNull(areaOfPlots()).squareMetres / 10_000

    private fun SiteImport.buildable() =
        buildableAreaPreview(null, null, rules, Drawn.areaLimit).area.squareMetres / 10_000

    private fun SiteImport.plots() = shapes.filter { it.mark == Mark.PLOT }

    @Test
    fun `a pond in a plot, across its edge or beside it is an obstacle, and the plot keeps its area and name`() {
        for (east in listOf(100, 260, 300)) {
            val sites = ponds.map { draft(field, it to rectangle(east, 70, 80, 60)).asSuggested() }

            for (site in sites) {
                site.plots().map { it.name } shouldContainExactly listOf("Field")
                site.hectares() shouldBe (6.0 plusOrMinus 0.0001)
                site[2].type?.kind shouldBe ObstacleKind.WATER_BODY
            }
            sites.map { it.buildable() }.distinct().size shouldBe 1
            // A setback changes the buildable area only (Q125).
            val wide = sites.first().givePlotSetback(GivenSetback(Length(20.0)), now)
            (wide.hectares() == sites.first().hectares() && wide.buildable() < sites.first().buildable()) shouldBe true
        }
    }

    @Test
    fun `a pond that was ticked as a plot does not keep the setback of the plot`() {
        val both = draft(field, "Pond near the canal" to rectangle(310, 0, 100, 100)).accept(1, 2)
        val given = both.describe(2, "Pond", null, now, GivenSetback(Length(0.0)))

        given.accept(1).acceptObstacles(setOf(2), suggestions, now)[2].ownSetback shouldBe null
        given.accept(1).accept(1, 2)[2].ownSetback shouldBe Length(0.0)
    }

    @Test
    fun `an area with the word at the end is listed and not chosen, and is an obstacle unless the user takes it`() {
        val draft = draft(field, "Plot near the canal" to rectangle(310, 0, 100, 100))

        draft.listed() shouldContainExactly listOf(listOf(1), listOf(2))
        draft.chosen() shouldContainExactly listOf(listOf(1))
        draft.accept(1).suggested() shouldContainExactly listOf(2)
        draft.accept(1, 2).let { it.suggested() to it.plots().size } shouldBe (emptyList<Int>() to 2)
        // The user takes its tick away again.
        draft.accept(1, 2).accept(1).let { it.suggested() to it.plots().size } shouldBe (listOf(2) to 1)
        // The user chose the plot by hand.
        draft.mark(1, Mark.PLOT).suggested() shouldContainExactly listOf(2)
    }

    @Test
    fun `an area named after an obstacle at the end is land only when the file has no other land (A159)`() {
        val near = "Land near the canal" to rectangle(0, 0, 300, 200)
        // Its boundary crosses itself, so it is to be fixed before it can be listed.
        val toFix = AreaShape(path(1000 to 0, 1300 to 0, 1300 to 220, 1320 to 200, 1000 to 200, 1000 to 0))

        draft(near).chosen() shouldContainExactly listOf(listOf(1))
        draft(near, "Village pond" to rectangle(100, 50, 40, 40)).chosen() shouldContainExactly listOf(listOf(1))
        draft(near, "Pond 1" to rectangle(300, 0, 100, 200)).chosen() shouldContainExactly listOf(listOf(1))
        draft("Canal land" to rectangle(0, 0, 300, 200)).listed().shouldBeEmpty()
        draft(near, "Field" to toFix).chosen().shouldBeEmpty()
        // 2 of them may each be the land, so the user says it.
        val two = draft(near, "Farm road" to rectangle(300, 0, 300, 200))
        two.listed().map { it.single() }.sorted() shouldContainExactly listOf(1, 2)
        two.chosen().shouldBeEmpty()
    }

    @Test
    fun `a pond that is larger than the land beside it is no part of a plot, however large it is`() {
        for (width in listOf(400, 40_000)) {
            val draft =
                draft(
                    "Plot A" to rectangle(0, 0, 300, 200),
                    "Plot B" to rectangle(-400, 0, 300, 200),
                    "Village pond" to rectangle(300, 0, width, 200),
                )

            draft.listed() shouldContainExactly listOf(listOf(3), listOf(1), listOf(2))
            draft.chosen() shouldContainExactly listOf(listOf(1), listOf(2))
            draft.accept(1, 2).hectares() shouldBe (12.0 plusOrMinus 0.001)
            draft.accept(1, 2).suggested() shouldContainExactly listOf(3)
        }
    }

    /** 8 parcels of 1 ha around a square of 1 ha, with this [middle]. */
    private fun around(vararg middle: Pair<String, Shape>): SiteImport {
        val parcels =
            (0..8).filter { it != 4 }.map { "Parcel $it" to rectangle(it % 3 * 100, it / 3 * 100, 100, 100) }
        return draft(*parcels.toTypedArray(), *middle)
    }

    @Test
    fun `a pond between parcels leaves no hole in the plot, and only the buildable area gets smaller (Q125)`() {
        val square = rectangle(100, 100, 100, 100)
        val whole = around("Parcel 4" to square).asSuggested()

        for (pond in ponds) {
            val site = around(pond to square).asSuggested()
            val plot = site.plots().single()

            site.hectares() shouldBe (9.0 plusOrMinus 0.0001)
            plot.plotShape?.holes shouldBe emptyList()
            plot.joinedFrom shouldContainExactly (1..8).toList()
            site[9].mark shouldBe Mark.OBSTACLE
            // Neither the pond nor the 10 m around it is built on, and there is no plot setback along it.
            whole.buildable() - site.buildable() shouldBe (1.0 + 4 * 0.1 + Math.PI * 0.01 plusOrMinus 0.001)
        }
    }

    @Test
    fun `land that nothing is drawn on stays a hole, also around a pond in it (A51, Q30)`() {
        val pond = "Pond" to rectangle(130, 130, 40, 40)

        around(pond).asSuggested().hectares() shouldBe (8.0 plusOrMinus 0.0001)
        // The file draws the hole itself, in 1 plot or in 1 of 2 that are joined.
        val holed = "Ring" to rectangle(0, 0, 300, 300, corners(100, 100, 100, 100))
        val inHole = "Pond" to rectangle(100, 100, 100, 100)
        draft(holed, inHole).asSuggested().hectares() shouldBe (8.0 plusOrMinus 0.0001)
        draft(holed, inHole, "Field" to rectangle(300, 0, 100, 300)).asSuggested().hectares() shouldBe
            (11.0 plusOrMinus 0.0001)
    }

    @Test
    fun `a pond beside parcels that leave a sliver between them is found`() {
        val parcels = SampleFiles.areas("Salgar.kmz").slice(listOf(1081, 1085, 1086))

        val draft = draft("Pond" to parcels[0], "West" to parcels[1], "East" to parcels[2])

        draft.suggestedOutlines.map { it.places } shouldContainExactly listOf(listOf(3), listOf(1))
    }

    @Test
    fun `a pond beside parcels comes in where mending their land leaves a line`() {
        val group = listOf(802, 808, 809, 793, 794, 795, 855, 783, 784, 850, 778, 810, 838, 782)
        val parcels = SampleFiles.areas("Salgar.kmz").slice(group)

        val names = group.map { if (it == 808) "Pond" else "Parcel $it" }

        val draft = draft(*names.zip(parcels).toTypedArray())

        draft.suggestedOutlines.filter { 2 in it.places }.map { it.places } shouldContainExactly listOf(listOf(2))
    }

    @Test
    fun `a pond that alone connects 2 parcels leaves them 2 plots`() {
        val draft =
            draft(
                "West" to rectangle(0, 0, 100, 100),
                "Village pond" to rectangle(100, 0, 50, 100),
                "East" to rectangle(150, 0, 100, 100),
            )

        draft.asSuggested().plots().map { it.name } shouldContainExactly listOf("West", "East")
    }

    @Test
    fun `a corrected file takes no pond as a plot, unless it is 1 already`() {
        val pond = "Village pond" to rectangle(260, 70, 80, 60)
        val site = Drawn.newSite(Drawn.land(field.second)).revision

        val corrected = draft(field, pond, current = site)

        corrected.shapes.map { it.mark } shouldContainExactly listOf(Mark.PLOT, Mark.OBSTACLE)
        corrected.hectares() shouldBe (6.0 plusOrMinus 0.0001)
        val beside = "Village pond" to rectangle(400, 0, 80, 60)
        val both = Drawn.newSite(Drawn.land(field.second, beside.second)).revision
        draft(field, beside, current = both).plots().size shouldBe 2
    }

    @Test
    fun `a fix and its undo find the same land around a pond`() {
        val crossed = AreaShape(path(300 to 0, 400 to 0, 400 to 120, 420 to 100, 300 to 100, 300 to 0))
        val square = "Village pond" to rectangle(100, 100, 100, 100)
        val draft = around(square, "Corner" to crossed)

        val fixed = draft.resolve(10, Resolution.KeepPart(0), null, now)

        fixed.listed().first() shouldContainExactly (1..8) + 10
        fixed.suggestedOutlines.first().enclosed shouldContainExactly listOf(9)
        fixed.shapeOf(fixed.suggestedOutlines.first()).holes.shouldBeEmpty()
        fixed.undo(now).suggestedOutlines shouldBe draft.suggestedOutlines
    }
}
