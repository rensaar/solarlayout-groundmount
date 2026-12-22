package com.rensaar.solarlayout.project.domain

import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.Violation
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import java.time.Instant
import java.util.UUID

/** The states of a project and its contract (ADR 046, ADR 047). */
class ProjectTest {
    private val made = Instant.parse("2026-12-10T06:15:00Z")
    private val later = Instant.parse("2026-12-18T10:00:00Z")
    private val contract = Contract.of(ContractKind.CAPTIVE, Power(10_000_000.0))
    private val active =
        Project.create(
            ProjectId(UUID.randomUUID()),
            TenantId(UUID.randomUUID()),
            ProjectDetails.of("Bhadla"),
            contract,
            made,
        )
    private val archived = active.archive(later)
    private val deleted = archived.delete(later)

    @Test
    fun `an archived project comes back as it was, and its last change stays`() {
        archived.state shouldBe ProjectState.Archived(later)
        archived.updatedAt shouldBe made
        archived.restore() shouldBe active
    }

    @Test
    fun `an archived project cannot change or be archived again`() {
        shouldThrow<ProjectArchived> { archived.revise(details = ProjectDetails.of("Other"), at = later) }
        shouldThrow<ProjectArchived> { archived.revise(contract = null, at = later) }
        shouldThrow<ProjectArchived> { archived.archive(later) }
    }

    @Test
    fun `an active project cannot be restored, or deleted in 1 step`() {
        shouldThrow<ProjectNotArchived> { active.restore() }
        shouldThrow<ProjectNotArchived> { active.delete(later) }
    }

    @Test
    fun `a deleted project never changes`() {
        deleted.state shouldBe ProjectState.Deleted(later)
        shouldThrow<IllegalStateException> { deleted.restore() }
        shouldThrow<IllegalStateException> { deleted.revise(details = ProjectDetails.of("Other"), at = later) }
    }

    @Test
    fun `a contract with neither a kind nor a capacity is no contract`() {
        Contract.of().shouldBeNull()
    }

    @ParameterizedTest
    @ValueSource(doubles = [0.0, -1.0, -2_400_000.0])
    fun `a contracted capacity must be more than 0 W`(watts: Double) {
        val error = shouldThrow<InvalidInput> { Contract.of(ContractKind.PPA, Power(watts)) }

        error.violations shouldBe listOf(Violation("capacityAc", ViolationCode.NOT_POSITIVE))
    }
}
