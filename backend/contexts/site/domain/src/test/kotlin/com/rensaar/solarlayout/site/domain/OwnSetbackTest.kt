package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import com.rensaar.solarlayout.site.domain.LineCurrent.AC
import com.rensaar.solarlayout.site.domain.LineCurrent.DC
import com.rensaar.solarlayout.site.domain.ObstacleKind.ROAD
import com.rensaar.solarlayout.site.domain.ObstacleKind.TRANSMISSION_LINE
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource

/** The setback that a user gives an obstacle on the site (Q103, Q106). */
class OwnSetbackTest {
    private val rules = SetbackRules(Setbacks.table)
    private val field = rectangle(0, 0, 100, 100)
    private val drawn = draft(field, line(50 to -50, 50 to 150)).mark(1, Mark.PLOT).mark(2, Mark.OBSTACLE)
    private val unknown = lineOf(null, AC)

    private fun lineOf(
        kilovolts: Double?,
        current: LineCurrent,
    ) = ObstacleDescription(TRANSMISSION_LINE, kilovolts?.let { Voltage(it * 1_000) }, current)

    private fun SiteImport.describedAs(
        obstacle: ObstacleDescription,
        setback: GivenSetback? = null,
    ) = describe(2, "TL", obstacle, now, setback)

    private val SiteImport.setback get() = setbacksOf(shapes, rules).getValue(2)

    @Test
    fun `the user gives a setback, and goes back to the default`() {
        val given = drawn.describedAs(unknown, GivenSetback(Length(20.0)))

        given.setback shouldBe SiteSetback(Length(20.0), SetbackFrom.OWN, withoutOwn = Length(13.5))
        given.describe(2, "Line", unknown, now).setback shouldBe given.setback
        given.describedAs(unknown, GivenSetback(null)).setback shouldBe
            SiteSetback(Length(13.5), SetbackFrom.DEFAULT, withoutOwn = Length(13.5))
    }

    @ParameterizedTest
    @CsvSource(
        // To give the voltage that was assumed changes nothing (A131), and so does taking it back.
        ",    AC, 132,  AC, true",
        "132, AC, ,     AC, true",
        "33,  AC, 132,  AC, false",
        ",    AC, 33,   AC, false",
        // The same setback in the table, but another voltage.
        "120, AC, 132,  AC, false",
        ",    AC, ,     DC, false",
    )
    fun `another voltage or current takes the user's setback away`(
        before: Double?,
        currentBefore: LineCurrent,
        after: Double?,
        currentAfter: LineCurrent,
        isKept: Boolean,
    ) {
        val given = drawn.describedAs(lineOf(before, currentBefore), GivenSetback(Length(20.0)))

        val changed = given.describedAs(lineOf(after, currentAfter))

        (changed.setback.from == SetbackFrom.OWN) shouldBe isKept
        changed.undo(now).setback shouldBe given.setback
    }

    @Test
    fun `a setback given with a new voltage applies to that voltage`() {
        val given = drawn.describedAs(unknown, GivenSetback(Length(20.0)))

        given.describedAs(lineOf(400.0, DC), GivenSetback(Length(30.0))).setback.distance shouldBe Length(30.0)
    }

    @Test
    fun `another type takes the user's setback away, however it is given (A125)`() {
        val given = drawn.describedAs(unknown, GivenSetback(Length(20.0)))
        val marked = given.mark(Selection.Places(2), Mark.OBSTACLE, Drawn.names, now, ROAD)

        for (road in listOf(given.describedAs(ObstacleDescription(ROAD)), marked)) {
            road.setback shouldBe SiteSetback(Length(5.0), SetbackFrom.DEFAULT, withoutOwn = Length(5.0))
        }
    }

    @Test
    fun `a setback is 0 m or more, and only a plot or an obstacle with a type has one (A124)`() {
        drawn.describedAs(unknown, GivenSetback(Length(0.0))).setback.distance shouldBe Length(0.0)

        shouldThrow<InvalidInput> { drawn.describedAs(unknown, GivenSetback(Length(-1.0))) }
        shouldThrow<InvalidInput> { drawn.describedAs(ObstacleDescription(), GivenSetback(Length(1.0))) }
        drawn.setbacksOf(drawn.shapes, rules).keys shouldBe setOf(1)
    }

    @Test
    fun `an obstacle that is left out and marked again has its setback, and a plot made of it does not`() {
        val given = draft(field).mark(1, Mark.OBSTACLE).describe(1, "Pond", pond, now, GivenSetback(Length(30.0)))
        val leftOut = given.mark(1, Mark.LEFT_OUT)

        leftOut.mark(1, Mark.OBSTACLE)[1].ownSetback shouldBe Length(30.0)
        leftOut.mark(1, Mark.PLOT)[1].ownSetback shouldBe null
        given.mark(1, Mark.PLOT)[1].ownSetback shouldBe null
    }

    @Test
    fun `an obstacle that was a plot in between has the default, not the setback of the plot`() {
        val typed = draft(field).mark(1, Mark.OBSTACLE).describe(1, "Pond", pond, now)
        val plot = typed.mark(1, Mark.PLOT).describe(1, "Pond", null, now, GivenSetback(Length(0.0)))

        val again = plot.mark(1, Mark.LEFT_OUT).mark(1, Mark.OBSTACLE)

        again.setbacksOf(again.shapes, rules).getValue(1) shouldBe
            SiteSetback(Length(10.0), SetbackFrom.DEFAULT, withoutOwn = Length(10.0))
        plot[1].ownSetback shouldBe Length(0.0)
    }

    @Test
    fun `a plot that is left out and marked again has its setback, and an obstacle made of it does not`() {
        val given = draft(field).mark(1, Mark.PLOT).describe(1, "Field", null, now, GivenSetback(Length(30.0)))
        val leftOut = given.mark(1, Mark.LEFT_OUT)

        leftOut.mark(1, Mark.PLOT)[1].ownSetback shouldBe Length(30.0)
        leftOut.mark(1, Mark.OBSTACLE)[1].ownSetback shouldBe null
    }

    private val pond = ObstacleDescription(ObstacleKind.WATER_BODY)

    @Test
    fun `the site keeps it, a new file takes it over, and only a change to it is a correction (A126)`() {
        val site =
            Drawn.newSite(drawn.describedAs(unknown, GivenSetback(Length(20.0))).confirm(null, now).land).revision
        val again = draft(field, line(50 to -50, 50 to 150), current = site)

        again.changesAgainst(site).map { it.kind }.toSet() shouldBe setOf(ChangeKind.UNCHANGED)
        val changed = again.describedAs(unknown, GivenSetback(null))
        changed.changesAgainst(site).map { it.corrected } shouldContainExactly
            listOf(emptySet(), setOf(Correction.SETBACK))
        again.markAsNew(2)[2].ownSetback shouldBe null
    }
}
