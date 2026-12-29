package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage

/**
 * 1 row of the default setbacks: the [distance] to keep from what it
 * [appliesTo], or from the plot boundary when that is absent. A row for a
 * transmission line is for 1 voltage of 1 kind of current, and its voltage may
 * be the 1 that is [assumedWhenNotKnown].
 */
data class DefaultSetback(
    val appliesTo: ObstacleKind?,
    val distance: Length,
    val lineVoltage: Voltage? = null,
    val lineCurrent: LineCurrent? = null,
    val assumedWhenNotKnown: Boolean = false,
)

/** Why the user is asked to check a line's voltage. */
enum class VoltageToCheck {
    /** An AC line then takes the setback of the assumed voltage, and a DC line the largest for DC (Q105, A128). */
    NOT_KNOWN,

    /** Above the highest voltage of the line's own kind. The line takes the largest AC setback (A22). */
    ABOVE_TABLE,
}

/** The voltage that is assumed for each line among these shapes whose own is not known, by place (Q105). */
fun List<DraftShape>.assumedVoltages(rules: SetbackRules): Map<Int, Voltage> =
    filter { it.mark == Mark.OBSTACLE }
        .mapNotNull { shape -> shape.type?.let(rules.lines::assumedVoltage)?.let { shape.place to it } }
        .toMap()

/** The lines among these shapes whose voltage the user is asked to check, by place, with the reason. */
fun List<DraftShape>.voltagesToCheck(rules: SetbackRules): Map<Int, VoltageToCheck> =
    filter { it.mark == Mark.OBSTACLE }
        .mapNotNull { shape -> shape.type?.let(rules.lines::voltageToCheck)?.let { shape.place to it } }
        .toMap()

/** The lines of the revision whose voltage the user is asked to check, with the reason. */
fun SiteRevision.voltagesToCheck(rules: SetbackRules): Map<ObstacleId, VoltageToCheck> =
    obstacles.mapNotNull { line -> rules.lines.voltageToCheck(line.facts.type)?.let { line.id to it } }.toMap()

/**
 * The site's setbacks: what the user gave, or else the default, looked up in
 * the [defaults] that the system holds.
 */
class SetbackRules(
    defaults: List<DefaultSetback>,
) {
    private val byKind = defaults.filter { it.appliesTo != ObstacleKind.TRANSMISSION_LINE }.associateBy { it.appliesTo }

    val lines = LineSetbacks(defaults.filter { it.appliesTo == ObstacleKind.TRANSMISSION_LINE })

    /** The largest default distance to keep from anything. */
    val largest: Length = defaults.maxOf { it.distance }

    init {
        val missing = (ObstacleKind.entries - ObstacleKind.TRANSMISSION_LINE + null) - byKind.keys
        require(missing.isEmpty()) { "No default setback for $missing" }
    }

    /** The setback of the site for all its plots, from the one that was [given] to it. */
    fun plotSetback(given: Length?): SiteSetback {
        val default = byKind.getValue(null).distance
        return SiteSetback(given ?: default, if (given == null) SetbackFrom.DEFAULT else SetbackFrom.SITE, default)
    }

    /** The setback of a plot: its [own], or else what the site [gives] all plots, or else the default. */
    internal fun ofPlot(
        own: Length?,
        gives: Length?,
    ) = plotSetback(gives).with(own)

    /** The setback of an obstacle of this [type]: its [own], or else the default. */
    internal fun ofObstacle(
        own: Length?,
        type: ObstacleType,
    ) = defaultFor(type).let { SiteSetback(it, SetbackFrom.DEFAULT, it) }.with(own)

    private fun SiteSetback.with(own: Length?) =
        if (own == null) copy(withoutOwn = distance) else SiteSetback(own, SetbackFrom.OWN, withoutOwn = distance)

    /** The default distance to keep from an obstacle of this [type]. */
    fun defaultFor(type: ObstacleType): Length =
        type.lineCurrent?.let { lines.defaultFor(it, type.lineVoltage) } ?: byKind.getValue(type.kind).distance

    /**
     * Whether an obstacle that was of the type [before] keeps its own setback
     * as [after]: the type, the voltage and the current are the same, where the
     * assumed voltage counts as the line's until the user gives it (Q106, A131).
     */
    internal fun isSameFor(
        before: ObstacleType?,
        after: ObstacleType?,
    ) = before?.taken() == after?.taken()

    private fun ObstacleType.taken() = Triple(kind, lineCurrent, lineVoltage ?: lines.assumedVoltage(this))
}
