package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Voltage
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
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
        "Old pond, WATER_BODY",
        "Farm House, BUILDING",
        "Khejri tree 12, TREE",
        "Village-road (2), ROAD",
        // The start comes first.
        "Road to house, ROAD",
    )
    fun `a name that starts or ends with a listed word says the type, whatever its case or number`(
        name: String,
        kind: ObstacleKind,
    ) {
        words.typeOf(name) shouldBe ObstacleType.of(kind)
    }

    @ParameterizedTest
    @ValueSource(
        strings = [
            "pondicherry",
            "Railroad",
            "The pond side",
            "Boundary line",
            "Untitled Path",
            "Plot 1",
            "0 kV",
            "33 kVA",
            "",
        ],
    )
    fun `a word that is part of another, stands between others or is not listed says nothing`(name: String) {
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
        "North TL 132, 132",
        // With its unit, it stands anywhere, needs no other word, and may be small.
        "33 kV line, 33",
        "Line 33kV, 33",
        "TL north 132 KV, 132",
        "TL 2 (6.6 kV), 6.6",
        "Main HT line 33 kV, 33",
        "TL 0 kV,",
        // A small number beside it counts something, such as the lines or the circuits.
        "Line 2 - 33 kV, 33",
        "Line-2 33 kV, 33",
        "Line 2 132 kV, 132",
        "TL-132 kV, 132",
        "2x132 kV line, 132",
        "33KV_Line_2, 33",
        "33 kV line 12, 33",
        "HT line 11KV, 11",
    )
    fun `a transmission line's voltage has its unit, or is a number from 11 up after the word`(
        name: String,
        kilovolts: Double?,
    ) {
        words.typeOf(name) shouldBe
            ObstacleType.of(ObstacleKind.TRANSMISSION_LINE, kilovolts?.let { Voltage(it * 1_000) })
    }

    @ParameterizedTest
    @ValueSource(
        strings = [
            "132/33 kV line",
            "11/0.4 kV line",
            "3/33 kV line",
            "132-33 kV line",
            "132 - 33 kV line",
            "33 - 6.6 kV line",
            "6.6 & 33 kV line",
            "220 & 132 kV line",
            "220 and 132 kV line",
            "132, 33 kV line",
            "132 33 kV line",
            "132 kV and 33 kV line",
            "132 kV north, 33 kV south",
            "TL 132 kV north, 33 kV south",
            "33 kV - 132 line",
            "TL132 - 33 kV",
            "TL 33/132 kV",
            "TL 33/132",
            "TL 33-132",
            // The digits before may belong to it.
            "1,200 kV line",
            "1 200 kV line",
            "6,6 kV line",
            "TL 11,000",
        ],
    )
    fun `a voltage beside another number that may be one, or a part of it, is not known`(name: String) {
        words.typeOf(name) shouldBe ObstacleType.of(ObstacleKind.TRANSMISSION_LINE)
    }

    @Test
    fun `a listed word says more than a voltage`() {
        words.typeOf("Road under the 33 kV line") shouldBe ObstacleType.of(ObstacleKind.ROAD)
        words.typeOf("Farm road 33 kV") shouldBe ObstacleType.of(ObstacleKind.ROAD)
        words.typeOf("Farm road 132 & 33 kV") shouldBe ObstacleType.of(ObstacleKind.ROAD)
    }
}
