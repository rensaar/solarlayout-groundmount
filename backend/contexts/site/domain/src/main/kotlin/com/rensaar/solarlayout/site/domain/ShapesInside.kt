package com.rensaar.solarlayout.site.domain

import java.time.Instant

/**
 * The shapes inside the plot at [place] that have no mark yet, by their
 * [places] (Q71, A43, A47). They are left out unless the user marks them.
 */
data class ShapesInside(
    val place: Int,
    val name: String?,
    val places: Set<Int>,
    val areas: Int,
    val lines: Int,
    val points: Int,
) {
    /** True when 1 point is all there is, as for a parcel that holds its own label: it needs no notice (A52). */
    internal val isOnlyAPoint get() = places.size == 1 && points == 1
}

/**
 * What lies inside each of the [plots] among the [unmarked] shapes, for each
 * plot that holds any. A shape inside 2 plots is counted for both.
 */
internal fun shapesInside(
    plots: List<DraftShape>,
    unmarked: List<DraftShape>,
): List<ShapesInside> {
    if (plots.isEmpty() || unmarked.isEmpty()) return emptyList()
    val others = ShapesByPlace(unmarked)
    return plots.mapNotNull { plot ->
        val shape = plot.plotShape ?: return@mapNotNull null
        val land by lazy { Enclosure(shape) }
        val inside = others.near(shape).filter { land.holds(it.shape) }
        if (inside.isEmpty()) return@mapNotNull null
        ShapesInside(
            place = plot.place,
            name = plot.name,
            places = inside.map { it.place }.toSet(),
            areas = inside.count { it.uploaded is AreaShape },
            lines = inside.count { it.uploaded is LineShape },
            points = inside.count { it.uploaded is PointShape },
        )
    }
}

/** The places of the shapes without a mark inside the plot at [place]. None when the shape there is not a plot. */
fun SiteImport.placesInside(place: Int): Set<Int> = allInside.firstOrNull { it.place == place }?.places.orEmpty()

/** Leaves out each shape inside the plot at [place] that nobody has marked, in 1 step (Q71). */
fun SiteImport.leaveOutRest(
    place: Int,
    at: Instant,
): SiteImport =
    changeShapes(at, UserAction.LEAVE_OUT_REST) {
        refuseUnless(shapeAt(place).mark == Mark.PLOT, Refusal.NOT_A_PLOT)
        val inside = placesInside(place)
        shapes.with(shapes.filter { it.place in inside }.map { it.markedAs(Mark.LEFT_OUT) })
    }
