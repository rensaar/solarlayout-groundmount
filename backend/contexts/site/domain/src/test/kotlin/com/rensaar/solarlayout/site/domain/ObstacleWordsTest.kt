package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Voltage
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource

/** What a name stands for (Q83, Q85). */
class ObstacleWordsTest {
    private val words = ObstacleWords(ObstacleWordList.words)

    @ParameterizedTest
    @CsvSource(
        "pond2, WATER_BODY",
        "NALA 3, STREAM",
        "Canal(main), CANAL",
        "TL(Transmission Line), TRANSMISSION_LINE",
        "Rasta, ROAD",
        "Room-1, BUILDING",
        "bw_12, OTHER",
    )
    fun `a name that starts with a listed word says the type, whatever its case or number`(
        name: String,
        kind: ObstacleKind,
    ) {
        words.typeOf(name) shouldBe ObstacleType.of(kind)
    }

    @ParameterizedTest
    @ValueSource(strings = ["pondicherry", "Old pond", "Plot 1", ""])
    fun `a word that goes on, comes later or is not listed says nothing`(name: String) {
        words.typeOf(name).shouldBeNull()
    }

    @ParameterizedTest
    @CsvSource(
        "TL132, 132",
        "ht line 33 kV, 33",
        "TL-11, 11",
        "Transmission Line (220kV), 220",
        // A small number counts the lines of the file, and a later one is about something else.
        "TL1,",
        "TL north 132,",
    )
    fun `a number after a transmission line word is its voltage in kV, from 11 up`(
        name: String,
        kilovolts: Double?,
    ) {
        words.typeOf(name) shouldBe
            ObstacleType.of(ObstacleKind.TRANSMISSION_LINE, kilovolts?.let { Voltage(it * 1_000) })
    }
}
