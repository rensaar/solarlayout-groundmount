package com.rensaar.solarlayout.sharedkernel

import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.doubles.shouldBeGreaterThanOrEqual
import io.kotest.matchers.doubles.shouldBeLessThan
import io.kotest.matchers.shouldBe
import io.kotest.property.Arb
import io.kotest.property.arbitrary.long
import io.kotest.property.arbitrary.numericDouble
import io.kotest.property.checkAll
import kotlinx.coroutines.runBlocking
import org.junit.jupiter.api.Test
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.minutes

class QuantitiesTest {
    @Test
    fun `power over time gives energy in watt-hours`() {
        Power(2_400_000.0) * 90.minutes shouldBe Energy(3_600_000.0)
    }

    @Test
    fun `energy divided by its duration gives back the power`() {
        runBlocking {
            checkAll(
                Arb.numericDouble(-1e9, 1e9),
                Arb.long(1, 1_000_000),
            ) { watts, minutes ->
                val power = Power(watts)

                (power * minutes.minutes / minutes.minutes).watts shouldBe (watts plusOrMinus 1e-6 * (abs(watts) + 1))
            }
        }
    }

    @Test
    fun `a normalised angle lies in 0 to 360 degrees and points the same way`() {
        runBlocking {
            checkAll(Arb.numericDouble(-1e6, 1e6)) { degrees ->
                val angle = Angle(degrees)
                val normalised = angle.normalized()

                normalised.degrees shouldBeGreaterThanOrEqual 0.0
                normalised.degrees shouldBeLessThan 360.0
                cos(normalised.radians) shouldBe (cos(angle.radians) plusOrMinus 1e-9)
                sin(normalised.radians) shouldBe (sin(angle.radians) plusOrMinus 1e-9)
            }
        }
    }

    @Test
    fun `a quantity is never NaN or infinite`() {
        shouldThrow<IllegalArgumentException> { Power(Double.NaN) }
        shouldThrow<IllegalArgumentException> { Length(Double.POSITIVE_INFINITY) }
        shouldThrow<IllegalArgumentException> { Power(Double.MAX_VALUE) * 2.hours * 1e300 }
    }
}
