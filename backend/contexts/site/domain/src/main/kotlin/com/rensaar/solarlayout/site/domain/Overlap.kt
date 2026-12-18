package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.operation.overlayng.OverlayNG
import org.locationtech.jts.operation.overlayng.OverlayNGRobust

/** Land that 2 plots of a draft share, by the [places] of their shapes. It is shown, and stops nothing. */
data class Overlap(
    val places: List<Int>,
    val area: Area,
)

/** Each pair of plots in the draft that share land. */
fun SiteImport.overlaps(): List<Overlap> {
    val plots =
        shapes.filter { it.mark == Mark.PLOT }.mapNotNull { draft ->
            draft.plotShape?.let { draft.place to it }
        }
    if (plots.size < 2) return emptyList()
    val plane = LocalPlane.centredOn(plots.map { (_, shape) -> shape })
    val drawn = plots.map { (place, shape) -> place to plane.polygonOf(shape) }
    return drawn.flatMapIndexed { i, (place, plot) ->
        drawn.drop(i + 1).mapNotNull { (other, otherPlot) ->
            sharedLand(plot, otherPlot)?.let { Overlap(listOf(place, other), it) }
        }
    }
}

/** The land that 2 areas share; null up to 1 m², which is an error of drawing. */
internal fun sharedLand(
    one: Geometry,
    other: Geometry,
): Area? {
    val shared = sharedSquareMetres(one, other)
    return if (shared > DRAWING_ERROR) Area(shared) else null
}

/** The land that 2 areas share, in square metres, however little. */
internal fun sharedSquareMetres(
    one: Geometry,
    other: Geometry,
): Double {
    if (!one.envelopeInternal.intersects(other.envelopeInternal)) return 0.0
    return OverlayNGRobust.overlay(one, other, OverlayNG.INTERSECTION).area
}

/** The [land] that [other] does not cover. */
internal fun landWithout(
    land: Geometry,
    other: Geometry,
): Geometry = OverlayNGRobust.overlay(land, other, OverlayNG.DIFFERENCE)

/** In square metres. */
private const val DRAWING_ERROR = 1.0
