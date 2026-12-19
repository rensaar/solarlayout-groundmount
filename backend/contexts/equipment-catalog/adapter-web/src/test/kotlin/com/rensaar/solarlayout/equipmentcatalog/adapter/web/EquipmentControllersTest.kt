package com.rensaar.solarlayout.equipmentcatalog.adapter.web

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.fakes.FakePorts
import com.rensaar.solarlayout.application.fakes.FakeStorage
import com.rensaar.solarlayout.application.fakes.actor
import com.rensaar.solarlayout.application.fakes.tickingClock
import com.rensaar.solarlayout.equipmentcatalog.application.Catalog
import com.rensaar.solarlayout.equipmentcatalog.application.EquipmentFiles
import com.rensaar.solarlayout.equipmentcatalog.application.EquipmentKind
import com.rensaar.solarlayout.equipmentcatalog.application.EquipmentUseCases
import com.rensaar.solarlayout.equipmentcatalog.application.FakeInverters
import com.rensaar.solarlayout.equipmentcatalog.application.FakePvModules
import com.rensaar.solarlayout.equipmentcatalog.application.FakeSpecReader
import com.rensaar.solarlayout.equipmentcatalog.application.GetFileLimit
import com.rensaar.solarlayout.equipmentcatalog.application.MAX_FILE_BYTES
import com.rensaar.solarlayout.equipmentcatalog.application.StartUpload
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterId
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleId
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.testing.ApiContract
import com.rensaar.solarlayout.web.ApiJson
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.GenericProblems
import com.rensaar.solarlayout.web.InputProblemsAdvice
import com.rensaar.solarlayout.web.ProblemDetailsAdvice
import com.rensaar.solarlayout.web.ProblemFactory
import io.kotest.matchers.shouldBe
import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.startsWith
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.request.RequestPostProcessor

/**
 * The catalog endpoints with the real use cases over in-memory items and
 * storage: each exchange matches the contract, and each failure becomes its
 * problem.
 */
@WebMvcTest(
    UploadsController::class,
    PvModulesController::class,
    InvertersController::class,
    EquipmentAdminController::class,
)
@Import(
    EquipmentProblemsAdvice::class,
    EquipmentProblems::class,
    ProblemDetailsAdvice::class,
    InputProblemsAdvice::class,
    ProblemFactory::class,
    GenericProblems::class,
    ApiJson::class,
    CatalogConverter::class,
)
class EquipmentControllersTest {
    @Autowired private lateinit var mvc: MockMvc

    @Autowired private lateinit var modules: FakePvModules

    @Autowired private lateinit var inverters: FakeInverters

    @Autowired private lateinit var storage: FakeStorage

    private val contract = ApiContract("equipment-catalog")

    // The fakes stand in for Hibernate's tenant filter: each test sees its member's tenant.
    @BeforeEach
    fun forgetItems() {
        listOf(modules, inverters).forEach {
            it.rows.clear()
            it.tenant = member.tenantId
        }
    }

    @Test
    fun `an upload then an import makes a module with its address, ETag and SI values`() {
        val key = upload("pv-module 585")

        mvc.post("/v1/equipment/pv-modules") { json(fileImport(key)) }.andExpect {
            status { isCreated() }
            match(contract.matches())
            header { string("ETag", "\"0\"") }
            header { string("Location", startsWith("/v1/equipment/pv-modules/modl_")) }
            jsonPath("$.catalog") { value("tenant") }
            jsonPath("$.latest.number") { value(1) }
            jsonPath("$.latest.spec.nominalPower.unit") { value("W") }
            jsonPath("$.latest.file.name") { value("module.PAN") }
            jsonPath("$.latest.file.key") { doesNotExist() }
        }
    }

    @Test
    fun `a revision returns the next ETag, and the first revision stays readable`() {
        val id = importModule("pv-module 585")

        mvc
            .post("/v1/equipment/pv-modules/$id/revisions") {
                json(fileImport(upload("pv-module 590")))
                header("If-Match", "\"0\"")
            }.andExpect {
                status { isOk() }
                match(contract.matches())
                header { string("ETag", "\"1\"") }
                jsonPath("$.revisions.length()") { value(2) }
                jsonPath("$.latest.spec.model") { value("590") }
            }
        mvc.get("/v1/equipment/pv-modules/$id/revisions/1") { with(signedIn(reader)) }.andExpect {
            status { isOk() }
            match(contract.matches())
            jsonPath("$.spec.model") { value("585") }
        }
    }

    @Test
    fun `an archived module takes no revision, a 409`() {
        val id = importModule("pv-module 585")
        mvc
            .post("/v1/equipment/pv-modules/$id/archive") {
                with(signedIn(member))
                header("If-Match", "\"0\"")
            }.andExpect {
                status { isOk() }
                match(contract.matches())
                jsonPath("$.archivedAt") { exists() }
            }

        mvc
            .post("/v1/equipment/pv-modules/$id/revisions") {
                json(fileImport(upload("pv-module 590")))
                header("If-Match", "\"1\"")
            }.andExpect {
                status { isConflict() }
                match(contract.matches())
                jsonPath("$.type") { value("urn:solarlayout:problem:item-archived") }
            }
    }

    @Test
    fun `a file that gives no spec is 422 with its problem, naming the values it lacks`() {
        mvc.post("/v1/equipment/inverters") { json(fileImport(upload("pv-module 585"))) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:equipment-file-wrong-kind") }
        }
        mvc.post("/v1/equipment/pv-modules") { json(fileImport(upload("incomplete"))) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:equipment-file-incomplete") }
            jsonPath("$.values") { value(contains("PNom", "Voc")) }
        }
        mvc
            .post(
                "/v1/equipment/pv-modules",
            ) { json(fileImport("tenants/${member.tenantId}/equipment/x/a.PAN")) }
            .andExpect {
                status { isUnprocessableContent() }
                match(contract.matches())
                jsonPath("$.type") { value("urn:solarlayout:problem:equipment-file-not-found") }
            }
    }

    @Test
    fun `an upload over the limit that the API gives is 422 on its size, with the limit in bytes`() {
        mvc.get("/v1/equipment/uploads/limits") { with(signedIn(reader)) }.andExpect {
            status { isOk() }
            match(contract.matches())
            jsonPath("$.maxSizeBytes") { value(MAX_FILE_BYTES) }
        }
        mvc.post("/v1/equipment/uploads") { json(uploadRequest(MAX_FILE_BYTES + 1)) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.matches())
            jsonPath("$.errors[0].field") { value("sizeBytes") }
            jsonPath("$.errors[0].code") { value("too-large") }
            jsonPath("$.errors[0].limit") { value(MAX_FILE_BYTES) }
        }
    }

    @Test
    fun `staff add to the global catalog, and a member copies from it`() {
        val upload = upload("inverter", staff, "/v1/admin/equipment/uploads")
        val global =
            id(
                mvc.post("/v1/admin/equipment/inverters") { json(fileImport(upload), staff) }.andExpect {
                    status { isCreated() }
                    match(contract.matches())
                    jsonPath("$.catalog") { value("global") }
                },
            )

        mvc.post("/v1/equipment/inverters/copies") { json("""{"source": "$global"}""") }.andExpect {
            status { isCreated() }
            match(contract.matches())
            jsonPath("$.catalog") { value("tenant") }
            jsonPath("$.copiedFrom") { value(global) }
        }
        mvc.get("/v1/equipment/inverters?catalog=global") { with(signedIn(reader)) }.andExpect {
            status { isOk() }
            match(contract.matches())
            jsonPath("$.items[*].id") { value(contains(global)) }
        }
    }

    @Test
    fun `a member cannot change the global catalog, and a reader cannot import`() {
        mvc.post("/v1/admin/equipment/pv-modules") { json(fileImport(upload("pv-module 585"))) }.andExpect {
            status { isForbidden() }
            match(contract.matches())
        }
        mvc.post("/v1/equipment/uploads") { json(uploadRequest(10), reader) }.andExpect {
            status { isForbidden() }
            match(contract.matches())
        }
    }

    @Test
    fun `the list pages newest first by cursor, keeping the catalog in the next link`() {
        val made = (1..3).map { importModule("pv-module 58$it") }

        val first = list("/v1/equipment/pv-modules?limit=2")
        val next = JsonPath.read<String>(first, "$.next")
        val last = list(next)

        next shouldBe "/v1/equipment/pv-modules?catalog=tenant&limit=2&cursor=${next.substringAfter("cursor=")}"
        JsonPath.read<List<String>>(first, "$.items[*].id") shouldBe listOf(made[2], made[1])
        JsonPath.read<List<String>>(last, "$.items[*].id") shouldBe listOf(made[0])
    }

    @Test
    fun `a catalog the contract does not name is 422 on that parameter`() {
        mvc.get("/v1/equipment/pv-modules?catalog=shared") { with(signedIn(reader)) }.andExpect {
            status { isUnprocessableContent() }
            match(contract.responseMatches())
            jsonPath("$.errors[0].field") { value("catalog") }
            jsonPath("$.errors[0].code") { value("invalid") }
        }
    }

    private fun MockHttpServletRequestDsl.json(
        body: String,
        actor: Actor = member,
    ) {
        contentType = MediaType.APPLICATION_JSON
        content = body
        with(signedIn(actor))
    }

    private fun uploadRequest(size: Long) = """{"fileName": "module.PAN", "sizeBytes": $size}"""

    private fun fileImport(key: String) = """{"key": "$key", "fileName": "module.PAN"}"""

    /** Starts an upload and sends [text] as the file, as the browser's PUT does; returns the key. */
    private fun upload(
        text: String,
        actor: Actor = member,
        path: String = "/v1/equipment/uploads",
    ): String {
        val bytes = text.encodeToByteArray()
        val response =
            mvc
                .post(path) { json(uploadRequest(bytes.size.toLong()), actor) }
                .andExpect {
                    status { isCreated() }
                    match(contract.matches())
                }.andReturn()
                .response.contentAsString
        return JsonPath.read<String>(response, "$.key").also { storage.put(it, bytes) }
    }

    private fun importModule(text: String): String =
        id(mvc.post("/v1/equipment/pv-modules") { json(fileImport(upload(text))) }.andExpect { status { isCreated() } })

    private fun id(result: org.springframework.test.web.servlet.ResultActionsDsl): String =
        JsonPath.read(result.andReturn().response.contentAsString, "$.id")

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

    private companion object {
        val member = actor(permissions = setOf(Permission.EQUIPMENT_READ, Permission.EQUIPMENT_MANAGE))
        val reader = actor(permissions = setOf(Permission.EQUIPMENT_READ), tenantId = member.tenantId)
        val staff = actor(permissions = setOf(Permission.EQUIPMENT_READ), staff = true)
    }

    @SpringBootApplication
    class TestApplication {
        private val ports = FakePorts(tickingClock()).common

        @Bean
        fun pvModules() = FakePvModules()

        @Bean
        fun inverters() = FakeInverters()

        @Bean
        fun storage() = FakeStorage()

        @Bean
        fun files(storage: FakeStorage) = EquipmentFiles(storage, FakeSpecReader())

        @Bean
        fun getFileLimit() = GetFileLimit()

        @Bean
        fun startTenantUpload(storage: FakeStorage) = StartUpload(Catalog.TENANT, storage, ports)

        @Bean
        fun startGlobalUpload(storage: FakeStorage) = StartUpload(Catalog.GLOBAL, storage, ports)

        @Bean
        fun pvModuleUseCases(
            modules: FakePvModules,
            files: EquipmentFiles,
        ): EquipmentUseCases<PvModuleId, PvModuleSpec> =
            EquipmentUseCases(EquipmentKind.PV_MODULE, modules, files, ports)

        @Bean
        fun inverterUseCases(
            inverters: FakeInverters,
            files: EquipmentFiles,
        ): EquipmentUseCases<InverterId, InverterSpec> =
            EquipmentUseCases(EquipmentKind.INVERTER, inverters, files, ports)
    }
}
