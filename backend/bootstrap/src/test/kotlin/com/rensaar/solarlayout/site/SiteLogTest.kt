package com.rensaar.solarlayout.site

import com.rensaar.solarlayout.Caller
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.maps.shouldBeEmpty
import io.kotest.matchers.shouldBe
import io.kotest.matchers.string.shouldNotContain
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.junit.jupiter.api.io.TempDir
import org.slf4j.MDC
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.test.web.servlet.post
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.io.File

/** What happened to a customer's import is found by the project's ID, and no line says what the file holds. */
@ExtendWith(OutputCaptureExtension::class)
class SiteLogTest : SiteApi() {
    @TempDir private lateinit var folder: File

    @Test
    fun `an import that is read, a refused file and a conflict are found by the project, without a name`(
        output: CapturedOutput,
    ) {
        val member = Caller.new("member")
        val project = project(member)
        refusedStart(member, project, land("75,95 75.1,95 75.1,95.1 75,95"))
        val import = start(member, project, land("75,25 75.1,25 75.1,25.1 75,25"))
        change(member, import, 7, "mark", """{"selection": {"places": [1]}, "mark": "plot"}""")

        val lines = linesOf(project, output)

        lines.mapNotNull { it["problem"]?.asString() } shouldContainExactly
            listOf("land-file-wrong-positions", "precondition-failed")
        lines.mapNotNull { it["shapes"]?.asInt() } shouldContainExactly listOf(1)
        lines.last()["importId"].asString() shouldBe import
        lines.map { it["tenantId"].asString().take(4) + it["userId"].asString().take(4) }.toSet() shouldBe
            setOf("ten_usr_")
        output.all shouldNotContain NAME
        // The next request on this thread is somebody else's.
        MDC.getCopyOfContextMap().orEmpty().shouldBeEmpty()
    }

    private fun refusedStart(
        member: Caller,
        project: String,
        file: File,
    ) = mvc
        .post("/v1/projects/$project/site-imports") { json(member, startBody(upload(member, file), file.name)) }
        .andExpect { status { isUnprocessableContent() } }

    private fun linesOf(
        project: String,
        output: CapturedOutput,
    ): List<JsonNode> =
        output.out
            .lines()
            .filter { it.startsWith("{") }
            .map(JsonMapper()::readTree)
            .filter { it["projectId"]?.asString() == project }

    /** A file whose name, folder and shape carry the customer's name. */
    private fun land(ring: String): File {
        val area =
            "<Polygon><outerBoundaryIs><LinearRing><coordinates>$ring</coordinates>" +
                "</LinearRing></outerBoundaryIs></Polygon>"
        val shape = "<Folder><name>$NAME</name><Placemark><name>$NAME</name>$area</Placemark></Folder>"
        return File(folder, "$NAME.kml").apply {
            writeText("""<kml xmlns="http://www.opengis.net/kml/2.2"><Document>$shape</Document></kml>""")
        }
    }

    private companion object {
        const val NAME = "ConfidentialField"
    }
}
