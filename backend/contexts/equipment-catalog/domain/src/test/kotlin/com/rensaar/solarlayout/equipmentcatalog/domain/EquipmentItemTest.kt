package com.rensaar.solarlayout.equipmentcatalog.domain

import com.rensaar.solarlayout.sharedkernel.TenantId
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import java.util.UUID

class EquipmentItemTest {
    private val tenant = TenantId(UUID.randomUUID())
    private val first = pvModuleSpec()
    private val second = pvModuleSpec(model = "156HC-655 M10 NTYP SL Bifacial")

    private fun item(owner: Owner = Owner.Tenant(tenant)) =
        EquipmentItem.create(moduleId(), owner, first, sourceFile("first.PAN"), T0)

    @Test
    fun `a new revision follows the last and leaves the earlier ones as they were`() {
        val revised = item().revise(second, sourceFile("second.PAN"), T0.plusSeconds(60))

        revised.revisions.map { it.number } shouldBe listOf(1, 2)
        revised.revision(1)?.spec shouldBe first
        revised.latest.spec shouldBe second
        revised.latest.source.name shouldBe "second.PAN"
    }

    @Test
    fun `an archived item takes no new revision`() {
        val archived = item().archive(T0)

        shouldThrow<ItemArchived> { archived.revise(second, sourceFile(), T0) }
    }

    @Test
    fun `an archived item's revisions stay readable for the designs that pin them`() {
        val revised = item().revise(second, sourceFile(), T0)
        val archived = revised.archive(T0.plusSeconds(60))

        archived.revision(1)?.spec shouldBe first
        archived.revision(2)?.spec shouldBe second
        archived.revision(3) shouldBe null
    }

    @Test
    fun `archiving an archived item keeps its first archive time`() {
        val archived = item().archive(T0)

        archived.archive(T0.plusSeconds(60)).archivedAt shouldBe T0
    }

    @Test
    fun `a copy of a global item starts from its latest revision and file, and records its source`() {
        val global = item(Owner.Global).revise(second, sourceFile("second.PAN"), T0)
        val copyId = moduleId()

        val copy = global.copyFor(tenant, copyId, T0.plusSeconds(60))

        copy.id shouldBe copyId
        copy.owner shouldBe Owner.Tenant(tenant)
        copy.copiedFrom shouldBe global.id
        copy.revisions.map { it.number } shouldBe listOf(1)
        copy.latest.spec shouldBe second
        copy.latest.source shouldBe global.latest.source
        copy.archived shouldBe false
    }

    @Test
    fun `an archived global item cannot be copied`() {
        val archived = item(Owner.Global).archive(T0)

        shouldThrow<ItemArchived> { archived.copyFor(tenant, moduleId(), T0) }
    }
}
