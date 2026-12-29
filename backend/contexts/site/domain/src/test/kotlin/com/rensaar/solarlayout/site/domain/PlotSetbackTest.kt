package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** The 1 setback of a site for all its plots, and the own setback of a single plot (Q108, Q109). */
class PlotSetbackTest {
    private val rules = SetbackRules(Setbacks.table)
    private val field = rectangle(0, 0, 100, 100)
    private val beside = rectangle(100, 0, 100, 100)
    private val drawn = draft(field, beside).mark(1, Mark.PLOT).mark(2, Mark.PLOT)

    private fun SiteImport.give(metres: Double?) = givePlotSetback(GivenSetback(metres?.let(::Length)), now)

    private fun SiteImport.giveFirstPlot(metres: Double?) =
        describe(1, "Field", null, now, GivenSetback(metres?.let(::Length)))

    private fun SiteImport.setbackAt(place: Int) = setbacksOf(shapes, rules).getValue(place)

    private val site = Drawn.newSite(drawn.give(8.0).confirm(null, now).land).revision

    @Test
    fun `a plot takes its own setback, or else that of the site, or else the default`() {
        drawn.setbackAt(1) shouldBe SiteSetback(Length(6.0), SetbackFrom.DEFAULT, withoutOwn = Length(6.0))

        val given = drawn.give(8.0)
        given.setbackAt(1) shouldBe SiteSetback(Length(8.0), SetbackFrom.SITE, withoutOwn = Length(8.0))
        given.plotSetback(rules) shouldBe SiteSetback(Length(8.0), SetbackFrom.SITE, withoutOwn = Length(6.0))

        val own = given.giveFirstPlot(10.0)
        own.setbackAt(1) shouldBe SiteSetback(Length(10.0), SetbackFrom.OWN, withoutOwn = Length(8.0))
        own.setbackAt(2) shouldBe given.setbackAt(2)
        own.giveFirstPlot(null).setbackAt(1) shouldBe given.setbackAt(1)
    }

    @Test
    fun `the user takes the setback of the site away, undoes that, and may not go below 0 m`() {
        val given = drawn.give(8.0)

        given.give(null).setbackAt(2).from shouldBe SetbackFrom.DEFAULT
        given.give(null).undo(now).setbackAt(2) shouldBe given.setbackAt(2)
        given.undo(now).redo(now).setbackAt(2) shouldBe given.setbackAt(2)
        shouldThrow<InvalidInput> { drawn.give(-1.0) }
    }

    @Test
    fun `the site keeps it when a new file comes, and a new plot follows it (Q110, A133)`() {
        val elsewhere = rectangle(5_000, 0, 100, 100)

        val again = draft(field, beside, elsewhere, current = site).mark(3, Mark.PLOT)
        again.setbackAt(3).distance shouldBe Length(8.0)
        draft(elsewhere, current = site).mark(1, Mark.PLOT).setbackAt(1).distance shouldBe Length(8.0)
        again.changedPlotSetback(site, rules) shouldBe null
    }

    @Test
    fun `to give the distance that applies already is kept, and is no change`() {
        val byDefault = Drawn.newSite(drawn.confirm(null, now).land).revision

        val given = Drawn.edit(byDefault).give(6.0)

        given.changedPlotSetback(byDefault, rules) shouldBe null
        given.confirm(byDefault.number, now).land.plotSetback shouldBe Length(6.0)
    }

    @Test
    fun `to change it is 1 change of the site, and the plots that follow it are not corrected (A134)`() {
        val changed = Drawn.edit(site).give(12.0)

        changed.changedPlotSetback(site, rules) shouldBe ChangedSetback(Length(8.0), Length(12.0))
        changed.changesAgainst(site).map { it.kind }.toSet() shouldBe setOf(ChangeKind.UNCHANGED)
        changed.confirm(site.number, now).land.plotSetback shouldBe Length(12.0)
    }
}
