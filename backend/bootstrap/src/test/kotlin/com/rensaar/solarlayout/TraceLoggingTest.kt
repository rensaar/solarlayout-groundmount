package com.rensaar.solarlayout

import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.matchers.shouldBe
import io.micrometer.tracing.Tracer
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.context.annotation.Import
import tools.jackson.databind.json.JsonMapper

/**
 * Every log line is 1 JSON object (ECS), and a line written inside a span
 * carries that span's trace and span IDs, so a support case can follow a
 * request from its log lines to its trace (architecture, "Observability").
 */
@SpringBootTest
@Import(PostgisTestDatabase::class)
@ExtendWith(OutputCaptureExtension::class)
class TraceLoggingTest {
    @Autowired
    private lateinit var tracer: Tracer

    @Test
    fun `a log line inside a span is JSON with the span's trace and span IDs`(output: CapturedOutput) {
        val span = tracer.nextSpan().name("trace-logging-test").start()
        tracer.withSpan(span).use { LoggerFactory.getLogger(javaClass).info(MARKER) }
        span.end()

        val line = JsonMapper().readTree(output.out.lines().single { MARKER in it })

        line["message"].asString() shouldBe MARKER
        line["traceId"].asString() shouldBe span.context().traceId()
        line["spanId"].asString() shouldBe span.context().spanId()
    }

    private companion object {
        const val MARKER = "trace-logging-test-marker"
    }
}
