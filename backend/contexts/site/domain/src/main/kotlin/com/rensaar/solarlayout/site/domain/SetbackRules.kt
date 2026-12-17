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

/** The obstacles in the draft that the [rules] flag, for the user to check the voltage of. */
fun SiteImport.flaggedLines(rules: SetbackRules): List<DraftShape> = shapes.flaggedLines(rules)

/** The obstacles among these shapes that the [rules] flag. */
fun List<DraftShape>.flaggedLines(rules: SetbackRules): List<DraftShape> =
    filter { it.mark == Mark.OBSTACLE && it.type?.let(rules::isFlagged) == true }

/** The obstacles of the revision that the [rules] flag. */
fun SiteRevision.flaggedLines(rules: SetbackRules): List<Obstacle> = obstacles.filter { rules.isFlagged(it.facts.type) }

/** The setbacks that apply until a design overrides them, looked up in the [defaults] that the system holds. */
class SetbackRules(
    defaults: List<DefaultSetback>,
) {
    private val byKind = defaults.filter { it.appliesTo != ObstacleKind.TRANSMISSION_LINE }.associateBy { it.appliesTo }
    private val lines = defaults.filter { it.appliesTo == ObstacleKind.TRANSMISSION_LINE }
    private val largestForAc: DefaultSetback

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

    /** True for a line that takes the largest AC setback because its voltage is not known or is above the table. */
    fun isFlagged(type: ObstacleType): Boolean = type.kind == ObstacleKind.TRANSMISSION_LINE && rowFor(type) == null

    /** The row for a line's voltage, or for the next higher one of the same kind. */
    private fun rowFor(line: ObstacleType): DefaultSetback? {
        val voltage = line.lineVoltage ?: return null
        return lines
            .filter { it.lineCurrent == line.lineCurrent && checkNotNull(it.lineVoltage) >= voltage }
            .minByOrNull { checkNotNull(it.lineVoltage) }
    }
}
