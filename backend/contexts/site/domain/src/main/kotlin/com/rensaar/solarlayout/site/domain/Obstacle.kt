package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage

/** What an obstacle is. Not every kind can have every [Form] (A71, A102). */
enum class ObstacleKind {
    TREE,
    BUILDING,
    WATER_BODY,
    STREAM,
    CANAL,
    ROAD,
    TRANSMISSION_LINE,
    OTHER,
    ;

    /**
     * Whether an obstacle of this kind can be drawn as [form]. A point shows
     * no length and no area, so it is never a road or water, and a line shows
     * no canopy, so it is never a tree (A71, A102).
     */
    fun canBe(form: Form): Boolean =
        when (this) {
            TREE -> form != Form.LINE
            BUILDING, OTHER -> true
            WATER_BODY, STREAM, CANAL, ROAD, TRANSMISSION_LINE -> form != Form.POINT
        }

    /** The facts that an obstacle of this kind takes when it is drawn as [form] (Q23, Q34, Q35, Q79, Q93, A94, A96). */
    fun factsTakenAs(form: Form): List<ObstacleFact> =
        when (this) {
            TREE -> listOfNotNull(ObstacleFact.HEIGHT, ObstacleFact.CANOPY_WIDTH.takeIf { form == Form.POINT })
            BUILDING, OTHER -> listOfNotNull(ObstacleFact.HEIGHT.takeIf { form == Form.AREA })
            STREAM, CANAL, ROAD -> listOfNotNull(ObstacleFact.WIDTH.takeIf { form == Form.LINE })
            TRANSMISSION_LINE -> listOf(ObstacleFact.LINE_VOLTAGE, ObstacleFact.LINE_CURRENT)
            WATER_BODY -> emptyList()
        }

    /**
     * The facts of a new obstacle of this kind drawn as [form], each at its
     * start: 10 m high for a tree, with a canopy 5 m wide when it is a point,
     * and 0 m high for a building or another obstacle (Q79, Q93, Q95). A
     * line's voltage starts as "not known", and a width is optional.
     */
    fun startsAs(form: Form): DraftFacts {
        val taken = factsTakenAs(form)
        val height = if (this == TREE) TREE_HEIGHT else Length(0.0)
        return DraftFacts(
            type = ObstacleType.of(this),
            height = height.takeIf { ObstacleFact.HEIGHT in taken },
            canopyWidth = CANOPY_WIDTH.takeIf { ObstacleFact.CANOPY_WIDTH in taken },
        )
    }

    private companion object {
        val TREE_HEIGHT = Length(10.0)
        val CANOPY_WIDTH = Length(5.0)
    }
}

/**
 * A fact that only some obstacle types take, in some forms. An obstacle that
 * takes one that [isRequired] always has a value for it. The value of one that
 * is a number has a [lowest].
 */
enum class ObstacleFact(
    val isRequired: Boolean,
    val lowest: Lowest?,
) {
    HEIGHT(isRequired = true, Lowest(0.0, isAllowed = true)),
    CANOPY_WIDTH(isRequired = true, Lowest(0.0, isAllowed = false)),
    LINE_VOLTAGE(isRequired = false, Lowest(0.0, isAllowed = false)),
    LINE_CURRENT(isRequired = true, null),
    WIDTH(isRequired = false, Lowest(0.0, isAllowed = false)),
    ;

    /** Whether the fact may have this [value], in metres or volts, when it has one. */
    internal fun allows(value: Double?) = value == null || lowest == null || lowest.allows(value)
}

/** The lowest [value] of a fact, and whether that value itself [isAllowed]. */
data class Lowest(
    val value: Double,
    val isAllowed: Boolean,
) {
    internal fun allows(other: Double) = other > value || (isAllowed && other == value)
}

/** The [facts] that a shape takes as an obstacle of this [kind], which it can be. A water body takes none. */
data class FactsTaken(
    val kind: ObstacleKind,
    val facts: List<ObstacleFact>,
)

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
            require(ObstacleFact.LINE_VOLTAGE.allows(lineVoltage?.volts)) {
                "A line's voltage is more than 0, not $lineVoltage"
            }
            return ObstacleType(kind, lineVoltage, lineCurrent ?: LineCurrent.AC)
        }
    }
}

/**
 * What a design must know of an obstacle besides its shape. Above 0, the
 * [height] casts a shadow. The [canopyWidth] is that of a tree drawn as a
 * point, and the [width] that of a road, stream or canal drawn as a line.
 */
data class ObstacleFacts(
    val type: ObstacleType,
    val height: Length?,
    val width: Length? = null,
    val canopyWidth: Length? = null,
) {
    init {
        require(ObstacleFact.HEIGHT.allows(height?.metres)) { "An obstacle's height is 0 or more, not $height" }
        require(ObstacleFact.WIDTH.allows(width?.metres)) { "A width is more than 0, not $width" }
        require(ObstacleFact.CANOPY_WIDTH.allows(canopyWidth?.metres)) {
            "A canopy width is more than 0, not $canopyWidth"
        }
    }

    /** Whether a height was given; null for an obstacle that takes none. */
    val isHeightGiven: Boolean? get() = height?.isGivenHeight
}

/** A height starts at 0 where nobody knows one, so 0 means that none was given (Q79, A148). */
internal val Length.isGivenHeight get() = metres > 0

/**
 * Something on the land, of any shape, that a design must take into account.
 * It belongs to the site, not to a plot. The [ownSetback] is what a user gave
 * it; without one the default applies (Q103).
 */
data class Obstacle(
    val id: ObstacleId,
    val name: String,
    val shape: Shape,
    val facts: ObstacleFacts,
    val origin: Origin = Origin.FILE,
    val ownSetback: Length? = null,
) {
    init {
        requireSetback(ownSetback)
        val kind = facts.type.kind
        require(kind.canBe(shape.form)) { "A ${shape.form} is no $kind" }
        val taken = kind.factsTakenAs(shape.form)
        require(
            (facts.height != null) == (ObstacleFact.HEIGHT in taken),
        ) {
            "A $kind that is a ${shape.form} has the height ${facts.height}"
        }
        require((facts.canopyWidth != null) == (ObstacleFact.CANOPY_WIDTH in taken)) {
            "Only a tree that is a point has a canopy width"
        }
        require(facts.width == null || ObstacleFact.WIDTH in taken) { "Only a road, stream or canal line has a width" }
    }
}
