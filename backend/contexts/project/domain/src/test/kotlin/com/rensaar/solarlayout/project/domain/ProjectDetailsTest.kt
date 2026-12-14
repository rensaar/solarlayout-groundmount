package com.rensaar.solarlayout.project.domain

import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.Violation
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource

class ProjectDetailsTest {
    @Test
    fun `texts are trimmed, and an empty optional text is stored as absent`() {
        val details = ProjectDetails.of(name = "  Bhadla Phase 2 ", description = "   ", notes = "\n")

        details.name shouldBe "Bhadla Phase 2"
        details.description.shouldBeNull()
        details.notes.shouldBeNull()
    }

    @ParameterizedTest
    @ValueSource(strings = ["", "   ", "\t\n"])
    fun `a name of only spaces is refused as blank`(name: String) {
        val error = shouldThrow<InvalidInput> { ProjectDetails.of(name) }

        error.violations shouldBe listOf(Violation("name", ViolationCode.BLANK))
    }

    @Test
    fun `each text may reach its limit, after trimming, and no further`() {
        ProjectDetails.of(
            name = " " + "n".repeat(ProjectDetails.NAME_MAX) + " ",
            description = "d".repeat(ProjectDetails.DESCRIPTION_MAX),
            notes = "x".repeat(ProjectDetails.NOTES_MAX),
        )

        val error =
            shouldThrow<InvalidInput> {
                ProjectDetails.of(
                    name = "n".repeat(ProjectDetails.NAME_MAX + 1),
                    description = "d".repeat(ProjectDetails.DESCRIPTION_MAX + 1),
                    notes = "x".repeat(ProjectDetails.NOTES_MAX + 1),
                )
            }

        error.violations shouldContainExactlyInAnyOrder
            listOf(
                Violation("name", ViolationCode.TOO_LONG, 120),
                Violation("description", ViolationCode.TOO_LONG, 1_000),
                Violation("notes", ViolationCode.TOO_LONG, 10_000),
            )
    }

    @ParameterizedTest
    @ValueSource(doubles = [0.0, -1.0, -2_400_000.0])
    fun `a contracted capacity must be more than 0 W`(watts: Double) {
        val error = shouldThrow<InvalidInput> { ProjectDetails.of("Bhadla", contractedCapacityAc = Power(watts)) }

        error.violations shouldBe listOf(Violation("contractedCapacityAc", ViolationCode.NOT_POSITIVE))
    }

    @Test
    fun `every broken rule is reported at once`() {
        val error =
            shouldThrow<InvalidInput> {
                ProjectDetails.of(" ", notes = "x".repeat(10_001), contractedCapacityAc = Power(0.0))
            }

        error.violations.map { it.field } shouldContainExactlyInAnyOrder listOf("name", "notes", "contractedCapacityAc")
    }
}
