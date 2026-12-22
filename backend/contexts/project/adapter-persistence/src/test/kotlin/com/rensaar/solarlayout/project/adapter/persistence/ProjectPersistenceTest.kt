package com.rensaar.solarlayout.project.adapter.persistence

import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.persistence.CurrentTenant
import com.rensaar.solarlayout.persistence.SpringTransactions
import com.rensaar.solarlayout.persistence.TenantFilterConfiguration
import com.rensaar.solarlayout.project.application.ListedState
import com.rensaar.solarlayout.project.domain.Contract
import com.rensaar.solarlayout.project.domain.ContractKind
import com.rensaar.solarlayout.project.domain.Project
import com.rensaar.solarlayout.project.domain.ProjectDetails
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.project.domain.ProjectState
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UtcClock
import com.rensaar.solarlayout.testing.AdapterDatabase
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.assertions.throwables.shouldThrowAny
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.flywaydb.core.Flyway
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase
import org.springframework.context.annotation.Import
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import javax.sql.DataSource

/**
 * Projects on real Postgres: each tenant sees only its own, a change made
 * from an old version is refused even when 2 writers race, and pages come
 * newest first without gaps.
 */
@DataJpaTest(properties = ["spring.flyway.schemas=project", "spring.datasource.hikari.schema=project"])
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import(
    PostgisTestDatabase::class,
    AdapterDatabase::class,
    CurrentTenant::class,
    TenantFilterConfiguration::class,
    SpringTransactions::class,
    JpaProjectRepository::class,
)
class ProjectPersistenceTest {
    @Autowired private lateinit var projects: JpaProjectRepository

    @Autowired private lateinit var scope: CurrentTenant

    @Autowired private lateinit var transactions: SpringTransactions

    @Autowired private lateinit var dataSource: DataSource

    @Autowired private lateinit var ids: IdGenerator

    @Autowired private lateinit var clock: UtcClock

    private val user = UserId(java.util.UUID.randomUUID())

    @Test
    fun `a project is stored and read back whole, at version 0`() {
        val tenant = TenantId.next(ids)
        val project = newProject(tenant, ProjectDetails.of("Bhadla", "Bid", "Survey due"), WHOLE)

        scope.runAs(tenant) { transactions.read { projects.find(project.id) } } shouldBe project
    }

    @Test
    fun `a tenant sees none of another tenant's projects`() {
        val (a, b) = TenantId.next(ids) to TenantId.next(ids)
        val project = newProject(a)

        scope.runAs(b) { transactions.read { projects.find(project.id) } }.shouldBeNull()
        scope
            .runAs(
                b,
            ) { transactions.read { projects.page(ListedState.ACTIVE, PageRequest(null, 10)) } }
            .items
            .shouldBeEmpty()
    }

    @Test
    fun `a tenant cannot write a project into another tenant, and no tenant writes nothing`() {
        val (a, b) = TenantId.next(ids) to TenantId.next(ids)
        val project = Project.create(ProjectId.next(ids), a, ProjectDetails.of("Bhadla"), null, clock.now())

        shouldThrowAny { scope.runAs(b) { transactions.write { projects.add(project, user) } } }
        shouldThrowAny { transactions.write { projects.add(project, user) } }
        scope.runAs(a) { transactions.read { projects.find(project.id) } }.shouldBeNull()
    }

    @Test
    fun `each change raises the version, and a change from an old version is refused`() {
        val tenant = TenantId.next(ids)
        val project = newProject(tenant)

        val changed =
            scope.runAs(tenant) {
                transactions.write { projects.replace(project.revise(ProjectDetails.of("A"), at = clock.now()), user) }
            }

        changed.version shouldBe 1
        shouldThrow<StaleVersion> {
            scope.runAs(tenant) {
                transactions.write { projects.replace(project.revise(ProjectDetails.of("B"), at = clock.now()), user) }
            }
        }
    }

    @Test
    fun `of 2 writers that read the same version, the second to commit is refused`() {
        val tenant = TenantId.next(ids)
        val project = newProject(tenant)

        shouldThrow<StaleVersion> {
            scope.runAs(tenant) {
                transactions.write {
                    val first = projects.find(project.id)!!
                    // A concurrent writer commits from the same version first.
                    Thread {
                        scope.runAs(tenant) {
                            transactions.write {
                                projects.replace(
                                    first.revise(ProjectDetails.of("Other"), at = clock.now()),
                                    user,
                                )
                            }
                        }
                    }.apply { start() }
                        .join()
                    projects.replace(first.revise(ProjectDetails.of("Mine"), at = clock.now()), user)
                }
            }
        }
        scope.runAs(tenant) { transactions.read { projects.find(project.id) } }!!.details.name shouldBe "Other"
    }

    @Test
    fun `pages come newest first and the last one says no more follow`() {
        val tenant = TenantId.next(ids)
        val made = (1..5).map { newProject(tenant, ProjectDetails.of("Project $it")) }.sortedByDescending { it.id.uuid }

        val first =
            scope.runAs(
                tenant,
            ) { transactions.read { projects.page(ListedState.ACTIVE, PageRequest(null, 3)) } }
        val second =
            scope.runAs(
                tenant,
            ) {
                transactions.read {
                    projects.page(
                        ListedState.ACTIVE,
                        PageRequest(
                            first.items
                                .last()
                                .id.uuid,
                            3,
                        ),
                    )
                }
            }

        first.items.map { it.id } shouldContainExactly made.take(3).map { it.id }
        first.hasMore shouldBe true
        second.items.map { it.id } shouldContainExactly made.drop(3).map { it.id }
        second.hasMore shouldBe false
    }

    @Test
    fun `an archived project moves to the archived list, a deleted one to none, and both keep their last change`() {
        val tenant = TenantId.next(ids)
        val project = newProject(tenant, contract = WHOLE)
        val at = clock.now()

        val archived = replace(tenant, project.archive(at))
        listed(tenant, ListedState.ACTIVE).shouldBeEmpty()
        listed(tenant, ListedState.ARCHIVED) shouldContainExactly listOf(archived)
        archived shouldBe project.copy(state = ProjectState.Archived(at), version = 1)

        val deleted = replace(tenant, archived.delete(at))
        ListedState.entries.flatMap { listed(tenant, it) }.shouldBeEmpty()
        scope.runAs(tenant) { transactions.read { projects.find(project.id) } } shouldBe deleted
        deleted shouldBe project.copy(state = ProjectState.Deleted(at), version = 2)
    }

    @Test
    fun `a project from before contracts is active and keeps its capacity as its contract`() {
        val before = "project_before_contract"
        val flyway =
            Flyway
                .configure()
                .dataSource(dataSource)
                .schemas(before)
                .cleanDisabled(false)
        flyway.load().clean()
        flyway.target("5").load().migrate()
        val jdbc = JdbcTemplate(dataSource)
        val capacities = mapOf("With a capacity" to 50_000_000.5, "Without" to null)
        for ((name, watts) in capacities) {
            jdbc.update(
                """
                INSERT INTO $before.project (id, tenant_id, name, contracted_capacity_ac_w, version, created_at,
                    created_by, updated_at, updated_by)
                VALUES (gen_random_uuid(), ?, ?, ?, 3, now(), ?, now(), ?)
                """,
                user.uuid,
                name,
                watts,
                user.uuid,
                user.uuid,
            )
        }

        flyway.target("15").load().migrate()

        jdbc
            .query("SELECT * FROM $before.project") { row, _ ->
                val untouched = "${row.getString("state")} ${row.getString("contract_kind")} ${row.getLong("version")}"
                Triple(row.getString("name"), row.getObject("contracted_capacity_ac_w"), untouched)
            } shouldContainExactlyInAnyOrder capacities.map { (name, watts) -> Triple(name, watts, "ACTIVE null 3") }
    }

    private fun replace(
        tenant: TenantId,
        project: Project,
    ) = scope.runAs(tenant) { transactions.write { projects.replace(project, user) } }

    private fun listed(
        tenant: TenantId,
        state: ListedState,
    ) = scope.runAs(tenant) { transactions.read { projects.page(state, PageRequest(null, 10)) } }.items

    private fun newProject(
        tenant: TenantId,
        details: ProjectDetails = ProjectDetails.of("Bhadla"),
        contract: Contract? = null,
    ): Project {
        val project = Project.create(ProjectId.next(ids), tenant, details, contract, clock.now())
        scope.runAs(tenant) { transactions.write { projects.add(project, user) } }
        return project
    }

    @SpringBootApplication
    class TestApplication

    private companion object {
        val WHOLE = Contract.of(ContractKind.PPA, Power(50_000_000.0))
    }
}
