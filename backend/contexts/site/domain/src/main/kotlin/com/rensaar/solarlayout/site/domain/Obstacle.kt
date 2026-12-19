package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage

/**
 * What an obstacle is. [drawnAsCentreline] is true for a kind whose line in a
 * file is its middle, so that it may have a width.
 */
enum class ObstacleKind(
    val drawnAsCentreline: Boolean = false,
) {
    TREE,
    BUILDING,
    WATER_BODY,
    STREAM(drawnAsCentreline = true),
    CANAL(drawnAsCentreline = true),
    ROAD(drawnAsCentreline = true),
    TRANSMISSION_LINE,
    OTHER,
}

/** A fact that only some obstacle types take. Each type takes a height too. */
enum class ObstacleFact { LINE_VOLTAGE, LINE_CURRENT, WIDTH }

/** The [facts] that an obstacle of this [kind] takes besides its height; never none. */
data class FactsTaken(
    val kind: ObstacleKind,
    val facts: List<ObstacleFact>,
)

/** The facts that an obstacle of this kind takes when it is drawn as [shape] (Q23, Q34, Q35). */
internal fun ObstacleKind.factsDrawnAs(shape: Shape): List<ObstacleFact> =
    when {
        this == ObstacleKind.TRANSMISSION_LINE -> listOf(ObstacleFact.LINE_VOLTAGE, ObstacleFact.LINE_CURRENT)
        drawnAsCentreline && shape is LineShape -> listOf(ObstacleFact.WIDTH)
        else -> emptyList()
    }

/** The kind of current a transmission line carries. */
enum class LineCurrent { AC, DC }

/**
 * An obstacle's type. Only a transmission line has a current, and a voltage
 * or "not known", which is an absent [lineVoltage]. Build it with [of].
 */
@ConsistentCopyVisibility
data class ObstacleType private constructor(
    val kind: ObstacleKind,
    val lineVoltage: Voltage?,
    val lineCurrent: LineCurrent?,
) {
    companion object {
        /** A line is AC unless [lineCurrent] says otherwise. The facts of a line are dropped for any other [kind]. */
        fun of(
            kind: ObstacleKind,
            lineVoltage: Voltage? = null,
            lineCurrent: LineCurrent? = null,
        ): ObstacleType {
            if (kind !=
                ObstacleKind.TRANSMISSION_LINE
            ) {
                return ObstacleType(kind, lineVoltage = null, lineCurrent = null)
            }
            require(
                lineVoltage == null || lineVoltage.volts > 0,
            ) { "A line's voltage is more than 0, not $lineVoltage" }
            return ObstacleType(kind, lineVoltage, lineCurrent ?: LineCurrent.AC)
        }
    }
}

/**
 * What a design must know of an obstacle besides its shape. A [height] of 0
 * is a surface; above 0 it casts a shadow. The [width] is that of a road,
 * stream or canal drawn as a line.
 */
data class ObstacleFacts(
    val type: ObstacleType,
    val height: Length,
    val width: Length? = null,
) {
    init {
        require(height.metres >= 0) { "An obstacle's height is 0 or more, not $height" }
        require(width == null || type.kind.drawnAsCentreline) { "Only a road, stream or canal has a width" }
        require(width == null || width.metres > 0) { "A width is more than 0, not $width" }
    }
}

/** Something on the land, of any shape, that a design must take into account. It belongs to the site, not to a plot. */
data class Obstacle(
    val id: ObstacleId,
    val name: String,
    val shape: Shape,
    val facts: ObstacleFacts,
) {
    init {
        require(facts.width == null || shape is LineShape) { "Only an obstacle drawn as a line has a width" }
    }
}
