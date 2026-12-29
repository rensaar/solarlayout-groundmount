package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import io.kotest.matchers.collections.shouldHaveSize
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** Real plots whose edges differ by rounding only, where JTS lost a plot or failed. */
class LandTest {
    private val areas = SampleFiles.areas("lakhusar_input.kmz")

    private fun land(vararg places: Int) = Land(places.map(areas::get))

    @Test
    fun `the land as the outer edge joins it has every plot`() {
        val land = land(347, 321, 337)

        land.pieces.sumOf { it.area } shouldBe (land.area.squareMetres plusOrMinus 1.0)
    }

    @Test
    fun `the land inside the setbacks has every plot`() {
        val land = land(354, 347)

        land.insideSetbacks(List(2) { Length(0.0) }).area shouldBe (land.area.squareMetres plusOrMinus 1.0)
    }

    @Test
    fun `a site can be saved and has a preview where narrowing the land makes an edge that crosses itself`() {
        val plots = listOf(138, 196, 158, 149, 42).map(areas::get).toTypedArray()

        val site = Drawn.newSite(Drawn.land(*plots).copy(plotSetback = Length(0.0))).revision

        val preview = BuildableAreaPreview.of(site, SetbackRules(Setbacks.table))
        preview.area.squareMetres shouldBe (site.area.squareMetres plusOrMinus 1.0)
    }

    @Test
    fun `plots that touch at 1 corner are 1 piece of land (Q72)`() {
        val land = land(131, 127, 132)

        land.pieces.filter { it.area > 1 } shouldHaveSize 1
    }

    @Test
    fun `the outer edge has no line without land beside it`() {
        val valid = areas.filter { LocalPlane.centredOn(areas).polygonOf(it).isValid }

        // Checked along each metre of it: without hairlines, which made it 123 m longer.
        Land(valid).perimeter.metres shouldBe (17_241.5 plusOrMinus 1.0)
    }
}
