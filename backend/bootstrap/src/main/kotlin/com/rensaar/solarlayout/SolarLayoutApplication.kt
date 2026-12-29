package com.rensaar.solarlayout

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication

/** The SolarLayout ground-mount platform: 1 deployable modular monolith (ADR 001). */
@SpringBootApplication
class SolarLayoutApplication

/** Starts the API, or with the argument `migrate`, migrates the database and exits. */
fun main(args: Array<String>) {
    if (args.contentEquals(arrayOf("migrate"))) {
        migrateDatabase()
    } else {
        runApplication<SolarLayoutApplication>(args = args)
    }
}
