package com.rensaar.solarlayout.system.adapter.web

import com.rensaar.solarlayout.system.application.GetBuildInfo
import com.rensaar.solarlayout.system.domain.BuildInfo
import com.rensaar.solarlayout.system.domain.Commit
import com.rensaar.solarlayout.system.domain.Version
import com.rensaar.solarlayout.testing.ApiContract
import com.rensaar.solarlayout.web.GenericProblems
import com.rensaar.solarlayout.web.ProblemDetailsAdvice
import com.rensaar.solarlayout.web.ProblemFactory
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get

@WebMvcTest(BuildInfoController::class)
@Import(ProblemDetailsAdvice::class, ProblemFactory::class, GenericProblems::class)
class BuildInfoControllerTest {
    @Autowired
    private lateinit var mvc: MockMvc

    private val contract = ApiContract("system")

    @Test
    fun `answers with the running build, as the contract describes`() {
        mvc.get("/v1/build-info").andExpect {
            status { isOk() }
            match(contract.matches())
            jsonPath("$.version") { value(VERSION) }
            jsonPath("$.commit") { value(COMMIT) }
        }
    }

    @Test
    fun `a client that accepts only XML gets a problem in the contract's shape`() {
        mvc.get("/v1/build-info") { accept = MediaType.APPLICATION_XML }.andExpect {
            status { isNotAcceptable() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            match(contract.responseMatches())
        }
    }

    @SpringBootApplication
    class TestApplication {
        @Bean
        fun getBuildInfo() = GetBuildInfo { BuildInfo(Version(VERSION), Commit(COMMIT)) }
    }

    private companion object {
        const val VERSION = "1.4.0"
        const val COMMIT = "0123456789abcdef0123456789abcdef01234567"
    }
}
