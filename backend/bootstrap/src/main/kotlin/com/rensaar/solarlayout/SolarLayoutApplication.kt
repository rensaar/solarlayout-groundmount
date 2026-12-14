package com.rensaar.solarlayout

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication

/** The SolarLayout ground-mount platform: 1 deployable modular monolith (ADR 001). */
@SpringBootApplication
class SolarLayoutApplication

fun main(args: Array<String>) {
    runApplication<SolarLayoutApplication>(args = args)
}
