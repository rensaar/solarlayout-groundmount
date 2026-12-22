package com.rensaar.solarlayout.site.adapter.web

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.fakes.FakePorts
import com.rensaar.solarlayout.application.fakes.FakeStorage
import com.rensaar.solarlayout.application.fakes.actor
import com.rensaar.solarlayout.application.fakes.ids
import com.rensaar.solarlayout.application.fakes.tickingClock
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.site.application.FakeLandFileReader
import com.rensaar.solarlayout.site.application.FakeSiteImports
import com.rensaar.solarlayout.site.application.FakeSites
import com.rensaar.solarlayout.site.application.GetLandFileLimits
import com.rensaar.solarlayout.site.application.LandFileLimit
import com.rensaar.solarlayout.site.application.LandFiles
import com.rensaar.solarlayout.site.application.ProjectStanding
import com.rensaar.solarlayout.site.application.SiteRules
import com.rensaar.solarlayout.site.application.SiteStores
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.site.application.StartLandFileUpload
import com.rensaar.solarlayout.site.application.fakeSetbacks
import com.rensaar.solarlayout.site.application.fakeWordList
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.testing.ApiContract
import com.rensaar.solarlayout.web.ApiJson
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.GenericProblems
import com.rensaar.solarlayout.web.InputProblemsAdvice
import com.rensaar.solarlayout.web.ProblemDetailsAdvice
import com.rensaar.solarlayout.web.ProblemFactory
import org.junit.jupiter.api.BeforeEach
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.request.RequestPostProcessor
import java.time.ZoneId

/**
 * Runs the site endpoints with the real use cases over in-memory sites and
 * storage: each exchange is to match the contract, and each failure to become
 * its problem.
 */
@WebMvcTest(
    LandUploadsController::class,
    SiteImportsController::class,
    SiteReviewController::class,
    SiteUndoController::class,
    SiteOutlinesController::class,
    SiteObstaclesController::class,
    SitesController::class,
)
@Import(
    SiteProblemsAdvice::class,
    BlockerConverter::class,
    NoticeConverter::class,
    ImportStateConverter::class,
    ObstacleTypeConverter::class,
    SiteProblems::class,
    CatalogNames::class,
    ProblemDetailsAdvice::class,
    InputProblemsAdvice::class,
    ProblemFactory::class,
    GenericProblems::class,
    ApiJson::class,
)
abstract class SiteWebTest {
    @Autowired protected lateinit var mvc: MockMvc

    @Autowired private lateinit var imports: FakeSiteImports

    @Autowired private lateinit var sites: FakeSites

    @Autowired private lateinit var storage: FakeStorage

    protected val contract = ApiContract("site")

    // The fakes stand in for Hibernate's tenant filter: each test sees its member's tenant.
    @BeforeEach
    fun forgetSites() {
        imports.rows.clear()
        sites.rows.clear()
        sites.revisions.clear()
        imports.tenant = member.tenantId
        sites.tenant = member.tenantId
    }

    /** Starts an upload and PUTs [text] to storage, as the browser does; returns its key. */
    protected fun upload(text: String): String {
        val target =
            mvc
                .post("/v1/sites/uploads") { json("""{"fileName": "land.kml", "sizeBytes": ${text.length + 1}}""") }
                .andExpect {
                    status { isCreated() }
                    match(contract.matches())
                }
        return JsonPath.read<String>(body(target), "$.key").also { storage.put(it, text.encodeToByteArray()) }
    }

    protected fun startBody(key: String) = """{"file": {"key": "$key", "fileName": "land.kml"}}"""

    protected fun start(text: String): String {
        val started = mvc.post("/v1/projects/$project/site-imports") { json(startBody(upload(text))) }
        return JsonPath.read(body(started.andExpect { status { isCreated() } }), "$.id")
    }

    /** Confirms a site of 1 plot; returns the plot's ID. */
    protected fun confirmedPlot(): String {
        val import = start(SQUARE)
        review(import, 0, "mark", """{"selection": {"places": [1]}, "mark": "plot"}""")
        val site = JsonPath.read<String>(body(review(import, 1, "confirm")), "$.id")
        return JsonPath.read(body(read("/v1/sites/$site/revisions/1")), "$.plots[0].id")
    }

    protected fun review(
        import: String,
        version: Long,
        change: String,
        body: String? = null,
    ) = mvc.post("/v1/site-imports/$import/$change") { change(body, version) }.andExpect {
        status { isOk() }
        match(contract.matches())
    }

    protected fun read(path: String) =
        mvc.get(path) { with(signedIn(reader)) }.andExpect {
            status { isOk() }
            match(contract.matches())
        }

    protected fun MockHttpServletRequestDsl.change(
        body: String?,
        version: Long,
    ) {
        if (body == null) with(signedIn(member)) else json(body)
        header("If-Match", "\"$version\"")
    }

    protected fun MockHttpServletRequestDsl.json(body: String) {
        with(signedIn(member))
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    protected fun body(result: ResultActionsDsl): String = result.andReturn().response.contentAsString

    protected fun signedIn(actor: Actor) =
        RequestPostProcessor { it.also { request -> CurrentActor.bind(request, actor) } }

    companion object {
        val LIMIT = LandFileLimit(5_000)
        const val SQUARE = "area a 75,25 75.01,25 75.01,25.01 75,25.01 75,25"
        const val CORRECTED_SQUARE = "area a 75,25 75.01,25 75.01,25.009 75,25.009 75,25"
        const val SPLIT_SQUARE =
            "area w 75,25 75.005,25 75.005,25.01 75,25.01 75,25\n" +
                "area e 75.006,25 75.01,25 75.01,25.01 75.006,25.01 75.006,25"
        const val EDIT = """{"fromCurrentRevision": true}"""
        const val OPEN_SQUARE = "area o 75,25 75.01,25 75.01,25.01 75,25.01"
        const val BOW_TIE = "area b 75,25 75.01,25.01 75.01,25 75,25.01 75,25"
        const val LINE = "line l 75,25.005 75.01,25.005"
        const val POND = "area pond 75.002,25.002 75.003,25.002 75.003,25.003 75.002,25.002"
        const val HALF_OUTLINES =
            "line Boundary/w 75.01,25.01 75,25.01 75,25 75.01,25\nline Boundary/e 75.01,25 75.01,25.01"
        const val FLAT = "area f 75,25 75.01,25 75,25"

        val project = ProjectId.next(ids)
        val member = actor(permissions = setOf(Permission.SITE_READ, Permission.SITE_MANAGE))
        val reader = actor(permissions = setOf(Permission.SITE_READ), tenantId = member.tenantId)
        val names: DefaultNames = CatalogNames()
    }
}

@SpringBootApplication
class SiteWebTestApplication {
    private val ports = FakePorts(tickingClock()).common

    @Bean
    fun imports() = FakeSiteImports()

    @Bean
    fun sites() = FakeSites()

    @Bean
    fun storage() = FakeStorage()

    @Bean
    fun startLandFileUpload(storage: FakeStorage) = StartLandFileUpload(storage, ports, SiteWebTest.LIMIT)

    @Bean
    fun getLandFileLimits() = GetLandFileLimits(SiteWebTest.LIMIT)

    @Bean
    fun siteUseCases(
        imports: FakeSiteImports,
        sites: FakeSites,
        storage: FakeStorage,
        names: DefaultNames,
    ) = SiteUseCases(
        SiteStores(imports, sites, sites, fakeSetbacks, fakeWordList),
        LandFiles(storage, FakeLandFileReader()),
        { _, id -> if (id == SiteWebTest.project) ProjectStanding.CHANGEABLE else ProjectStanding.NOT_FOUND },
        SiteRules(names) { ZoneId.of("Asia/Kolkata") },
        ports,
    )
}
