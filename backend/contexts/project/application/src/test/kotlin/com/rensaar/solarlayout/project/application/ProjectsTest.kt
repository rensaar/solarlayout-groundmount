package com.rensaar.solarlayout.project.application

import com.rensaar.solarlayout.application.AccessDenied
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.fakes.FakePorts
import com.rensaar.solarlayout.application.fakes.NOW
import com.rensaar.solarlayout.application.fakes.actor
import com.rensaar.solarlayout.application.fakes.ids
import com.rensaar.solarlayout.application.fakes.tickingClock
import com.rensaar.solarlayout.project.domain.Contract
import com.rensaar.solarlayout.project.domain.ContractKind
import com.rensaar.solarlayout.project.domain.ProjectArchived
import com.rensaar.solarlayout.project.domain.ProjectDetails
import com.rensaar.solarlayout.project.domain.ProjectId
import com.rensaar.solarlayout.project.domain.ProjectNotArchived
import com.rensaar.solarlayout.project.domain.ProjectState
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.Power
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

class ProjectsTest {
    private val projects = FakeProjects()
    private val ports = FakePorts()
    private val events = ports.events.recorded

    private val useCases = ProjectUseCases(projects, ports.common)

    private val writer =
        actor(permissions = setOf(Permission.PROJECT_READ, Permission.PROJECT_CREATE, Permission.PROJECT_UPDATE))
    private val reader = actor(permissions = setOf(Permission.PROJECT_READ), tenantId = writer.tenantId)
    private val admin = actor(permissions = Permission.entries.toSet(), tenantId = writer.tenantId)

    private val tender = Contract.of(ContractKind.TENDER, Power(50_000_000.0))
    private val bhadla = CreateProject.Command(ProjectDetails.of("Bhadla Phase 2"), tender)

    @Test
    fun `a created project belongs to the actor's tenant, starts at version 0 and is audited`() {
        val project = useCases.create(writer, bhadla)

        project.tenantId shouldBe writer.tenantId
        project.version shouldBe 0
        project.createdAt shouldBe NOW
        projects.rows[project.id] shouldBe project
        project.contract shouldBe tender
        events.single().apply {
            action shouldBe "project.created"
            actorId shouldBe writer.userId
            target.id shouldBe project.id.toString()
        }
    }

    @Test
    fun `each use case refuses an actor without its permission, and changes nothing`() {
        val existing = useCases.create(writer, bhadla)
        val ref = ProjectRef(existing.id, 0)
        events.clear()
        val nobody = actor(tenantId = writer.tenantId)
        val noDelete =
            actor(permissions = Permission.entries.toSet() - Permission.PROJECT_DELETE, tenantId = writer.tenantId)

        shouldThrow<AccessDenied> { useCases.create(reader, bhadla) }
        shouldThrow<AccessDenied> { useCases.updateDetails(reader, UpdateProjectDetails.Command(ref, bhadla.details)) }
        shouldThrow<AccessDenied> { useCases.updateContract(reader, UpdateProjectContract.Command(ref, null)) }
        shouldThrow<AccessDenied> { useCases.archive(writer, ref) }
        shouldThrow<AccessDenied> { useCases.restore(writer, ref) }
        shouldThrow<AccessDenied> { useCases.delete(noDelete, ref) }
        shouldThrow<AccessDenied> { useCases.get(nobody, existing.id) }
        shouldThrow<AccessDenied> { useCases.list(nobody, ListProjects.Query(PageRequest(null, 10))) }
        projects.rows.values.single() shouldBe existing
        events.shouldBeEmpty()
    }

    @Test
    fun `reading a project that does not exist is not found`() {
        shouldThrow<NotFound> { useCases.get(reader, ProjectId.next(ids)) }
    }

    @Test
    fun `the details and the contract each change without the other`() {
        val project = useCases.create(writer, bhadla)
        val renamed = ProjectDetails.of("Bhadla Phase 2A", notes = "Revised bid")
        val captive = Contract.of(ContractKind.CAPTIVE)

        val first = useCases.updateDetails(writer, UpdateProjectDetails.Command(ProjectRef(project.id, 0), renamed))
        val second = useCases.updateContract(writer, UpdateProjectContract.Command(ProjectRef(project.id, 1), captive))

        first.contract shouldBe tender
        second.details shouldBe renamed
        second.contract shouldBe captive
        second.version shouldBe 2
        events.map { it.action } shouldContainExactly listOf("project.created", "project.updated", "project.updated")
    }

    @Test
    fun `a change made from an older version is refused and changes nothing`() {
        val project = useCases.create(writer, bhadla)
        val changed = useCases.updateContract(admin, UpdateProjectContract.Command(ProjectRef(project.id, 0), null))
        val old = ProjectRef(project.id, 0)

        shouldThrow<StaleVersion> { useCases.updateDetails(admin, UpdateProjectDetails.Command(old, bhadla.details)) }
        shouldThrow<StaleVersion> { useCases.updateContract(admin, UpdateProjectContract.Command(old, tender)) }
        shouldThrow<StaleVersion> { useCases.archive(admin, old) }

        projects.rows[project.id] shouldBe changed
    }

    @Test
    fun `a change that changes nothing keeps the version and writes no audit entry`() {
        val project = useCases.create(writer, bhadla)
        events.clear()
        val ref = ProjectRef(project.id, 0)

        useCases.updateDetails(writer, UpdateProjectDetails.Command(ref, ProjectDetails.of(" Bhadla Phase 2 ")))
        val same = useCases.updateContract(writer, UpdateProjectContract.Command(ref, tender))

        same.version shouldBe 0
        events.shouldBeEmpty()
    }

    @Test
    fun `archive, restore and delete each raise the version and are audited, and a deleted project is not found`() {
        val id = useCases.create(admin, bhadla).id
        events.clear()

        useCases.archive(admin, ProjectRef(id, 0)).state shouldBe ProjectState.Archived(NOW)
        useCases.restore(admin, ProjectRef(id, 1)).state shouldBe ProjectState.Active
        useCases.archive(admin, ProjectRef(id, 2))
        useCases.delete(admin, ProjectRef(id, 3))

        shouldThrow<NotFound> { useCases.get(admin, id) }
        shouldThrow<NotFound> { useCases.restore(admin, ProjectRef(id, 4)) }
        projects.rows.getValue(id).state shouldBe ProjectState.Deleted(NOW)
        events.map { it.action } shouldContainExactly
            listOf("project.archived", "project.restored", "project.archived", "project.deleted")
        events.map { it.actorId }.toSet() shouldBe setOf(admin.userId)
    }

    @Test
    fun `someone on a page from before the archive is told that the project is archived, not that the page is old`() {
        val id = useCases.create(admin, bhadla).id
        useCases.archive(admin, ProjectRef(id, 0))
        val old = ProjectRef(id, 0)

        shouldThrow<ProjectArchived> { useCases.updateDetails(admin, UpdateProjectDetails.Command(old, OTHER)) }
        shouldThrow<ProjectArchived> { useCases.archive(admin, old) }

        useCases.restore(admin, ProjectRef(id, 1))
        shouldThrow<ProjectNotArchived> { useCases.delete(admin, ProjectRef(id, 1)) }
    }

    @Test
    fun `a list pages newest first, and the last page says no more follow`() {
        val ticking = FakePorts(tickingClock()).common
        val made = (1..5).map { ProjectUseCases(projects, ticking).create(writer, named("Project $it")) }

        val first = useCases.list(reader, ListProjects.Query(PageRequest(after = null, limit = 2)))
        val after =
            first.items
                .last()
                .id.uuid
        val last = useCases.list(reader, ListProjects.Query(PageRequest(after, limit = 3)))

        first.items.map { it.details.name } shouldContainExactly listOf("Project 5", "Project 4")
        first.hasMore shouldBe true
        last.items.map { it.id } shouldContainExactly made.take(3).reversed().map { it.id }
        last.hasMore shouldBe false
    }

    private fun named(name: String) = CreateProject.Command(ProjectDetails.of(name))

    private companion object {
        val OTHER = ProjectDetails.of("Other")
    }
}
