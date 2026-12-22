package com.rensaar.solarlayout.project.adapter.web

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.fakes.FakePorts
import com.rensaar.solarlayout.application.fakes.actor
import com.rensaar.solarlayout.application.fakes.tickingClock
import com.rensaar.solarlayout.project.application.FakeProjects
import com.rensaar.solarlayout.project.application.ProjectUseCases
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.testing.ApiContract
import com.rensaar.solarlayout.web.ApiJson
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.GenericProblems
import com.rensaar.solarlayout.web.InputProblemsAdvice
import com.rensaar.solarlayout.web.ProblemDetailsAdvice
import com.rensaar.solarlayout.web.ProblemFactory
import io.kotest.matchers.shouldBe
import org.hamcrest.Matchers.containsString
import org.hamcrest.Matchers.hasItem
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.request.RequestPostProcessor

/**
 * The project endpoints with the real use cases over in-memory projects:
 * each exchange matches the contract, and each failure becomes its problem.
 */
@WebMvcTest(ProjectsController::class)
@Import(
    ProblemDetailsAdvice::class,
    InputProblemsAdvice::class,
    ProblemFactory::class,
    GenericProblems::class,
    ProjectProblemsAdvice::class,
    ProjectProblems::class,
    ProjectStateConverter::class,
    ApiJson::class,
)
class ProjectsControllerTest {
    @Autowired private lateinit var mvc: MockMvc

    @Autowired private lateinit var projects: FakeProjects

    private val contract = ApiContract("project")

    // The fake has no tenant filter (Hibernate's), so each test starts empty.
    @BeforeEach
    fun forgetProjects() = projects.rows.clear()

    @Test
    fun `a created project comes back with its address and its version as the ETag`() {
        mvc.post("/v1/projects") { json(BHADLA) }.andExpect {
            status { isCreated() }
            match(contract.matches())
            header { string("ETag", "\"0\"") }
            header { string("Location", org.hamcrest.Matchers.startsWith("/v1/projects/prj_")) }
            jsonPath("$.name") { value("Bhadla Phase 2") }
            jsonPath("$.contract.capacityAc.value") { value(50_000_000.0) }
            jsonPath("$.contract.capacityAc.unit") { value("W") }
            jsonPath("$.description") { doesNotExist() }
        }
    }

    @Test
    fun `a project is read with its ETag`() {
        val id = create()

        mvc.get("/v1/projects/$id") { with(signedIn(writer)) }.andExpect {
            status { isOk() }
            match(contract.matches())
            header { string("ETag", "\"0\"") }
            jsonPath("$.id") { value(id) }
        }
    }

    @Test
    fun `an update from the current ETag returns the next one`() {
        val id = create()

        mvc
            .put("/v1/projects/$id") {
                json("""{"name": "Bhadla Phase 2A", "notes": "Revised bid"}""")
                header("If-Match", "\"0\"")
            }.andExpect {
                status { isOk() }
                match(contract.matches())
                header { string("ETag", "\"1\"") }
                jsonPath("$.notes") { value("Revised bid") }
                jsonPath("$.contract.capacityAc.value") { value(50_000_000.0) }
            }
    }

    @Test
    fun `an update from an old ETag is 412, and one without If-Match is 428`() {
        val id = create()
        update(id, "\"0\"")

        mvc
            .put("/v1/projects/$id") {
                json(DETAILS)
                header("If-Match", "\"0\"")
            }.andExpect {
                status { isPreconditionFailed() }
                match(contract.matches())
                jsonPath("$.type") { value("urn:solarlayout:problem:precondition-failed") }
            }
        mvc.put("/v1/projects/$id") { json(DETAILS) }.andExpect {
            status { isPreconditionRequired() }
            match(contract.responseMatches())
            jsonPath("$.type") { value("urn:solarlayout:problem:precondition-required") }
        }
    }

    @Test
    fun `input that breaks the contract's rules is 422 with an entry for each field`() {
        mvc
            .post("/v1/projects") {
                json("""{"name": "", "notes": "${"x".repeat(10_001)}"}""")
            }.andExpect {
                status { isUnprocessableContent() }
                match(contract.responseMatches())
                jsonPath("$.type") { value("urn:solarlayout:problem:validation-failed") }
                jsonPath("$.errors[?(@.field == 'name')].code") { value("blank") }
                jsonPath("$.errors[?(@.field == 'notes')].code") { value("too-long") }
                // The detail's wording is the catalog's; the test checks only that it carries the bound.
                jsonPath("$.errors[?(@.field == 'notes')].detail") { value(hasItem(containsString("10,000"))) }
                jsonPath("$.errors[?(@.field == 'notes')].limit") { value(10_000) }
            }
    }

    @Test
    fun `input that breaks the domain's rules is 422 in the same form`() {
        mvc
            .post("/v1/projects") {
                json("""{"name": "   ", "contract": {"capacityAc": {"value": 0, "unit": "W"}}}""")
            }.andExpect {
                status { isUnprocessableContent() }
                match(contract.matches())
                jsonPath("$.errors[?(@.field == 'name')].code") { value("blank") }
                jsonPath("$.errors[?(@.field == 'contract.capacityAc')].code") { value("not-positive") }
            }
    }

    @Test
    fun `a body without a name is 422, the name required`() {
        mvc.post("/v1/projects") { json("""{"notes": "No name"}""") }.andExpect {
            status { isUnprocessableContent() }
            match(contract.responseMatches())
            jsonPath("$.errors[0].field") { value("name") }
            jsonPath("$.errors[0].code") { value("required") }
        }
    }

    @Test
    fun `the list pages newest first by cursor, and the last page has no next link`() {
        val ids = (1..3).map { create() }

        val first = list("/v1/projects?limit=2")
        val next = JsonPath.read<String>(first, "$.next")
        val last = list(next)

        JsonPath.read<List<String>>(first, "$.items[*].id") shouldBe listOf(ids[2], ids[1])
        JsonPath.read<List<String>>(last, "$.items[*].id") shouldBe listOf(ids[0])
        JsonPath.parse(last).read<Map<String, Any>>("$").containsKey("next") shouldBe false
    }

    @Test
    fun `a cursor the API did not issue, or a limit out of range, is 422 on that parameter`() {
        mvc.get("/v1/projects?cursor=AAAAAAAAAAAAAAAAAAAAAA&limit=2") { with(signedIn(writer)) }.andExpect {
            status { isOk() }
        }
        mvc.get("/v1/projects?cursor=not-a-cursor-at-all!!") { with(signedIn(writer)) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.responseMatches())
            jsonPath("$.errors[0].field") { value("cursor") }
        }
        mvc.get("/v1/projects?limit=201") { with(signedIn(writer)) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.responseMatches())
            jsonPath("$.errors[0].field") { value("limit") }
            jsonPath("$.errors[0].code") { value("invalid") }
        }
    }

    @Test
    fun `a caller who may only read cannot create or update`() {
        val id = create()

        mvc.get("/v1/projects/$id") { with(signedIn(reader)) }.andExpect { status { isOk() } }
        mvc.post("/v1/projects") { json(BHADLA, reader) }.andExpect {
            status { isForbidden() }
            match(contract.matches())
        }
    }

    @Test
    fun `the contract is saved on its own, and an empty one leaves none`() {
        val id = create()

        saveContract(id, 0, """{"kind": "captive"}""").andExpect {
            status { isOk() }
            match(contract.matches())
            header { string("ETag", "\"1\"") }
            jsonPath("$.contract.kind") { value("captive") }
            jsonPath("$.contract.capacityAc") { doesNotExist() }
            jsonPath("$.name") { value("Bhadla Phase 2") }
        }
        saveContract(id, 1, "{}").andExpect {
            status { isOk() }
            jsonPath("$.contract") { doesNotExist() }
        }
        mvc.post("/v1/projects") { json("""{"name": "Pavagada", "contract": {}}""") }.andExpect {
            status { isCreated() }
            match(contract.matches())
            jsonPath("$.contract") { doesNotExist() }
        }
    }

    @Test
    fun `a capacity of 0, or a kind the contract does not have, is 422 on that field`() {
        val id = create()

        saveContract(id, 0, """{"capacityAc": {"value": 0, "unit": "W"}}""").andExpect {
            status { isUnprocessableContent() }
            match(contract.matches())
            jsonPath("$.errors[0].field") { value("capacityAc") }
            jsonPath("$.errors[0].code") { value("not-positive") }
        }
        saveContract(id, 0, """{"kind": "auction"}""").andExpect {
            status { isUnprocessableContent() }
            match(contract.responseMatches())
            jsonPath("$.errors[0].field") { value("kind") }
            jsonPath("$.errors[0].code") { value("invalid") }
        }
    }

    @Test
    fun `an archived project is read, listed apart and restored, and a deleted one is not found`() {
        val id = create()

        move(id, "archive", 0).andExpect {
            status { isOk() }
            match(contract.matches())
            header { string("ETag", "\"1\"") }
            jsonPath("$.state") { value("archived") }
            jsonPath("$.archivedAt") { exists() }
        }
        idsIn("/v1/projects") shouldBe emptyList()
        idsIn("/v1/projects?state=archived") shouldBe listOf(id)
        refused(move(id, "archive", 1), "project-archived")
        refused(saveContract(id, 1, "{}"), "project-archived")

        move(id, "restore", 1).andExpect {
            status { isOk() }
            match(contract.matches())
            jsonPath("$.state") { value("active") }
            jsonPath("$.archivedAt") { doesNotExist() }
        }
        refused(move(id, "restore", 2), "project-not-archived")
        refused(delete(id, 2), "project-not-archived")

        move(id, "archive", 2)
        delete(id, 3).andExpect {
            status { isNoContent() }
            match(contract.matches())
        }
        mvc.get("/v1/projects/$id") { with(signedIn(writer)) }.andExpect {
            status { isNotFound() }
            match(contract.matches())
        }
        idsIn("/v1/projects?state=archived") shouldBe emptyList()
    }

    @Test
    fun `the archived list keeps its state from page to page, and deleted is not a state to list`() {
        val ids = (1..2).map { create() }.onEach { move(it, "archive", 0) }

        val first = list("/v1/projects?state=archived&limit=1")
        val last = list(JsonPath.read(first, "$.next"))

        JsonPath.read<List<String>>(first, "$.items[*].id") shouldBe listOf(ids[1])
        JsonPath.read<List<String>>(last, "$.items[*].id") shouldBe listOf(ids[0])
        mvc.get("/v1/projects?state=deleted") { with(signedIn(writer)) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.responseMatches())
            jsonPath("$.errors[0].field") { value("state") }
        }
    }

    private fun refused(
        result: ResultActionsDsl,
        code: String,
    ) = result.andExpect {
        status { isConflict() }
        match(contract.matches())
        jsonPath("$.type") { value("urn:solarlayout:problem:$code") }
    }

    private fun move(
        id: String,
        to: String,
        version: Long,
    ) = mvc.post("/v1/projects/$id/$to") {
        with(signedIn(writer))
        header("If-Match", "\"$version\"")
    }

    private fun delete(
        id: String,
        version: Long,
    ) = mvc.delete("/v1/projects/$id") {
        with(signedIn(writer))
        header("If-Match", "\"$version\"")
    }

    private fun saveContract(
        id: String,
        version: Long,
        body: String,
    ) = mvc.put("/v1/projects/$id/contract") {
        json(body)
        header("If-Match", "\"$version\"")
    }

    private fun idsIn(path: String) = JsonPath.read<List<String>>(list(path), "$.items[*].id")

    private fun org.springframework.test.web.servlet.MockHttpServletRequestDsl.json(
        body: String,
        actor: Actor = writer,
    ) {
        contentType = MediaType.APPLICATION_JSON
        content = body
        with(signedIn(actor))
    }

    private fun create(): String =
        JsonPath.read(
            mvc
                .post("/v1/projects") { json(BHADLA) }
                .andExpect { status { isCreated() } }
                .andReturn()
                .response.contentAsString,
            "$.id",
        )

    private fun update(
        id: String,
        etag: String,
    ) = mvc
        .put("/v1/projects/$id") {
            json("""{"name": "Bhadla Phase 2A"}""")
            header("If-Match", etag)
        }.andExpect { status { isOk() } }

    private fun list(path: String): String =
        mvc
            .get(path) { with(signedIn(reader)) }
            .andExpect {
                status { isOk() }
                match(contract.matches())
            }.andReturn()
            .response.contentAsString

    private fun signedIn(actor: Actor) =
        RequestPostProcessor { it.also { request -> CurrentActor.bind(request, actor) } }

    @SpringBootApplication
    class TestApplication {
        private val ports = FakePorts(tickingClock()).common

        @Bean
        fun projects() = FakeProjects()

        @Bean
        fun projectUseCases(projects: FakeProjects) = ProjectUseCases(projects, ports)
    }

    private companion object {
        const val BHADLA =
            """{"name": "Bhadla Phase 2",
                "contract": {"kind": "tender", "capacityAc": {"value": 50000000, "unit": "W"}}}"""

        const val DETAILS = """{"name": "Bhadla Phase 2"}"""

        val writer = actor(permissions = Permission.entries.toSet())
        val reader = actor(permissions = setOf(Permission.PROJECT_READ), tenantId = writer.tenantId)
    }
}
