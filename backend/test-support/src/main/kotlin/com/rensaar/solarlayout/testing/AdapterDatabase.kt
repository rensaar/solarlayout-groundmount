package com.rensaar.solarlayout.testing

import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.UtcClock
import com.rensaar.solarlayout.sharedkernel.UuidV7Generator
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.context.annotation.Bean

/**
 * The time and ID beans that bootstrap gives the application, for a
 * persistence adapter's test.
 *
 * A persistence adapter's test migrates only its own context's scripts. The
 * test container is shared and reused, so each such test runs in a schema
 * named after its context, to keep its Flyway history apart from the
 * application's: set `spring.flyway.schemas` and
 * `spring.datasource.hikari.schema` to that name.
 */
@TestConfiguration(proxyBeanMethods = false)
class AdapterDatabase {
    @Bean
    fun utcClock(): UtcClock = UtcClock.system

    @Bean
    fun idGenerator(): IdGenerator = UuidV7Generator()
}
