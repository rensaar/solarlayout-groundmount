package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length

/**
 * Whether the plot setback of the site is to check: the user gave it, it is
 * larger than any default, and the revision that the draft [startedFrom] has
 * another. Saving it confirms it (A167).
 */
fun SiteImport.isPlotSetbackToCheck(
    startedFrom: SiteRevision?,
    rules: SetbackRules,
): Boolean = rules.isToCheck(plotSetback, before = startedFrom?.plotSetback(rules))

/**
 * The places of the plots and obstacles whose own setback is to check, for the
 * same reasons. A plot that follows the site has none of its own (A167).
 */
fun SiteImport.setbacksToCheck(
    startedFrom: SiteRevision?,
    rules: SetbackRules,
): List<Int> {
    val before = startedFrom?.setbacks(rules).orEmpty()
    return shapes.filter { it.hasSetback && rules.isToCheck(it.ownSetback, before[it.landId]) }.map { it.place }
}

/** Whether the user should check a setback that they have [given], where [before] applies in the current revision. */
private fun SetbackRules.isToCheck(
    given: Length?,
    before: SiteSetback?,
) = given != null && given > largest && given != before?.distance

/** The setback that applies to each plot and obstacle of the revision. */
private fun SiteRevision.setbacks(rules: SetbackRules): Map<LandId, SiteSetback> =
    plots.associate { it.id to setbackOf(it, rules) } + obstacles.associate { it.id to rules.setbackOf(it) }
