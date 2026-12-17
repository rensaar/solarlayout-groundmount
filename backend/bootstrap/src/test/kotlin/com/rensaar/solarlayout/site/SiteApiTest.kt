package com.rensaar.solarlayout.site

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.Caller
import com.rensaar.solarlayout.FakeClerk
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import com.rensaar.solarlayout.testing.SeaweedFsTestStorage
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.comparables.shouldBeLessThan
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.context.DynamicPropertyRegistry
import org.springframework.test.context.DynamicPropertySource
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import java.io.File
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import kotlin.time.Duration.Companion.seconds
import kotlin.time.measureTimedValue

/**
 * A project's land through every layer, on the real database and SeaweedFS: a
 * recorded file goes up through its presigned URL, is reviewed, becomes the
 * project's site and comes back byte for byte.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgisTestDatabase::class, FakeClerk::class)
class SiteApiTest {
    @Autowired private lateinit var mvc: MockMvc

    @Autowired private lateinit var database: JdbcTemplate

    private val http = HttpClient.newHttpClient()

    @Test
    fun `a recorded file becomes the project's site, and comes back byte for byte`() {
        val member = Caller.new("member")
        val file = fixture("Kanotiya.kmz")
        val project = project(member)

        val import = start(member, project, file)
        mark(member, import)
        val site = id(change(member, import, 1, "confirm").second)

        val revision = get(member, "/v1/sites/$site/revisions/1")
        JsonPath.read<String>(revision, "$.timeZone") shouldBe "Asia/Kolkata"
        val download = get(member, "/v1/sites/$site/revisions/1/original-file")
        val request = HttpRequest.newBuilder(URI.create(JsonPath.read(download, "$.url"))).build()
        http.send(request, HttpResponse.BodyHandlers.ofByteArray()).body() shouldBe file.readBytes()
        auditOf(import) shouldContainExactlyInAnyOrder
            listOf("site-import.started", "site-import.shapes-marked", "site-import.confirmed")
    }

    @Test
    fun `2 confirmations at the same moment make 1 site`() {
        val member = Caller.new("member")
        val project = project(member)
        val imports = List(2) { start(member, project, fixture("Kanotiya.kmz")) }
        imports.forEach { mark(member, it) }

        val barrier = CyclicBarrier(imports.size)
        val answers =
            Executors.newFixedThreadPool(imports.size).use { threads ->
                threads
                    .invokeAll(
                        imports.map {
                            Callable {
                                barrier.await()
                                change(member, it, 1, "confirm")
                            }
                        },
                    ).map { it.get() }
            }

        answers.map { it.first } shouldContainExactlyInAnyOrder listOf(OK, CONFLICT)
        val states = JsonPath.read<List<String>>(get(member, "/v1/projects/$project/site-imports"), "$.items[*].state")
        states shouldContainExactlyInAnyOrder listOf("confirmed", "draft")
        val site = id(get(member, "/v1/projects/$project/site"))
        JsonPath.read<Int>(get(member, "/v1/sites/$site/revisions"), "$.items.length()") shouldBe 1
        imports.flatMap(::auditOf).count { it == "site-import.confirmed" } shouldBe 1
    }

    @Test
    fun `another tenant finds neither the import, nor its file, nor the project`() {
        val member = Caller.new("member")
        val stranger = Caller.new("member")
        val project = project(member)
        val key = upload(member, fixture("Kanotiya.kmz"))
        val import = start(member, project, fixture("Kanotiya.kmz"))

        statusOf(stranger, "/v1/site-imports/$import") shouldBe NOT_FOUND
        statusOf(stranger, "/v1/site-imports/$import/map") shouldBe NOT_FOUND
        statusOf(stranger, "/v1/projects/$project/site-imports") shouldBe NOT_FOUND
        change(stranger, import, 0, "discard").first shouldBe NOT_FOUND
        val body = """{"key": "$key", "fileName": "land.kmz"}"""
        mvc
            .post("/v1/projects/${project(stranger)}/site-imports") { json(stranger, body) }
            .andExpect {
                status { isUnprocessableContent() }
                jsonPath("$.type") { value("urn:solarlayout:problem:land-file-not-found") }
            }
    }

    @Test
    fun `the largest recorded file, of 15,672 shapes, opens for review within 10 seconds`() {
        val member = Caller.new("member")
        val project = project(member)
        val key = upload(member, fixture("lakhusar_input.kmz"))

        val (map, time) =
            measureTimedValue {
                val started = post(member, "/v1/projects/$project/site-imports", startBody(key, "lakhusar_input.kmz"))
                get(member, "/v1/site-imports/${id(started)}/map")
            }

        JsonPath.read<Int>(map, "$.features.length()") shouldBe 15_672
        time shouldBeLessThan 10.seconds
    }

    private fun project(caller: Caller) = id(post(caller, "/v1/projects", """{"name": "Land ${UUID.randomUUID()}"}"""))

    private fun start(
        caller: Caller,
        project: String,
        file: File,
    ) = id(post(caller, "/v1/projects/$project/site-imports", startBody(upload(caller, file), file.name)))

    private fun startBody(
        key: String,
        name: String,
    ) = """{"key": "$key", "fileName": "$name"}"""

    /** Marks the file's first area as a plot. */
    private fun mark(
        caller: Caller,
        import: String,
    ) {
        val shapes = get(caller, "/v1/site-imports/$import/shapes")
        val place = JsonPath.read<List<Int>>(shapes, "$.items[?(@.kind == 'area')].place").first()
        val body = """{"selection": {"places": [$place]}, "mark": "plot"}"""
        change(caller, import, 0, "mark", body).first shouldBe OK
    }

    /** Starts an upload as [caller] and PUTs [file] to its URL, as a browser does; returns the key. */
    private fun upload(
        caller: Caller,
        file: File,
    ): String {
        val bytes = file.readBytes()
        val target = post(caller, "/v1/sites/uploads", """{"fileName": "${file.name}", "sizeBytes": ${bytes.size}}""")
        val request =
            HttpRequest
                .newBuilder(URI.create(JsonPath.read(target, "$.url")))
                .apply { JsonPath.read<Map<String, String>>(target, "$.headers").forEach { (k, v) -> header(k, v) } }
                .PUT(HttpRequest.BodyPublishers.ofByteArray(bytes))
                .build()
        http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode() shouldBe OK
        return JsonPath.read(target, "$.key")
    }

    private fun change(
        caller: Caller,
        import: String,
        version: Int,
        change: String,
        body: String = "{}",
    ): Pair<Int, String> {
        val response =
            mvc
                .post("/v1/site-imports/$import/$change") {
                    json(caller, body)
                    header("If-Match", "\"$version\"")
                }.andReturn()
                .response
        return response.status to response.contentAsString
    }

    private fun auditOf(import: String) =
        database.queryForList("SELECT action FROM audit_log WHERE target_id = ?", String::class.java, import)

    private fun post(
        caller: Caller,
        path: String,
        body: String,
    ) = mvc
        .post(path) { json(caller, body) }
        .andExpect { status { isCreated() } }
        .andReturn()
        .response.contentAsString

    private fun get(
        caller: Caller,
        path: String,
    ) = mvc
        .get(path) { with(caller.token()) }
        .andExpect { status { isOk() } }
        .andReturn()
        .response.contentAsString

    private fun statusOf(
        caller: Caller,
        path: String,
    ) = mvc
        .get(path) { with(caller.token()) }
        .andReturn()
        .response.status

    private fun MockHttpServletRequestDsl.json(
        caller: Caller,
        body: String,
    ) {
        with(caller.token())
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun id(body: String): String = JsonPath.read(body, "$.id")

    private fun fixture(name: String) = File(checkNotNull(System.getProperty("fixtures.dir")), "kml/$name")

    companion object {
        private const val OK = 200
        private const val NOT_FOUND = 404
        private const val CONFLICT = 409

        @JvmStatic
        @DynamicPropertySource
        fun storage(registry: DynamicPropertyRegistry) {
            registry.add("solarlayout.storage.endpoint") { SeaweedFsTestStorage.endpoint }
            registry.add("solarlayout.storage.bucket") { SeaweedFsTestStorage.BUCKET }
            registry.add("solarlayout.storage.region") { SeaweedFsTestStorage.REGION }
            registry.add("solarlayout.storage.path-style") { "true" }
        }
    }
}
