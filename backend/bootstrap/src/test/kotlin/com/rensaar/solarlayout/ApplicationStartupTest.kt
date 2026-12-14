package com.rensaar.solarlayout

import com.rensaar.solarlayout.testing.PostgisTestDatabase
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get

/**
 * The application starts against the same PostGIS image as Compose: Flyway
 * migrates, Hibernate validates the schema, and the application reports ready
 * only when its database answers. Then 1 request runs through every layer of
 * the walking skeleton, from the controller to the build metadata in the jar.
 */
@SpringBootTest(properties = ["management.endpoint.health.show-components=always"])
@AutoConfigureMockMvc
@Import(PostgisTestDatabase::class)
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

    @Test
    fun `build info reports the version and commit of this build`() {
        mvc.get("/v1/build-info").andExpect {
            status { isOk() }
            jsonPath("$.version") { value(System.getProperty("project.version")) }
            jsonPath("$.commit") { value(System.getProperty("git.commit")) }
        }
    }
}
