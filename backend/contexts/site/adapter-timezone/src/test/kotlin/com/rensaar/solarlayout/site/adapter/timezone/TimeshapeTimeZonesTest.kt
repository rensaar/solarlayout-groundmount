package com.rensaar.solarlayout.site.adapter.timezone

import com.rensaar.solarlayout.site.domain.Position
import io.kotest.matchers.shouldBe
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import java.time.ZoneId

class TimeshapeTimeZonesTest {
    private val timeZones = TimeshapeTimeZones()

    @ParameterizedTest
    @CsvSource(
        "75.9, 17.68, Asia/Kolkata",
        // Across the border from India, so longitude alone is not enough.
        "85.3, 27.7, Asia/Kathmandu",
        "-0.1, 51.5, Europe/London",
        // At sea.
        "65.0, 15.0, Etc/GMT-4",
        // In 2 zones: the same 1 each time.
        "87.6, 43.8, Asia/Shanghai",
    )
    fun `a place has 1 time zone`(
        longitude: Double,
        latitude: Double,
        zone: String,
    ) {
        timeZones.at(Position(longitude, latitude)) shouldBe ZoneId.of(zone)
    }
}
