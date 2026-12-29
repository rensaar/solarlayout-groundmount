package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length

/** A horizontal area in square metres. */
@JvmInline
value class Area(
    val squareMetres: Double,
) : Comparable<Area> {
    init {
        require(squareMetres.isFinite() && squareMetres >= 0) { "An area is 0 m² or more, not $squareMetres" }
    }

    override fun compareTo(other: Area) = squareMetres.compareTo(other.squareMetres)

    override fun toString() = "$squareMetres m²"
}

/**
 * 1 piece of land in a site revision. Its area leaves out its holes, and its
 * perimeter follows its outer boundary. The [ownSetback] is what a user gave
 * it, from its boundary; without one the default applies (Q103).
 */
data class Plot(
    val id: PlotId,
    val name: String,
    val shape: AreaShape,
    val area: Area,
    val perimeter: Length,
    val ownSetback: Length? = null,
) {
    init {
        requireSetback(ownSetback)
    }
}
