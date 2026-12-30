package com.rensaar.solarlayout.web

import io.kotest.matchers.shouldBe
import io.kotest.matchers.string.shouldContain
import io.kotest.matchers.string.shouldNotContain
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.hamcrest.Matchers.containsString
import org.hamcrest.Matchers.not
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.boot.test.web.server.LocalServerPort
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Bean
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.filter.OncePerRequestFilter
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.util.ResourceBundle

/**
 * Every error reaches the client as Problem Details with catalog text, and
 * no exception message or stack trace leaks into the body.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension::class)
class ProblemDetailsTest {
    @Autowired
    private lateinit var mvc: MockMvc

    @LocalServerPort
    private var port = 0

    // The catalog's words, read from it: tests check where text comes from, not its wording.
    private val catalog = ResourceBundle.getBundle("messages/problems")

    @Test
    fun `an unexpected exception is a 500 with catalog text and no internal detail`() {
        mvc.get("/test/failure").andExpect {
            status { isInternalServerError() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.type") { value("urn:solarlayout:problem:internal-error") }
            jsonPath("$.title") { value(catalog.getString("problem.internal-error.title")) }
            jsonPath("$.instance") { value("/test/failure") }
            content { string(not(containsString(SECRET))) }
            content { string(not(containsString("Exception"))) }
        }
    }

    @Test
    fun `an unexpected exception is logged with its types and lines, and never with its messages`(
        output: CapturedOutput,
    ) {
        mvc.get("/test/failure")

        output.all shouldContain IllegalStateException::class.java.name
        output.all shouldContain NumberFormatException::class.java.name
        output.all shouldContain "FailingController.failure"
        output.all shouldNotContain SECRET
    }

    @Test
    fun `an unknown address is a 404 problem`() {
        mvc.get("/nothing-here").andExpect {
            status { isNotFound() }
            jsonPath("$.type") { value("urn:solarlayout:problem:not-found") }
            jsonPath("$.detail") { value("Nothing exists at this address. Check the address and try again.") }
        }
    }

    @Test
    fun `an unsupported method keeps its Allow header`() {
        mvc.post("/test/failure").andExpect {
            status { isMethodNotAllowed() }
            header { string("Allow", "GET") }
            jsonPath("$.type") { value("urn:solarlayout:problem:method-not-allowed") }
        }
    }

    @Test
    fun `an unreadable body is a 400 problem that does not echo the parser's message`() {
        mvc
            .post("/test/echo") {
                contentType = MediaType.APPLICATION_JSON
                content = """{"broken": $SECRET"""
            }.andExpect {
                status { isBadRequest() }
                jsonPath("$.type") { value("urn:solarlayout:problem:bad-request") }
                content { string(not(containsString(SECRET))) }
            }
    }

    @Test
    fun `a body of 1 MiB arrives whole, and a larger one is refused, also when it does not say its size`() {
        val largest = """{"a": "${"x".repeat(BodyLimitFilter.MAX_BODY_BYTES - 9)}"}""".toByteArray()

        for (inChunks in listOf(false, true)) {
            echo(largest, inChunks).statusCode() shouldBe 200
            val refused = echo(largest + ' '.code.toByte(), inChunks)
            refused.statusCode() shouldBe 413
            refused.body() shouldContain "urn:solarlayout:problem:payload-too-large"
        }
    }

    private fun echo(
        body: ByteArray,
        inChunks: Boolean,
    ): HttpResponse<String> {
        val whole = HttpRequest.BodyPublishers.ofByteArray(body)
        val request =
            HttpRequest
                .newBuilder(URI.create("http://localhost:$port/test/echo"))
                .header("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                .POST(if (inChunks) HttpRequest.BodyPublishers.fromPublisher(whole) else whole)
                .build()
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString())
    }

    @Test
    fun `an error from a servlet filter reaches the error page as a problem`() {
        val response =
            HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(URI.create("http://localhost:$port/test/unavailable")).build(),
                HttpResponse.BodyHandlers.ofString(),
            )

        response.statusCode() shouldBe 503
        response.headers().firstValue("Content-Type").orElseThrow() shouldContain "application/problem+json"
        response.body() shouldContain "urn:solarlayout:problem:service-unavailable"
        response.body() shouldNotContain "trace"
    }

    private companion object {
        const val SECRET = PROBLEM_TEST_SECRET
    }
}

const val PROBLEM_TEST_SECRET = "s3cr3t-internal-value"

// Top-level, not nested: Spring Boot skips classes nested in a test class
// when it scans for components.
@SpringBootApplication
class ProblemTestApplication {
    @Bean
    fun unavailableFilter() =
        object : OncePerRequestFilter() {
            override fun doFilterInternal(
                request: HttpServletRequest,
                response: HttpServletResponse,
                chain: FilterChain,
            ) {
                if (request.requestURI ==
                    "/test/unavailable"
                ) {
                    response.sendError(503)
                } else {
                    chain.doFilter(request, response)
                }
            }
        }
}

@RestController
class FailingController {
    @GetMapping("/test/failure")
    fun failure(): String =
        try {
            "${PROBLEM_TEST_SECRET.toInt()}"
        } catch (e: NumberFormatException) {
            throw IllegalStateException("Database password is $PROBLEM_TEST_SECRET", e)
        }

    @PostMapping("/test/echo")
    fun echo(
        @RequestBody body: Map<String, Any>,
    ) = body
}
