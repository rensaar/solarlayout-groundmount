package com.rensaar.solarlayout

import org.springframework.boot.WebApplicationType
import org.springframework.boot.autoconfigure.ImportAutoConfiguration
import org.springframework.boot.builder.SpringApplicationBuilder
import org.springframework.boot.flyway.autoconfigure.FlywayAutoConfiguration
import org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration

/**
 * The database connection and Flyway, without the API. It has no
 * `@Configuration`, so the application's component scan leaves it out.
 */
@ImportAutoConfiguration(DataSourceAutoConfiguration::class, FlywayAutoConfiguration::class)
class DatabaseMigration

/**
 * Migrates the database, then returns. A failed migration throws, so the
 * process ends with an error code. It always migrates, also where a setting
 * keeps the API from it.
 */
fun migrateDatabase(vararg settings: String) {
    SpringApplicationBuilder(DatabaseMigration::class.java)
        .web(WebApplicationType.NONE)
        .run("--spring.flyway.enabled=true", *settings)
        .close()
}
