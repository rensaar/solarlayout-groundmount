package com.rensaar.solarlayout.testing

import org.springframework.boot.test.context.TestConfiguration
import org.springframework.boot.testcontainers.service.connection.ServiceConnection
import org.springframework.context.annotation.Bean
import org.testcontainers.postgresql.PostgreSQLContainer
import org.testcontainers.utility.DockerImageName

/**
 * A real Postgres with PostGIS, the same image as compose.yaml, for tests that
 * start the application or a persistence adapter. With reuse switched on for
 * the machine (DEVELOPMENT.md, "Testcontainers reuse") the container survives
 * between test runs, so Flyway and Postgres start once.
 */
@TestConfiguration(proxyBeanMethods = false)
class PostgisTestDatabase {
    @Bean
    @ServiceConnection
    fun postgres(): PostgreSQLContainer = PostgreSQLContainer(IMAGE).withReuse(true)

    companion object {
        /** Keep in step with compose.yaml. */
        val IMAGE: DockerImageName =
            DockerImageName
                .parse(
                    "postgis/postgis:18-3.6",
                ).asCompatibleSubstituteFor("postgres")
    }
}
