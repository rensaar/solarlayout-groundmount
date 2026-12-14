package com.rensaar.solarlayout.equipmentcatalog.adapter.persistence

import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.equipmentcatalog.application.Catalog
import com.rensaar.solarlayout.equipmentcatalog.domain.EquipmentItem
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterId
import com.rensaar.solarlayout.equipmentcatalog.domain.Owner
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModule
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleId
import com.rensaar.solarlayout.equipmentcatalog.domain.dcInput
import com.rensaar.solarlayout.equipmentcatalog.domain.inverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.pvModuleSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.sourceFile
import com.rensaar.solarlayout.persistence.CurrentTenant
import com.rensaar.solarlayout.persistence.SpringTransactions
import com.rensaar.solarlayout.persistence.TenantFilterConfiguration
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UtcClock
import com.rensaar.solarlayout.testing.AdapterDatabase
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.assertions.throwables.shouldThrowAny
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase
import org.springframework.context.annotation.Import
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.time.temporal.ChronoUnit

/**
 * The catalog on real Postgres: items come back whole with their revisions,
 * a tenant sees the global catalog and its own items but no other tenant's,
 * and a change made from an old version is refused.
 */
@DataJpaTest(properties = ["spring.flyway.schemas=equipment", "spring.datasource.hikari.schema=equipment"])
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import(
    PostgisTestDatabase::class,
    AdapterDatabase::class,
    CurrentTenant::class,
    TenantFilterConfiguration::class,
    SpringTransactions::class,
    JpaPvModuleRepository::class,
    JpaInverterRepository::class,
)
class EquipmentPersistenceTest {
    @Autowired private lateinit var modules: JpaPvModuleRepository

    @Autowired private lateinit var inverters: JpaInverterRepository

    @Autowired private lateinit var scope: CurrentTenant

    @Autowired private lateinit var transactions: SpringTransactions

    @Autowired private lateinit var ids: IdGenerator

    @Autowired private lateinit var clock: UtcClock

    private val user = UserId(java.util.UUID.randomUUID())

    // Postgres keeps microseconds.
    private fun now() = clock.now().truncatedTo(ChronoUnit.MICROS)

    @Test
    fun `items of both kinds and both catalogs come back whole, with every revision`() {
        val tenant = TenantId.next(ids)
        val global = globalModule().revise(pvModuleSpec(model = "590", bifaciality = null), sourceFile("b.PAN"), now())
        modules.inStore(global)
        val inverter =
            EquipmentItem
                .create(
                    InverterId.next(ids),
                    Owner.Tenant(tenant),
                    inverterSpec(dcInput(minMppVoltage = 600.0)),
                    sourceFile("a.OND"),
                    now(),
                )
        scope.runAs(tenant) { transactions.write { inverters.add(inverter, user) } }
        val copy = global.copyFor(tenant, PvModuleId.next(ids), now())
        scope.runAs(tenant) { transactions.write { modules.add(copy, user) } }

        scope.runAs(tenant) { transactions.read { modules.find(global.id) } } shouldBe global
        scope.runAs(tenant) { transactions.read { modules.find(copy.id) } } shouldBe copy
        scope.runAs(tenant) { transactions.read { inverters.find(inverter.id) } } shouldBe inverter
    }

    @Test
    fun `a tenant reads the global catalog and its own items, never another tenant's`() {
        val (a, b) = TenantId.next(ids) to TenantId.next(ids)
        val global = globalModule().also { modules.inStore(it) }
        val own = tenantModule(a)

        scope.runAs(b) { transactions.read { modules.find(own.id) } }.shouldBeNull()
        scope.runAs(b) { transactions.read { modules.find(global.id) } } shouldBe global
        scope.runAs(b) { page(Catalog.TENANT) }.shouldContainExactly(emptyList())
        scope.runAs(a) { page(Catalog.TENANT) } shouldContainExactly listOf(own.id)
        scope.runAs(a) { page(Catalog.GLOBAL) }.contains(global.id) shouldBe true
    }

    @Test
    fun `a tenant cannot write an item into another tenant`() {
        val (a, b) = TenantId.next(ids) to TenantId.next(ids)
        val module = EquipmentItem.create(PvModuleId.next(ids), Owner.Tenant(a), pvModuleSpec(), sourceFile(), now())

        shouldThrowAny { scope.runAs(b) { transactions.write { modules.add(module, user) } } }
        scope.runAs(a) { transactions.read { modules.find(module.id) } }.shouldBeNull()
    }

    @Test
    fun `a revision is added beside the earlier ones, and a change from an old version is refused`() {
        val tenant = TenantId.next(ids)
        val module = tenantModule(tenant)

        val revised =
            scope.runAs(tenant) {
                transactions.write {
                    modules.replace(
                        module.revise(pvModuleSpec(model = "590"), sourceFile(), now()),
                        user,
                    )
                }
            }

        revised.version shouldBe 1
        revised.revisions.map { it.spec.name.model } shouldContainExactly listOf(module.latest.spec.name.model, "590")
        revised.revision(1) shouldBe module.latest
        shouldThrow<StaleVersion> {
            scope.runAs(tenant) { transactions.write { modules.replace(module.archive(now()), user) } }
        }
    }

    @Test
    fun `an archived item leaves the pages but is still found with its revisions`() {
        val tenant = TenantId.next(ids)
        val module = tenantModule(tenant)

        val archived = scope.runAs(tenant) { transactions.write { modules.replace(module.archive(now()), user) } }

        scope.runAs(tenant) { page(Catalog.TENANT) }.shouldContainExactly(emptyList())
        scope.runAs(tenant) { transactions.read { modules.find(module.id) } } shouldBe archived
        archived.revision(1) shouldBe module.latest
    }

    private fun page(catalog: Catalog) =
        transactions.read { modules.page(catalog, PageRequest(null, 200)) }.items.map { it.id }

    private fun globalModule(): PvModule =
        EquipmentItem.create(PvModuleId.next(ids), Owner.Global, pvModuleSpec(), sourceFile(), now())

    private fun tenantModule(tenant: TenantId): PvModule =
        EquipmentItem
            .create(PvModuleId.next(ids), Owner.Tenant(tenant), pvModuleSpec(), sourceFile(), now())
            .also { scope.runAs(tenant) { transactions.write { modules.add(it, user) } } }

    /** Stores a global item, with every revision it has. */
    private fun JpaPvModuleRepository.inStore(item: PvModule) = transactions.write { add(item, user) }

    @SpringBootApplication
    class TestApplication
}
