package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.LineCurrent.AC
import com.rensaar.solarlayout.site.domain.LineCurrent.DC
import com.rensaar.solarlayout.site.domain.ObstacleKind.ROAD
import com.rensaar.solarlayout.site.domain.ObstacleKind.TRANSMISSION_LINE

/** The default setbacks as the domain expert gave them (interview.md, Q15, Q22 and Q105). */
object Setbacks {
    private const val ASSUMED = 132

    private val lines =
        listOf(
            11 to 3.5,
            33 to 7.5,
            66 to 9.0,
            110 to 11.0,
            132 to 13.5,
            220 to 17.5,
            400 to 23.0,
            765 to 33.5,
            1_200 to 44.5,
        )
    private val kinds =
        listOf(ROAD, ObstacleKind.STREAM, ObstacleKind.BUILDING).map { it to 5.0 } +
            listOf(null).map { it to 6.0 } +
            listOf(ObstacleKind.CANAL, ObstacleKind.WATER_BODY).map { it to 10.0 } +
            listOf(ObstacleKind.TREE, ObstacleKind.OTHER).map { it to 0.0 }

    val table: List<DefaultSetback> =
        kinds.map { (kind, metres) -> DefaultSetback(kind, Length(metres)) } +
            lines.map { (kilovolts, metres) -> line(kilovolts, AC, metres) } +
            listOf(line(500, DC, 26.0), line(800, DC, 34.5))

    private fun line(
        kilovolts: Int,
        current: LineCurrent,
        metres: Double,
    ) = DefaultSetback(TRANSMISSION_LINE, Length(metres), Voltage(kilovolts * 1_000.0), current, kilovolts == ASSUMED)
}
