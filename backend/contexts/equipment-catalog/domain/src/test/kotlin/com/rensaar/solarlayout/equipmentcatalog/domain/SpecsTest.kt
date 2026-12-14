package com.rensaar.solarlayout.equipmentcatalog.domain

import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

class SpecsTest {
    @Test
    fun `a module's efficiency is its nominal power over its area at 1,000 W per square metre`() {
        // 650 W on 1.134 m by 2.464 m.
        pvModuleSpec().efficiency shouldBe (0.2326 plusOrMinus 0.0001)
    }

    @Test
    fun `a maximum power point outside the short-circuit and open-circuit limits is refused, both at once`() {
        val error =
            shouldThrow<InvalidInput> {
                pvModuleSpec(ratings = stcRatings(maxPowerCurrent = 14.0, maxPowerVoltage = 59.0))
            }

        error.violations.map { it.field to it.code } shouldContainExactlyInAnyOrder
            listOf(
                "ratings.maxPowerCurrent" to ViolationCode.INVALID,
                "ratings.maxPowerVoltage" to ViolationCode.INVALID,
            )
    }

    @Test
    fun `bifaciality is a fraction above 0 and at most 1`() {
        shouldThrow<InvalidInput> { pvModuleSpec(bifaciality = 0.0) }
        shouldThrow<InvalidInput> { pvModuleSpec(bifaciality = 1.2) }
        pvModuleSpec(bifaciality = null).cells.bifaciality shouldBe null
    }

    @Test
    fun `an inverter's MPP window lies inside its DC voltage limit`() {
        val error =
            shouldThrow<InvalidInput> { inverterSpec(dc = dcInput(minMppVoltage = 900.0, maxMppVoltage = 800.0)) }
        error.violations.map { it.field } shouldBe listOf("dc.maxMppVoltage")

        shouldThrow<InvalidInput> { inverterSpec(dc = dcInput(maxVoltage = 1_400.0)) }
            .violations
            .map { it.field } shouldBe listOf("dc.maxVoltage")
    }

    @Test
    fun `an efficiency curve rises in DC power and never gives out more than it takes in`() {
        shouldThrow<InvalidInput> { inverterSpec(curve = listOf(point(35_000.0, 34_000.0), point(10_000.0, 9_000.0))) }
        shouldThrow<InvalidInput> { inverterSpec(curve = listOf(point(35_000.0, 36_000.0))) }
        inverterSpec(curve = listOf(point(10_000.0, 9_500.0)))
            .efficiency.curve
            .single()
            .efficiency shouldBe 0.95
    }
}
