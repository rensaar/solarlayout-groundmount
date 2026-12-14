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
import com.rensaar.solarlayout.project.domain.ProjectDetails
import com.rensaar.solarlayout.project.domain.ProjectId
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

    private val create = CreateProject(projects, ports.common)
    private val get = GetProject(projects, ports.common)
    private val list = ListProjects(projects, ports.common)
    private val update = UpdateProject(projects, ports.common)

    private val writer =
        actor(permissions = setOf(Permission.PROJECT_READ, Permission.PROJECT_CREATE, Permission.PROJECT_UPDATE))
    private val reader = actor(permissions = setOf(Permission.PROJECT_READ), tenantId = writer.tenantId)

    private val bhadla = ProjectDetails.of("Bhadla Phase 2", contractedCapacityAc = Power(50_000_000.0))

    @Test
    fun `a created project belongs to the actor's tenant, starts at version 0 and is audited`() {
        val project = create(writer, bhadla)

        project.tenantId shouldBe writer.tenantId
        project.version shouldBe 0
        project.createdAt shouldBe NOW
        projects.rows[project.id] shouldBe project
        events.single().apply {
            action shouldBe "project.created"
            actorId shouldBe writer.userId
            target.id shouldBe project.id.toString()
        }
    }

    @Test
    fun `each use case refuses an actor without its permission, and changes nothing`() {
        val existing = create(writer, bhadla)
        events.clear()
        val nobody = actor(tenantId = writer.tenantId)

        shouldThrow<AccessDenied> { create(reader, bhadla) }
        shouldThrow<AccessDenied> { update(reader, UpdateProject.Command(existing.id, 0, bhadla)) }
        shouldThrow<AccessDenied> { get(nobody, existing.id) }
        shouldThrow<AccessDenied> { list(nobody, PageRequest(null, 10)) }
        projects.rows.size shouldBe 1
        events.shouldBeEmpty()
    }

    @Test
    fun `reading a project that does not exist is not found`() {
        shouldThrow<NotFound> { get(reader, ProjectId.next(ids)) }
    }

    @Test
    fun `an update made from the current version stores the details at the next version`() {
        val project = create(writer, bhadla)
        val renamed = ProjectDetails.of("Bhadla Phase 2A", notes = "Revised bid")

        val updated = update(writer, UpdateProject.Command(project.id, expectedVersion = 0, details = renamed))

        updated.version shouldBe 1
        updated.details shouldBe renamed
        events.map { it.action } shouldContainExactly listOf("project.created", "project.updated")
    }

    @Test
    fun `an update made from an older version is refused and changes nothing`() {
        val project = create(writer, bhadla)
        update(writer, UpdateProject.Command(project.id, 0, ProjectDetails.of("First change")))

        shouldThrow<StaleVersion> { update(writer, UpdateProject.Command(project.id, 0, ProjectDetails.of("Second"))) }

        projects.rows
            .getValue(project.id)
            .details.name shouldBe "First change"
    }

    @Test
    fun `an update that changes nothing keeps the version and writes no audit entry`() {
        val project = create(writer, bhadla)
        events.clear()

        val sameAgain = ProjectDetails.of(" Bhadla Phase 2 ", contractedCapacityAc = Power(50_000_000.0))

        val same = update(writer, UpdateProject.Command(project.id, 0, sameAgain))

        same.version shouldBe 0
        events.shouldBeEmpty()
    }

    @Test
    fun `a list pages newest first, and the last page says no more follow`() {
        val ticking = FakePorts(tickingClock()).common
        val made = (1..5).map { CreateProject(projects, ticking)(writer, ProjectDetails.of("Project $it")) }

        val first = list(reader, PageRequest(after = null, limit = 2))
        val last =
            list(
                reader,
                PageRequest(
                    after =
                        first.items
                            .last()
                            .id.uuid,
                    limit = 3,
                ),
            )

        first.items.map { it.details.name } shouldContainExactly listOf("Project 5", "Project 4")
        first.hasMore shouldBe true
        last.items.map { it.id } shouldContainExactly made.take(3).reversed().map { it.id }
        last.hasMore shouldBe false
    }
}
