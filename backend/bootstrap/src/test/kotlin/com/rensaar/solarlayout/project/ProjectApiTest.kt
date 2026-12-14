package com.rensaar.solarlayout.project

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.Caller
import com.rensaar.solarlayout.FakeClerk
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.matchers.collections.shouldContain
import io.kotest.matchers.collections.shouldNotContain
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import java.util.UUID

/**
 * Projects through every layer, on the real database: the caller's tenant
 * comes from the session token, a retried create with the same
 * Idempotency-Key makes 1 project, and a change from an old version fails.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgisTestDatabase::class, FakeClerk::class)
class ProjectApiTest {
    @Autowired private lateinit var mvc: MockMvc

    @Test
    fun `a create retried with the same Idempotency-Key makes 1 project and answers the same`() {
        val asha = Caller.new("member")
        val key = UUID.randomUUID().toString()

        val first = create(asha, BHADLA, key).andExpect { status { isCreated() } }.andReturn().response
        val retry = create(asha, BHADLA, key).andExpect { status { isCreated() } }.andReturn().response

        retry.contentAsString shouldBe first.contentAsString
        retry.getHeader("Location") shouldBe first.getHeader("Location")
        retry.getHeader("ETag") shouldBe "\"0\""
        ids(asha) shouldBe listOf(JsonPath.read(first.contentAsString, "$.id"))
    }

    @Test
    fun `the same Idempotency-Key with a different request is refused, and the first project stands`() {
        val asha = Caller.new("member")
        val key = UUID.randomUUID().toString()
        create(asha, BHADLA, key).andExpect { status { isCreated() } }

        create(asha, """{"name": "Pavagada Block 4"}""", key).andExpect {
            status { isUnprocessableContent() }
            jsonPath("$.type") { value("urn:solarlayout:problem:idempotency-key-reused") }
        }
        ids(asha).size shouldBe 1
    }

    @Test
    fun `a colleague's Idempotency-Key is their own, so a viewer resending it gets no project`() {
        val member = Caller.new("member")
        val viewer = member.colleague("viewer")
        val key = UUID.randomUUID().toString()
        create(member, BHADLA, key).andExpect { status { isCreated() } }

        create(viewer, BHADLA, key).andExpect { status { isForbidden() } }
        ids(member).size shouldBe 1
    }

    @Test
    fun `a body over 1 MiB with an Idempotency-Key is refused before it is kept`() {
        val asha = Caller.new("member")
        val tooLarge = """{"name": "Bhadla", "notes": "${"x".repeat(1024 * 1024)}"}"""

        create(asha, tooLarge, UUID.randomUUID().toString()).andExpect {
            status { isContentTooLarge() }
            jsonPath("$.type") { value("urn:solarlayout:problem:payload-too-large") }
        }
    }

    @Test
    fun `2 organisations can use the same Idempotency-Key, and each sees only its own projects`() {
        val asha = Caller.new("member")
        val vikram = Caller.new("member")
        val key = UUID.randomUUID().toString()

        val ashas = idOf(create(asha, BHADLA, key).andExpect { status { isCreated() } })
        val vikrams = idOf(create(vikram, BHADLA, key).andExpect { status { isCreated() } })

        ids(asha) shouldContain ashas
        ids(asha) shouldNotContain vikrams
        mvc.get("/v1/projects/$vikrams") { with(asha.token()) }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `a colleague's change from an old ETag fails, and the project keeps the first change`() {
        val asha = Caller.new("admin")
        val vikram = asha.colleague("member")
        val id = idOf(create(asha, BHADLA).andExpect { status { isCreated() } })

        update(asha, id, "\"0\"", """{"name": "Bhadla Phase 2A"}""").andExpect {
            status { isOk() }
            header { string("ETag", "\"1\"") }
        }
        update(vikram, id, "\"0\"", """{"name": "Bhadla Phase 2B"}""").andExpect {
            status { isPreconditionFailed() }
        }
        mvc.get("/v1/projects/$id") { with(vikram.token()) }.andExpect {
            jsonPath("$.name") { value("Bhadla Phase 2A") }
        }
    }

    @Test
    fun `a viewer reads the projects but cannot create one`() {
        val admin = Caller.new("admin")
        val viewer = admin.colleague("viewer")
        val id = idOf(create(admin, BHADLA).andExpect { status { isCreated() } })

        ids(viewer) shouldBe listOf(id)
        create(viewer, BHADLA).andExpect {
            status { isForbidden() }
            jsonPath("$.type") { value("urn:solarlayout:problem:access-denied") }
        }
    }

    private fun create(
        caller: Caller,
        body: String,
        key: String? = null,
    ) = mvc.post("/v1/projects") {
        json(caller, body)
        key?.let { header("Idempotency-Key", it) }
    }

    private fun update(
        caller: Caller,
        id: String,
        etag: String,
        body: String,
    ) = mvc.put("/v1/projects/$id") {
        json(caller, body)
        header("If-Match", etag)
    }

    private fun MockHttpServletRequestDsl.json(
        caller: Caller,
        body: String,
    ) {
        with(caller.token())
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun idOf(result: ResultActionsDsl): String =
        JsonPath.read(result.andReturn().response.contentAsString, "$.id")

    private fun ids(caller: Caller): List<String> =
        JsonPath.read(
            mvc
                .get("/v1/projects") { with(caller.token()) }
                .andExpect { status { isOk() } }
                .andReturn()
                .response.contentAsString,
            "$.items[*].id",
        )

    private companion object {
        const val BHADLA = """{"name": "Bhadla Phase 2", "contractedCapacityAc": {"value": 50000000, "unit": "W"}}"""
    }
}
