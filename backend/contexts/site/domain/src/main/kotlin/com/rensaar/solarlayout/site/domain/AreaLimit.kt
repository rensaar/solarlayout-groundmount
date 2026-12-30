package com.rensaar.solarlayout.site.domain

/**
 * The [most] land that the plots of an import have together, with shared land
 * counted once (Q117). It is a setting of the platform. A draft from the
 * current revision is not checked, because its plots do not change (A153).
 */
data class AreaLimit(
    val most: Area,
) {
    init {
        require(most.squareMetres > 0) { "An area limit is more than 0 m²" }
    }

    /**
     * Refuses the plots that the user [chose] in the draft as it was [before],
     * when they make the land larger, and larger than this limit. A choice
     * that takes land away is never refused (A151).
     */
    fun check(
        before: SiteImport,
        chose: SiteImport,
    ) {
        val excess = excessOf(chose) ?: return
        if (excess.area.squareMetres > before.knownLand.squareMetres + DRAWING_ERROR) throw LandRefused(excess)
    }

    /** How much too large the land of this [import] is, or null while it is within the limit. */
    internal fun excessOf(import: SiteImport): TooMuchLand? =
        if (import.source.editedFrom != null || import.landIsAtMost(most)) {
            null
        } else {
            TooMuchLand(import.knownLand, most).takeIf { it.area.squareMetres > most.squareMetres }
        }
}

/** The [area] of plots that have more land together than the [limit]. */
data class TooMuchLand(
    val area: Area,
    val limit: Area,
)

/** A choice of plots with [tooMuchLand]. The draft stays as it was. */
class LandRefused(
    val tooMuchLand: TooMuchLand,
) : RuntimeException("Too much land: ${tooMuchLand.area.squareMetres} m², over ${tooMuchLand.limit.squareMetres} m²")

/**
 * Whether the plots have at most this much land even if they share none. It
 * measures each plot alone, which is far quicker than joining them.
 */
private fun SiteImport.landIsAtMost(most: Area): Boolean =
    knownPlots.sumOf { LocalPlane.centredOn(listOf(it)).polygonOf(it).area } <= most.squareMetres
