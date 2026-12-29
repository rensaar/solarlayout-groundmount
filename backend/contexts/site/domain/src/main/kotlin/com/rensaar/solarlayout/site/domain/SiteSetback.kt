package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Violations
import java.time.Instant

/** Where a setback comes from: the plot or obstacle has its own, the site gives 1 for all plots, or nobody gave 1. */
enum class SetbackFrom { OWN, SITE, DEFAULT }

/**
 * The setback of 1 plot or obstacle on the site, or the plot setback of the
 * site. Every design starts with it (Q103, Q104). [withoutOwn] is what applies
 * when the one that the user gave is taken away.
 */
data class SiteSetback(
    val distance: Length,
    val from: SetbackFrom,
    val withoutOwn: Length,
)

/** The setback that a user gives. Without a [distance], the one that was given is taken away. */
data class GivenSetback(
    val distance: Length?,
)

/** The site's plot setback that an import changes, as it applies [before] and [after] it. */
data class ChangedSetback(
    val before: Length,
    val after: Length,
)

/** The lowest setback that a user may give (A124). */
val LOWEST_SETBACK = Lowest(0.0, isAllowed = true)

internal fun requireSetback(given: Length?) =
    require(given == null || LOWEST_SETBACK.allows(given.metres)) { "A setback is 0 m or more, not $given" }

/** The plot setback of the site, which each plot without its own follows. */
fun SiteRevision.plotSetback(rules: SetbackRules) = rules.plotSetback(plotSetback)

fun SiteRevision.setbackOf(
    plot: Plot,
    rules: SetbackRules,
) = rules.ofPlot(plot.ownSetback, plotSetback)

fun SetbackRules.setbackOf(obstacle: Obstacle) = ofObstacle(obstacle.ownSetback, obstacle.facts.type)

/** The plot setback that the import gives the site. */
fun SiteImport.plotSetback(rules: SetbackRules) = rules.plotSetback(plotSetback)

/** The setback of each of these [shapes] that has one, by place: each plot, and each obstacle with a type. */
fun SiteImport.setbacksOf(
    shapes: List<DraftShape>,
    rules: SetbackRules,
): Map<Int, SiteSetback> =
    shapes
        .filter { it.hasSetback }
        .associate { it.place to setbackOf(it, rules) }

private fun SiteImport.setbackOf(
    shape: DraftShape,
    rules: SetbackRules,
) = if (shape.mark == Mark.PLOT) {
    rules.ofPlot(shape.ownSetback, plotSetback)
} else {
    rules.ofObstacle(shape.ownSetback, checkNotNull(shape.type))
}

/**
 * How the import changes the plot setback of the [current] revision; null when
 * the distance stays the same, also when the user gives the one that applies already.
 */
fun SiteImport.changedPlotSetback(
    current: SiteRevision,
    rules: SetbackRules,
): ChangedSetback? =
    ChangedSetback(current.plotSetback(rules).distance, plotSetback(rules).distance)
        .takeIf { it.before != it.after }

/** Gives the site 1 setback for all its plots, or takes it away, and the default applies again. */
fun SiteImport.givePlotSetback(
    setback: GivenSetback,
    at: Instant,
): SiteImport =
    change(at, UserAction.GIVE_PLOT_SETBACK) {
        refuseBelowLowest(setback.distance, "distance")
        copy(plotSetback = setback.distance)
    }

/** Refuses a setback below the lowest, as the value of this [field]. */
internal fun refuseBelowLowest(
    given: Length?,
    field: String,
) {
    if (given == null || LOWEST_SETBACK.allows(given.metres)) return
    Violations().apply { add(field, ViolationCode.INVALID) }.throwIfAny()
}
