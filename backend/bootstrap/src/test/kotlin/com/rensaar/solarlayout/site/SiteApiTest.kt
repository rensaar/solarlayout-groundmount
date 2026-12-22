package com.rensaar.solarlayout.site

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.Caller
import com.rensaar.solarlayout.FakeClerk
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import com.rensaar.solarlayout.testing.SeaweedFsTestStorage
import io.kotest.matchers.collections.shouldContain
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.comparables.shouldBeGreaterThan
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
    fun `a corrected file and then 2 edits make revisions 2 to 4, and the land keeps its IDs`() {
        val member = Caller.new("member")
        val project = project(member)
        val site = confirmedSite(member, project)
        val first = get(member, "/v1/sites/$site/revisions/1")
        val (plot1, plot2) = JsonPath.read<List<String>>(first, "$.plots[*].id")

        val again = start(member, project, fixture("synthetic-corrected-after.kml"))
        changesOf(member, again) shouldContainExactly listOf("unchanged", "corrected", "corrected")
        change(member, again, 0, "confirm").first shouldBe CONFLICT
        val line = JsonPath.read<String>(first, "$.obstacles[0].id")
        val candidates = get(member, "/v1/site-imports/$again/match-candidates/$plot2")
        JsonPath.read<List<Int>>(candidates, "$.items[*].place") shouldContain 2
        change(member, again, 0, "shapes/2/confirm-match", """{"id": "$plot2"}""").first shouldBe OK
        change(member, again, 1, "shapes/3/confirm-match", """{"id": "$line"}""").first shouldBe OK
        change(member, again, 2, "confirm").first shouldBe OK

        val edit = id(post(member, "/v1/projects/$project/site-imports", EDIT))
        val known = line("""{"value": 220000, "unit": "V"}""")
        change(member, edit, 0, "shapes/3/describe", known).first shouldBe OK
        change(member, edit, 1, "obstacles", TREE).first shouldBe OK
        change(member, edit, 2, "confirm").first shouldBe OK
        val removal = id(post(member, "/v1/projects/$project/site-imports", EDIT))
        change(member, removal, 0, "shapes/3/remove").first shouldBe OK
        change(member, removal, 1, "confirm").first shouldBe OK

        for (number in 2..3) {
            val revision = get(member, "/v1/sites/$site/revisions/$number")
            JsonPath.read<List<String>>(revision, "$.plots[*].id") shouldContainExactly listOf(plot1, plot2)
            JsonPath.read<List<String>>(revision, "$.obstacles[*].id").first() shouldBe line
        }
        val (_, tree) = JsonPath.read<List<String>>(get(member, "/v1/sites/$site/revisions/3"), "$.obstacles[*].id")
        val last = get(member, "/v1/sites/$site/revisions/4")
        JsonPath.read<List<String>>(last, "$.obstacles[*].id") shouldContainExactly listOf(tree)
        JsonPath.read<Int>(get(member, "/v1/sites/$site/revisions/3"), "$.source.editedFrom") shouldBe 2
        get(member, "/v1/sites/$site/revisions/1") shouldBe first
        // A line of 220 kV takes less land than one whose voltage is not known.
        previewArea(member, site, 3) shouldBeGreaterThan previewArea(member, site, 2)
        auditOf(again) shouldContainExactlyInAnyOrder
            listOf(
                "site-import.started",
                "site-import.match-confirmed",
                "site-import.match-confirmed",
                "site-import.confirmed",
            )
        auditOf(edit) shouldContainExactlyInAnyOrder
            listOf(
                "site-import.started",
                "site-import.shape-described",
                "site-import.obstacle-added",
                "site-import.confirmed",
            )
    }

    @Test
    fun `2 imports started at the same moment make 1 draft, which the refusal names`() {
        val member = Caller.new("member")
        val project = project(member)
        val bodies = List(2) { startBody(upload(member, fixture("Kanotiya.kmz")), "Kanotiya.kmz") }

        val barrier = CyclicBarrier(bodies.size)
        val answers =
            Executors.newFixedThreadPool(bodies.size).use { threads ->
                threads
                    .invokeAll(
                        bodies.map { body ->
                            Callable {
                                barrier.await()
                                mvc
                                    .post("/v1/projects/$project/site-imports") { json(member, body) }
                                    .andReturn()
                                    .response
                            }
                        },
                    ).map { it.get() }
            }

        val (started, refused) = answers.partition { it.status == CREATED }
        refused.single().status shouldBe CONFLICT
        val draft = id(started.single().contentAsString)
        JsonPath.read<String>(refused.single().contentAsString, "$.importId") shouldBe draft
        val drafts = get(member, "/v1/projects/$project/site-imports?state=draft")
        JsonPath.read<List<String>>(drafts, "$.items[*].id") shouldContainExactly listOf(draft)
    }

    @Test
    fun `another tenant finds neither the import, nor its file, nor the project`() {
        val member = Caller.new("member")
        val stranger = Caller.new("member")
        val project = project(member)
        val key = upload(member, fixture("Kanotiya.kmz"))
        val import = start(member, project, fixture("Kanotiya.kmz"))

        statusOf(stranger, "/v1/site-imports/$import") shouldBe NOT_FOUND
        statusOf(stranger, "/v1/site-imports/$import/geometry") shouldBe NOT_FOUND
        statusOf(stranger, "/v1/site-imports/$import/facts") shouldBe NOT_FOUND
        statusOf(stranger, "/v1/projects/$project/site-imports") shouldBe NOT_FOUND
        statusOf(stranger, "/v1/site-imports/$import/changes") shouldBe NOT_FOUND
        change(stranger, import, 0, "discard").first shouldBe NOT_FOUND
        change(stranger, import, 0, "shapes/1/mark-as-new").first shouldBe NOT_FOUND
        change(stranger, import, 0, "shapes/1/confirm-match", """{"id": "$ANY_PLOT"}""").first shouldBe NOT_FOUND
        val body = startBody(key, "land.kmz")
        mvc
            .post("/v1/projects/${project(stranger)}/site-imports") { json(stranger, body) }
            .andExpect {
                status { isUnprocessableContent() }
                jsonPath("$.type") { value("urn:solarlayout:problem:land-file-not-found") }
            }
    }

    @Test
    fun `another tenant can neither edit a site nor see its preview`() {
        val member = Caller.new("member")
        val stranger = Caller.new("member")
        val project = project(member)
        val site = confirmedSite(member, project)

        statusOf(stranger, "/v1/sites/$site/revisions/1/buildable-area-preview") shouldBe NOT_FOUND
        mvc
            .post("/v1/projects/$project/site-imports") { json(stranger, EDIT) }
            .andExpect { status { isNotFound() } }
        val edit = id(post(member, "/v1/projects/$project/site-imports", EDIT))
        change(stranger, edit, 0, "obstacles", TREE).first shouldBe NOT_FOUND
    }

    @Test
    fun `the largest recorded file, of 15,672 shapes, opens for review within 10 seconds`() {
        val member = Caller.new("member")
        val project = project(member)
        val key = upload(member, fixture("lakhusar_input.kmz"))

        val (reads, time) =
            measureTimedValue {
                val started = post(member, "/v1/projects/$project/site-imports", startBody(key, "lakhusar_input.kmz"))
                listOf("geometry", "facts").map { get(member, "/v1/site-imports/${id(started)}/$it") }
            }

        reads.map { JsonPath.read<Int>(it, "$.shapes.length()") } shouldContainExactly listOf(15_672, 15_672)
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
    ) = """{"file": {"key": "$key", "fileName": "$name"}}"""

    /** The project's site at revision 1: 2 plots, and a line whose voltage is not known. */
    private fun confirmedSite(
        caller: Caller,
        project: String,
    ): String {
        val import = start(caller, project, fixture("synthetic-corrected-before.kml"))
        change(caller, import, 0, "mark", """{"selection": {"places": [1, 2]}, "mark": "plot"}""").first shouldBe OK
        change(caller, import, 1, "mark", """{"selection": {"places": [3]}, "mark": "obstacle"}""").first shouldBe OK
        change(caller, import, 2, "shapes/3/describe", line(voltage = null)).first shouldBe OK
        return id(change(caller, import, 3, "confirm").second)
    }

    /** The facts of a transmission line of 30 m, with its [voltage] when it is known. */
    private fun line(voltage: String?): String {
        val known = voltage?.let { """, "lineVoltage": $it""" }.orEmpty()
        val height = """{"value": 30.0, "unit": "m"}"""
        return """{"name": "TL", "obstacle": {"type": "transmission-line", "height": $height$known}}"""
    }

    private fun changesOf(
        caller: Caller,
        import: String,
    ) = JsonPath.read<List<String>>(get(caller, "/v1/site-imports/$import/changes"), "$.items[*].kind")

    private fun previewArea(
        caller: Caller,
        site: String,
        number: Int,
    ) = JsonPath.read<Double>(
        get(caller, "/v1/sites/$site/revisions/$number/buildable-area-preview"),
        "$.area.value",
    )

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
        private const val CREATED = 201
        private const val NOT_FOUND = 404
        private const val CONFLICT = 409
        private const val EDIT = """{"fromCurrentRevision": true}"""
        private const val TREE = """{"type": "tree", "geometry": {"type": "Point", "coordinates": [75.0, 25.0]}}"""
        private const val ANY_PLOT = "plot_01kc7v2m3n4p5q6r7s8t9v0w1z"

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
