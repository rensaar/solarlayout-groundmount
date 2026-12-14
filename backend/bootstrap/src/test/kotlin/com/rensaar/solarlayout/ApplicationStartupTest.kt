package com.rensaar.solarlayout

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.boot.testcontainers.service.connection.ServiceConnection
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.testcontainers.postgresql.PostgreSQLContainer
import org.testcontainers.utility.DockerImageName

/**
 * The application starts against the same PostGIS image as Compose, and
 * reports ready only when its database answers. Proves the configuration that
 * `make dev` relies on: datasource wiring and the readiness group. Health
 * components are hidden by default; the test shows them to check the database.
 */
@SpringBootTest(properties = ["management.endpoint.health.show-components=always"])
@AutoConfigureMockMvc
@Import(ApplicationStartupTest.Database::class)
class ApplicationStartupTest {
    @Autowired
    private lateinit var mvc: MockMvc

    @Test
    fun `readiness includes the database and reports up`() {
        mvc.get("/actuator/health/readiness").andExpect {
            status { isOk() }
            jsonPath("$.status") { value("UP") }
            jsonPath("$.components.db.status") { value("UP") }
        }
    }

    @TestConfiguration(proxyBeanMethods = false)
    class Database {
        @Bean
        @ServiceConnection
        fun postgres(): PostgreSQLContainer =
            PostgreSQLContainer(
                DockerImageName.parse("postgis/postgis:18-3.6").asCompatibleSubstituteFor("postgres"),
            )
    }
}
