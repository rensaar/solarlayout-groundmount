package com.rensaar.solarlayout

import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.EventLog
import com.rensaar.solarlayout.application.Transactions
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.UtcClock
import com.rensaar.solarlayout.sharedkernel.UuidV7Generator
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/** The clock, the ID generator and the ports every writing use case takes (ADR 028). */
@Configuration(proxyBeanMethods = false)
class PlatformWiring {
    @Bean
    fun utcClock(): UtcClock = UtcClock.system

    @Bean
    fun idGenerator(clock: UtcClock): IdGenerator = UuidV7Generator(clock)

    @Bean
    fun commonPorts(
        transactions: Transactions,
        events: EventLog,
        clock: UtcClock,
        ids: IdGenerator,
    ) = CommonPorts(transactions, events, clock, ids)
}
