package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage

/**
 * 1 row of the default setbacks: the [distance] to keep from what it
 * [appliesTo], or from the plot boundary when that is absent. A row for a
 * transmission line is for 1 voltage of 1 kind of current.
 */
data class DefaultSetback(
    val appliesTo: ObstacleKind?,
    val distance: Length,
    val lineVoltage: Voltage? = null,
    val lineCurrent: LineCurrent? = null,
)

/** Why the user is asked to check a line's voltage. The line takes the largest AC setback until then. */
enum class VoltageToCheck {
    NOT_KNOWN,

    /** Above the highest voltage of the line's own kind, AC or DC, in the default setbacks. */
    ABOVE_TABLE,
}

/** The lines among these shapes whose voltage the user is asked to check, by place, with the reason. */
fun List<DraftShape>.voltagesToCheck(rules: SetbackRules): Map<Int, VoltageToCheck> =
    filter { it.mark == Mark.OBSTACLE }
        .mapNotNull { shape -> shape.type?.let(rules::voltageToCheck)?.let { shape.place to it } }
        .toMap()

/** The lines of the revision whose voltage the user is asked to check, with the reason. */
fun SiteRevision.voltagesToCheck(rules: SetbackRules): Map<ObstacleId, VoltageToCheck> =
    obstacles.mapNotNull { line -> rules.voltageToCheck(line.facts.type)?.let { line.id to it } }.toMap()

/** The setbacks that apply until a design overrides them, looked up in the [defaults] that the system holds. */
class SetbackRules(
    defaults: List<DefaultSetback>,
) {
    private val byKind = defaults.filter { it.appliesTo != ObstacleKind.TRANSMISSION_LINE }.associateBy { it.appliesTo }
    private val lines = defaults.filter { it.appliesTo == ObstacleKind.TRANSMISSION_LINE }
    private val largestForAc: DefaultSetback

    /** The largest distance to keep from anything. */
    val largest: Length = defaults.maxOf { it.distance }

    init {
        val missing = (ObstacleKind.entries - ObstacleKind.TRANSMISSION_LINE + null) - byKind.keys
        require(missing.isEmpty()) { "No default setback for $missing" }
        require(
            lines.all { it.lineVoltage != null && it.lineCurrent != null },
        ) { "A line's row has a voltage and a current" }
        val ac = lines.filter { it.lineCurrent == LineCurrent.AC }
        require(ac.isNotEmpty()) { "No default setback for an AC line" }
        largestForAc = ac.maxBy { it.distance }
    }

    /** The distance to keep from the outer edge of the plots and from each hole. */
    fun defaultForPlotBoundary(): Length = byKind.getValue(null).distance

    /** The distance to keep from an obstacle of this [type]. */
    fun defaultFor(type: ObstacleType): Length =
        when (type.kind) {
            ObstacleKind.TRANSMISSION_LINE -> (rowFor(type) ?: largestForAc).distance
            else -> byKind.getValue(type.kind).distance
        }

    /** Why a line takes the largest AC setback, for the user to check its voltage. Null for any other obstacle. */
    fun voltageToCheck(type: ObstacleType): VoltageToCheck? =
        when {
            type.kind != ObstacleKind.TRANSMISSION_LINE || rowFor(type) != null -> null
            type.lineVoltage == null -> VoltageToCheck.NOT_KNOWN
            else -> VoltageToCheck.ABOVE_TABLE
        }

    /** The row for a line's voltage, or for the next higher one of the same kind. */
    private fun rowFor(line: ObstacleType): DefaultSetback? {
        val voltage = line.lineVoltage ?: return null
        return lines
            .filter { it.lineCurrent == line.lineCurrent && checkNotNull(it.lineVoltage) >= voltage }
            .minByOrNull { checkNotNull(it.lineVoltage) }
    }
}
