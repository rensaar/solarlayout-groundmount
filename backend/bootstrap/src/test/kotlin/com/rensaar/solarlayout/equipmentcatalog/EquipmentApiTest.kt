package com.rensaar.solarlayout.equipmentcatalog

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.Caller
import com.rensaar.solarlayout.FakeClerk
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import com.rensaar.solarlayout.testing.SeaweedFsTestStorage
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.context.DynamicPropertyRegistry
import org.springframework.test.context.DynamicPropertySource
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import java.io.File
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse

/**
 * The catalog through every layer, on the real database and SeaweedFS: a
 * recorded PVsyst file goes up through its presigned URL, imports with the
 * values its datasheet gives, and a revision of an archived copy stays
 * readable for the designs that pin it.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgisTestDatabase::class, FakeClerk::class)
class EquipmentApiTest {
    @Autowired private lateinit var mvc: MockMvc

    private val http = HttpClient.newHttpClient()

    @Test
    fun `a recorded PAN file imports into the global catalog with its datasheet values`() {
        val staff = Caller.new("member", staff = true)
        val file = fixture("pan/Heliene_144HC-585-M10-NTYP-SL-Bifacial_2.PAN")

        val module = body(import(staff, "/v1/admin/equipment/pv-modules", upload(staff, file, admin = true), file.name))

        double(module, "$.latest.spec.nominalPower.value") shouldBe 585.0
        double(module, "$.latest.spec.shortCircuitCurrent.value") shouldBe (14.14 plusOrMinus 1e-9)
        double(module, "$.latest.spec.openCircuitVoltage.value") shouldBe (51.79 plusOrMinus 1e-9)
        double(module, "$.latest.spec.shortCircuitCurrentCoefficient.value") shouldBe (0.00733 plusOrMinus 1e-12)
        double(module, "$.latest.spec.bifaciality") shouldBe (0.8 plusOrMinus 1e-12)
        double(module, "$.latest.spec.length.value") shouldBe (2.279 plusOrMinus 1e-12)
        JsonPath.read<String>(module, "$.latest.file.sha256") shouldBe
            "33b07b5652b06ff65702be62ba7db392f870e9f1e67ae09b5e7252bfb1d5d30c"
        JsonPath.read<String>(module, "$.catalog") shouldBe "global"
    }

    @Test
    fun `an archived copy takes no revision, but the revision a design pins stays readable`() {
        val staff = Caller.new("member", staff = true)
        val member = Caller.new("member")
        val pan = fixture("pan/Silfab_SIL-440QD.PAN")
        val global = id(import(staff, "/v1/admin/equipment/pv-modules", upload(staff, pan, admin = true), pan.name))
        val copy = id(post(member, "/v1/equipment/pv-modules/copies", """{"source": "$global"}"""))

        mvc
            .post("/v1/equipment/pv-modules/$copy/archive") {
                with(member.token())
                header("If-Match", "\"0\"")
            }.andExpect { status { isOk() } }

        mvc
            .post("/v1/equipment/pv-modules/$copy/revisions") {
                json(member, """{"key": "${upload(member, pan)}", "fileName": "${pan.name}"}""")
                header("If-Match", "\"1\"")
            }.andExpect { status { isConflict() } }
        mvc.get("/v1/equipment/pv-modules/$copy/revisions/1") { with(member.token()) }.andExpect {
            status { isOk() }
            jsonPath("$.spec.model") { value(JsonPath.read<String>(get(member, global), "$.latest.spec.model")) }
        }
    }

    @Test
    fun `a recorded OND file imports into the tenant's catalog with its AC rating in watts`() {
        val member = Caller.new("member")
        val file = fixture("ond/CPS_CPS-SCH350KTL-DO-US-800.OND")

        val inverter = body(import(member, "/v1/equipment/inverters", upload(member, file), file.name))

        double(inverter, "$.latest.spec.nominalAcPower.value") shouldBe 350_000.0
        JsonPath.read<Int>(inverter, "$.latest.spec.mpptCount") shouldBe 15
        JsonPath.read<String>(inverter, "$.latest.spec.transformer") shouldBe "none"
        JsonPath.read<String>(inverter, "$.catalog") shouldBe "tenant"
    }

    /** Starts an upload as [caller] and PUTs [file] to its URL, as a browser does; returns the key. */
    private fun upload(
        caller: Caller,
        file: File,
        admin: Boolean = false,
    ): String {
        val bytes = file.readBytes()
        val path = if (admin) "/v1/admin/equipment/uploads" else "/v1/equipment/uploads"
        val target = body(post(caller, path, """{"fileName": "${file.name}", "sizeBytes": ${bytes.size}}"""))
        val headers = JsonPath.read<Map<String, String>>(target, "$.headers")
        val request =
            HttpRequest
                .newBuilder(URI.create(JsonPath.read(target, "$.url")))
                .apply { headers.forEach { (name, value) -> header(name, value) } }
                .PUT(HttpRequest.BodyPublishers.ofByteArray(bytes))
                .build()
        http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode() shouldBe OK
        return JsonPath.read(target, "$.key")
    }

    private fun import(
        caller: Caller,
        path: String,
        key: String,
        name: String,
    ) = post(caller, path, """{"key": "$key", "fileName": "$name"}""")

    private fun post(
        caller: Caller,
        path: String,
        body: String,
    ) = mvc.post(path) { json(caller, body) }.andExpect { status { isCreated() } }

    private fun get(
        caller: Caller,
        id: String,
    ) = mvc
        .get("/v1/equipment/pv-modules/$id") { with(caller.token()) }
        .andExpect { status { isOk() } }
        .andReturn()
        .response.contentAsString

    private fun MockHttpServletRequestDsl.json(
        caller: Caller,
        body: String,
    ) {
        with(caller.token())
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun body(result: ResultActionsDsl): String = result.andReturn().response.contentAsString

    private fun id(result: ResultActionsDsl): String = JsonPath.read(body(result), "$.id")

    private fun double(
        json: String,
        path: String,
    ): Double = JsonPath.read<Number>(json, path).toDouble()

    private fun fixture(path: String) = File(System.getProperty("fixtures.dir"), path)

    companion object {
        private const val OK = 200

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
