package com.rensaar.solarlayout.site

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.Caller
import com.rensaar.solarlayout.FakeClerk
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import com.rensaar.solarlayout.testing.SeaweedFsTestStorage
import io.kotest.matchers.shouldBe
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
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

/** The site API through every layer, on the real database and SeaweedFS, as a test calls it. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgisTestDatabase::class, FakeClerk::class)
abstract class SiteApi {
    @Autowired protected lateinit var mvc: MockMvc

    protected val http: HttpClient = HttpClient.newHttpClient()

    protected fun project(caller: Caller) =
        id(post(caller, "/v1/projects", """{"name": "Land ${UUID.randomUUID()}"}"""))

    protected fun start(
        caller: Caller,
        project: String,
        file: File,
    ) = id(post(caller, "/v1/projects/$project/site-imports", startBody(upload(caller, file), file.name)))

    protected fun startBody(
        key: String,
        name: String,
    ) = """{"file": {"key": "$key", "fileName": "$name"}}"""

    /** Starts an upload as [caller] and PUTs [file] to its URL, as a browser does; returns the key. */
    protected fun upload(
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

    protected fun change(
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

    protected fun post(
        caller: Caller,
        path: String,
        body: String,
    ) = mvc
        .post(path) { json(caller, body) }
        .andExpect { status { isCreated() } }
        .andReturn()
        .response.contentAsString

    protected fun get(
        caller: Caller,
        path: String,
    ) = mvc
        .get(path) { with(caller.token()) }
        .andExpect { status { isOk() } }
        .andReturn()
        .response.contentAsString

    protected fun MockHttpServletRequestDsl.json(
        caller: Caller,
        body: String,
    ) {
        with(caller.token())
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    protected fun id(body: String): String = JsonPath.read(body, "$.id")

    protected fun fixture(name: String) = File(checkNotNull(System.getProperty("fixtures.dir")), "kml/$name")

    companion object {
        const val OK = 200

        /** Starts an edit of the project's site. */
        const val EDIT = """{"fromCurrentRevision": true}"""

        /** An obstacle to add by hand. */
        const val TREE = """{"type": "tree", "geometry": {"type": "Point", "coordinates": [75.0, 25.0]}}"""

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
